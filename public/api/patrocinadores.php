<?php
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/patrocinadores/lib.php';

corsHeaders();
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') respondError('Método não suportado', 405);

$db = getDb();
if (isset($_GET['imagem'])) servirImagemPatrocinador($db, (int) $_GET['imagem']);

importarPatrocinadores($db);
respond(listarPatrocinadores($db));
