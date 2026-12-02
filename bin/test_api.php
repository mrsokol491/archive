<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/autoload.php';

use App\Database;
use App\Repository\PersonRepository;
use App\Repository\PhotoRepository;
use App\Repository\DocumentRepository;

$base = rtrim($argv[1] ?? 'http://127.0.0.1:8000/archive', '/');
$fail = 0;
$pass = 0;

function http(string $method, string $url, ?string $body = null): array
{
    $opts = ['http' => ['method' => $method, 'ignore_errors' => true, 'timeout' => 8,
        'header' => "Accept: application/json\r\n" . ($body !== null ? "Content-Type: application/json\r\n" : '')]];
    if ($body !== null) { $opts['http']['content'] = $body; }
    $raw = @file_get_contents($url, false, stream_context_create($opts));
    $status = 0;
    foreach ($http_response_header ?? [] as $h) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) { $status = (int) $m[1]; }
    }
    return [$status, $raw === false ? '' : $raw];
}

function check(string $name, bool $ok, string $detail = ''): void
{
    global $fail, $pass;
    if ($ok) { $pass++; echo "[PASS] $name" . ($detail !== '' ? " — $detail" : '') . "\n"; }
    else { $fail++; echo "[FAIL] $name" . ($detail !== '' ? " — $detail" : '') . "\n"; }
}

function jget(string $url): array
{
    [$st, $body] = http('GET', $url);
    $j = json_decode($body, true);
    return [$st, is_array($j) ? $j : null];
}

echo "== API: persons ==\n";
[$st, $j] = jget("$base/api/persons.php?limit=2");
check('persons.list 200+ok', $st === 200 && ($j['ok'] ?? false) === true, "status=$st");
check('persons.list shape', isset($j['data']['persons']) && is_array($j['data']['persons']) && count($j['data']['persons']) <= 2);
check('persons.list counts', isset($j['data']['persons'][0]['photo_count'], $j['data']['persons'][0]['document_count']));
check('persons.stats', isset($j['data']['stats']['persons'], $j['data']['stats']['photos'], $j['data']['stats']['documents']));
[$st, $j] = jget("$base/api/persons.php?limit=9999");
check('persons.limit clamp 500', ($j['data']['limit'] ?? 0) === 500);
[$st, $j] = jget("$base/api/persons.php?limit=3&order=random");
check('persons.random', ($j['ok'] ?? false) === true && count($j['data']['persons'] ?? []) === 3);

echo "== API: search ==\n";
[$st, $j] = jget("$base/api/search.php?q=" . rawurlencode('Соколюк'));
check('search.hit', ($j['ok'] ?? false) === true && is_array($j['data']['results'] ?? null), 'results=' . count($j['data']['results'] ?? []));
[$st, $j] = jget("$base/api/search.php?q=" . rawurlencode('а'));
check('search.short q empty', ($j['ok'] ?? false) === true && ($j['data']['results'] ?? null) === []);
[$st, $j] = jget("$base/api/search.php?q=" . rawurlencode('zzzz-not-exists'));
check('search.miss empty', ($j['ok'] ?? false) === true && ($j['data']['results'] ?? null) === []);

echo "== API: save_data (security gates) ==\n";
[$st, $body] = http('GET', "$base/api/save_data.php");
check('save.get gated', str_contains($body, 'Вход для администратора') || ($st >= 400), "status=$st");
[$st, $body] = http('POST', "$base/api/save_data.php", '{"persons":[]}');
check('save.post no-auth gated', !str_contains($body, '"ok":true'), "status=$st");

echo "== Static / privacy ==\n";
[$st, ] = http('GET', "$base/../.env");
check('env not exposed', $st !== 200, "status=$st");
[$st, ] = http('GET', "$base/media/photos/19.jpg");
check('media photo reachable', $st === 200, "status=$st");

echo "== CLI: repositories & DB ==\n";
try {
    $pdo = Database::getInstance();
    check('db wal', strtolower((string) $pdo->query('PRAGMA journal_mode')->fetchColumn()) === 'wal');
    check('db fk on', (int) $pdo->query('PRAGMA foreign_keys')->fetchColumn() === 1);
    $t = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='persons'")->fetchColumn();
    check('db schema persons', $t === 'persons');
    $pr = new PersonRepository();
    check('repo persons count', $pr->count() === (int) $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn(), 'n=' . $pr->count());
    check('repo persons >0', $pr->count() > 0);
    check('repo findByLegacyId', $pr->findByLegacyId('9') !== null);
    check('repo search', count($pr->search('Соколюк')) > 0);
    check('repo photos count', (new PhotoRepository())->count() > 0);
    check('repo docs count', (new DocumentRepository())->count() > 0);
} catch (Throwable $e) {
    check('cli repositories', false, $e->getMessage());
}

echo "\nИТОГО: PASS=$pass FAIL=$fail\n";
exit($fail > 0 ? 1 : 0);
