<?php
// Pessoa substituta no time.
require_once __DIR__ . '/../../public/api/admin/substitutos_lib.php';

function test_substituta_entra_no_time_e_quem_saiu_fica_marcado(): void {
    $db = testDb();
    $db->exec("INSERT INTO times (nome, categoria, codigo) VALUES ('Lobas', 'misto', 'LOB1')");
    $timeId = (int)$db->lastInsertId();
    $db->exec("INSERT INTO pessoas (nome, email) VALUES ('Ana', 'ana@exemplo.test')");
    $db->exec("INSERT INTO inscricoes (pessoa_id, status) VALUES (" . (int)$db->lastInsertId() . ", 'pago')");
    $anaInsc = (int)$db->lastInsertId();
    $db->exec("INSERT INTO membros_time (time_id, inscricao_id) VALUES ($timeId, $anaInsc)");

    $r = adicionarSubstituto($db, $timeId, '  Bia  ', '', $anaInsc, 'Lesão');
    $m = $db->query("SELECT * FROM membros_time WHERE inscricao_id = {$r['inscricao_id']}")->fetch();
    assertEqualsT(1, (int)$m['substituto'], 'Entra marcada como substituta');
    assertEqualsT($anaInsc, (int)$m['substitui_inscricao_id'], 'Guarda quem foi substituída');
    assertEqualsT('Lesão', $m['substituicao_motivo'], 'Guarda o motivo');
    $p = $db->query("SELECT p.nome, p.email FROM pessoas p WHERE p.id = {$r['pessoa_id']}")->fetch();
    assertEqualsT('Bia', $p['nome'], 'Nome limpo');
    assertEqualsT(1, preg_match('/@sem-email\.invalid$/', $p['email']), 'Sem e-mail ganha endereço interno');
    $saiu = $db->query("SELECT saiu_em FROM membros_time WHERE inscricao_id = $anaInsc")->fetchColumn();
    assertEqualsT(true, $saiu !== null, 'Quem saiu fica marcada, sem ser apagada');
    echo "OK: test_substituta_entra_no_time_e_quem_saiu_fica_marcado\n";
}

function test_substituta_rejeita_nome_vazio_e_pessoa_repetida(): void {
    $db = testDb();
    $db->exec("INSERT INTO times (nome, categoria, codigo) VALUES ('Lobas', 'misto', 'LOB1')");
    $timeId = (int)$db->lastInsertId();
    $erro = '';
    try { adicionarSubstituto($db, $timeId, '   '); } catch (InvalidArgumentException $e) { $erro = $e->getMessage(); }
    assertEqualsT(true, $erro !== '', 'Nome vazio é recusado');
    adicionarSubstituto($db, $timeId, 'Cris', 'cris@exemplo.test');
    $erro = '';
    try { adicionarSubstituto($db, $timeId, 'Cris', 'CRIS@exemplo.test'); } catch (InvalidArgumentException $e) { $erro = $e->getMessage(); }
    assertEqualsT('Esta pessoa já está no time.', $erro, 'Mesma pessoa (e-mail) não entra duas vezes');
    echo "OK: test_substituta_rejeita_nome_vazio_e_pessoa_repetida\n";
}

function test_substituto_reaproveita_pessoa_ja_inscrita(): void
{
    $db = testDb();
    $db->exec("INSERT INTO times (nome, categoria, codigo) VALUES ('Lobas', 'misto', 'LOB9')");
    $timeId = (int)$db->lastInsertId();
    $db->prepare("INSERT INTO pessoas (nome, email) VALUES (?, ?)")->execute(['Inscrita Livre', 'livre@teste.test']);
    $pessoaId = (int)$db->lastInsertId();
    $db->prepare("INSERT INTO inscricoes (pessoa_id, status, tipo_participacao) VALUES (?, 'pago', 'atleta')")->execute([$pessoaId]);
    $inscricaoId = (int)$db->lastInsertId();
    $antes = (int)$db->query("SELECT COUNT(*) FROM inscricoes")->fetchColumn();

    $r = adicionarSubstituto($db, $timeId, '', '', null, 'lesão', $inscricaoId);
    assertEqualsT($inscricaoId, $r['inscricao_id'], 'usa a inscrição que já existia');
    assertEqualsT($pessoaId, $r['pessoa_id'], 'usa a pessoa que já existia');
    assertEqualsT($antes, (int)$db->query("SELECT COUNT(*) FROM inscricoes")->fetchColumn(), 'não cria inscrição nova');
    try { adicionarSubstituto($db, $timeId, '', '', null, '', $inscricaoId); assertTrue(false, 'repetir deveria falhar'); }
    catch (InvalidArgumentException $e) { assertTrue(true, 'não entra duas vezes no mesmo time'); }
    echo "OK: test_substituto_reaproveita_pessoa_ja_inscrita\n";
}
