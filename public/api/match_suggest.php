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

    $min = isset($_GET['min']) ? max(0, min(100, (int)$_GET['min'])) : 50;
    $limit = isset($_GET['limit']) ? max(1, min(1000, (int)$_GET['limit'])) : 500;

    $suggestions = GedcomMatcher::suggest($gedPath, Database::getInstance(), $min, $limit);

    $summary = ['high' => 0, 'medium' => 0, 'low' => 0];
    foreach ($suggestions as $s) {
        $key = $s['confidence'] ?? 'low';
        $summary[$key] = ($summary[$key] ?? 0) + 1;
    }

    echo json_encode([
        'ok' => true,
        'data' => [
            'suggestions' => $suggestions,
            'total' => count($suggestions),
            'summary' => $summary,
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
