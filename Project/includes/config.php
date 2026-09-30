<?php

declare(strict_types=1);

/**
 * Онлайн-архив — глобальная конфигурация.
 * P0 (безопасность): секреты читаются ТОЛЬКО из .env, открытых паролей в коде нет.
 */

session_start();

// ---------- Мини-загрузчик .env (без зависимости от Composer) ----------
function loadEnvFile(string $file): void
{
    if (!is_file($file) || !is_readable($file)) {
        return;
    }
    $lines = file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#') {
            continue;
        }
        $pos = strpos($line, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($line, 0, $pos));
        $val = trim(substr($line, $pos + 1));
        // Снимаем окружающие кавычки, если есть
        if (strlen($val) >= 2 && ($val[0] === '"' || $val[0] === "'") && $val[-1] === $val[0]) {
            $val = substr($val, 1, -1);
        }
        if ($key !== '' && getenv($key) === false) {
            putenv($key . '=' . $val);
        }
    }
}

function env(string $key, ?string $default = null): ?string
{
    $value = getenv($key);
    return $value === false ? $default : $value;
}

// Загружаем .env из корня проекта
loadEnvFile(dirname(__DIR__, 2) . '/.env');

// ---------- Пути ----------
define('BASE_DIR', dirname(__DIR__, 2));
define('DATA_DIR', env('DATA_DIR', BASE_DIR . '/Data'));
define('DOC_DIR', env('DOC_DIR', BASE_DIR . '/Doc'));

define('PERSONS_JSON', env('PERSONS_JSON', DATA_DIR . '/persons.json'));
define('GEDCOM_FILE', env('GEDCOM_FILE', DOC_DIR . '/GEDCOM/family.ged'));

define('LOG_DIR', BASE_DIR . '/data/logs');
define('SECURITY_LOG', env('SECURITY_LOG_PATH', LOG_DIR . '/security.log'));

// URL от корня домена
define('WEB_PROJECT_PATH', '/Project');
define('WEB_CSS_PATH', WEB_PROJECT_PATH . '/css');
define('WEB_JS_PATH', WEB_PROJECT_PATH . '/js');
define('WEB_DOC_PATH', '/Doc');
define('WEB_PHOTOS_PATH', '/Doc/photos');
define('WEB_DOCS_PATH', '/Doc/documents');

// ---------- Доступ администратора: ТОЛЬКО из .env ----------
$adminLogin = env('ADMIN_LOGIN', '');
$adminHash  = env('ADMIN_PASSWORD_HASH', '');

if ($adminLogin === '' || $adminHash === '') {
    error_log('archive: в .env не заданы ADMIN_LOGIN или ADMIN_PASSWORD_HASH');
}

define('ADMIN_USER', $adminLogin);
define('ADMIN_PASS_HASH', $adminHash);

// ---------- Журнал безопасности ----------
function logSecurity(string $event): void
{
    if (!is_dir(LOG_DIR)) {
        @mkdir(LOG_DIR, 0755, true);
    }
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'cli';
    @file_put_contents(
        SECURITY_LOG,
        sprintf("[%s] %s %s\n", date('Y-m-d H:i:s'), $ip, $event),
        FILE_APPEND | LOCK_EX
    );
}

// ---------- Данные ----------
function getArchiveData(): array
{
    if (!file_exists(PERSONS_JSON)) {
        return ['persons' => [], 'photosMetadata' => [], 'documentsMetadata' => []];
    }

    $rawData = json_decode((string) file_get_contents(PERSONS_JSON), true);
    if (!is_array($rawData)) {
        return ['persons' => [], 'photosMetadata' => [], 'documentsMetadata' => []];
    }

    $cleanData = [];
    foreach ($rawData as $key => $value) {
        $cleanData[trim((string) $key)] = $value;
    }

    return [
        'persons'           => $cleanData['persons'] ?? [],
        'photosMetadata'    => $cleanData['photosMetadata'] ?? [],
        'documentsMetadata' => $cleanData['documentsMetadata'] ?? [],
    ];
}

// ---------- CSRF-защита ----------
function csrfToken(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrfVerify(?string $token): bool
{
    if (empty($token) || empty($_SESSION['csrf_token'])) {
        return false;
    }
    return hash_equals($_SESSION['csrf_token'], $token);
}

function csrfField(): string
{
    return '<input type="hidden" name="csrf_token" value="' . htmlspecialchars(csrfToken(), ENT_QUOTES, 'UTF-8') . '">';
}

// ---------- CSRF-защита ----------
function csrfToken(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrfVerify(?string $token): bool
{
    if (empty($token) || empty($_SESSION['csrf_token'])) {
        return false;
    }
    return hash_equals($_SESSION['csrf_token'], $token);
}

function csrfField(): string
{
    return '<input type="hidden" name="csrf_token" value="' . htmlspecialchars(csrfToken(), ENT_QUOTES, 'UTF-8') . '">';
}
