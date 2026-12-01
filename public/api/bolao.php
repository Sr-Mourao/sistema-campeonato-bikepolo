<?php
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/carteira/lib.php';
require_once __DIR__ . '/torneio/lib.php';
require_once __DIR__ . '/bolao/lib.php';

corsHeaders();
header('Cache-Control: private, no-store');
$db = getDb();
$db->exec('PRAGMA busy_timeout = 3000');
$categoria = $_GET['categoria'] ?? 'misto';

try {
    if (!is_string($categoria)) throw new BolaoErro('Categoria inválida.', 400);
    $method = $_SERVER['REQUEST_METHOD'];
    if ($method === 'GET') {
        $dados = torneioTx($db, function (PDO $db) use ($categoria) {
            $torneio = bolaoTorneio($db, $categoria);
            if (!$torneio || !$torneio['bolao_ativo']) return ['ativo' => false];

            $sessao = bolaoSessao($db);
            $email = $sessao['email'] ?? null;
            $torneioId = (int)$torneio['id'];
            $eu = null;
            if ($email !== null) {
                $participante = bolaoParticipante($db, $email);
                $stmt = $db->prepare("
                    SELECT pp.jogo_id, pp.resultado, pp.placar_a, pp.placar_b
                    FROM bolao_palpites pp JOIN torneio_jogos j ON j.id = pp.jogo_id
                    WHERE j.torneio_id = ? AND pp.participante_id = ? AND pp.valido = 1
                ");
                $stmt->execute([$torneioId, $participante['id'] ?? 0]);
                $eu = [
                    'apelido' => $participante['apelido'] ?? null,
                    'palpites' => $stmt->fetchAll(),
                    'atleta' => bolaoPerfilAtleta($db, $torneioId, $email),
                    'sessao_bolao' => $sessao['sessao_bolao'],
                ];
            }

            return ['ativo' => true, 'torneio' => [
                'id' => $torneioId, 'nome' => $torneio['nome'], 'categoria' => $torneio['categoria'],
                'finalizado' => $torneio['estado'] === 'FINALIZADO',
            ], 'eu' => $eu] + bolaoDadosPublicos($db, $torneio);
        });
        respond($dados);
    }

    if ($method !== 'POST') throw new BolaoErro('Método não suportado.', 405);
    carteiraValidarSameOrigin();
    $body = getBody();
    $acao = $body['acao'] ?? '';
    if ($acao === 'sair') {
        $token = $_COOKIE['bolao_session'] ?? '';
        $db->prepare("DELETE FROM bolao_acessos WHERE token_hash = ? AND tipo = 'sessao'")->execute([hash('sha256', $token)]);
        bolaoCookie('', time() - 3600);
        respond(['ok' => true]);
    }

    $torneio = bolaoTorneio($db, $categoria);
    if (!$torneio || !$torneio['bolao_ativo']) throw new BolaoErro('O bolão está fechado.', 409);

    if ($acao === 'solicitar') {
        $email = is_string($body['email'] ?? null) ? strtolower(trim($body['email'])) : '';
        if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) throw new BolaoErro('Informe um e-mail válido.', 422);
        require_once __DIR__ . '/email.php';
        bolaoSolicitarLink($db, $email, $_SERVER['REMOTE_ADDR'] ?? '');
        respond(['ok' => true]);
    }

    if ($acao === 'consumir') {
        $token = $body['token'] ?? null;
        if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D', $token)) throw new BolaoErro('Link inválido.', 400);
        bolaoConsumirLink($db, $token);
        respond(['ok' => true]);
    }

    $email = bolaoSessao($db)['email'] ?? null;
    if ($email === null) throw new BolaoErro('Entre para enviar seu palpite.', 401);

    if ($acao === 'apelido') {
        $apelido = is_string($body['apelido'] ?? null) ? trim($body['apelido']) : '';
        if (!preg_match('/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ._-]{1,29}$/uD', $apelido)) {
            throw new BolaoErro('Use de 2 a 30 caracteres, com letras, números, espaços, ponto, hífen ou sublinhado.', 422);
        }
        $stmt = $db->prepare('INSERT OR IGNORE INTO bolao_participantes (email, apelido) VALUES (?, ?)');
        $stmt->execute([$email, $apelido]);
        if (!bolaoParticipante($db, $email)) throw new BolaoErro('Esse apelido já está em uso.', 409);
        respond(['ok' => true]);
    }

    if ($acao === 'palpite') {
        bolaoSalvarPalpite($db, $email, $categoria, $body);
        respond(['ok' => true]);
    }

    throw new BolaoErro('Ação inválida.', 400);
} catch (BolaoErro $e) {
    respondError($e->getMessage(), $e->getCode());
} catch (DomainException $e) {
    respondError($e->getMessage(), 403);
} catch (Throwable $e) {
    error_log('[bolao] ' . $e->getMessage());
    respondError('Não foi possível carregar ou atualizar o bolão agora.', 503);
}
