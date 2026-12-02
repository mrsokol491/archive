<?php
declare(strict_types=1);
require_once __DIR__ . '/../../src/bootstrap.php';

use App\Repository\PersonRepository;

header('Content-Type: application/json; charset=utf-8');

try {
    $q = trim((string) ($_GET['q'] ?? ''));
    $results = mb_strlen($q) < 2 ? [] : (new PersonRepository())->search($q);
    echo json_encode(['ok' => true, 'data' => ['results' => $results]], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
