<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
require_once __DIR__ . '/../src/config.php';

use App\Repository\PersonRepository;

$base = rtrim($argv[1] ?? 'http://127.0.0.1:8000/archive', '/');
$pass = getenv('TEST_ADMIN_PASS');
if ($pass === false || $pass === '') { fwrite(STDERR, "TEST_ADMIN_PASS не задан\n"); exit(2); }
$jar = [];
$fail = 0;
$ok = 0;

function check(string $n, bool $c, string $d = ''): void
{
    global $fail, $ok;
    if ($c) { $ok++; echo "[PASS] $n" . ($d !== '' ? " — $d" : '') . "\n"; }
    else { $fail++; echo "[FAIL] $n" . ($d !== '' ? " — $d" : '') . "\n"; }
}

function req(string $method, string $url, ?string $body, array $hdr, array &$jar): array
{
    $h = $hdr;
    if ($jar !== []) { $h[] = 'Cookie: ' . implode('; ', $jar); }
    $opts = ['http' => ['method' => $method, 'ignore_errors' => true, 'follow_redirects' => 0, 'timeout' => 10, 'header' => implode("\r\n", $h) . "\r\n"]];
    if ($body !== null) { $opts['http']['content'] = $body; }
    $raw = @file_get_contents($url, false, stream_context_create($opts));
    $st = 0;
    foreach ($http_response_header ?? [] as $line) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m)) { $st = (int) $m[1]; }
        if (preg_match('/^Set-Cookie:\s*([^=]+)=([^;]*)/i', $line, $m)) { $jar[trim($m[1])] = trim($m[1]) . '=' . trim($m[2]); }
    }
    return [$st, $raw === false ? '' : $raw];
}

[$st, $body] = req('GET', "$base/admin.php", null, ['Accept: text/html'], $jar);
check('login page', $st === 200 && str_contains($body, 'Вход для администратора'), "status=$st");
[$st, $body] = req('POST', "$base/admin.php", http_build_query(['username' => ADMIN_USER, 'password' => $pass]), ['Content-Type: application/x-www-form-urlencoded'], $jar);
check('login success', $st === 302 || ($st === 200 && !str_contains($body, 'Неверный логин или пароль')), "status=$st");
[$st, $body] = req('GET', "$base/admin.php", null, ['Accept: text/html'], $jar);
check('admin authorized', $st === 200 && !str_contains($body, 'Вход для администратора'), "status=$st");
[$st, $body] = req('GET', "$base/index.php", null, ['Accept: text/html'], $jar);
$csrf = preg_match('/name="csrf-token" content="([a-f0-9]+)"/', $body, $m) ? $m[1] : '';
check('csrf meta', $csrf !== '');

$payload = json_encode(['persons' => [['id' => 'zz-test', 'lastName' => 'Тестов', 'firstName' => 'Тест', 'gender' => 'мужской']], 'photosMetadata' => [], 'documentsMetadata' => []], JSON_UNESCAPED_UNICODE);
[$st, $body] = req('POST', "$base/api/save_data.php", $payload, ['Content-Type: application/json', 'X-CSRF-TOKEN: ' . $csrf], $jar);
$j = json_decode($body, true);
check('save ok', $st === 200 && ($j['ok'] ?? false) === true && ($j['data']['persons'] ?? 0) === 1, "status=$st");
[$st, $body] = req('POST', "$base/api/save_data.php", $payload, ['Content-Type: application/json'], $jar);
$j = json_decode($body, true);
check('save no csrf 403', $st === 403 && ($j['error_code'] ?? '') === 'CSRF_INVALID', "status=$st");
$repo = new PersonRepository();
$row = $repo->findByLegacyId('zz-test');
check('saved row gender normalized', $row !== null && $row['gender'] === 'male');
check('cleanup delete', $repo->deleteByLegacyId('zz-test'));
check('cleanup verified', $repo->findByLegacyId('zz-test') === null);

echo "\nИТОГО: PASS=$ok FAIL=$fail\n";
exit($fail > 0 ? 1 : 0);
