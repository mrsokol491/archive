<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Config;
use App\Database;
use App\Kit\GedcomMatcher;

header('Content-Type: application/json; charset=utf-8');

try {
    $root = dirname(__DIR__, 2);
    $ged = (string) Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
    $gedPath = str_starts_with($ged, '/') ? $ged : $root . '/' . $ged;

    $suggestions = GedcomMatcher::suggest($gedPath, Database::getInstance());

    echo json_encode([
        'ok' => true,
        'data' => [
            'suggestions' => $suggestions,
            'total' => count($suggestions),
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
