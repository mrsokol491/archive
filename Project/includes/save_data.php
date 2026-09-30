<?php

declare(strict_types=1);

/**
 * Endpoint сохранения persons.json на диск.
 * P0-защита:
 * - только POST;
 * - проверка авторизации (auth.php);
 * - CSRF-токен обязателен;
 * - лимит тела 2 МБ;
 * - валидация структуры JSON;
 * - атомарная запись через temp-файл + rename;
 * - бэкап предыдущей версии перед перезаписью;
 * - аудит в security.log.
 */

require_once __DIR__ . '/auth.php';   // авторизация + session_start
require_once __DIR__ . '/config.php'; // csrfVerify, logSecurity, PERSONS_JSON

// 1. Только POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => 'Method not allowed', 'error_code' => 'METHOD_NOT_ALLOWED']);
    exit;
}

// 2. CSRF
$csrfToken = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (!csrfVerify((string) $csrfToken)) {
    http_response_code(403);
    logSecurity('save_data CSRF violation');
    echo json_encode(['ok' => false, 'error' => 'Invalid CSRF token', 'error_code' => 'CSRF_INVALID']);
    exit;
}

// 3. Лимит тела (2 МБ)
$maxLength = 2 * 1024 * 1024;
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maxLength) {
    http_response_code(413);
    logSecurity('save_data body too large: ' . ($_SERVER['CONTENT_LENGTH'] ?? 0));
    echo json_encode(['ok' => false, 'error' => 'Payload too large', 'error_code' => 'PAYLOAD_TOO_LARGE']);
    exit;
}

// 4. Чтение и декодирование JSON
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

// 5. Валидация структуры (только разрешённые ключи)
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

// 6. Атомарная запись с бэкапом
$dir = dirname(PERSONS_JSON);
if (!is_dir($dir)) {
    @mkdir($dir, 0755, true);
}

// Бэкап предыдущей версии
if (file_exists(PERSONS_JSON)) {
    $backupPath = dirname(PERSONS_JSON) . '/persons.backup-' . date('Ymd-His') . '.json';
    @copy(PERSONS_JSON, $backupPath);
}

// Запись во временный файл и атомарный rename
$tmpFile = tempnam($dir, 'prs_');
if ($tmpFile === false) {
    http_response_code(500);
    logSecurity('save_data tempnam failed');
    echo json_encode(['ok' => false, 'error' => 'Cannot create temp file', 'error_code' => 'TEMP_FAILED']);
    exit;
}

$jsonOut = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
$written = file_put_contents($tmpFile, $jsonOut, LOCK_EX);

if ($written === false || !rename($tmpFile, PERSONS_JSON)) {
    @unlink($tmpFile);
    http_response_code(500);
    logSecurity('save_data write failed');
    echo json_encode(['ok' => false, 'error' => 'Write failed', 'error_code' => 'WRITE_FAILED']);
    exit;
}

@chmod(PERSONS_JSON, 0644);

logSecurity('save_data OK: persons=' . count($data['persons']) . ', photos=' . count($data['photosMetadata'] ?? []) . ', docs=' . count($data['documentsMetadata'] ?? []));

header('Content-Type: application/json; charset=utf-8');
echo json_encode(['ok' => true, 'data' => ['saved' => true, 'persons' => count($data['persons'])]]);
exit;
