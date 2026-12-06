<?php
declare(strict_types=1);
require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Database;
use App\Repository\PhotoRepository;
use App\Repository\DocumentRepository;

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

    $missingPhotos = $scanDir(BASE_DIR . '/public/media/photos', $dbPhotos, ['jpg', 'jpeg', 'png', 'gif', 'webp']);
    $missingDocs = $scanDir(BASE_DIR . '/public/media/documents', $dbDocs, ['pdf', 'doc', 'docx', 'txt', 'jpg', 'png']);

    $photoRepo = new PhotoRepository();
    $docRepo = new DocumentRepository();

    $pdo->beginTransaction();

    $addedPhotos = 0;
    foreach ($missingPhotos as $f) {
        $photoRepo->upsert($f, []);
        $addedPhotos++;
    }

    $addedDocs = 0;
    foreach ($missingDocs as $f) {
        $docRepo->upsert($f, [], []);
        $addedDocs++;
    }

    $pdo->commit();

    echo json_encode([
        'ok' => true,
        'data' => [
            'photos_added' => $addedPhotos,
            'docs_added' => $addedDocs
        ]
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) { $pdo->rollBack(); }
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
