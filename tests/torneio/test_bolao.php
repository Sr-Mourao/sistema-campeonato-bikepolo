<?php
require_once __DIR__ . '/../../public/api/bolao/lib.php';

function cenarioBolao(): array {
    $db = testDb();
    [$a, $b, $c] = seedTimes($db, 3, 1);
    $db->exec("INSERT INTO torneios (nome, categoria, bolao_ativo) VALUES ('Torneio', 'misto', 1)");
    $db->exec("INSERT INTO torneio_fases (torneio_id, tipo, rotulo) VALUES (1, 'swiss', 'Primeira fase')");
    $db->prepare("INSERT INTO torneio_jogos (torneio_id, fase_id, codigo, time_a_id, time_b_id) VALUES (1, 1, 'J1', ?, ?)")
        ->execute([$a, $b]);
    $db->exec("INSERT INTO bolao_participantes (email, apelido) VALUES ('ana@example.test', 'Ana'), ('bia@example.test', 'Bia'), ('caio@example.test', 'Caio')");
    return [$db, ['jogo_id' => 1, 'time_a_id' => $a, 'time_b_id' => $b], $c];
}

function test_bolao_acertos_ao_vivo_e_ranking_recalculado(): void {
    [$db, $confronto] = cenarioBolao();
    bolaoSalvarPalpite($db, 'ana@example.test', 'misto', $confronto + ['placar_a' => 2, 'placar_b' => 1]);
    bolaoSalvarPalpite($db, 'ana@example.test', 'misto', $confronto + ['placar_a' => 3, 'placar_b' => 1]);
    bolaoSalvarPalpite($db, 'bia@example.test', 'misto', $confronto + ['resultado' => 'a']);
    bolaoSalvarPalpite($db, 'caio@example.test', 'misto', $confronto + ['resultado' => 'b']);
    $publico = fn() => bolaoDadosPublicos($db, bolaoTorneio($db, 'misto'));

    assertEqualsT([], $publico()['ao_vivo'], 'sem acertos públicos antes da partida');
    $db->exec("UPDATE torneio_jogos SET status = 'em_andamento', placar_a = 3, placar_b = 1 WHERE id = 1");
    assertEqualsT(['Ana'], $publico()['ao_vivo'][0]['exato'], 'placar exato provisório');
    assertEqualsT(['Bia'], $publico()['ao_vivo'][0]['resultado'], 'resultado provisório');
    assertEqualsT([0, 0, 0], array_column($publico()['ranking'], 'pontos'), 'ao vivo não pontua');
    assertThrowsT(fn() => bolaoSalvarPalpite($db, 'caio@example.test', 'misto', $confronto + ['resultado' => 'a']), 'depois do início não salva');

    $db->exec("UPDATE torneio_jogos SET status = 'encerrado' WHERE id = 1");
    assertEqualsT([3, 1, 0], array_column($publico()['ranking'], 'pontos'), 'pontos oficiais incluem quem não acertou');
    $db->exec("UPDATE torneio_jogos SET placar_a = 2 WHERE id = 1");
    assertEqualsT([1, 1, 0], array_column($publico()['ranking'], 'pontos'), 'correção remove o acerto exato');
    assertEqualsT([1, 1, 3], array_column($publico()['ranking'], 'posicao'), 'empate compartilha posição');
    $db->exec("UPDATE torneio_jogos SET status = 'wo', wo = 1 WHERE id = 1");
    assertEqualsT([0, 0, 0], array_column($publico()['ranking'], 'pontos'), 'W.O. não pontua');
}

function test_bolao_mudanca_de_times_e_reabertura(): void {
    [$db, $confronto, $outroTime] = cenarioBolao();
    bolaoSalvarPalpite($db, 'ana@example.test', 'misto', $confronto + ['resultado' => 'empate']);
    $db->prepare('UPDATE torneio_jogos SET time_b_id = ? WHERE id = 1')->execute([$outroTime]);
    assertThrowsT(fn() => bolaoSalvarPalpite($db, 'ana@example.test', 'misto', $confronto + ['resultado' => 'a']), 'confronto antigo não salva');

    $db->prepare('UPDATE torneio_jogos SET time_b_id = ? WHERE id = 1')->execute([$confronto['time_b_id']]);
    $db->exec("UPDATE torneio_jogos SET status = 'encerrado', placar_a = 1, placar_b = 1 WHERE id = 1");
    $ranking = bolaoDadosPublicos($db, bolaoTorneio($db, 'misto'))['ranking'];
    assertEqualsT(0, $ranking[0]['pontos'], 'palpite invalidado não volta se os times originais retornarem');
    $db->exec("UPDATE torneio_jogos SET status = 'agendado' WHERE id = 1");
    assertThrowsT(fn() => bolaoSalvarPalpite($db, 'ana@example.test', 'misto', $confronto + ['resultado' => 'a']), 'reabrir a súmula não reabre os palpites');
}

function test_bolao_perfil_usa_vinculo_do_torneio_e_inclui_atleta_sem_gols(): void {
    [$db, $confronto] = cenarioBolao();
    $timeId = $confronto['time_a_id'];
    $db->prepare('INSERT INTO torneio_participantes (torneio_id, time_id) VALUES (1, ?)')->execute([$timeId]);
    $membro = primeiroMembroDoTime($db, $timeId);
    $stmt = $db->prepare('SELECT p.email FROM membros_time mt JOIN inscricoes i ON i.id = mt.inscricao_id JOIN pessoas p ON p.id = i.pessoa_id WHERE mt.id = ?');
    $stmt->execute([$membro]);
    $email = strtoupper($stmt->fetchColumn());

    $db->exec("UPDATE torneio_jogos SET status = 'encerrado', placar_a = 1, placar_b = 0 WHERE id = 1");
    $perfil = bolaoPerfilAtleta($db, 1, $email);
    assertEqualsT(0, $perfil['gols'], 'atleta sem gols mantém perfil');
    assertEqualsT(1, count($perfil['partidas']), 'lista partida encerrada do time');
    assertNullT(bolaoPerfilAtleta($db, 1, 'visitante@example.test'), 'visitante sem vínculo');

    $db->prepare("INSERT INTO torneio_eventos_gol (torneio_id, jogo_id, time_id, membro_id, tipo) VALUES (1, 1, ?, ?, 'normal')")
        ->execute([$timeId, $membro]);
    $perfil = bolaoPerfilAtleta($db, 1, $email);
    assertEqualsT(1, $perfil['gols'], 'conta gol atribuído');
    assertEqualsT(1, $perfil['partidas'][0]['gols'], 'mostra gol na partida');
}
