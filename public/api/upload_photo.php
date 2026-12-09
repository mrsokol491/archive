<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Database;
use App\Repository\PhotoRepository;

header('Content-Type: application/json; charset=utf-8');

$fail = function (int $code, string $msg, string $ec): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $msg, 'error_code' => $ec], JSON_UNESCAPED_UNICODE);
    exit;
};

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    $fail(405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
}

$csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf_token'] ?? '');
if (!csrfVerify((string)$csrf)) {
    logSecurity('upload_photo CSRF violation');
    $fail(403, 'Invalid CSRF token', 'CSRF_INVALID');
}

$filename = trim((string)($_POST['filename'] ?? ''));
$people = json_decode((string)($_POST['people'] ?? '[]'), true);
if ($filename === '' || !is_array($people)) {
    $hint = ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0 && $_POST === []) ? ' (post_max_size=' . ini_get('post_max_size') . ' exceeded?)' : '';
    $fail(400, 'Invalid upload payload' . $hint, 'INVALID_PAYLOAD');
}

if ($filename !== basename($filename) || str_contains($filename, '..')) {
    $fail(400, 'Invalid filename', 'INVALID_FILENAME');
}
if (!preg_match('/^[a-zA-Z0-9_\-. \x{0400}-\x{04FF}]+$/u', $filename)) {
    $fail(400, 'Filename contains forbidden characters', 'INVALID_FILENAME');
}
$ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
if (!in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'], true)) {
    $fail(400, 'Unsupported extension: ' . $ext, 'INVALID_EXTENSION');
}

$deleteSource = trim((string)($_POST['delete_source'] ?? ''));
if ($deleteSource !== '') {
    $srcExt = strtolower(pathinfo($deleteSource, PATHINFO_EXTENSION));
    if ($deleteSource !== basename($deleteSource) || str_contains($deleteSource, '..') || !in_array($srcExt, ['heic', 'heif'], true)) {
        $fail(400, 'Invalid delete_source', 'INVALID_DELETE_SOURCE');
    }
}

$uploadDir = BASE_DIR . '/public/media/photos/';
if (!is_dir($uploadDir) && !mkdir($uploadDir, 0775, true) && !is_dir($uploadDir)) {
    $fail(500, 'Upload dir missing', 'DIR_ERROR');
}
$dst = $uploadDir . $filename;
$srcPath = $deleteSource !== '' ? $uploadDir . $deleteSource : '';

// Удаление серверного HEIC внутри транзакции: привязки и аватарки переносим на JPEG
$removeSource = function (PDO $pdo, string $src, string $newFilename): void {
    $stmt = $pdo->prepare('SELECT id FROM photos WHERE filename = :f LIMIT 1');
    $stmt->execute([':f' => $src]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($row) {
        $srcId = (int)$row['id'];
        $newIdStmt = $pdo->prepare('SELECT id FROM photos WHERE filename = :f LIMIT 1');
        $newIdStmt->execute([':f' => $newFilename]);
        $newRow = $newIdStmt->fetch(PDO::FETCH_ASSOC);
        if ($newRow) {
            $pdo->prepare('INSERT OR IGNORE INTO person_photo (person_id, photo_id) SELECT person_id, :new FROM person_photo WHERE photo_id = :old')
                ->execute([':new' => (int)$newRow['id'], ':old' => $srcId]);
        }
        $pdo->prepare('DELETE FROM person_photo WHERE photo_id = :id')->execute([':id' => $srcId]);
        $pdo->prepare('DELETE FROM photos WHERE id = :id')->execute([':id' => $srcId]);
    }
    $pdo->prepare('UPDATE persons SET main_photo = :new WHERE main_photo = :old')
        ->execute([':new' => $newFilename, ':old' => $src]);
};

$finishSource = function () use ($srcPath): bool {
    if ($srcPath !== '' && is_file($srcPath)) {
        return @unlink($srcPath);
    }
    return false;
};

// JPEG уже на диске: тот же исходник — дочистить HEIC идемпотентно, без 409
if (file_exists($dst)) {
    if ($deleteSource !== '' && pathinfo($dst, PATHINFO_FILENAME) === pathinfo($deleteSource, PATHINFO_FILENAME)) {
        try {
            $pdo = Database::getInstance();
            $pdo->beginTransaction();
            $removeSource($pdo, $deleteSource, $filename);
            $pdo->commit();
            $deleted = $finishSource();
            logSecurity('upload_photo already converted: ' . $filename . ' source_deleted=' . ($deleted ? 'yes' : 'no'));
            echo json_encode([
                'ok' => true,
                'data' => ['filename' => $filename, 'source_deleted' => $deleted, 'already_converted' => true],
            ], JSON_UNESCAPED_UNICODE);
            exit;
        } catch (Throwable $e) {
            if (isset($pdo) && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            logSecurity('upload_photo cleanup ERROR: ' . $e->getMessage());
            $fail(500, 'Cleanup failed', 'CLEANUP_FAILED');
        }
    }
    $fail(409, 'File already exists: ' . $filename, 'FILE_EXISTS');
}

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    $code = (int)($_FILES['file']['error'] ?? -1);
    logSecurity('upload_photo UPLOAD_ERROR code=' . $code . ' file=' . $filename);
    $fail(400, 'File upload failed (code ' . $code . '; upload_max_filesize=' . ini_get('upload_max_filesize') . ', post_max_size=' . ini_get('post_max_size') . ')', 'UPLOAD_ERROR');
}
$size = (int)$_FILES['file']['size'];
if ($size <= 0 || $size > 20 * 1024 * 1024) {
    $fail(413, 'File too large (max 20 MB)', 'FILE_TOO_LARGE');
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = (string)$finfo->file($_FILES['file']['tmp_name']);
if (!in_array($mime, ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp'], true)) {
    $fail(400, 'Unsupported content type: ' . $mime, 'INVALID_MIME');
}

try {
    $pdo = Database::getInstance();
    $pdo->beginTransaction();
    if (!move_uploaded_file($_FILES['file']['tmp_name'], $dst)) {
        throw new RuntimeException('move_uploaded_file failed');
    }
    (new PhotoRepository())->upsert($filename, array_map('strval', $people));
    if ($deleteSource !== '') {
        $removeSource($pdo, $deleteSource, $filename);
    }
    $pdo->commit();
    $deleted = $finishSource();
    logSecurity('upload_photo OK: ' . $filename . ' people=' . count($people) . ' source_deleted=' . ($deleted ? 'yes' : 'no'));
    echo json_encode([
        'ok' => true,
        'data' => ['filename' => $filename, 'source_deleted' => $deleted],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if (file_exists($dst)) {
        @unlink($dst);
    }
    logSecurity('upload_photo ERROR: ' . $e->getMessage());
    $fail(500, 'Upload failed', 'UPLOAD_FAILED');
}
