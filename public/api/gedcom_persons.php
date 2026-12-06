<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';

use App\Config;
use App\Kit\GedcomDirectory;

header('Content-Type: application/json; charset=utf-8');

try {
    $root = dirname(__DIR__, 2);
    $ged = (string) Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
    $gedPath = str_starts_with($ged, '/') ? $ged : $root . '/' . $ged;

    $people = GedcomDirectory::listFromFile($gedPath);

    echo json_encode([
        'ok' => true,
        'data' => [
            'persons' => $people,
            'total' => count($people),
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
