<?php
// Enquadramento da foto da atleta (#p=X,Y no foto_path).
require_once __DIR__ . '/../../public/api/midia/lib.php';

function test_foto_posicao_grava_fragmento_e_cache_bust_vem_antes(): void {
    $db = testDb();
    $db->exec("INSERT INTO pessoas (nome, email, foto_path) VALUES ('Ana', 'ana@exemplo.test', '/imgs/atletas/1/foto.webp')");
    $id = (int)$db->lastInsertId();
    $url = definirPosicaoFotoPessoa($db, $id, 40, 120);
    assertEqualsT(1, preg_match('#^/imgs/atletas/1/foto\.webp\?v=\d+\#p=40,100$#', $url), 'Versão antes do fragmento e valor limitado a 100');
    definirPosicaoFotoPessoa($db, $id, 50, 50);
    $path = $db->query("SELECT foto_path FROM pessoas WHERE id = $id")->fetchColumn();
    assertEqualsT('/imgs/atletas/1/foto.webp', $path, 'Centro remove o fragmento');
    echo "OK: test_foto_posicao_grava_fragmento_e_cache_bust_vem_antes\n";
}
