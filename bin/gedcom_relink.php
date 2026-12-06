<?php

declare(strict_types=1);

/**
 * Перепривязка существующих связей persons.gedcom_id → persons.gedcom_fp.
 * Если старый XREF не найден в текущем .ged — fuzzy-поиск по имени/датам.
 * 
 * Использование: php bin/gedcom_relink.php [--dry-run]
 */

require_once __DIR__ . '/../src/autoload.php';

use App\Config;
use App\Database;
use App\Kit\GedcomDirectory;
use App\Logger;

$dryRun = in_array('--dry-run', $argv, true);

$logger = new Logger(dirname(__DIR__) . '/data/logs/app.log');
$logger->info('Начало gedcom_relink (dry_run=' . ($dryRun ? 'yes' : 'no') . ')');

$pdo = Database::getInstance();

$root = dirname(__DIR__);
$ged = (string) Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
$gedPath = str_starts_with($ged, '/') ? $ged : $root . '/' . $ged;

if (!is_file($gedPath)) {
    echo "❌ Файл GEDCOM не найден: $gedPath\n";
    exit(1);
}

echo "📄 GEDCOM: $gedPath\n";
echo "Режим: " . ($dryRun ? "DRY RUN (только анализ)" : "ЗАПИСЬ в БД") . "\n\n";

// Загружаем каталог INDI из .ged
$gedcomPeople = GedcomDirectory::listFromFile($gedPath);
echo "Персон в GEDCOM: " . count($gedcomPeople) . "\n";

// Карты для поиска: XREF → запись, нормализованное имя → список записей
$byXref = [];
$byName = [];
foreach ($gedcomPeople as $p) {
    $bare = trim($p['id'], '@');
    $byXref[$bare] = $p;
    $nameKey = mb_strtolower(trim(($p['surname'] ?? '') . ' ' . ($p['given'] ?? '')));
    if ($nameKey !== '') {
        $byName[$nameKey][] = $p;
    }
}

// Выбираем все связи из БД
$stmt = $pdo->query('SELECT id, legacy_id, gedcom_id, last_name, first_name, birth_date FROM persons WHERE gedcom_id IS NOT NULL AND gedcom_id <> ""');
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

echo "Связей в БД: " . count($rows) . "\n\n";

$relinked = 0;
$manual = [];

foreach ($rows as $row) {
    $personId = (int) $row['id'];
    $legacyId = $row['legacy_id'];
    $oldXref = trim($row['gedcom_id'], '@');
    $name = trim(($row['last_name'] ?? '') . ' ' . ($row['first_name'] ?? ''));
    $birthDate = $row['birth_date'] ?? '';

    echo "ID $personId ($legacyId): $name [$oldXref] -> ";

    // 1. Прямой поиск по XREF
    if (isset($byXref[$oldXref])) {
        $match = $byXref[$oldXref];
        $fp = computeFingerprint($match);
        echo "✅ найден ($oldXref), fp=$fp\n";
        if (!$dryRun) {
            $update = $pdo->prepare('UPDATE persons SET gedcom_fp = :fp WHERE id = :id');
            $update->execute([':fp' => $fp, ':id' => $personId]);
        }
        $relinked++;
        continue;
    }

    // 2. Fuzzy-поиск: нормализованное имя + дата рождения
    $nameKey = mb_strtolower($name);
    $candidates = $byName[$nameKey] ?? [];
    
    if (count($candidates) === 1) {
        $match = $candidates[0];
        $fp = computeFingerprint($match);
        echo "⚠️ XREF не найден, но имя уникально, fp=$fp\n";
        if (!$dryRun) {
            $update = $pdo->prepare('UPDATE persons SET gedcom_fp = :fp WHERE id = :id');
            $update->execute([':fp' => $fp, ':id' => $personId]);
        }
        $relinked++;
        continue;
    }

    if (count($candidates) > 1) {
        // Фильтруем по дате рождения (если есть)
        if ($birthDate !== '') {
            $normBirth = GedcomDirectory::normalizeDate($birthDate);
            $filtered = array_filter($candidates, fn($c) => $c['birth'] === $normBirth);
            if (count($filtered) === 1) {
                $match = reset($filtered);
                $fp = computeFingerprint($match);
                echo "⚠️ несколько тёзок, но дата уникальна, fp=$fp\n";
                if (!$dryRun) {
                    $update = $pdo->prepare('UPDATE persons SET gedcom_fp = :fp WHERE id = :id');
                    $update->execute([':fp' => $fp, ':id' => $personId]);
                }
                $relinked++;
                continue;
            }
        }
    }

    echo "❌ MANUAL: требуется ручная привязка\n";
    $manual[] = [
        'id' => $personId,
        'legacy_id' => $legacyId,
        'name' => $name,
        'old_xref' => $oldXref,
        'birth_date' => $birthDate,
    ];
}

echo "\n--- ИТОГО ---\n";
echo "Перепривязано: $relinked\n";
echo "Требуют ручной привязки: " . count($manual) . "\n";

if (count($manual) > 0) {
    echo "\n--- MANUAL LIST ---\n";
    foreach ($manual as $m) {
        echo "ID {$m['id']} (legacy={$m['legacy_id']}): {$m['name']} [old={$m['old_xref']}] birth={$m['birth_date']}\n";
    }
}

$logger->info('gedcom_relink завершён: relinked=' . $relinked . ' manual=' . count($manual));

/**
 * Fingerprint: SHA1 от нормализованных данных персоны.
 */
function computeFingerprint(array $p): string
{
    $parts = [
        mb_strtolower($p['surname'] ?? ''),
        mb_strtolower($p['given'] ?? ''),
        $p['sex'] ?? '',
        $p['birth'] ?? '',
        $p['death'] ?? '',
    ];
    return sha1(implode('|', $parts));
}
