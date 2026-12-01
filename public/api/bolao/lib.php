<?php

final class BolaoErro extends RuntimeException {}

function bolaoEscrever(PDO $db, callable $acao): mixed {
    // Reserva a escrita antes de ler o estado que a súmula também pode alterar.
    $db->exec('BEGIN IMMEDIATE');
    try {
        $resultado = $acao();
        $db->exec('COMMIT');
        return $resultado;
    } catch (Throwable $e) {
        $db->exec('ROLLBACK');
        throw $e;
    }
}

function bolaoTorneio(PDO $db, string $categoria): ?array {
    $stmt = $db->prepare('SELECT id, nome, categoria, estado, bolao_ativo FROM torneios WHERE categoria = ? AND sandbox = 0 ORDER BY id DESC LIMIT 1');
    $stmt->execute([$categoria]);
    return $stmt->fetch() ?: null;
}

function bolaoSessao(PDO $db): ?array {
    $token = carteiraSessaoTokenDaRequisicao();
    if ($token !== '') {
        $stmt = $db->prepare("SELECT email FROM sessions WHERE token = ? AND expires_at > datetime('now')");
        $stmt->execute([$token]);
        $email = $stmt->fetchColumn();
        if ($email !== false) return ['email' => strtolower(trim($email)), 'sessao_bolao' => false];
    }

    $token = $_COOKIE['bolao_session'] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)) return null;
    $stmt = $db->prepare("SELECT email FROM bolao_acessos WHERE token_hash = ? AND tipo = 'sessao' AND expira_em > datetime('now')");
    $stmt->execute([hash('sha256', $token)]);
    $email = $stmt->fetchColumn();
    return $email === false ? null : ['email' => $email, 'sessao_bolao' => true];
}

function bolaoSolicitarLink(PDO $db, string $email, string $ip): void {
    $token = bin2hex(random_bytes(32));
    $hash = hash('sha256', $token);
    $limiteIp = hash('sha256', $ip);

    bolaoEscrever($db, function () use ($db, $email, $hash, $limiteIp) {
        $db->exec("DELETE FROM bolao_acessos WHERE expira_em <= datetime('now')");
        $contar = $db->prepare("SELECT COUNT(*) FROM bolao_acessos WHERE email = ? AND tipo = ? AND criado_em > datetime('now', '-15 minutes')");
        $contar->execute([$email, 'link']);
        if ((int)$contar->fetchColumn() >= 3) throw new BolaoErro('Aguarde alguns minutos para pedir outro link.', 429);
        $contar->execute([$limiteIp, 'limite']);
        if ((int)$contar->fetchColumn() >= 15) throw new BolaoErro('Aguarde alguns minutos para pedir outro link.', 429);

        $stmt = $db->prepare("INSERT INTO bolao_acessos (token_hash, email, tipo, expira_em) VALUES (?, ?, ?, datetime('now', '+15 minutes'))");
        $stmt->execute([$hash, $email, 'link']);
        $stmt->execute([bin2hex(random_bytes(32)), $limiteIp, 'limite']);
    });

    if (!sendBolaoMagicLinkEmail($email, $token)) {
        $db->prepare("DELETE FROM bolao_acessos WHERE token_hash = ? AND tipo = 'link'")->execute([$hash]);
        error_log('[bolao] envio_link_falhou remetente=notifications@bikepolo.com.br http_api=503');
        throw new BolaoErro('Não foi possível enviar o link agora.', 503);
    }
}

function bolaoConsumirLink(PDO $db, string $token): void {
    $sessao = bin2hex(random_bytes(32));
    $hash = hash('sha256', $token);
    $expira = time() + 30 * 86400;
    bolaoEscrever($db, function () use ($db, $hash, $sessao, $expira) {
        $stmt = $db->prepare("SELECT email FROM bolao_acessos WHERE token_hash = ? AND tipo = 'link' AND expira_em > datetime('now')");
        $stmt->execute([$hash]);
        $email = $stmt->fetchColumn();
        if ($email === false) throw new BolaoErro('Link inválido ou expirado. Peça um novo link.', 400);

        // O registro de envio continua contando no limite até expirar.
        $db->prepare("UPDATE bolao_acessos SET token_hash = ? WHERE token_hash = ?")->execute([bin2hex(random_bytes(32)), $hash]);
        $db->prepare("INSERT INTO bolao_acessos (token_hash, email, tipo, expira_em) VALUES (?, ?, 'sessao', ?)")
            ->execute([hash('sha256', $sessao), $email, gmdate('Y-m-d H:i:s', $expira)]);
    });
    bolaoCookie($sessao, $expira);
}

