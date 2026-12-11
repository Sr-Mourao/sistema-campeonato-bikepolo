#!/usr/bin/env bash
# Executado na VM, com dist.tar.gz no stdin. Nunca lê credenciais do site.
set -Eeuo pipefail
umask 077
sha=${1:?}
hash=${2:?}
[[ "$sha" =~ ^[0-9a-f]{40}$ && "$hash" =~ ^[0-9a-f]{64}$ ]]
app=/var/www/pior-dev/current
backups=/var/www/pior-dev/backups
db="$app/api/data/10cbbp.db"
domain=pior.bikepolo.com.br
[[ "$(realpath "$app")" == "$app" && -w "$app" && -w "$backups" && -r "$db" ]]
case "$(realpath "$backups")/" in "$app/"*) exit 1 ;; esac
for cmd in flock rsync python3 php curl tar; do command -v "$cmd" >/dev/null; done

stage=$(mktemp -d "$backups/.stage-${sha:0:7}.XXXXXX")
trap 'rm -rf -- "$stage"' EXIT
cat > "$stage/dist.tar.gz"
printf '%s  %s\n' "$hash" "$stage/dist.tar.gz" | sha256sum -c -
python3 - "$stage/dist.tar.gz" <<'PY_ARCHIVE'
import pathlib
import sys
import tarfile

protected = ("api/data", "imgs/times", "imgs/atletas", "imgs/lojinha")
with tarfile.open(sys.argv[1], "r:gz") as archive:
    for entry in archive:
        path = pathlib.PurePosixPath(entry.name)
        if (path.is_absolute() or ".." in path.parts
                or not (entry.isdir() or entry.isfile())
                or any(p.startswith(".env") or p in (".git", ".htaccess") for p in path.parts)
                or str(path) == "api/env.php"
                or any(str(path) == p or str(path).startswith(p + "/") for p in protected)):
            raise SystemExit(f"Arquivo inválido no pacote: {entry.name}")
PY_ARCHIVE
mkdir "$stage/dist"
(umask 022; tar --no-same-owner --no-same-permissions -C "$stage/dist" -xzf "$stage/dist.tar.gz")
incoming="$stage/dist"
test -f "$incoming/index.html"
asset=$(grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' "$incoming/index.html" | sort -u)
test -f "$incoming$asset"
find "$incoming/api" -type f -name '*.php' -print0 | xargs -0 -r -n1 php -l >/dev/null

exec 9>"$backups/.dot-deploy.lock"
flock -n 9
backup=$(mktemp -d "$backups/deploy-${sha:0:7}.XXXXXX")
guard=(--exclude='.htaccess' --exclude='/.git/' --exclude='/.env*' --exclude='/api/env.php'
       --exclude='/api/data/' --exclude='/imgs/times/' --exclude='/imgs/atletas/' --exclude='/imgs/lojinha/')
tar -C "$app" --exclude='.htaccess' --exclude='./.git' --exclude='./.env*' --exclude='./api/env.php' \
  --exclude='./api/data' --exclude='./imgs/times' --exclude='./imgs/atletas' --exclude='./imgs/lojinha' \
  -czf "$backup/previous-site.tar.gz" .
tar -tzf "$backup/previous-site.tar.gz" > "$backup/previous-files.txt"
grep -Fxq ./index.html "$backup/previous-files.txt"
python3 - "$db" "$backup/previous.sqlite" <<'PY_SQLITE'
import pathlib
import sqlite3
import sys

source = sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri() + "?mode=ro", uri=True, timeout=10)
destination = sqlite3.connect(sys.argv[2], timeout=10)
try:
    source.backup(destination)
    if destination.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
        raise SystemExit("Snapshot SQLite inválido.")
finally:
    destination.close()
    source.close()
PY_SQLITE

sync_args=(-rtc --omit-dir-times --delay-updates --chmod=D755,F644)
rsync "${sync_args[@]}" "${guard[@]}" --dry-run --itemize-changes \
  "$incoming/" "$app/" > "$backup/plan.txt"

publish() (
    umask 022
    rsync "${sync_args[@]}" "${guard[@]}" --exclude='/index.html' "$1/" "$app/" || return
    rsync "${sync_args[@]}" "$1/index.html" "$app/index.html"
)
check_origin() {
    local curl_args=(-fsS --retry 1 --max-time 10 --resolve "$domain:443:127.0.0.1")
    curl "${curl_args[@]}" "https://$domain/" | cmp -s "$incoming/index.html" - &&
    curl "${curl_args[@]}" "https://$domain$asset" | cmp -s "$incoming$asset" - &&
    curl "${curl_args[@]}" "https://$domain/api/torneio-publico.php" |
      python3 -c 'import json, sys; data=json.load(sys.stdin); sys.exit(not (isinstance(data,dict) and {"torneio","fases"} <= data.keys()))'
}
if ! publish "$incoming" || ! check_origin; then
    echo "Falha na publicação ou na checagem da origem. Restaurando os arquivos anteriores." >&2
    mkdir "$stage/restore"
    (umask 022; tar --no-same-owner --no-same-permissions -C "$stage/restore" -xzf "$backup/previous-site.tar.gz")
    publish "$stage/restore"
    cmp -s "$stage/restore/index.html" "$app/index.html"
    echo "Arquivos anteriores restaurados, sem restaurar dados por cima da base ativa." >&2
    exit 1
fi
printf 'Deploy %s validado. Backup: %s\n' "$sha" "$backup"
