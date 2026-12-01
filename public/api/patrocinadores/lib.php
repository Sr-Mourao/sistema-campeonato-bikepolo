<?php

function importarPatrocinadores(PDO $db): void {
    $marcador = "INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES ('migracao_patrocinadores_v1', '1')";
    if ($db->query("SELECT 1 FROM configuracoes WHERE chave = 'migracao_patrocinadores_v1'")->fetchColumn()) {
        return;
    }

    $dados = json_decode(file_get_contents(__DIR__ . '/../../patrocinadores.json'), true, 512, JSON_THROW_ON_ERROR);

    $db->beginTransaction();
    try {
        if ($db->exec($marcador) === 1) {
            $insert = $db->prepare('INSERT INTO patrocinadores (slug, nome, url, logo, logo_original, oculto, ordem) VALUES (?, ?, ?, ?, ?, ?, ?)');
            foreach ($dados as $ordem => $p) {
                $insert->execute([$p['slug'], $p['nome'], $p['url'], $p['logo'] ?? null, $p['logoOriginal'] ?? null, (int) ($p['oculto'] ?? false), $ordem]);
            }
        }
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
}

// Tamanho da logo na Home, escolhido separadamente para a faixa "Apoiadores" (escala) e para o
// mosaico do rodapé (escala_rodape). Ver src/components/patrocinadorTamanho.ts.
const ESCALAS_PATROCINADOR = ['auto', 'pequena', 'normal', 'grande'];

function escalaPatrocinador(mixed $valor): string {
    return in_array($valor, ESCALAS_PATROCINADOR, true) ? $valor : 'auto';
}

function listarPatrocinadores(PDO $db, bool $admin = false): array {
    $filtro = $admin ? '' : ' WHERE oculto = 0';
    $rows = $db->query(
        'SELECT id, slug, nome, url, logo, logo_original, oculto, ordem, imagem_versao, miniatura_versao, escala, escala_rodape, miniatura IS NOT NULL AS tem_miniatura
         FROM patrocinadores' . $filtro . ' ORDER BY ordem, id'
    )->fetchAll();

    return array_map(static function (array $p) use ($admin): array {
        $endpoint = ($admin ? '/api/admin/patrocinadores.php' : '/api/patrocinadores.php') . '?imagem=' . $p['id'];
        $imagem = $p['imagem_versao'] ? $endpoint . '&v=' . $p['imagem_versao'] : ($p['logo_original'] ?? $p['logo']);
        $miniatura = $p['tem_miniatura']
            ? $endpoint . '&v=' . $p['miniatura_versao'] . '&tipo=miniatura'
            : $p['logo'];
        $publico = [
            'slug' => $p['slug'],
            'nome' => $p['nome'],
            'url' => $p['url'],
            'logo' => $miniatura ?? $imagem,
            'logoOriginal' => $imagem,
            'escala' => escalaPatrocinador($p['escala'] ?? null),
            'escalaRodape' => escalaPatrocinador($p['escala_rodape'] ?? null),
        ];
        return $admin ? $publico + [
            'id' => (int) $p['id'],
            'miniatura' => $miniatura,
            'oculto' => (bool) $p['oculto'],
            'ordem' => (int) $p['ordem'],
        ] : $publico;
    }, $rows);
}

function servirImagemPatrocinador(PDO $db, int $id, bool $admin = false): void {
    $coluna = ($_GET['tipo'] ?? '') === 'miniatura' ? 'miniatura' : 'imagem';
    $stmt = $db->prepare(
        "SELECT $coluna AS imagem, {$coluna}_mime AS imagem_mime FROM patrocinadores WHERE id = ? AND $coluna IS NOT NULL"
        . ($admin ? '' : ' AND oculto = 0')
    );
    $stmt->execute([$id]);
    $imagem = $stmt->fetch();
    if (!$imagem) respondError('Imagem não encontrada', 404);

    header('Content-Type: ' . $imagem['imagem_mime']);
    header('X-Content-Type-Options: nosniff');
    echo $imagem['imagem'];
    exit;
}
