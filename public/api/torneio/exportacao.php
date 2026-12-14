<?php
/**
 * Exportação das partidas com todos os eventos (gols, faltas e pausas). Só leitura.
 *
 * Duas fontes, porque nenhuma tem tudo:
 * - Súmula (torneio_eventos_*): oficial para gols e faltas com atleta. Não guarda pausas,
 *   e quando a Mesa encerra o jogo os lances são gravados todos juntos no fim, então o
 *   `criado_em` deles não é a hora do lance.
 * - Mesa (streaming_kv 'state'): lances com relógio e hora reais, pausas e faltas sem
 *   atleta. O jogo em andamento fica em `events`; os encerrados, em `history`.
 *
 * Gols e faltas oficiais nunca são criados nem trocados pela Mesa: ela só completa o
 * relógio/hora do lance e acrescenta o que a súmula não guarda.
 */

require_once __DIR__ . '/../streaming/lib.php';

const EXPORTACAO_FORMATO = 'pior.partidas';
const EXPORTACAO_VERSAO = 1;
/** Folga entre o relógio do aparelho da Mesa e o do servidor. */
const EXPORTACAO_FOLGA_MS = 5 * 60 * 1000;

/** "2026-12-13 14:00:00" (UTC do SQLite) → "2026-12-13T14:00:00Z". Outros formatos passam como estão. */
function exportacaoIso(?string $data): ?string {
    if ($data === null || $data === '') return null;
    return preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $data) ? str_replace(' ', 'T', $data) . 'Z' : $data;
}

function exportacaoMsParaIso(mixed $ms): ?string {
    return is_numeric($ms) && $ms > 0 ? gmdate('Y-m-d\TH:i:s\Z', intdiv((int)$ms, 1000)) : null;
}

function exportacaoInt(mixed $v): ?int {
    return $v === null ? null : (int)$v;
}

/** Time (id do banco) de um lance da Mesa: pelo id "t_12" do lance ou, sem ele, pelo nome. */
function exportacaoTimeDoLance(array $lance, array $registro, array $jogo): ?int {
    $ids = [(int)$jogo['time_a_id'], (int)$jogo['time_b_id']];
    if (preg_match('/^t_(\d+)$/', (string)($lance['teamId'] ?? ''), $m) && in_array((int)$m[1], $ids, true)) {
        return (int)$m[1];
    }
    $nome = $registro[($lance['side'] ?? '') === 'b' ? 'b' : 'a'] ?? null;
    if ($nome === $jogo['time_a_nome']) return $ids[0];
    if ($nome === $jogo['time_b_nome']) return $ids[1];
    return null;
}

/**
 * Registro da Mesa para esta partida, ou null: ['a', 'b', 'events', 'ao_vivo', 'repetidos'].
 * No histórico não há id da partida; ela é reconhecida pelo código no rótulo ("Fase · RR1.1"),
 * pelos dois times e por ter sido encerrada depois do início do jogo (assim um teste ou um
 * torneio antigo com o mesmo código não entra).
 */
function exportacaoRegistroDaMesa(array $estado, array $jogo, ?string $torneioCriadoEm): ?array {
    $vinculo = $estado['tournament'] ?? null;
    if (is_array($vinculo)
        && (int)($vinculo['torneioId'] ?? 0) === (int)$jogo['torneio_id']
        && (int)($vinculo['jogoId'] ?? 0) === (int)$jogo['id']) {
        return [
            'a' => $estado['a']['name'] ?? null, 'b' => $estado['b']['name'] ?? null,
            'events' => $estado['events'] ?? [], 'ao_vivo' => true, 'repetidos' => 0,
        ];
    }

    $desde = strtotime(($jogo['horario_inicio_real'] ?: $torneioCriadoEm ?: '1970-01-01 00:00:00') . ' UTC');
    $desdeMs = ($desde ?: 0) * 1000 - EXPORTACAO_FOLGA_MS;
    $times = [$jogo['time_a_nome'], $jogo['time_b_nome']];
    sort($times);

    $achados = [];
    foreach ($estado['history'] ?? [] as $h) {
        if (!is_array($h) || (int)($h['at'] ?? 0) < $desdeMs) continue;
        $partes = explode('·', (string)($h['label'] ?? ''));
        if (trim(end($partes)) !== $jogo['codigo']) continue;
        $nomes = [$h['a'] ?? null, $h['b'] ?? null];
        sort($nomes);
        if ($nomes !== $times) continue;
        $achados[] = $h;
    }
    if (!$achados) return null;
    // Partida reaberta e encerrada de novo: vale o último encerramento.
    usort($achados, fn($x, $y) => (int)$y['at'] <=> (int)$x['at']);
    $h = $achados[0];
    return ['a' => $h['a'], 'b' => $h['b'], 'events' => $h['events'] ?? [], 'ao_vivo' => false, 'repetidos' => count($achados) - 1];
}

