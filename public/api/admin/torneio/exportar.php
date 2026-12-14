<?php
/** Exporta todas as partidas do torneio com gols, faltas e pausas (tabela de conferência e JSON). */
require_once __DIR__ . '/../middleware.php';
require_once __DIR__ . '/../../torneio/exportacao.php';
adminGuard();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') respondError('Método não permitido', 405);

$torneioId = (int)($_GET['torneio_id'] ?? 0);
if (!$torneioId) respondError('torneio_id é obrigatório');

try {
    $dados = exportarPartidas(getDb(), $torneioId);
} catch (\RuntimeException $e) {
    if ($e instanceof \PDOException) throw $e; // erro de banco: o middleware registra e responde 500
    respondError($e->getMessage(), 404);
}
respond($dados);
