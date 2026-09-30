<?php

declare(strict_types=1);

/**
 * CLI-скрипт импорта GEDCOM в БД.
 * Использование: php bin/import_gedcom.php [путь к .ged файлу]
 */

require_once __DIR__ . '/../src/autoload.php';

use App\Kit\GedcomParser;

echo "🔄 Запуск импорта GEDCOM...\n";

// Путь к файлу (аргумент или по умолчанию)
$gedcomPath = $argv[1] ?? null;

if ($gedcomPath === null) {
    // Путь по умолчанию из .env
    $envPath = __DIR__ . '/../.env';
    if (file_exists($envPath)) {
        $envContent = file_get_contents($envPath);
        if (preg_match('/^GEDCOM_FILE=(.+)$/m', $envContent, $matches)) {
            $gedcomPath = trim($matches[1]);
        }
    }
    
    if ($gedcomPath === null || !file_exists($gedcomPath)) {
        $gedcomPath = __DIR__ . '/../Doc/GEDCOM/family.ged';
    }
}

if (!file_exists($gedcomPath)) {
    echo "❌ GEDCOM файл не найден: {$gedcomPath}\n";
    echo "Использование: php bin/import_gedcom.php /путь/к/файлу.ged\n";
    exit(1);
}

echo "📄 Файл: {$gedcomPath}\n";

try {
    $parser = new GedcomParser();
    $stats = $parser->parseAndImport($gedcomPath);
    
    echo "✅ Импорт завершён успешно!\n";
    echo "   Персон в файле: {$stats['individuals_parsed']}\n";
    echo "   Семей в файле: {$stats['families_parsed']}\n";
    echo "   Семей импортировано: {$stats['families_imported']}\n";
    echo "   Связей импортировано: {$stats['links_imported']}\n";
    
} catch (Exception $e) {
    echo "❌ Ошибка импорта: " . $e->getMessage() . "\n";
    exit(1);
}
