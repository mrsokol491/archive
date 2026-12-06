<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';

use App\Config;
use App\Kit\GedcomDirectory;
use App\Repository\PersonRepository;
use App\Repository\PhotoRepository;
use App\Repository\DocumentRepository;

header('Content-Type: application/json; charset=utf-8');

try {
    $limit = min(max((int)($_GET['limit'] ?? 100), 1), 500);
    $offset = max((int)($_GET['offset'] ?? 0), 0);
    $persons = (new PersonRepository())->findPage($offset, $limit, ($_GET['order'] ?? '') === 'random');

    $root = dirname(__DIR__, 2);
    $ged = (string) Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
    $gedPath = str_starts_with($ged, '/') ? $ged : $root . '/' . $ged;

    $stats = [
        'persons' => (new PersonRepository())->count(),
        'photos' => (new PhotoRepository())->count(),
        'documents' => (new DocumentRepository())->count(),
        'tree' => count(GedcomDirectory::listFromFile($gedPath)),
    ];

    echo json_encode([
        'ok' => true,
        'data' => [
            'persons' => $persons,
            'total' => $stats['persons'],
            'limit' => $limit,
            'offset' => $offset,
            'stats' => $stats,
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
