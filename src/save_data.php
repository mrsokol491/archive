<?php
declare(strict_types=1);

require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/config.php';
require_once BASE_DIR . '/src/autoload.php';

use App\Repository\PersonRepository;
use App\Repository\PhotoRepository;
use App\Repository\DocumentRepository;

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed', 'error_code' => 'METHOD_NOT_ALLOWED']);
    exit;
}

$csrfToken = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (!csrfVerify((string) $csrfToken)) {
    http_response_code(403);
    logSecurity('save_data CSRF violation');
    echo json_encode(['ok' => false, 'error' => 'Invalid CSRF token', 'error_code' => 'CSRF_INVALID']);
    exit;
}

$maxLength = 2 * 1024 * 1024;
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maxLength) {
    http_response_code(413);
    logSecurity('save_data body too large: ' . ($_SERVER['CONTENT_LENGTH'] ?? 0));
    echo json_encode(['ok' => false, 'error' => 'Payload too large', 'error_code' => 'PAYLOAD_TOO_LARGE']);
    exit;
}

$rawBody = file_get_contents('php://input');
if ($rawBody === false || strlen($rawBody) === 0) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Empty body', 'error_code' => 'EMPTY_BODY']);
    exit;
}

if (strlen($rawBody) > $maxLength) {
    http_response_code(413);
    logSecurity('save_data body too large (after read): ' . strlen($rawBody));
    echo json_encode(['ok' => false, 'error' => 'Payload too large', 'error_code' => 'PAYLOAD_TOO_LARGE']);
    exit;
}

$data = json_decode($rawBody, true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Invalid JSON', 'error_code' => 'INVALID_JSON']);
    exit;
}

$allowedKeys = ['persons', 'photosMetadata', 'documentsMetadata'];
$actualKeys = array_keys($data);
$extraKeys = array_diff($actualKeys, $allowedKeys);
if (!empty($extraKeys)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Unexpected keys: ' . implode(', ', $extraKeys), 'error_code' => 'UNEXPECTED_KEYS']);
    exit;
}

if (!isset($data['persons']) || !is_array($data['persons'])) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'persons must be an array', 'error_code' => 'INVALID_PERSONS']);
    exit;
}

try {
    $pdo = \App\Database::getInstance();
    $pdo->beginTransaction();

    $personRepo = new PersonRepository();
    $photoRepo = new PhotoRepository();
    $docRepo = new DocumentRepository();

    $personsCount = 0;
    foreach ($data['persons'] as $person) {
        $personRepo->upsert($person);
        $personsCount++;
    }

    $photosCount = 0;
    if (isset($data['photosMetadata']) && is_array($data['photosMetadata'])) {
        foreach ($data['photosMetadata'] as $filename => $personIds) {
            if (is_array($personIds)) {
                $photoRepo->upsert($filename, $personIds);
                $photosCount++;
            }
        }
    }

    $docsCount = 0;
    if (isset($data['documentsMetadata']) && is_array($data['documentsMetadata'])) {
        foreach ($data['documentsMetadata'] as $filename => $meta) {
            if (is_array($meta)) {
                $personIds = $meta['people'] ?? [];
                $docRepo->upsert($filename, $meta, $personIds);
                $docsCount++;
            }
        }
    }

    $pdo->commit();

    $backupDir = DATA_DIR . '/backups';
    if (!is_dir($backupDir)) @mkdir($backupDir, 0755, true);
    $backupFile = $backupDir . '/persons-' . date('Ymd-His') . '.json';
    @file_put_contents($backupFile, $rawBody, LOCK_EX);

    logSecurity("save_data OK: persons=$personsCount, photos=$photosCount, docs=$docsCount");

    echo json_encode(['ok' => true, 'data' => ['saved' => true, 'persons' => $personsCount, 'photos' => $photosCount, 'documents' => $docsCount]]);
    exit;

} catch (\Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    logSecurity('save_data ERROR: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Database error: ' . $e->getMessage(), 'error_code' => 'DB_ERROR']);
    exit;
}
