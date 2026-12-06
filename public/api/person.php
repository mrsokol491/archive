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
        $record = GedcomDirectory::findByXref($gedPath, $raw);
        if ($record !== null) {
            $person = $personRepo->findByFp($record['fp']);
            $source = $person !== null ? 'link' : 'gedcom';
        }
    }

    if ($person === null && $source === 'gedcom') {
        // Персоны нет в БД: карточка из GEDCOM-источника (только чтение)
        $person = GedcomCard::fromFile($gedPath, $raw);
        if (is_array($person)) { $person['gedcom_xref'] = '@' . trim($raw, '@') . '@'; }
    }

    if ($person !== null && $source === 'link') {
        $person['source'] = 'link';

        // Объединение: пустые поля БД дополняем датами из GEDCOM (БД всегда приоритетнее)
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
            foreach (['birth' => 'birth_date', 'death' => 'death_date'] as $gedField => $dbField) {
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
        }
        $person['gedcom_xref'] = is_array($record ?? null) ? (string)$record['id'] : (string)($person['gedcom_id'] ?? '');
    } elseif ($person !== null) {
        $person['source'] = $source === 'gedcom' ? 'gedcom' : 'json';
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

    // Аватарка: если основной нет — берём первое отмеченное фото (пока пользователь не задал основную в админке)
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
