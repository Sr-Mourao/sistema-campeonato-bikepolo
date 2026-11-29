<?php
// Página pública de Resultados: oculta por padrão, liberada pelo admin (Configurações → Status geral).

function test_resultados_publicos_oculto_por_padrao_e_liberado_pelo_admin(): void {
    $db = testDb();
    assertFalse(resultadosPublicos($db), 'sem configuração, a página de Resultados nasce oculta');
    assertEqualsT('0', getConfigGeral($db)['resultados_publicos'], 'valor padrão exposto no config geral');
    $db->prepare("INSERT INTO configuracoes (chave, valor) VALUES ('resultados_publicos', '1')")->execute();
    assertTrue(resultadosPublicos($db), 'admin liberou');
    $db->exec("UPDATE configuracoes SET valor = '0' WHERE chave = 'resultados_publicos'");
    assertFalse(resultadosPublicos($db), 'admin ocultou de novo');
    echo "OK: test_resultados_publicos_oculto_por_padrao_e_liberado_pelo_admin\n";
}

function test_sessao_admin_sem_cookie_nao_libera_previa(): void {
    $antes = $_COOKIE;
    $_COOKIE = [];
    assertFalse(sessaoAdminAtiva(), 'sem cookie de sessão não há prévia de admin');
    $_COOKIE = $antes;
    echo "OK: test_sessao_admin_sem_cookie_nao_libera_previa\n";
}
