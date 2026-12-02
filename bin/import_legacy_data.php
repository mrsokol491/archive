<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/autoload.php';

use App\Config;
use App\Database;
use App\Logger;

Config::load(__DIR__ . '/../.env');

$logPath = Config::get('LOG_PATH', __DIR__ . '/../data/logs/app.log');
$logger = new Logger($logPath);
$logger->info('Начало импорта legacy-данных из persons.json');

$personsJsonPath = $argv[1] ?? Config::get('PERSONS_JSON', __DIR__ . '/../data/persons.json');

if (!file_exists($personsJsonPath)) {
    echo "❌ Файл $personsJsonPath не найден\n";
    exit(1);
}

$rawData = json_decode(file_get_contents($personsJsonPath), true);
if (!is_array($rawData)) {
    echo "❌ Ошибка парсинга JSON\n";
    exit(1);
}

/**
 * Нормализация значения пола к формату БД: male|female|unknown.
 */
function normalizeGender(mixed $value): string
{
    if ($value === null || $value === '') {
        return 'unknown';
    }
    $v = mb_strtolower(trim((string) $value));
    return match (true) {
        in_array($v, ['male', 'м', 'мужской', 'man', 'boy', 'муж'], true) => 'male',
        in_array($v, ['female', 'ж', 'женский', 'woman', 'girl', 'жен'], true) => 'female',
        default => 'unknown',
    };
}

/**
 * Нормализация legacy_id: убираем пробелы, приводим к строке.
 */
function normalizeLegacyId(mixed $value): string
{
    return trim((string) $value);
}

$persons = $rawData['persons'] ?? [];
$photosMetadata = $rawData['photosMetadata'] ?? [];
$documentsMetadata = $rawData['documentsMetadata'] ?? [];

echo "📊 Найдено: " . count($persons) . " персон, " . count($photosMetadata) . " фото, " . count($documentsMetadata) . " документов\n";

