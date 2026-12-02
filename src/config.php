<?php

declare(strict_types=1);

/**
 * Глобальная конфигурация.
 * P0: секреты только из .env; пути строятся через BASE_PATH.
 */

// session_start() вызывается в bootstrap.php или auth.php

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

// Загрузка .env (если bootstrap.php ещё не загрузил)
if (getenv('ADMIN_LOGIN') === false) {
    loadEnvFile(dirname(__DIR__) . '/.env');
}

// Пути к данным (физические, не URL)
define('BASE_DIR', dirname(__DIR__));
function absPath(string $p): string { return str_starts_with($p, '/') ? $p : BASE_DIR . '/' . $p; }
define('DATA_DIR', absPath(env('DATA_DIR', BASE_DIR . '/data')));
define('DOC_DIR', absPath(env('DOC_DIR', BASE_DIR . '/Doc')));
define('PERSONS_JSON', absPath(env('PERSONS_JSON', DATA_DIR . '/persons.json')));
define('GEDCOM_FILE', absPath(env('GEDCOM_FILE', DOC_DIR . '/GEDCOM/family.ged')));
define('LOG_DIR', BASE_DIR . '/data/logs');
define('SECURITY_LOG', absPath(env('SECURITY_LOG_PATH', LOG_DIR . '/security.log')));

// URL-пути через BASE_PATH (интеграция с хабом)
define('WEB_ASSETS_PATH', BASE_PATH . '/assets');
define('WEB_CSS_PATH', WEB_ASSETS_PATH . '/css');
define('WEB_JS_PATH', WEB_ASSETS_PATH . '/js');
define('WEB_MEDIA_PATH', BASE_PATH . '/media');
define('WEB_API_PATH', BASE_PATH . '/api');
define('WEB_PROJECT_PATH', BASE_PATH);
define('WEB_PHOTOS_PATH', BASE_PATH . '/media/photos');
define('WEB_DOCS_PATH', BASE_PATH . '/media/documents');

// Доступ администратора: ТОЛЬКО из .env
$adminLogin = env('ADMIN_LOGIN', '');
$adminHash  = env('ADMIN_PASSWORD_HASH', '');

if ($adminLogin === '' || $adminHash === '') {
    error_log('archive: в .env не заданы ADMIN_LOGIN или ADMIN_PASSWORD_HASH');
}

define('ADMIN_USER', $adminLogin);
define('ADMIN_PASS_HASH', $adminHash);

// Журнал безопасности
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

// Получение данных из legacy JSON (для обратной совместимости)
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
        'persons' => $cleanData['persons'] ?? [],
        'photosMetadata' => $cleanData['photosMetadata'] ?? [],
        'documentsMetadata' => $cleanData['documentsMetadata'] ?? [],
    ];
}

// CSRF-защита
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
