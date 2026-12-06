<?php
declare(strict_types=1);
require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Config;
use App\Database;
use App\Kit\GedcomDirectory;

header('Content-Type: application/json; charset=utf-8');
set_time_limit(300); // 5 минут на скачивание

try {
    $root = dirname(__DIR__, 2);
    $gedPath = (string)Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
    $gedPath = str_starts_with($gedPath, '/') ? $gedPath : $root . '/' . $gedPath;

    $individuals = GedcomDirectory::listFromFile($gedPath);
    $pdo = Database::getInstance();
    
    // Получаем связанные персоны
    $stmt = $pdo->query("SELECT id, gedcom_id, main_photo FROM persons WHERE gedcom_id IS NOT NULL AND gedcom_id <> ''");
    $linked = [];
    foreach ($stmt as $row) $linked[$row['gedcom_id']] = $row;

    $downloaded = 0;
    $skipped = 0;
    $photoDir = $root . '/public/media/photos';

    foreach ($individuals as $indi) {
        if (!isset($linked[$indi['id']])) continue;
        if (empty($indi['photo_urls'])) continue;

        $person = $linked[$indi['id']];
        $url = $indi['photo_urls'][0];
        
        $ext = strtolower(pathinfo((string)parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION));
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true)) $ext = 'jpg';
        
        $xref = trim($indi['id'], '@');
        $filename = 'gedcom_' . preg_replace('/[^a-zA-Z0-9_]/', '', $xref) . '.' . $ext;
        $localPath = $photoDir . '/' . $filename;

        if (file_exists($localPath)) {
            $skipped++;
        } else {
            $ctx = stream_context_create(['http' => ['timeout' => 10], 'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]]);
            $data = @file_get_contents($url, false, $ctx);
            if ($data && strlen($data) > 1000) {
                if (!is_dir($photoDir)) mkdir($photoDir, 0775, true);
                if (file_put_contents($localPath, $data)) {
                    $downloaded++;
                } else {
                    $skipped++;
                    continue;
                }
            } else {
                $skipped++;
                continue;
            }
        }

        // Регистрируем в БД и привязываем
        $stmt = $pdo->prepare('INSERT OR IGNORE INTO photos (filename, title, description) VALUES (:f, :t, :d)');
        $stmt->execute([':f' => $filename, ':t' => 'GEDCOM (авто)', ':d' => 'Скачано автоматически']);

        $stmt = $pdo->prepare('SELECT id FROM photos WHERE filename = :f');
        $stmt->execute([':f' => $filename]);
        $photoId = (int)($stmt->fetchColumn() ?: 0);

        if ($photoId > 0) {
            $stmt = $pdo->prepare('INSERT OR IGNORE INTO person_photo (person_id, photo_id) VALUES (:p, :ph)');
            $stmt->execute([':p' => $person['id'], ':ph' => $photoId]);
        }

        if (empty($person['main_photo'])) {
            $stmt = $pdo->prepare('UPDATE persons SET main_photo = :f WHERE id = :i');
            $stmt->execute([':f' => $filename, ':i' => $person['id']]);
        }
    }

    echo json_encode(['ok' => true, 'data' => ['downloaded' => $downloaded, 'skipped' => $skipped]], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
