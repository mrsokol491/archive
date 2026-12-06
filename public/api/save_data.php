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
if (!csrfVerify((string) $csrf)) {
    logSecurity('save_data CSRF violation');
    $fail(403, 'Invalid CSRF token', 'CSRF_INVALID');
}
$max = 2 * 1024 * 1024;
$raw = file_get_contents('php://input');
if ($raw === false || $raw === '') {
    $fail(400, 'Empty body', 'EMPTY_BODY');
}
if (strlen($raw) > $max || (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $max) {
    logSecurity('save_data body too large');
    $fail(413, 'Payload too large', 'PAYLOAD_TOO_LARGE');
}
$data = json_decode($raw, true);
if (!is_array($data)) {
    $fail(400, 'Invalid JSON', 'INVALID_JSON');
}
$extra = array_diff(array_keys($data), ['persons', 'photosMetadata', 'documentsMetadata']);
if ($extra !== []) {
    $fail(400, 'Unexpected keys: ' . implode(', ', $extra), 'UNEXPECTED_KEYS');
}
if (!isset($data['persons']) || !is_array($data['persons'])) {
    $fail(400, 'persons must be an array', 'INVALID_PERSONS');
}

try {
    $pdo = Database::getInstance();
    $pdo->beginTransaction();
    $pr = new PersonRepository();
    $phr = new PhotoRepository();
    $dr = new DocumentRepository();
    $n = 0;
    foreach ($data['persons'] as $p) {
        if (is_array($p)) { $pr->upsert($p); $n++; }
    }
    $np = 0;
    foreach (($data['photosMetadata'] ?? []) as $f => $ids) {
        if (is_array($ids)) { $phr->upsert((string) $f, $ids); $np++; }
    }
    $nd = 0;
    foreach (($data['documentsMetadata'] ?? []) as $f => $m) {
        if (is_array($m)) { $dr->upsert((string) $f, $m, $m['people'] ?? []); $nd++; }
    }
    $pdo->commit();
    try {
            (new \App\Kit\BackupManager())->createBackup();
        } catch (Throwable $be) {
            logSecurity('save_data backup skipped: ' . $be->getMessage());
        }
    logSecurity("save_data OK: persons=$n, photos=$np, docs=$nd");
    echo json_encode(['ok' => true, 'data' => ['saved' => true, 'persons' => $n, 'photos' => $np, 'documents' => $nd]], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) { $pdo->rollBack(); }
    logSecurity('save_data ERROR: ' . $e->getMessage());
    $fail(500, 'Database error', 'DB_ERROR');
}
