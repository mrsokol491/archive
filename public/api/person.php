<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';

use App\Repository\PersonRepository;
use App\Repository\PhotoRepository;
use App\Repository\DocumentRepository;

header('Content-Type: application/json; charset=utf-8');

try {
    $id = (int) ($_GET['id'] ?? 0);
    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Invalid person ID', 'error_code' => 'INVALID_ID'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $personRepo = new PersonRepository();
    $person = $personRepo->findById($id);

    if (!$person) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Person not found', 'error_code' => 'NOT_FOUND'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // Загружаем связанные фото
    $photoRepo = new PhotoRepository();
    $photos = $photoRepo->findByPersonId($id);

    // Загружаем связанные документы
    $docRepo = new DocumentRepository();
    $documents = $docRepo->findByPersonId($id);

    echo json_encode([
        'ok' => true,
        'data' => [
            'person' => $person,
            'photos' => $photos,
            'documents' => $documents,
        ]
    ], JSON_UNESCAPED_UNICODE);

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
