<?php

declare(strict_types=1);

/**
 * Точка входа приложения.
 * Интеграция с хабом GitFlic (guide §6):
 * - router.php выставляет $_SERVER['APP_BASE_PATH'] = '/archive'
 * - здесь определяется константа BASE_PATH для построения ссылок
 */

// 1. Автозагрузка PSR-4
require_once __DIR__ . '/autoload.php';
session_start();

// 2. BASE_PATH из роутера хаба (или пустая строка при прямом запуске)
define('BASE_PATH', rtrim((string) ($_SERVER['APP_BASE_PATH'] ?? ''), '/'));

// 3. Срез BASE_PATH из REQUEST_URI для внутренних проверок
$requestUri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
if (BASE_PATH !== '' && str_starts_with($requestUri, BASE_PATH)) {
    $requestUri = substr($requestUri, strlen(BASE_PATH)) ?: '/';
}
define('REQUEST_URI_WITHOUT_BASE', $requestUri);

// 4. Загрузка .env (если ещё не загружена)
$envPath = dirname(__DIR__) . '/.env';
if (is_file($envPath) && getenv('ADMIN_LOGIN') === false) {
    \App\Config::load($envPath);
}
