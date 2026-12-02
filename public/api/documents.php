<?php
declare(strict_types=1);
require_once __DIR__ . '/../../src/bootstrap.php';

use App\Repository\DocumentRepository;

header('Content-Type: application/json; charset=utf-8');
try {
    $file = basename((string) ($_GET['file'] ?? ''));
    if ($file === '') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'file required', 'error_code' => 'INVALID_FILE'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $repo = new DocumentRepository();
    $doc = $repo->findByFilename($file);
    if (!$doc) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Document not found', 'error_code' => 'NOT_FOUND'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    echo json_encode(['ok' => true, 'data' => ['document' => $doc, 'persons' => $repo->findRelatedPersons($file)]], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
