<?php
require_once __DIR__ . '/lib.php';
require_once __DIR__ . '/formato.php';
require_once __DIR__ . '/setup.php'; // sincronizarParticipantes()

/**
 * Circle method. O null existe apenas durante o cálculo do calendário e nunca é
 * persistido: não há partida, vitória, ponto ou estatística para a folga.
 *
 * @return array<int,array<int,array{time_a_id:int,time_b_id:int}>>
 */
function montarRoundRobin(array $timeIds): array {
    $ids = array_values(array_map('intval', $timeIds));
    if (count($ids) < 2 || count(array_unique($ids)) !== count($ids)) {
        throw new InvalidArgumentException('Round Robin requer times distintos.');
    }
    if (count($ids) % 2 === 1) $ids[] = null;
    $n = count($ids);
    $rodadas = [];
    for ($r = 0; $r < $n - 1; $r++) {
        $jogos = [];
        for ($i = 0; $i < $n / 2; $i++) {
            $a = $ids[$i]; $b = $ids[$n - 1 - $i];
            if ($a !== null && $b !== null) {
                // Alterna mando puramente visual sem alterar os pares.
                $jogos[] = $r % 2 === 0
                    ? ['time_a_id' => (int)$a, 'time_b_id' => (int)$b]
                    : ['time_a_id' => (int)$b, 'time_b_id' => (int)$a];
            }
        }
        $rodadas[] = $jogos;
        $fixo = array_shift($ids);
        $ultimo = array_pop($ids);
        array_unshift($ids, $fixo, $ultimo);
    }
    return $rodadas;
}

/**
 * Sequência oficial dos 28 jogos com 8 times (índices de seed 1..8), em 7 rodadas de 4
 * jogos em que cada time joga exatamente uma vez. Grupo virtual A = seeds 1–4,
 * B = seeds 5–8: rodadas 1–3 (jogos 1–12) são só dentro de cada grupo e rodadas 4–7
 * (jogos 13–28) são cruzadas. Assim, até o fim do jogo 12 dá para encerrar como
 * "2 grupos de 4" sem perder resultado. Ordem dentro das rodadas otimizada para o
 * descanso com 1 quadra: 2 a 5 jogos entre partidas, com um único caso de 1.
 */
const ROUND_ROBIN_8_GRUPOS_PRIMEIRO = [
    [1, 2], [3, 4], [5, 6], [7, 8],
    [1, 3], [2, 4], [5, 7], [6, 8],
    [2, 3], [1, 4], [6, 7], [5, 8],
    [3, 7], [2, 6], [4, 8], [1, 5],
    [2, 7], [3, 8], [1, 6], [4, 5],
    [2, 8], [1, 7], [3, 5], [4, 6],
    [1, 8], [2, 5], [4, 7], [3, 6],
];

/** @return array<int,array<int,array{time_a_id:int,time_b_id:int}>> 7 blocos de 4 jogos. */
function montarRoundRobin8GruposPrimeiro(array $timeIds): array {
    $ids = array_values(array_map('intval', $timeIds));
    if (count($ids) !== 8 || count(array_unique($ids)) !== 8) throw new InvalidArgumentException('A grade de 8 requer 8 times distintos.');
    $jogos = array_map(fn($p) => ['time_a_id' => $ids[$p[0] - 1], 'time_b_id' => $ids[$p[1] - 1]], ROUND_ROBIN_8_GRUPOS_PRIMEIRO);
    return array_chunk($jogos, 4);
}

function gerarPrimeiraFaseRoundRobin(PDO $db, int $torneioId, string $usuario): array {
    $torneio = getTorneio($db, $torneioId);
    if (!$torneio || !formatoEhRoundRobin($torneio)) throw new RuntimeException('Este torneio não usa o formato todos contra todos.');
    $esperados = formatoParticipantes($torneio);
    $participantes = getParticipantes($db, $torneioId);
    if (count($participantes) !== $esperados && torneioSemFases($db, $torneioId)) {
        // Torneio criado antes de os times existirem (ex.: importação do Poloperator depois):
        // nada foi gerado ainda, então os inscritos passam a ser os times atuais da categoria.
        sincronizarParticipantes($db, $torneioId, $usuario);
        $participantes = getParticipantes($db, $torneioId);
    }
    if (count($participantes) !== $esperados) {
        throw new RuntimeException("O todos contra todos deste formato requer exatamente $esperados times na categoria " . $torneio['categoria'] . ' (há ' . count($participantes) . '). Confira a lista em Admin → Times.');
    }
    $ids = array_map(fn($p) => (int)$p['time_id'], $participantes);
    $rodadas = count($ids) === 8 ? montarRoundRobin8GruposPrimeiro($ids) : montarRoundRobin($ids);

    return torneioTx($db, function (PDO $db) use ($torneioId, $usuario, $rodadas) {
        $existe = $db->prepare("SELECT 1 FROM torneio_fases WHERE torneio_id=? AND tipo='round_robin'");
        $existe->execute([$torneioId]);
        if ($existe->fetchColumn()) throw new RuntimeException('A Primeira Fase Round Robin já foi gerada.');
        $codigos = [];
        foreach ($rodadas as $ri => $jogos) {
            $rodada = $ri + 1;
            $db->prepare("INSERT INTO torneio_fases (torneio_id,tipo,rodada,rotulo,estado,conta_classificacao,gerada_em,confirmada_em,confirmada_por) VALUES (?,'round_robin',?,?,'confirmada',1,datetime('now'),datetime('now'),?)")
               ->execute([$torneioId, $rodada, "Todos contra todos — Rodada $rodada", $usuario]);
            $faseId = (int)$db->lastInsertId();
            $ins = $db->prepare("INSERT INTO torneio_jogos (torneio_id,fase_id,codigo,ordem,time_a_id,time_b_id,status) VALUES (?,?,?,?,?,?,'agendado')");
            foreach ($jogos as $ji => $jogo) {
                $codigo = 'RR' . $rodada . '.' . ($ji + 1);
                $ins->execute([$torneioId, $faseId, $codigo, $ji + 1, $jogo['time_a_id'], $jogo['time_b_id']]);
                $codigos[] = $codigo;
            }
            torneioSnapshot($db, $torneioId, $faseId, 'round_robin_gerado', ['rodada' => $rodada, 'jogos' => $jogos], $usuario);
        }
        $db->prepare("UPDATE torneios SET estado='PRIMEIRA_FASE', atualizado_em=datetime('now') WHERE id=?")->execute([$torneioId]);
        torneioAuditoria($db, $torneioId, $usuario, 'gerar_round_robin', 'torneio_fases', null, null, ['codigos' => $codigos], null);
        return ['codigos' => $codigos, 'rodadas' => count($rodadas)];
    });
}