/** Lances da Mesa no formato da exportação, em ordem. Lance ainda sem confirmação (fxPending) não conta. */
function exportacaoLancesDaMesa(array $registro, array $jogo): array {
    $saida = [];
    foreach ($registro['events'] as $ev) {
        if (!is_array($ev) || !empty($ev['fxPending'])) continue;
        $tipo = match ($ev['type'] ?? '') {
            'goal' => 'gol',
            'foul' => 'falta',
            'pause' => ($ev['pauseKind'] ?? 'tech') === 'mech' ? 'pausa_mecanica' : 'pausa_tecnica',
            default => null,
        };
        $timeId = exportacaoTimeDoLance($ev, $registro, $jogo);
        if ($tipo === null || $timeId === null) continue;
        $membroId = isset($ev['membroId']) ? (int)$ev['membroId'] : null;
        $atleta = trim((string)($ev['player'] ?? ''));
        $ms = max(0, (int)($ev['gt'] ?? 0));
        $saida[] = [
            'id' => 'mesa-' . ($ev['id'] ?? count($saida)),
            'tipo' => $tipo,
            'detalhe' => $tipo === 'gol' ? (!empty($ev['own']) ? 'gol_contra' : ($membroId ? 'normal' : 'sem_autoria')) : null,
            'time_id' => $timeId,
            'atleta' => $atleta !== '' ? ['id' => $membroId, 'nome' => $atleta] : null,
            'minuto' => intdiv($ms, 60000) + 1,
            'tempo_jogo_s' => intdiv($ms, 1000),
            'relogio' => ($ev['clock'] ?? '') !== '' ? (string)$ev['clock'] : null,
            'ocorrido_em' => exportacaoMsParaIso($ev['at'] ?? null),
            'fonte' => 'mesa',
        ];
    }
    return $saida;
}

/** Junta súmula e Mesa. @return array{0: array, 1: string[]} eventos em ordem e avisos para conferência */
function exportacaoJuntarEventos(array $oficiais, array $daMesa, bool $encerrada): array {
    $par = [];   // índice do oficial => índice do lance da Mesa
    $livre = array_fill_keys(array_keys($daMesa), true);
    $membro = fn(array $ev) => $ev['detalhe'] === 'gol_contra' ? null : ($ev['atleta']['id'] ?? null);
    $regras = [
        // 1º o lance idêntico; depois o mesmo time (autoria corrigida na súmula).
        fn($o, $m) => $o['tipo'] === $m['tipo'] && $o['time_id'] === $m['time_id']
            && $o['detalhe'] === $m['detalhe'] && $membro($o) === $membro($m),
        fn($o, $m) => $o['tipo'] === $m['tipo'] && $o['time_id'] === $m['time_id'],
    ];
    foreach ($regras as $combina) {
        foreach ($oficiais as $i => $o) {
            if (isset($par[$i])) continue;
            foreach (array_keys($livre) as $k) {
                if (!$combina($o, $daMesa[$k])) continue;
                $par[$i] = $k;
                unset($livre[$k]);
                break;
            }
        }
    }

    $eventos = [];
    foreach ($oficiais as $i => $o) {
        if (isset($par[$i])) {
            $m = $daMesa[$par[$i]];
            foreach (['tempo_jogo_s', 'relogio'] as $campo) $o[$campo] = $m[$campo];
            $o['ocorrido_em'] = $m['ocorrido_em'] ?? $o['ocorrido_em'];
            $o['minuto'] ??= $m['minuto'];
            // A súmula não guarda quem fez o gol contra; a Mesa guarda.
            if ($o['detalhe'] === 'gol_contra' && $m['detalhe'] === 'gol_contra') $o['atleta'] ??= $m['atleta'];
            $o['fonte'] = 'sumula+mesa';
        }
        $eventos[] = $o;
    }

    $fora = ['gol' => 0, 'falta' => 0];
    foreach (array_keys($livre) as $k) {
        $m = $daMesa[$k];
        $soNaMesa = str_starts_with($m['tipo'], 'pausa_') || ($m['tipo'] === 'falta' && empty($m['atleta']['id']));
        if ($soNaMesa || !$encerrada) $eventos[] = $m;
        else $fora[$m['tipo']]++;
    }

    $avisos = [];
    if ($fora['gol']) $avisos[] = "{$fora['gol']} gol(s) da Mesa não estão na súmula e ficaram fora da lista.";
    if ($fora['falta']) $avisos[] = "{$fora['falta']} falta(s) da Mesa não estão na súmula e ficaram fora da lista.";

    // usort é estável: empates (ex.: lances gravados no mesmo segundo) mantêm a ordem de registro.
    usort($eventos, fn($x, $y) => strcmp((string)$x['ocorrido_em'], (string)$y['ocorrido_em']));
    return [$eventos, $avisos];
}

