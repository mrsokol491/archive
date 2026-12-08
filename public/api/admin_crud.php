<?php
declare(strict_types=1);
require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Database;
use App\Repository\PersonRepository;
use App\Repository\PhotoRepository;
use App\Repository\DocumentRepository;

header('Content-Type: application/json; charset=utf-8');

$fail = function (int $code, string $msg, string $ec): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $msg, 'error_code' => $ec], JSON_UNESCAPED_UNICODE);
    exit;
};

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    $fail(405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
}
$csrf = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (!csrfVerify((string)$csrf)) {
    logSecurity('admin_crud CSRF violation');
    $fail(403, 'Invalid CSRF token', 'CSRF_INVALID');
}

$raw = file_get_contents('php://input');
if ($raw === false || $raw === '') {
    $fail(400, 'Empty body', 'EMPTY_BODY');
}
$data = json_decode($raw, true);
if (!is_array($data)) {
    $fail(400, 'Invalid JSON', 'INVALID_JSON');
}

$action = (string)($data['action'] ?? '');
$payload = $data['payload'] ?? [];

try {
    $pdo = Database::getInstance();
    $pdo->beginTransaction();
    $pr = new PersonRepository();
    $phr = new PhotoRepository();
    $dr = new DocumentRepository();

    if ($action === 'save_person') {
        if (!is_array($payload)) $fail(400, 'payload must be object', 'INVALID_PAYLOAD');
        $id = $pr->upsert($payload);
        $pdo->commit();
        echo json_encode(['ok' => true, 'data' => ['id' => $id]], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_person') {
        $legacyId = trim((string)($payload['legacy_id'] ?? ''));
        if ($legacyId === '') $fail(400, 'legacy_id required', 'INVALID_PAYLOAD');
        $pr->deleteByLegacyId($legacyId);
        $pdo->commit();
        echo json_encode(['ok' => true, 'data' => ['deleted' => true]], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'save_photo') {
        $filename = trim((string)($payload['filename'] ?? ''));
        $oldFilename = trim((string)($payload['old_filename'] ?? ''));
        $people = $payload['people'] ?? [];
        if ($filename === '' || !is_array($people)) $fail(400, 'Invalid photo payload', 'INVALID_PAYLOAD');
        
        // Переименование если имя изменилось
        if ($oldFilename !== '' && $oldFilename !== $filename) {
            $phr->rename($oldFilename, $filename);
        }
        
        $phr->upsert($filename, $people);
        $pdo->commit();
        echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_photo') {
        $filename = trim((string)($payload['filename'] ?? ''));
        if ($filename === '') $fail(400, 'filename required', 'INVALID_PAYLOAD');
        $phr->softDelete($filename);
        $pdo->commit();
        echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'save_document') {
        $filename = trim((string)($payload['filename'] ?? ''));
        $meta = $payload['meta'] ?? [];
        $people = $payload['people'] ?? [];
        if ($filename === '' || !is_array($meta) || !is_array($people)) $fail(400, 'Invalid document payload', 'INVALID_PAYLOAD');
        $dr->upsert($filename, $meta, $people);
        $pdo->commit();
        echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'delete_document') {
        $filename = trim((string)($payload['filename'] ?? ''));
        if ($filename === '') $fail(400, 'filename required', 'INVALID_PAYLOAD');
        $dr->softDelete($filename);
        $pdo->commit();
        echo json_encode(['ok' => true], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $fail(400, 'Unknown action', 'UNKNOWN_ACTION');
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) { $pdo->rollBack(); }
    logSecurity('admin_crud ERROR: ' . $e->getMessage());
    $fail(500, 'Database error', 'DB_ERROR');
}
