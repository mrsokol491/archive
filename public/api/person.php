<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';

use App\Config;
use App\Kit\GedcomCard;
use App\Kit\GedcomDirectory;
use App\Repository\PersonRepository;
use App\Repository\PhotoRepository;
use App\Repository\DocumentRepository;

header('Content-Type: application/json; charset=utf-8');

try {
    $raw = trim((string)($_GET['id'] ?? ''));
    if ($raw === '') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Invalid person ID', 'error_code' => 'INVALID_ID'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $root = dirname(__DIR__, 2);
    $ged = (string) Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
    $gedPath = str_starts_with($ged, '/') ? $ged : $root . '/' . $ged;

    $personRepo = new PersonRepository();

    // Порядок резолва: legacy_id (поиск/галерея) -> числовой PK -> XREF через fingerprint (древо)
    $person = $personRepo->findByLegacyId($raw);
    $source = 'json';

    if ($person === null && ctype_digit($raw)) {
        $person = $personRepo->findById((int)$raw);
    }

    // XREF в любом написании: I436, @I436@ (не цифровое — иначе это PK/legacy)
    if ($person === null && !ctype_digit($raw) && preg_match('/^@?[A-Za-z0-9_]+@?$/', $raw)) {
        // 1. Сначала ищем напрямую по gedcom_id (XREF). Это самый надежный способ,
        //    так как ID не меняется при редактировании персоны.
        $person = $personRepo->findByGedcomId($raw);
        
        if ($person !== null) {
            $source = 'link';
        } else {
            // 2. Если не нашли, ищем по fingerprint (для совместимости или если gedcom_id не проставлен)
            $record = GedcomDirectory::findByXref($gedPath, $raw);
            if ($record !== null) {
                $person = $personRepo->findByFp($record['fp']);
                $source = $person !== null ? 'link' : 'gedcom';
            }
        }
    }

    if ($person === null && $source === 'gedcom') {
        // Персоны нет в БД: карточка из GEDCOM-источника (только чтение)
        $person = GedcomCard::fromFile($gedPath, $raw);
        if (is_array($person)) { $person['gedcom_xref'] = '@' . trim($raw, '@') . '@'; }
    }

    if ($person !== null) {
        // Если у персоны есть любая связь с GEDCOM, мы должны попытаться слить данные
        $hasGedcomLink = !empty($person['gedcom_id']) || !empty($person['gedcom_fp']);

        if ($hasGedcomLink || $source === 'link') {
            $person['source'] = 'link';

            // Объединение: пустые поля БД дополняем данными из GEDCOM (БД всегда приоритетнее)
            $record = GedcomDirectory::findByXref($gedPath, (string)($person['gedcom_id'] ?? ''));
            if ($record === null && !empty($person['gedcom_fp'])) {
                foreach (GedcomDirectory::listFromFile($gedPath) as $candidate) {
                    if ($candidate['fp'] === $person['gedcom_fp']) {
                        $record = $candidate;
                        break;
                    }
                }
            }
            if ($record !== null) {
                // Даты и места: пустые поля БД дополняем из GEDCOM
                $pairs = [
                    'birth'       => 'birth_date',
                    'birth_place' => 'birth_place',
                    'death'       => 'death_date',
                    'death_place' => 'death_place',
                ];
                foreach ($pairs as $gedField => $dbField) {
                    $dbValue = trim((string)($person[$dbField] ?? ''));
                    $gedValue = trim((string)($record[$gedField] ?? ''));
                    if ($dbValue === '' && $gedValue !== '') {
                        $person[$dbField] = $gedValue;
                    }
                }

                $dbGender = (string)($person['gender'] ?? '');
                if (($dbGender === '' || $dbGender === 'unknown') && !empty($record['sex'])) {
                    $person['gender'] = $record['sex'] === 'M' ? 'male' : ($record['sex'] === 'F' ? 'female' : 'unknown');
                }

                // Фотографии из GEDCOM
                if (!empty($record['photo_urls'])) {
                    $urls = array_values(array_filter($record['photo_urls'], static fn($u) => is_string($u) && $u !== ''));
                    if ($urls !== []) {
                        $person['gedcom_photo_urls'] = $urls;
                    }
                }
            }
            $person['gedcom_xref'] = is_array($record ?? null) ? (string)$record['id'] : (string)($person['gedcom_id'] ?? '');
        } else {
            $person['source'] = $source === 'gedcom' ? 'gedcom' : 'json';
        }
    }

    if (!$person) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Person not found', 'error_code' => 'NOT_FOUND'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // Фото/документы: числовой PK из БД
    $id = isset($person['id']) && ctype_digit((string)$person['id']) ? (int)$person['id'] : 0;
    $photos = $id > 0 ? (new PhotoRepository())->findByPersonId($id) : [];
    $documents = $id > 0 ? (new DocumentRepository())->findByPersonId($id) : [];

    // Защита от GEDCOM-ссылок и битых путей в main_photo
    if (str_starts_with((string)($person['main_photo'] ?? ''), 'http')) {
        $person['main_photo'] = '';
    } elseif (!empty($person['main_photo'])) {
        $localFile = dirname(__DIR__) . '/media/photos/' . $person['main_photo'];
        if (!file_exists($localFile)) {
            $person['main_photo'] = ''; // Файла нет (удален или перенесен)
        }
    }

    // Автоскачивание фото из GEDCOM (если нет локальных и main_photo пуст)
    if ($id > 0 && empty($photos) && trim((string)($person['main_photo'] ?? '')) === '' && !empty($person['gedcom_photo_urls'])) {
        $url = $person['gedcom_photo_urls'][0];
        $ext = strtolower(pathinfo((string)parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION));
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true)) $ext = 'jpg';
        
        $xref = trim((string)($record['id'] ?? ''), '@');
        $filename = 'gedcom_' . preg_replace('/[^a-zA-Z0-9_]/', '', $xref) . '.' . $ext;
        $localPath = dirname(__DIR__) . '/media/photos/' . $filename;

        $downloaded = false;
        if (file_exists($localPath)) {
            $downloaded = true;
        } else {
            // Скачиваем (с таймаутом 5 сек)
            $ctx = stream_context_create(['http' => ['timeout' => 5], 'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]]);
            $data = @file_get_contents($url, false, $ctx);
            if ($data !== false && strlen($data) > 1000) {
                @mkdir(dirname($localPath), 0775, true);
                if (@file_put_contents($localPath, $data)) {
                    $downloaded = true;
                }
            }
        }

        if ($downloaded) {
            // Регистрируем в БД
            $pdo = \App\Database::getInstance();
            $stmt = $pdo->prepare('INSERT OR IGNORE INTO photos (filename, title, description) VALUES (:f, :t, :d)');
            $stmt->execute([':f' => $filename, ':t' => 'GEDCOM (авто)', ':d' => 'Скачано автоматически']);
            
            $stmt = $pdo->prepare('SELECT id FROM photos WHERE filename = :f');
            $stmt->execute([':f' => $filename]);
            $photoId = (int)($stmt->fetchColumn() ?: 0);
            
            if ($photoId > 0) {
                $stmt = $pdo->prepare('INSERT OR IGNORE INTO person_photo (person_id, photo_id) VALUES (:p, :ph)');
                $stmt->execute([':p' => $id, ':ph' => $photoId]);
            }
            
            // Обновляем person
            $stmt = $pdo->prepare('UPDATE persons SET main_photo = :f WHERE id = :i');
            $stmt->execute([':f' => $filename, ':i' => $id]);
            $person['main_photo'] = $filename;
            $person['avatar_source'] = 'gedcom_auto';

            // Перечитываем фото
            $photos = (new PhotoRepository())->findByPersonId($id);
        }
    }

    // Аватарка: если основной нет — берём первое отмеченное фото
    if ($id > 0 && trim((string)($person['main_photo'] ?? '')) === '' && $photos !== []) {
        $person['main_photo'] = (string)$photos[0]['filename'];
        $person['avatar_source'] = 'photo_fallback';
    }

    // Обратная совместимость: если основной аватар задан, но этого фото нет в списке — добавляем его
    if ($id > 0) {
        $mainPhotoName = trim((string)($person['main_photo'] ?? ''));
        if ($mainPhotoName !== '') {
            $already = false;
            foreach ($photos as $ph) {
                if ((string)($ph['filename'] ?? '') === $mainPhotoName) { $already = true; break; }
            }
            if (!$already) {
                $avatarRow = null;
                try {
                    $pdo = \App\Database::getInstance();
                    $stmt = $pdo->prepare('SELECT id, filename, title, description FROM photos WHERE filename = :f LIMIT 1');
                    $stmt->execute([':f' => $mainPhotoName]);
                    $avatarRow = $stmt->fetch(\PDO::FETCH_ASSOC) ?: null;
                } catch (\Throwable $e) {
                    $avatarRow = null;
                }
                if ($avatarRow === null) {
                    $avatarRow = ['id' => 0, 'filename' => $mainPhotoName, 'title' => null, 'description' => null];
                }
                $avatarRow['is_avatar'] = true;
                array_unshift($photos, $avatarRow);
            }
        }
    }

    echo json_encode([
        'ok' => true,
        'data' => [
            'person' => $person,
            'photos' => $photos,
            'documents' => $documents,
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Internal server error', 'error_code' => 'INTERNAL_ERROR'], JSON_UNESCAPED_UNICODE);
}
