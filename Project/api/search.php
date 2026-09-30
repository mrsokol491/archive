<?php

declare(strict_types=1);

/**
 * API: Живой поиск по персонам (ФИО).
 * Контракт: {"ok": true, "data": {"results": [...]}}
 */

require_once __DIR__ . '/../../../src/autoload.php';

use App\Database;
use PDO;

header('Content-Type: application/json; charset=utf-8');

try {
    $query = $_GET['q'] ?? '';
    
    if (mb_strlen(trim($query)) < 2) {
        echo json_encode([
            'ok' => true,
            'data' => ['results' => []]
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
    
    $pdo = Database::getInstance();
    
    // Поиск по фамилии, имени или отчеству
    $searchTerm = '%' . trim($query) . '%';
    $stmt = $pdo->prepare('
        SELECT id, legacy_id, last_name, first_name, middle_name, birth_date, death_date, gender, main_photo
        FROM persons
        WHERE last_name LIKE :term 
           OR first_name LIKE :term 
           OR middle_name LIKE :term
        ORDER BY last_name, first_name
        LIMIT 50
    ');
    $stmt->execute([':term' => $searchTerm]);
    $results = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    echo json_encode([
        'ok' => true,
        'data' => ['results' => $results]
    ], JSON_UNESCAPED_UNICODE);
    
} catch (\Exception $e) {
    http_response_code(500);
    echo json_encode([
        'ok' => false,
        'error' => 'Internal server error',
        'error_code' => 'INTERNAL_ERROR'
    ], JSON_UNESCAPED_UNICODE);
}