/** @return array<int, array[]> eventos oficiais não removidos, por jogo */
function exportacaoEventosOficiais(PDO $db, int $torneioId): array {
    $porJogo = [];
    foreach (['gol' => 'torneio_eventos_gol', 'falta' => 'torneio_eventos_falta'] as $tipo => $tabela) {
        $extras = $tipo === 'gol' ? 'ev.tipo AS detalhe, ev.minuto' : 'NULL AS detalhe, NULL AS minuto';
        $stmt = $db->prepare("
            SELECT ev.id, ev.jogo_id, ev.time_id, ev.membro_id, $extras, ev.criado_em AS quando, p.nome AS atleta
            FROM $tabela ev
            LEFT JOIN membros_time mt ON mt.id = ev.membro_id
            LEFT JOIN inscricoes i ON i.id = mt.inscricao_id
            LEFT JOIN pessoas p ON p.id = i.pessoa_id
            WHERE ev.torneio_id = ? AND ev.removido = 0
            ORDER BY ev.id
        ");
        $stmt->execute([$torneioId]);
        foreach ($stmt->fetchAll() as $ev) {
            $porJogo[(int)$ev['jogo_id']][] = [
                'id' => "$tipo-{$ev['id']}",
                'tipo' => $tipo,
                'detalhe' => $ev['detalhe'],
                'time_id' => (int)$ev['time_id'],
                'atleta' => $ev['membro_id'] !== null ? ['id' => (int)$ev['membro_id'], 'nome' => $ev['atleta']] : null,
                'minuto' => exportacaoInt($ev['minuto']),
                'tempo_jogo_s' => null,
                'relogio' => null,
                'ocorrido_em' => exportacaoIso($ev['quando']),
                'fonte' => 'sumula',
            ];
        }
    }
    return $porJogo;
}

function exportacaoTotais(array $eventos): array {
    $n = array_count_values(array_column($eventos, 'tipo'));
    return [
        'gols' => $n['gol'] ?? 0,
        'faltas' => $n['falta'] ?? 0,
        'pausas_tecnicas' => $n['pausa_tecnica'] ?? 0,
        'pausas_mecanicas' => $n['pausa_mecanica'] ?? 0,
    ];
}

/** Monta a exportação completa do torneio. Lança RuntimeException se ele não existir. */
function exportarPartidas(PDO $db, int $torneioId): array {
    $stmt = $db->prepare('SELECT id, nome, categoria, formato, estado, criado_em FROM torneios WHERE id = ?');
    $stmt->execute([$torneioId]);
    $torneio = $stmt->fetch();
    if (!$torneio) throw new RuntimeException('Torneio não encontrado.');

    $estado = json_decode(streamingLer($db, 'state') ?? '', true);
    if (!is_array($estado)) $estado = [];
    $oficiais = exportacaoEventosOficiais($db, $torneioId);

    $stmt = $db->prepare("
        SELECT j.*, f.tipo AS fase_tipo, f.rodada AS fase_rodada, f.rotulo AS fase_rotulo,
               ta.nome AS time_a_nome, tb.nome AS time_b_nome
        FROM torneio_jogos j
        JOIN torneio_fases f ON f.id = j.fase_id
        LEFT JOIN times ta ON ta.id = j.time_a_id
        LEFT JOIN times tb ON tb.id = j.time_b_id
        WHERE j.torneio_id = ? AND j.is_bye = 0
        ORDER BY f.id, j.ordem, j.id
    ");
    $stmt->execute([$torneioId]);

    $partidas = [];
    $todos = [];
    foreach ($stmt->fetchAll() as $j) {
        $encerrada = $j['status'] === 'encerrado';
        $temTimes = $j['time_a_id'] !== null && $j['time_b_id'] !== null;
        $registro = $temTimes ? exportacaoRegistroDaMesa($estado, $j, $torneio['criado_em']) : null;
        [$eventos, $avisos] = exportacaoJuntarEventos(
            $oficiais[(int)$j['id']] ?? [],
            $registro ? exportacaoLancesDaMesa($registro, $j) : [],
            $encerrada
        );
        if ($registro && $registro['repetidos'] > 0) {
            $avisos[] = 'A Mesa encerrou esta partida mais de uma vez; foi usado o último registro.';
        }
        if ($encerrada) {
            $gols = ['a' => 0, 'b' => 0];
            foreach ($eventos as $ev) {
                if ($ev['tipo'] === 'gol') $gols[$ev['time_id'] === (int)$j['time_a_id'] ? 'a' : 'b']++;
            }
            if ($gols['a'] !== (int)$j['placar_a'] || $gols['b'] !== (int)$j['placar_b']) {
                $avisos[] = "O placar é {$j['placar_a']} × {$j['placar_b']}, mas os gols registrados somam {$gols['a']} × {$gols['b']}.";
            }
        }

        $nomes = [(int)$j['time_a_id'] => $j['time_a_nome'], (int)$j['time_b_id'] => $j['time_b_nome']];
        $eventos = array_map(fn($ev) => [
            'id' => $ev['id'], 'tipo' => $ev['tipo'], 'detalhe' => $ev['detalhe'],
            'time' => ['id' => $ev['time_id'], 'nome' => $nomes[$ev['time_id']] ?? null],
            'atleta' => $ev['atleta'],
            'minuto' => $ev['minuto'], 'tempo_jogo_s' => $ev['tempo_jogo_s'], 'relogio' => $ev['relogio'],
            'ocorrido_em' => $ev['ocorrido_em'], 'fonte' => $ev['fonte'],
        ], $eventos);
        array_push($todos, ...$eventos);

        $time = fn(string $l) => $j["time_{$l}_id"] !== null ? ['id' => (int)$j["time_{$l}_id"], 'nome' => $j["time_{$l}_nome"]] : null;
        $partidas[] = [
            'id' => (int)$j['id'],
            'codigo' => $j['codigo'],
            'fase' => ['tipo' => $j['fase_tipo'], 'rodada' => exportacaoInt($j['fase_rodada']), 'rotulo' => $j['fase_rotulo']],
            'chave' => $j['bracket'],
            'status' => $j['status'],
            'time_a' => $time('a'),
            'time_b' => $time('b'),
            'placar' => ['a' => exportacaoInt($j['placar_a']), 'b' => exportacaoInt($j['placar_b'])],
            'vencedor_time_id' => exportacaoInt($j['vencedor_time_id']),
            'prorrogacao' => (bool)$j['overtime'],
            'wo' => (bool)$j['wo'] || $j['status'] === 'wo',
            'previsto_em' => exportacaoIso($j['horario_previsto']),
            'inicio_em' => exportacaoIso($j['horario_inicio_real']),
            'fim_em' => exportacaoIso($j['horario_fim_real']),
            'observacoes' => $j['observacoes'],
            // false = a Mesa não tem esta partida: pausas e relógio dos lances são desconhecidos, não zero.
            'tem_registro_da_mesa' => $registro !== null,
            'totais' => exportacaoTotais($eventos),
            'eventos' => $eventos,
            'avisos' => $avisos,
        ];
    }

    return [
        'formato' => EXPORTACAO_FORMATO,
        'versao' => EXPORTACAO_VERSAO,
        'gerado_em' => gmdate('Y-m-d\TH:i:s\Z'),
        'torneio' => [
            'id' => (int)$torneio['id'], 'nome' => $torneio['nome'], 'categoria' => $torneio['categoria'],
            'formato' => $torneio['formato'], 'estado' => $torneio['estado'],
        ],
        'totais' => [
            'partidas' => count($partidas),
            'encerradas' => count(array_filter($partidas, fn($p) => $p['status'] === 'encerrado')),
        ] + exportacaoTotais($todos),
        'partidas' => $partidas,
    ];
}
