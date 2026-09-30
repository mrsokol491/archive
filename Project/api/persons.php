<?php

declare(strict_types=1);

/**
 * API: Получение списка персон.
 * Контракт: {"ok": true, "data": {"persons": [...], "total": N}}
 */

require_once __DIR__ . '/../../../src/autoload.php';

use App\Repository\PersonRepository;

header('Content-Type: application/json; charset=utf-8');

try {
    $repo = new PersonRepository();
    
    $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 100;
    $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;
    
    // Ограничиваем лимит для безопасности
    $limit = min(max($limit, 1), 500);
    $offset = max($offset, 0);
    
    $persons = $repo->findAll($offset, $limit);
    $total = $repo->count();
    
    echo json_encode([
        'ok' => true,
        'data' => [
            'persons' => $persons,
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
        ]
    ], JSON_UNESCAPED_UNICODE);
    
} catch (\Exception $e) {
    http_response_code(500);
    echo json_encode([
        'ok' => false,
        'error' => 'Internal server error',
        'error_code' => 'INTERNAL_ERROR'
    ], JSON_UNESCAPED_UNICODE);
}
