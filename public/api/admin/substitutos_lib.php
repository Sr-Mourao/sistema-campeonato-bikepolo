<?php
/**
 * Pessoa substituta no time (desistência, lesão etc.). Raro, mas precisa ficar registrado:
 * a participação conta para os badges do Poloperator. A substituta entra como membro do time
 * (membros_time.substituto = 1) com inscrição própria; quem saiu continua no histórico com
 * membros_time.saiu_em preenchido (os lances antigos seguem apontando para ela).
 */

function adicionarSubstituto(PDO $db, int $timeId, string $nome, string $email = '', ?int $substituiInscricaoId = null, string $motivo = ''): array {
    $nome = trim(preg_replace('/\s+/', ' ', $nome));
    if ($nome === '') throw new InvalidArgumentException('Informe o nome da pessoa substituta.');
    if (mb_strlen($nome) > 120) throw new InvalidArgumentException('Nome muito longo (máx. 120 caracteres).');
    $motivo = mb_substr(trim($motivo), 0, 200);
    $email = mb_strtolower(trim($email));
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) throw new InvalidArgumentException('E-mail inválido.');

    $stmt = $db->prepare('SELECT id FROM times WHERE id = ?');
    $stmt->execute([$timeId]);
    if (!$stmt->fetch()) throw new RuntimeException('Time não encontrado.');

    if ($substituiInscricaoId !== null) {
        $stmt = $db->prepare('SELECT 1 FROM membros_time WHERE time_id = ? AND inscricao_id = ? AND saiu_em IS NULL');
        $stmt->execute([$timeId, $substituiInscricaoId]);
        if (!$stmt->fetch()) throw new InvalidArgumentException('A pessoa substituída não está neste time.');
    }

    $db->beginTransaction();
    try {
        $pessoaId = null;
        if ($email !== '') {
            $stmt = $db->prepare('SELECT id FROM pessoas WHERE email = ?');
            $stmt->execute([$email]);
            $pessoaId = $stmt->fetchColumn() ?: null;
            if ($pessoaId) {
                $stmt = $db->prepare("
                    SELECT 1 FROM membros_time mt JOIN inscricoes i ON i.id = mt.inscricao_id
                    WHERE mt.time_id = ? AND i.pessoa_id = ? AND i.status != 'cancelado' AND mt.saiu_em IS NULL
                ");
                $stmt->execute([$timeId, $pessoaId]);
                if ($stmt->fetch()) throw new InvalidArgumentException('Esta pessoa já está no time.');
            }
        }
        if (!$pessoaId) {
            // Sem e-mail: endereço interno único (o campo é obrigatório no cadastro)
            $emailFinal = $email !== '' ? $email : 'substituta-' . $timeId . '-' . bin2hex(random_bytes(4)) . '@sem-email.invalid';
            $db->prepare('INSERT INTO pessoas (nome, email) VALUES (?, ?)')->execute([$nome, $emailFinal]);
            $pessoaId = (int)$db->lastInsertId();
        }
        $db->prepare("INSERT INTO inscricoes (pessoa_id, status, tipo_participacao) VALUES (?, 'substituto', 'atleta')")->execute([$pessoaId]);
        $inscricaoId = (int)$db->lastInsertId();

        $agora = date('Y-m-d H:i:s');
        if ($substituiInscricaoId !== null) {
            $db->prepare('UPDATE membros_time SET saiu_em = ? WHERE time_id = ? AND inscricao_id = ?')->execute([$agora, $timeId, $substituiInscricaoId]);
        }
        $db->prepare('
            INSERT INTO membros_time (time_id, inscricao_id, substituto, substitui_inscricao_id, substituicao_motivo, substituicao_em)
            VALUES (?, ?, 1, ?, ?, ?)
        ')->execute([$timeId, $inscricaoId, $substituiInscricaoId, $motivo !== '' ? $motivo : null, $agora]);
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
    return ['pessoa_id' => (int)$pessoaId, 'inscricao_id' => $inscricaoId];
}
