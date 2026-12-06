<?php
declare(strict_types=1);
require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Database;

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = Database::getInstance();
    $dbPhotos = $pdo->query("SELECT filename FROM photos")->fetchAll(PDO::FETCH_COLUMN);
    $dbDocs = $pdo->query("SELECT filename FROM documents")->fetchAll(PDO::FETCH_COLUMN);

    $scanDir = function($dir, $dbFiles, $exts) {
        $missing = [];
        if (!is_dir($dir)) return $missing;
        foreach (scandir($dir) as $file) {
            if ($file === '.' || $file === '..') continue;
            $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
            if (in_array($ext, $exts) && !in_array($file, $dbFiles)) {
                $missing[] = $file;
            }
        }
        return $missing;
    };

    $missingPhotos = $scanDir(BASE_DIR . '/Doc/photos', $dbPhotos, ['jpg', 'jpeg', 'png', 'gif', 'webp']);
    $missingDocs = $scanDir(BASE_DIR . '/Doc/documents', $dbDocs, ['pdf', 'doc', 'docx', 'txt', 'jpg', 'png']);

    echo json_encode([
        'ok' => true,
        'data' => [
            'photos' => $missingPhotos,
            'documents' => $missingDocs
        ]
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error'], JSON_UNESCAPED_UNICODE);
}
