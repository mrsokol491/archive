#!/usr/bin/env php
<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "CLI only\n");
    exit(1);
}

require_once __DIR__ . '/../src/bootstrap.php';

use App\Database;
use App\Kit\GedcomDirectory;

function usage(): void {
    echo <<<USAGE
Скачивает фото из GEDCOM (тег OBJE/FILE) в указанную директорию.

Usage: php bin/import_gedcom_photos.php [options]

Options:
  --ged=PATH               Путь к GEDCOM (по умолчанию из конфига)
  --out=DIR                Куда скачивать (по умолчанию: Doc/photos/imported)
  --naming=safe|readable   Как называть файлы:
                             safe     — {xref}.{ext}, {xref}_2.{ext}
                             readable — {фамилия}_{имя}_{год}_{xref}.{ext}
                           (по умолчанию: readable)
  --link                   После скачивания скопировать в --served-dir и
                           зарегистрировать в БД для связанных персон
  --served-dir=DIR         Куда копировать для раздачи
                           (по умолчанию: public/media/photos)
  --as-avatar              Если у персоны нет main_photo — поставить первое фото
  --dry-run                Не скачивать, только вывести план
  --overwrite              Перезаписывать существующие файлы
  --help                   Эта справка

USAGE;
}

$opts = getopt('', [
    'ged::', 'out::', 'naming::', 'link', 'served-dir::',
    'as-avatar', 'dry-run', 'overwrite', 'help',
]);

if (isset($opts['help'])) {
    usage();
    exit(0);
}

$gedPath    = $opts['ged']        ?? (string)\App\Config::get('GEDCOM_FILE', BASE_DIR . '/Doc/GEDCOM/family.ged');
$outDir     = rtrim($opts['out']  ?? (BASE_DIR . '/Doc/photos/imported'), '/');
$naming     = $opts['naming']     ?? 'readable';
$link       = isset($opts['link']);
$servedDir  = rtrim($opts['served-dir'] ?? (BASE_DIR . '/public/media/photos'), '/');
$asAvatar   = isset($opts['as-avatar']);
$dryRun     = isset($opts['dry-run']);
$overwrite  = isset($opts['overwrite']);

if (!in_array($naming, ['safe', 'readable'], true)) {
    fwrite(STDERR, "--naming должно быть safe|readable\n");
    exit(2);
}
if (!is_file($gedPath)) {
    fwrite(STDERR, "GEDCOM не найден: $gedPath\n");
    exit(2);
}
if (!$dryRun && !is_dir($outDir) && !mkdir($outDir, 0775, true) && !is_dir($outDir)) {
    fwrite(STDERR, "Не удалось создать $outDir\n");
    exit(2);
}

echo "GEDCOM: $gedPath\n";
echo "Out:    $outDir\n";
echo "Naming: $naming\n";
echo "Mode:   " . ($dryRun ? 'DRY-RUN' : 'LIVE') . "\n\n";

$people = GedcomDirectory::listFromFile($gedPath);
$manifest = [];
$stats = ['total' => 0, 'downloaded' => 0, 'skipped' => 0, 'failed' => 0, 'no_url' => 0];

foreach ($people as $p) {
    $urls = $p['photo_urls'] ?? [];
    if ($urls === []) {
        $stats['no_url']++;
        continue;
    }
    $xref = (string)$p['id'];
    $bare = trim($xref, '@');
    $idx = 0;
    foreach ($urls as $url) {
        if (!preg_match('#^https?://#i', $url)) {
            continue;
        }
        $idx++;
        $stats['total']++;

        $ext = strtolower((string)pathinfo((string)parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION));
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true)) {
            $ext = 'jpg';
        }

        if ($naming === 'safe') {
            $base = $idx > 1 ? "{$bare}_{$idx}" : $bare;
        } else {
            $slug = slug(($p['surname'] ?? '') . '_' . ($p['given'] ?? ''));
            if ($slug === '') {
                $slug = 'person';
            }
            $year = '';
            if (!empty($p['birth']) && preg_match('/(\d{4})/', (string)$p['birth'], $m)) {
                $year = $m[1];
            }
            $base = trim($slug . '_' . $year . '_' . $bare, '_');
            if ($idx > 1) {
                $base .= '_' . $idx;
            }
        }

        $filename = $base . '.' . $ext;
        $dest = $outDir . '/' . $filename;

        $manifest[] = [
            'xref' => $xref,
            'name' => $p['name'],
            'filename' => $filename,
            'url' => $url,
        ];

        if ($dryRun) {
            echo "DRY  {$filename}  <-  {$url}\n";
            continue;
        }

        if (is_file($dest) && !$overwrite) {
            echo "SKIP {$filename}\n";
            $stats['skipped']++;
            continue;
        }

        echo "GET  {$filename}  <-  {$url}\n";
        if (download($url, $dest)) {
            $stats['downloaded']++;
        } else {
            echo "  ✗ FAIL\n";
            $stats['failed']++;
        }
    }
}

