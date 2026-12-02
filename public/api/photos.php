<?php
declare(strict_types=1);
require_once __DIR__ . '/../../src/bootstrap.php';

use App\Repository\PhotoRepository;

header('Content-Type: application/json; charset=utf-8');
try {
    $limit = min(max((int) ($_GET['limit'] ?? 200), 1), 500);
    $offset = max((int) ($_GET['offset'] ?? 0), 0);
    $repo = new PhotoRepository();
    echo json_encode(['ok' => true, 'data' => ['photos' => $repo->findAll($offset, $limit), 'total' => $repo->count()]], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
