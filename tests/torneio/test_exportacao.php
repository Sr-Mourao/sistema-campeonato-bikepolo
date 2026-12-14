<?php
// Exportação das partidas: súmula (oficial) + lances da Mesa (pausas, relógio, faltas sem atleta).

function prepararExportacao(PDO $db): array {
    [$torneioId, $jogoId, $timeA, $timeB] = prepararJogoDeTeste($db);
    $nome = $db->prepare('SELECT nome FROM times WHERE id = ?');
    $nomes = [];
    foreach ([$timeA, $timeB] as $id) { $nome->execute([$id]); $nomes[] = $nome->fetchColumn(); }
    return [$torneioId, $jogoId, $timeA, $timeB, $nomes[0], $nomes[1]];
}

function lanceMesa(string $id, string $type, string $side, int $timeId, int $gt, int $at, array $extra = []): array {
    return array_merge(['id' => $id, 'type' => $type, 'side' => $side, 'teamId' => "t_$timeId", 'pid' => null, 'player' => '',
            'clock' => '09:00', 'gt' => $gt, 'at' => $at], $extra);
}

function gravarMesa(PDO $db, array $estado): void {
    streamingGravar($db, 'state', 1, json_encode($estado), 1);
}

function test_exportacao_junta_sumula_e_historico_da_mesa(): void {
    $db = testDb();
    [$torneioId, $jogoId, $timeA, $timeB, $nomeA, $nomeB] = prepararExportacao($db);
    $membroA = primeiroMembroDoTime($db, $timeA);
    $membroB = primeiroMembroDoTime($db, $timeB);

    atualizarPartida($db, $torneioId, $jogoId, ['status' => 'em_andamento'], 'mesa');
    registrarGol($db, $torneioId, $jogoId, $timeA, $membroA, 'normal', 2, 'mesa');
    registrarGol($db, $torneioId, $jogoId, $timeB, null, 'gol_contra', 4, 'mesa');
    registrarFalta($db, $torneioId, $jogoId, $timeB, $membroB, 'mesa');
    atualizarPartida($db, $torneioId, $jogoId, ['status' => 'encerrado', 'placar_a' => 1, 'placar_b' => 1], 'mesa');

    $t = time() * 1000;
    // Lados invertidos na Mesa (B à esquerda): o time sai do id do lance, não do lado.
    gravarMesa($db, ['history' => [[
        'label' => 'R1 · J1', 'a' => $nomeB, 'b' => $nomeA, 'sa' => 1, 'sb' => 1, 'at' => $t + 9000,
        'events' => [
            lanceMesa('g1', 'goal', 'b', $timeA, 90000, $t + 1000, ['membroId' => $membroA, 'player' => 'Atleta 1.1', 'clock' => '10:30']),
            lanceMesa('p1', 'pause', 'a', $timeB, 120000, $t + 2000, ['pauseKind' => 'tech']),
            lanceMesa('f0', 'foul', 'b', $timeA, 150000, $t + 3000),
            lanceMesa('g2', 'goal', 'a', $timeB, 200000, $t + 4000, ['own' => true, 'player' => 'Atleta 1.2']),
            lanceMesa('f1', 'foul', 'a', $timeB, 210000, $t + 5000, ['membroId' => $membroB, 'player' => 'Atleta 2.1']),
            lanceMesa('p2', 'pause', 'b', $timeA, 220000, $t + 6000, ['pauseKind' => 'mech']),
            lanceMesa('x', 'goal', 'a', $timeB, 230000, $t + 7000, ['fxPending' => true]),
        ],
    ]]]);

    $r = exportarPartidas($db, $torneioId);
    $p = $r['partidas'][0];
    assertTrue($p['tem_registro_da_mesa'], 'A partida deve ser achada no histórico da Mesa');
    assertEqualsT(['gol', 'pausa_tecnica', 'falta', 'gol', 'falta', 'pausa_mecanica'], array_column($p['eventos'], 'tipo'), 'Eventos na ordem em que aconteceram, sem repetir');
    assertEqualsT(['gols' => 2, 'faltas' => 2, 'pausas_tecnicas' => 1, 'pausas_mecanicas' => 1], $p['totais'], 'Totais da partida');
    assertEqualsT([], $p['avisos'], 'Placar e gols batem: sem avisos');

    [$gol, $pausa, $faltaSemAtleta, $contra] = $p['eventos'];
    assertEqualsT('10:30', $gol['relogio'], 'Relógio do gol vem da Mesa');
    assertEqualsT(90, $gol['tempo_jogo_s'], 'Tempo de jogo em segundos');
    assertEqualsT('sumula+mesa', $gol['fonte'], 'Gol confirmado nas duas fontes');
    assertEqualsT($timeB, $pausa['time']['id'], 'Pausa fica com o time que pediu, mesmo com lados invertidos');
    assertEqualsT('mesa', $faltaSemAtleta['fonte'], 'Falta sem atleta só existe na Mesa');
    assertNullT($faltaSemAtleta['atleta'], 'Falta sem atleta');
    assertEqualsT('gol_contra', $contra['detalhe'], 'Gol contra');
    assertEqualsT('Atleta 1.2', $contra['atleta']['nome'], 'Autor do gol contra vem da Mesa');
}