function bolaoCookie(string $token, int $expira): void {
    setcookie('bolao_session', $token, [
        'expires' => $expira,
        'path' => '/api/bolao.php',
        'secure' => carteiraCookieSeguro(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function bolaoParticipante(PDO $db, string $email): ?array {
    $stmt = $db->prepare('SELECT id, apelido FROM bolao_participantes WHERE email = ?');
    $stmt->execute([$email]);
    return $stmt->fetch() ?: null;
}

function bolaoJogos(PDO $db, int $torneioId): array {
    $stmt = $db->prepare("
        SELECT j.id, j.codigo, j.time_a_id, j.time_b_id, j.placar_a, j.placar_b, j.status, j.wo,
               j.horario_inicio_real, f.tipo AS fase_tipo, f.rotulo AS fase,
               ta.nome AS time_a, tb.nome AS time_b, bi.jogo_id IS NOT NULL AS ja_iniciado
        FROM torneio_jogos j
        JOIN torneio_fases f ON f.id = j.fase_id
        JOIN times ta ON ta.id = j.time_a_id
        JOIN times tb ON tb.id = j.time_b_id
        LEFT JOIN bolao_jogos_iniciados bi ON bi.jogo_id = j.id
        WHERE j.torneio_id = ? AND j.is_bye = 0
        ORDER BY f.id, j.ordem, j.id
    ");
    $stmt->execute([$torneioId]);
    return array_column($stmt->fetchAll(), null, 'id');
}

function bolaoAberto(array $jogo, array $torneio): bool {
    return $torneio['estado'] !== 'FINALIZADO'
        && !$jogo['wo'] && !$jogo['ja_iniciado'] && $jogo['horario_inicio_real'] === null
        && in_array($jogo['status'], ['agendado', 'atrasado', 'chamado'], true);
}

function bolaoEmpatePermitido(array $jogo): bool {
    // Mesma regra aplicada ao encerrar a partida pela súmula.
    return !in_array($jogo['fase_tipo'], ['repescagem', 'double'], true);
}

function bolaoResultado(int $a, int $b): string {
    return $a === $b ? 'empate' : ($a > $b ? 'a' : 'b');
}

function bolaoSalvarPalpite(PDO $db, string $email, string $categoria, array $body): void {
    $jogoId = filter_var($body['jogo_id'] ?? null, FILTER_VALIDATE_INT);
    $timeA = filter_var($body['time_a_id'] ?? null, FILTER_VALIDATE_INT);
    $timeB = filter_var($body['time_b_id'] ?? null, FILTER_VALIDATE_INT);
    $placarA = $body['placar_a'] ?? null;
    $placarB = $body['placar_b'] ?? null;
    $resultado = $body['resultado'] ?? null;

    if ($placarA !== null || $placarB !== null) {
        if (!is_int($placarA) || !is_int($placarB) || min($placarA, $placarB) < 0) {
            throw new BolaoErro('Informe os dois placares com números inteiros a partir de zero.', 422);
        }
        $resultado = bolaoResultado($placarA, $placarB);
    }
    if (!in_array($resultado, ['a', 'b', 'empate'], true)) throw new BolaoErro('Escolha um resultado.', 422);

    bolaoEscrever($db, function () use ($db, $email, $categoria, $jogoId, $timeA, $timeB, $resultado, $placarA, $placarB) {
        $torneio = bolaoTorneio($db, $categoria);
        if (!$torneio || !$torneio['bolao_ativo']) throw new BolaoErro('O bolão está fechado.', 409);
        $jogo = bolaoJogos($db, (int)$torneio['id'])[$jogoId] ?? null;
        if (!$jogo || (int)$jogo['time_a_id'] !== $timeA || (int)$jogo['time_b_id'] !== $timeB) {
            throw new BolaoErro('O confronto mudou. Confira os times antes de palpitar.', 409);
        }
        if (!bolaoAberto($jogo, $torneio)) throw new BolaoErro('Este jogo já fechou para palpites.', 409);
        if ($resultado === 'empate' && !bolaoEmpatePermitido($jogo)) throw new BolaoErro('Esta fase não permite empate.', 422);

        $participante = bolaoParticipante($db, $email);
        if (!$participante) throw new BolaoErro('Escolha seu apelido antes de palpitar.', 409);
        $stmt = $db->prepare("
            INSERT INTO bolao_palpites (jogo_id, participante_id, time_a_id, time_b_id, resultado, placar_a, placar_b)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(jogo_id, participante_id) DO UPDATE SET time_a_id = excluded.time_a_id,
                time_b_id = excluded.time_b_id, resultado = excluded.resultado,
                placar_a = excluded.placar_a, placar_b = excluded.placar_b, valido = 1
        ");
        $stmt->execute([$jogoId, $participante['id'], $timeA, $timeB, $resultado, $placarA, $placarB]);
    });
}

function bolaoAcerto(array $jogo, array $palpite): int {
    if ($jogo['wo'] || !$palpite['valido'] || $palpite['time_a_id'] !== $jogo['time_a_id']
        || $palpite['time_b_id'] !== $jogo['time_b_id']) return 0;
    if ($jogo['status'] === 'encerrado' && ($jogo['placar_a'] === null || $jogo['placar_b'] === null)) return 0;

    $a = (int)$jogo['placar_a'];
    $b = (int)$jogo['placar_b'];
    if ($palpite['placar_a'] === $a && $palpite['placar_b'] === $b) return 3;
    return $palpite['resultado'] === bolaoResultado($a, $b) ? 1 : 0;
}

function bolaoDadosPublicos(PDO $db, array $torneio): array {
    $jogos = bolaoJogos($db, (int)$torneio['id']);
    $stmt = $db->prepare("
        SELECT pp.*, p.apelido
        FROM bolao_palpites pp
        JOIN bolao_participantes p ON p.id = pp.participante_id
        JOIN torneio_jogos j ON j.id = pp.jogo_id
        WHERE j.torneio_id = ?
        ORDER BY p.apelido COLLATE NOCASE, p.id
    ");
    $stmt->execute([$torneio['id']]);

    $ranking = $acertos = [];
    foreach ($stmt->fetchAll() as $palpite) {
        $id = $palpite['participante_id'];
        $ranking[$id] ??= ['apelido' => $palpite['apelido'], 'pontos' => 0, 'exatos' => 0];
        $jogo = $jogos[$palpite['jogo_id']] ?? null;
        if (!$jogo) continue;

        if ($jogo['status'] === 'encerrado') {
            $pontos = bolaoAcerto($jogo, $palpite);
            $ranking[$id]['pontos'] += $pontos;
            $ranking[$id]['exatos'] += (int)($pontos === 3);
        } elseif ($jogo['status'] === 'em_andamento') {
            $pontos = bolaoAcerto($jogo, $palpite);
            if ($pontos) $acertos[$jogo['id']][$pontos][] = $palpite['apelido'];
        }
    }

    usort($ranking, static fn($a, $b) => $b['pontos'] <=> $a['pontos'] ?: $b['exatos'] <=> $a['exatos'] ?: strcasecmp($a['apelido'], $b['apelido']));
    $anterior = null;
    $posicao = 0;
    foreach ($ranking as $indice => &$linha) {
        $criterios = [$linha['pontos'], $linha['exatos']];
        if ($criterios !== $anterior) $posicao = $indice + 1;
        $linha['posicao'] = $posicao;
        $anterior = $criterios;
    }
    unset($linha);

    $proximos = $aoVivo = [];
    foreach ($jogos as $jogo) {
        $publico = array_intersect_key($jogo, array_flip(['id', 'codigo', 'time_a_id', 'time_b_id', 'time_a', 'time_b', 'fase']));
        if (bolaoAberto($jogo, $torneio)) {
            $proximos[] = $publico + ['permite_empate' => bolaoEmpatePermitido($jogo)];
        } elseif ($jogo['status'] === 'em_andamento' && !$jogo['wo']) {
            $certos = $acertos[$jogo['id']] ?? [];
            $aoVivo[] = $publico + [
                'placar_a' => (int)$jogo['placar_a'], 'placar_b' => (int)$jogo['placar_b'],
                'resultado' => $certos[1] ?? [], 'exato' => $certos[3] ?? [],
            ];
        }
    }

    return ['proximos' => $proximos, 'ao_vivo' => $aoVivo, 'ranking' => $ranking];
}

function bolaoPerfilAtleta(PDO $db, int $torneioId, string $email): ?array {
    $stmt = $db->prepare("
        SELECT DISTINCT mt.id AS membro_id, t.id AS time_id, t.nome AS equipe
        FROM pessoas p
        JOIN inscricoes i ON i.pessoa_id = p.id AND i.status != 'cancelado' AND i.tipo_participacao = 'atleta'
        JOIN membros_time mt ON mt.inscricao_id = i.id
        JOIN torneio_participantes tp ON tp.time_id = mt.time_id AND tp.ativo = 1
        JOIN times t ON t.id = mt.time_id
        WHERE p.email = ? COLLATE NOCASE AND tp.torneio_id = ?
        ORDER BY t.nome, t.id
    ");
    $stmt->execute([$email, $torneioId]);
    $membros = $stmt->fetchAll();
    if (!$membros) return null;

    $equipes = array_column($membros, 'equipe', 'time_id');
    $ids = array_column($membros, 'membro_id');
    $marcadores = implode(',', array_fill(0, count($ids), '?'));
    $stmt = $db->prepare("
        SELECT jogo_id, COUNT(*) FROM torneio_eventos_gol
        WHERE torneio_id = ? AND removido = 0 AND tipo = 'normal' AND membro_id IN ($marcadores)
        GROUP BY jogo_id
    ");
    $stmt->execute([$torneioId, ...$ids]);
    $golsPorJogo = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);

    $partidas = [];
    foreach (bolaoJogos($db, $torneioId) as $jogo) {
        if ($jogo['status'] !== 'encerrado' || $jogo['wo']) continue;
        if (!isset($equipes[$jogo['time_a_id']]) && !isset($equipes[$jogo['time_b_id']])) continue;
        $partidas[] = array_intersect_key($jogo, array_flip(['id', 'time_a', 'time_b', 'placar_a', 'placar_b']))
            + ['gols' => (int)($golsPorJogo[$jogo['id']] ?? 0)];
    }

    return ['equipes' => array_values($equipes), 'gols' => array_sum($golsPorJogo), 'partidas' => $partidas];
}
