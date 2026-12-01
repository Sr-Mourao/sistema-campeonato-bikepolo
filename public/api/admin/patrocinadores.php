<?php
require_once __DIR__ . '/middleware.php';
require_once __DIR__ . '/../patrocinadores/lib.php';

adminGuard();
header('Cache-Control: no-store');
$db = getDb();
importarPatrocinadores($db);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['imagem'])) servirImagemPatrocinador($db, (int) $_GET['imagem'], true);
    respond(listarPatrocinadores($db, true));
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') respondError('Método não suportado', 405);

$multipart = str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data');
$body = $multipart ? $_POST : getBody();
$id = filter_var($body['id'] ?? 0, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
if ($id === false) respondError('Cadastro inválido');

$acao = $body['acao'] ?? '';
if ($acao === 'excluir' && !$multipart && $id) {
    $stmt = $db->prepare('DELETE FROM patrocinadores WHERE id = ?');
    $stmt->execute([$id]);
    if (!$stmt->rowCount()) respondError('Patrocinador não encontrado', 404);
    respond(listarPatrocinadores($db, true));
}
if ($acao !== 'salvar' || !$multipart) respondError('Ação inválida');

$nome = is_string($body['nome'] ?? null) ? trim($body['nome']) : '';
$url = is_string($body['url'] ?? null) ? trim($body['url']) : '';
$ordem = filter_var($body['ordem'] ?? 0, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 9999]]);
$oculto = (int) (($body['oculto'] ?? '') === '1');
$escala = $body['escala'] ?? 'auto';
$escalaRodape = $body['escala_rodape'] ?? 'auto';
if (!in_array($escala, ESCALAS_PATROCINADOR, true) || !in_array($escalaRodape, ESCALAS_PATROCINADOR, true)) {
    respondError('Tamanho da logo inválido');
}

if (!preg_match('/^.{1,120}$/uD', $nome)) respondError('Informe um nome com até 120 caracteres');
if ($url !== '' && (strlen($url) > 2048 || !filter_var($url, FILTER_VALIDATE_URL)
    || !in_array(strtolower(parse_url($url, PHP_URL_SCHEME) ?? ''), ['http', 'https'], true))) {
    respondError('Informe um link válido começando com http:// ou https://');
}
if ($ordem === false) respondError('Informe uma ordem entre 0 e 9999');

function lerUploadPatrocinador(string $campo, string $rotulo): ?array {
    $arquivo = $_FILES[$campo] ?? null;
    if (($arquivo['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) return null;

    if ($arquivo['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($arquivo['tmp_name'])) {
        respondError("Falha no envio de $rotulo. Use um arquivo de até 2 MB.");
    }
    if ($arquivo['size'] > 2 * 1024 * 1024) respondError("O arquivo de $rotulo deve ter até 2 MB");
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($arquivo['tmp_name']);
    if (!in_array($mime, ['image/png', 'image/jpeg', 'image/webp'], true)
        || (@getimagesize($arquivo['tmp_name'])['mime'] ?? null) !== $mime) {
        respondError("Use PNG, JPEG ou WebP para $rotulo");
    }
    $dados = file_get_contents($arquivo['tmp_name']);
    if ($dados === false) respondError("Não foi possível ler o arquivo de $rotulo", 500);
    return ['dados' => $dados, 'mime' => $mime];
}

$uploads = [
    'imagem' => lerUploadPatrocinador('imagem', 'imagem principal'),
    'miniatura' => lerUploadPatrocinador('miniatura', 'miniatura'),
];
$removerMiniatura = ($body['remover_miniatura'] ?? '') === '1';
if ($removerMiniatura && $uploads['miniatura']) respondError('Escolha entre remover ou substituir a miniatura');
if (!$id && !$uploads['imagem']) respondError('Selecione a imagem principal do patrocinador');

$campos = ['nome' => $nome, 'url' => $url, 'ordem' => $ordem, 'oculto' => $oculto, 'escala' => $escala, 'escala_rodape' => $escalaRodape];
$atribuicoes = ['nome = :nome', 'url = :url', 'ordem = :ordem', 'oculto = :oculto', 'escala = :escala', 'escala_rodape = :escala_rodape'];
foreach ($uploads as $campo => $upload) {
    if (!$upload) continue;
    $atribuicoes[] = "$campo = :$campo";
    $atribuicoes[] = "{$campo}_mime = :{$campo}_mime";
    $atribuicoes[] = "{$campo}_versao = {$campo}_versao + 1";
}
if ($removerMiniatura) {
    $atribuicoes[] = 'logo_original = COALESCE(logo_original, logo)';
    $atribuicoes[] = 'logo = NULL';
    $atribuicoes[] = 'miniatura = NULL';
    $atribuicoes[] = 'miniatura_mime = NULL';
}

if ($id) {
    $stmt = $db->prepare('UPDATE patrocinadores SET ' . implode(', ', $atribuicoes) . ' WHERE id = :id');
    $stmt->bindValue(':id', $id, PDO::PARAM_INT);
} else {
    $stmt = $db->prepare(
        'INSERT INTO patrocinadores (nome, url, ordem, oculto, escala, escala_rodape, slug, imagem, imagem_mime, imagem_versao, miniatura, miniatura_mime, miniatura_versao)
         VALUES (:nome, :url, :ordem, :oculto, :escala, :escala_rodape, :slug, :imagem, :imagem_mime, 1, :miniatura, :miniatura_mime, :miniatura_versao)'
    );
    $stmt->bindValue(':slug', 'patrocinador-' . bin2hex(random_bytes(12)));
    $stmt->bindValue(':miniatura_versao', $uploads['miniatura'] ? 1 : 0, PDO::PARAM_INT);
}

foreach ($campos as $campo => $valor) {
    $stmt->bindValue(":$campo", $valor, is_int($valor) ? PDO::PARAM_INT : PDO::PARAM_STR);
}
foreach ($uploads as $campo => $upload) {
    if ($upload) {
        $stmt->bindValue(":$campo", $upload['dados'], PDO::PARAM_LOB);
        $stmt->bindValue(":{$campo}_mime", $upload['mime']);
    } elseif (!$id) {
        $stmt->bindValue(":$campo", null, PDO::PARAM_NULL);
        $stmt->bindValue(":{$campo}_mime", null, PDO::PARAM_NULL);
    }
}
$stmt->execute();
if ($id && !$stmt->rowCount()) respondError('Patrocinador não encontrado', 404);
respond(listarPatrocinadores($db, true), $id ? 200 : 201);