function test_exportacao_sem_registro_da_mesa_e_evento_removido(): void {
    $db = testDb();
    [$torneioId, $jogoId, $timeA] = prepararExportacao($db);
    $membroA = primeiroMembroDoTime($db, $timeA);
    registrarGol($db, $torneioId, $jogoId, $timeA, $membroA, 'normal', 5, 'mesa');
    $errado = registrarGol($db, $torneioId, $jogoId, $timeA, $membroA, 'normal', 6, 'mesa');
    removerEvento($db, $torneioId, 'gol', $errado['evento_id'], 'mesa');
    atualizarPartida($db, $torneioId, $jogoId, ['status' => 'encerrado', 'placar_a' => 3, 'placar_b' => 0], 'mesa');

    $p = exportarPartidas($db, $torneioId)['partidas'][0];
    assertFalse($p['tem_registro_da_mesa'], 'Sem estado da Mesa');
    assertEqualsT(1, count($p['eventos']), 'Gol removido não é exportado');
    assertEqualsT(5, $p['eventos'][0]['minuto'], 'Minuto da súmula preservado');
    assertEqualsT(1, count($p['avisos']), 'Placar 3 × 0 com 1 gol registrado gera aviso');
}

function test_exportacao_ignora_historico_de_outro_jogo(): void {
    $db = testDb();
    [$torneioId, $jogoId, $timeA, , $nomeA, $nomeB] = prepararExportacao($db);
    atualizarPartida($db, $torneioId, $jogoId, ['status' => 'em_andamento'], 'mesa');
    atualizarPartida($db, $torneioId, $jogoId, ['status' => 'encerrado', 'placar_a' => 0, 'placar_b' => 0], 'mesa');
    $t = time() * 1000;
    $pausa = [lanceMesa('p', 'pause', 'a', $timeA, 0, $t, ['pauseKind' => 'tech'])];
    $item = ['label' => 'R1 · J1', 'a' => $nomeA, 'b' => $nomeB, 'at' => $t, 'events' => $pausa];
    gravarMesa($db, ['history' => [
        ['label' => 'R1 · J11'] + $item,          // outro código
        ['b' => 'Outro time'] + $item,            // outro adversário
        ['at' => $t - 86400000] + $item,          // teste do dia anterior
    ]]);
    $p = exportarPartidas($db, $torneioId)['partidas'][0];
    assertFalse($p['tem_registro_da_mesa'], 'Nenhum dos registros é desta partida');
    assertEqualsT([], $p['eventos'], 'Sem eventos de outros jogos');
}

function test_exportacao_gol_da_mesa_fora_da_sumula_vira_aviso_so_depois_de_encerrar(): void {
    $db = testDb();
    [$torneioId, $jogoId, $timeA, , $nomeA, $nomeB] = prepararExportacao($db);
    atualizarPartida($db, $torneioId, $jogoId, ['status' => 'em_andamento'], 'mesa');
    $gol = [lanceMesa('g', 'goal', 'a', $timeA, 1000, time() * 1000)];
    gravarMesa($db, [
        'tournament' => ['torneioId' => $torneioId, 'jogoId' => $jogoId],
        'a' => ['name' => $nomeA], 'b' => ['name' => $nomeB], 'events' => $gol,
    ]);

    $aoVivo = exportarPartidas($db, $torneioId)['partidas'][0];
    assertEqualsT(1, $aoVivo['totais']['gols'], 'Jogo em andamento mostra o gol que ainda está só na Mesa');
    assertEqualsT('mesa', $aoVivo['eventos'][0]['fonte'], 'E indica que ele vem da Mesa');

    atualizarPartida($db, $torneioId, $jogoId, ['status' => 'encerrado', 'placar_a' => 0, 'placar_b' => 0], 'mesa');
    $fim = exportarPartidas($db, $torneioId)['partidas'][0];
    assertEqualsT(0, $fim['totais']['gols'], 'Encerrada: a súmula é a fonte oficial dos gols');
    assertEqualsT(1, count($fim['avisos']), 'E a diferença aparece como aviso');
}

function test_exportacao_torneio_inexistente(): void {
    assertThrowsT(fn() => exportarPartidas(testDb(), 999), 'Torneio inexistente deve falhar');
}

/** Conteúdo completo do banco, para provar que nada mudou. */
function copiaDoBanco(PDO $db): string {
    $tudo = [];
    foreach ($db->query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN) as $t) {
        $tudo[$t] = $db->query("SELECT * FROM \"$t\"")->fetchAll();
    }
    return serialize($tudo);
}

function test_exportacao_nao_altera_nenhum_dado(): void {
    $db = testDb();
    [$torneioId, $jogoId, $timeA, , $nomeA, $nomeB] = prepararExportacao($db);
    registrarGol($db, $torneioId, $jogoId, $timeA, primeiroMembroDoTime($db, $timeA), 'normal', 5, 'mesa');
    atualizarPartida($db, $torneioId, $jogoId, ['status' => 'encerrado', 'placar_a' => 1, 'placar_b' => 0], 'mesa');
    $t = time() * 1000;
    gravarMesa($db, ['history' => [['label' => 'R1 · J1', 'a' => $nomeA, 'b' => $nomeB, 'at' => $t,
        'events' => [lanceMesa('p', 'pause', 'a', $timeA, 0, $t, ['pauseKind' => 'tech'])]]]]);

    $antes = copiaDoBanco($db);
    $db->exec('PRAGMA query_only = ON'); // qualquer gravação vira erro
    $r = exportarPartidas($db, $torneioId);
    assertEqualsT(1, $r['totais']['pausas_tecnicas'], 'A exportação funciona com o banco só para leitura');
    assertTrue($antes === copiaDoBanco($db), 'Todas as tabelas devem continuar idênticas depois de exportar');
}
