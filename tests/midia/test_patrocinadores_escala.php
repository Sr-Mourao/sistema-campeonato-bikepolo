<?php
// Tamanho da logo na faixa "Apoiadores" (coluna patrocinadores.escala).
require_once __DIR__ . '/../../public/api/patrocinadores/lib.php';

function test_patrocinador_escala_padrao_auto_e_exposta_na_listagem(): void {
    $db = testDb();
    $db->exec("INSERT INTO patrocinadores (slug, nome, url, logo, ordem) VALUES ('a', 'A', '', '/a.png', 0)");
    $db->exec("INSERT INTO patrocinadores (slug, nome, url, logo, ordem, escala, escala_rodape) VALUES ('b', 'B', '', '/b.png', 1, 'grande', 'pequena')");
    $lista = listarPatrocinadores($db);
    assertEqualsT('auto', $lista[0]['escala'], 'Sem escolha, a logo usa o tamanho automático');
    assertEqualsT('grande', $lista[1]['escala'], 'A escolha do admin chega à listagem pública');
    assertEqualsT('grande', listarPatrocinadores($db, true)[1]['escala'], 'O admin também recebe a escala');
    assertEqualsT('auto', $lista[0]['escalaRodape'], 'Rodapé sem escolha usa o automático');
    assertEqualsT('pequena', $lista[1]['escalaRodape'], 'Rodapé tem tamanho próprio, independente da faixa');
    echo "OK: test_patrocinador_escala_padrao_auto_e_exposta_na_listagem\n";
}

function test_patrocinador_escala_invalida_vira_auto(): void {
    assertEqualsT('auto', escalaPatrocinador('gigante'), 'Valor desconhecido cai no automático');
    assertEqualsT('auto', escalaPatrocinador(null), 'Nulo cai no automático');
    assertEqualsT('pequena', escalaPatrocinador('pequena'), 'Valor válido é mantido');
    echo "OK: test_patrocinador_escala_invalida_vira_auto\n";
}
