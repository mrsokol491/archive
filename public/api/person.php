<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';

use App\Config;
use App\Kit\GedcomCard;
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

    // Порядок резолва: legacy_id (поиск/галерея) -> числовой PK -> GEDCOM XREF (древо)
    $person = $personRepo->findByLegacyId($raw);
    if ($person === null && ctype_digit($raw)) {
        $person = $personRepo->findById((int)$raw);
    }
    if ($person === null) {
        $person = $personRepo->findByGedcomId($raw);
    }

    if ($person !== null) {
        $person['source'] = !empty($person['gedcom_id']) ? 'link' : 'json';

        // Объединение: пустые поля БД дополняем данными из GEDCOM (БД всегда приоритетнее)
        if (!empty($person['gedcom_id'])) {
            $gc = GedcomCard::fromFile($gedPath, (string)$person['gedcom_id']);
            if ($gc !== null) {
                foreach (['birth_date', 'death_date', 'birth_place', 'middle_name'] as $field) {
                    $dbValue = trim((string)($person[$field] ?? ''));
                    $gedValue = trim((string)($gc[$field] ?? ''));
                    if ($dbValue === '' && $gedValue !== '') {
                        $person[$field] = $gedValue;
                    }
                }
                $dbGender = (string)($person['gender'] ?? '');
                if (($dbGender === '' || $dbGender === 'unknown') && !empty($gc['gender'])) {
                    $person['gender'] = $gc['gender'];
                }
            }
        }
    } else {
        // Персоны нет в БД: карточка из GEDCOM-источника (только чтение)
        $person = GedcomCard::fromFile($gedPath, $raw);
    }

    if (!$person) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Person not found', 'error_code' => 'NOT_FOUND'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // Фото/документы есть только у персон из БД (числовой PK)
    $id = ctype_digit((string)($person['id'] ?? '')) ? (int)$person['id'] : 0;
    $photos = $id > 0 ? (new PhotoRepository())->findByPersonId($id) : [];
    $documents = $id > 0 ? (new DocumentRepository())->findByPersonId($id) : [];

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
