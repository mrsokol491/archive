<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/bootstrap.php';

$uri = urldecode((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));

$forbidden = [
    '/.env', '/.env.example',
    '.sqlite', '.sqlite-journal', '.sqlite-wal', '.sqlite-shm',
    '.log', '.ged', '.bak',
    '/composer.json', '/phpunit.xml', '/phpstan.neon',
];

foreach ($forbidden as $pattern) {
    if (str_contains($uri, $pattern)) {
        http_response_code(403);
        echo 'Forbidden';
        return false;
    }
}

$filePath = __DIR__ . $uri;
if (is_file($filePath) && !str_ends_with($filePath, '.php')) {
    return false; // Отдаём статические файлы напрямую
}

$_SERVER['SCRIPT_NAME'] = '/index.php';
require __DIR__ . '/index.php';
return true;