try {
    $pdo = Database::getInstance();

    // === 1. Импорт персон ===
    // Используем exec() с экранированием, чтобы ошибка на одной записи
    // не ломала весь prepared statement.
    $importedPersons = 0;
    $skippedPersons = 0;

    foreach ($persons as $person) {
        $legacyId = normalizeLegacyId($person['id'] ?? '');
        $lastName = trim((string) ($person['lastName'] ?? ''));
        $firstName = trim((string) ($person['firstName'] ?? ''));
        $middleName = $person['middleName'] ?? null;
        $birthDate = $person['birthDate'] ?? null;
        $birthPlace = $person['birthPlace'] ?? null;
        $deathDate = $person['deathDate'] ?? null;
        $gender = normalizeGender($person['gender'] ?? null);
        $mainPhoto = $person['mainPhoto'] ?? null;
        $biography = $person['biography'] ?? null;
        $gedcomId = $person['gedcomId'] ?? null;

        // Если имя или фамилия пустые — подставляем заглушку (NOT NULL в схеме)
        if ($lastName === '') {
            $lastName = 'Неизвестно';
        }
        if ($firstName === '') {
            $firstName = 'Неизвестно';
        }

        $sql = sprintf(
            "INSERT OR IGNORE INTO persons (legacy_id, last_name, first_name, middle_name, birth_date, birth_place, death_date, gender, main_photo, biography, gedcom_id) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
            $pdo->quote($legacyId),
            $pdo->quote($lastName),
            $pdo->quote($firstName),
            $middleName === null ? 'NULL' : $pdo->quote((string) $middleName),
            $birthDate === null ? 'NULL' : $pdo->quote((string) $birthDate),
            $birthPlace === null ? 'NULL' : $pdo->quote((string) $birthPlace),
            $deathDate === null ? 'NULL' : $pdo->quote((string) $deathDate),
            $pdo->quote($gender),
            $mainPhoto === null ? 'NULL' : $pdo->quote((string) $mainPhoto),
            $biography === null ? 'NULL' : $pdo->quote((string) $biography),
            $gedcomId === null ? 'NULL' : $pdo->quote((string) $gedcomId)
        );

        try {
            $pdo->exec($sql);
            $importedPersons++;
        } catch (PDOException $e) {
            $skippedPersons++;
            echo "⚠️ Пропущена персона ID={$person['id']}: " . $e->getMessage() . "\n";
        }
    }

    echo "✅ Импортировано персон: $importedPersons (пропущено: $skippedPersons)\n";

    // === 2. Импорт фотографий и связей ===
    $photoStmt = $pdo->prepare('INSERT OR IGNORE INTO photos (filename, title, description) VALUES (:filename, :title, :description)');
    $photoIdStmt = $pdo->prepare('SELECT id FROM photos WHERE filename = :filename');
    $personPhotoStmt = $pdo->prepare('INSERT OR IGNORE INTO person_photo (person_id, photo_id) VALUES (:person_id, :photo_id)');
    $newPersonIdStmt = $pdo->prepare('SELECT id FROM persons WHERE legacy_id = :legacy_id');

    $importedPhotos = 0;
    foreach ($photosMetadata as $filename => $personIds) {
        $photoStmt->execute([
            ':filename' => $filename,
            ':title' => pathinfo($filename, PATHINFO_FILENAME),
            ':description' => null,
        ]);

        $photoIdStmt->execute([':filename' => $filename]);
        $photo = $photoIdStmt->fetch();

        if ($photo && is_array($personIds)) {
            foreach ($personIds as $legacyPersonId) {
                $newPersonIdStmt->execute([':legacy_id' => normalizeLegacyId($legacyPersonId)]);
                $personRow = $newPersonIdStmt->fetch();

                if ($personRow) {
                    $personPhotoStmt->execute([
                        ':person_id' => (int) $personRow['id'],
                        ':photo_id' => (int) $photo['id'],
                    ]);
                }
            }
        }
        $importedPhotos++;
    }
    echo "✅ Импортировано фотографий: $importedPhotos\n";

    // === 3. Импорт документов и связей ===
    $docStmt = $pdo->prepare('INSERT OR IGNORE INTO documents (filename, title, type, date, description) VALUES (:filename, :title, :type, :date, :description)');
    $docIdStmt = $pdo->prepare('SELECT id FROM documents WHERE filename = :filename');
    $personDocStmt = $pdo->prepare('INSERT OR IGNORE INTO person_document (person_id, document_id) VALUES (:person_id, :document_id)');

    $importedDocs = 0;
    foreach ($documentsMetadata as $filename => $meta) {
        if (!is_array($meta)) {
            $meta = [];
        }
        $docStmt->execute([
            ':filename' => $filename,
            ':title' => $meta['title'] ?? pathinfo($filename, PATHINFO_FILENAME),
            ':type' => $meta['type'] ?? null,
            ':date' => $meta['date'] ?? null,
            ':description' => $meta['description'] ?? null,
        ]);

        $docIdStmt->execute([':filename' => $filename]);
        $doc = $docIdStmt->fetch();

        if ($doc && isset($meta['people']) && is_array($meta['people'])) {
            foreach ($meta['people'] as $legacyPersonId) {
                $newPersonIdStmt->execute([':legacy_id' => normalizeLegacyId($legacyPersonId)]);
                $personRow = $newPersonIdStmt->fetch();

                if ($personRow) {
                    $personDocStmt->execute([
                        ':person_id' => (int) $personRow['id'],
                        ':document_id' => (int) $doc['id'],
                    ]);
                }
            }
        }
        $importedDocs++;
    }
    echo "✅ Импортировано документов: $importedDocs\n";

    $logger->info("Импорт завершён: $importedPersons персон, $importedPhotos фото, $importedDocs документов");
    echo "✅ Импорт legacy-данных успешно завершён\n";

} catch (Exception $e) {
    $logger->error('Ошибка импорта: ' . $e->getMessage());
    echo "❌ Ошибка импорта: " . $e->getMessage() . "\n";
    exit(1);
}