function validarRoundRobinCompleto(PDO $db, int $torneioId): void {
    $torneio = getTorneio($db, $torneioId);
    if (!$torneio || !formatoEhRoundRobin($torneio)) throw new RuntimeException('Este torneio não usa o formato todos contra todos.');
    $rodadas = formatoRodadas($torneio);
    $jogosEsperados = formatoJogosRoundRobin($torneio);
    $stmt = $db->prepare("SELECT COUNT(DISTINCT f.id) fases, COUNT(j.id) jogos, SUM(CASE WHEN j.status NOT IN ('encerrado','wo','cancelado') THEN 1 ELSE 0 END) abertos FROM torneio_fases f LEFT JOIN torneio_jogos j ON j.fase_id=f.id WHERE f.torneio_id=? AND f.tipo='round_robin'");
    $stmt->execute([$torneioId]); $r = $stmt->fetch();
    if ((int)$r['fases'] !== $rodadas || (int)$r['jogos'] !== $jogosEsperados || (int)$r['abertos'] !== 0) {
        throw new RuntimeException("Encerre as $jogosEsperados partidas das $rodadas rodadas do todos contra todos antes de fechar a classificação.");
    }
}

/**
 * Encurta a 1ª fase: marca como 'cancelado' todo jogo do todos contra todos que ainda
 * não começou (agendado/atrasado/chamado). Nada é apagado — os jogos continuam na lista
 * como "Cancelado", não contam na classificação (só 'encerrado' conta) e a fase passa a
 * contar como completa, liberando "Fechar classificação". Recusa se houver jogo em andamento.
 *
 * @return array{cancelados: string[]}
 */
function cancelarJogosRestantesRoundRobin(PDO $db, int $torneioId, string $usuario): array {
    return torneioTx($db, function (PDO $db) use ($torneioId, $usuario) {
        $torneio = getTorneio($db, $torneioId);
        if (!$torneio || !formatoEhRoundRobin($torneio)) throw new RuntimeException('Este torneio não usa o formato todos contra todos.');
        if ($torneio['estado'] !== 'PRIMEIRA_FASE') throw new RuntimeException('Só é possível cancelar jogos durante a 1ª fase.');
        $stmt = $db->prepare("SELECT j.id, j.codigo, j.status FROM torneio_jogos j JOIN torneio_fases f ON f.id=j.fase_id WHERE j.torneio_id=? AND f.tipo='round_robin' ORDER BY f.rodada, j.ordem");
        $stmt->execute([$torneioId]);
        $jogos = $stmt->fetchAll();
        $emAndamento = array_filter($jogos, fn($j) => $j['status'] === 'em_andamento');
        if ($emAndamento) throw new RuntimeException('Encerre o jogo em andamento (' . implode(', ', array_column($emAndamento, 'codigo')) . ') antes de cancelar os restantes.');
        $alvo = array_values(array_filter($jogos, fn($j) => in_array($j['status'], ['agendado', 'atrasado', 'chamado'], true)));
        if (!$alvo) throw new RuntimeException('Não há jogos pendentes da 1ª fase para cancelar.');
        $upd = $db->prepare("UPDATE torneio_jogos SET status='cancelado', atualizado_em=datetime('now') WHERE id=?");
        foreach ($alvo as $j) $upd->execute([(int)$j['id']]);
        $codigos = array_column($alvo, 'codigo');
        torneioAuditoria($db, $torneioId, $usuario, 'cancelar_jogos_restantes', 'torneio_jogos', null,
            ['status' => array_column($alvo, 'status', 'codigo')], ['cancelados' => $codigos], '1ª fase encurtada: jogos não disputados cancelados.');
        return ['cancelados' => $codigos];
    });
}