if (!$dryRun && $manifest !== []) {
    $manifestPath = $outDir . '/_manifest.json';
    file_put_contents($manifestPath, json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    echo "\nManifest: $manifestPath (" . count($manifest) . " записей)\n";
}

if ($link && !$dryRun && $manifest !== []) {
    echo "\nЛинковка в БД...\n";
    if (!is_dir($servedDir) && !mkdir($servedDir, 0775, true) && !is_dir($servedDir)) {
        fwrite(STDERR, "Не удалось создать $servedDir\n");
        exit(2);
    }
    $pdo = Database::getInstance();
    $linked = 0;
    $orphan = 0;
    foreach ($manifest as $item) {
        $stmt = $pdo->prepare('SELECT id, main_photo FROM persons WHERE gedcom_id = :x LIMIT 1');
        $stmt->execute([':x' => $item['xref']]);
        $person = $stmt->fetch(\PDO::FETCH_ASSOC);
        if (!$person) {
            $orphan++;
            continue;
        }

        $src = $outDir . '/' . $item['filename'];
        $dst = $servedDir . '/' . $item['filename'];
        if (is_file($src) && !is_file($dst)) {
            copy($src, $dst);
        }

        $stmt = $pdo->prepare('INSERT OR IGNORE INTO photos (filename, title, description) VALUES (:f, :t, NULL)');
        $stmt->execute([':f' => $item['filename'], ':t' => $item['name']]);

        $stmt = $pdo->prepare('SELECT id FROM photos WHERE filename = :f LIMIT 1');
        $stmt->execute([':f' => $item['filename']]);
        $photoId = (int)($stmt->fetchColumn() ?: 0);
        if ($photoId > 0) {
            $stmt = $pdo->prepare('INSERT OR IGNORE INTO person_photo (person_id, photo_id) VALUES (:p, :ph)');
            $stmt->execute([':p' => (int)$person['id'], ':ph' => $photoId]);
        }

        if ($asAvatar && trim((string)($person['main_photo'] ?? '')) === '') {
            $stmt = $pdo->prepare('UPDATE persons SET main_photo = :f, updated_at = CURRENT_TIMESTAMP WHERE id = :i');
            $stmt->execute([':f' => $item['filename'], ':i' => (int)$person['id']]);
        }

        $linked++;
    }
    echo "Связано: $linked, пропущено (нет в БД): $orphan\n";
}

echo "\nИтого: total={$stats['total']}, downloaded={$stats['downloaded']}, skipped={$stats['skipped']}, failed={$stats['failed']}\n";
if ($stats['no_url'] > 0) {
    echo "Персон без OBJE в GEDCOM: {$stats['no_url']}\n";
}

function download(string $url, string $dest): bool
{
    $data = null;
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_TIMEOUT => 60,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_USERAGENT => 'archive-gedcom-importer/1.0',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        $data = curl_exec($ch);
        $err = curl_error($ch);
        curl_close($ch);
        if ($data === false) {
            fwrite(STDERR, "  curl: $err\n");
            return false;
        }
    } else {
        $ctx = stream_context_create([
            'http' => ['timeout' => 60, 'user_agent' => 'archive-gedcom-importer/1.0', 'follow_location' => 1],
            'ssl' => ['verify_peer' => true, 'verify_peer_name' => true],
        ]);
        $data = @file_get_contents($url, false, $ctx);
        if ($data === false) {
            return false;
        }
    }
    if (strlen($data) < 100) {
        fwrite(STDERR, '  слишком маленький ответ: ' . strlen($data) . " байт\n");
        return false;
    }
    $tmp = tempnam(sys_get_temp_dir(), 'gimg');
    file_put_contents($tmp, $data);
    $info = @getimagesize($tmp);
    @unlink($tmp);
    if ($info === false) {
        fwrite(STDERR, "  не картинка\n");
        return false;
    }
    return file_put_contents($dest, $data) !== false;
}

function slug(string $s): string
{
    $s = mb_strtolower(trim($s));
    $s = preg_replace('/[^\p{L}\p{N}_-]+/u', '_', $s) ?? '';
    $s = preg_replace('/_+/', '_', $s) ?? '';
    return trim($s, '_');
}
