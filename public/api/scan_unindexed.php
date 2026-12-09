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

    $scanDir = function (string $dir, array $dbFiles, array $exts): array {
        $missing = [];
        if (!is_dir($dir)) {
            return $missing;
        }
        foreach (scandir($dir) as $file) {
            if ($file === '.' || $file === '..') {
                continue;
            }
            $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
            if (in_array($ext, $exts, true) && !in_array($file, $dbFiles, true)) {
                $missing[] = $file;
            }
        }
        return $missing;
    };

    $photosDir = BASE_DIR . '/public/media/photos';
    $docsDir = BASE_DIR . '/public/media/documents';

    // HEIC/HEIF не регистрируем как фото: браузер их не покажет, нужна клиентская конвертация
    $missingPhotos = $scanDir($photosDir, $dbPhotos, ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp']);
    $heicPending = $scanDir($photosDir, [], ['heic', 'heif']);
    $missingDocs = $scanDir($docsDir, $dbDocs, ['pdf', 'doc', 'docx', 'txt', 'jpg', 'png']);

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
            'docs_added' => $addedDocs,
            'heic_pending' => $heicPending,
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
