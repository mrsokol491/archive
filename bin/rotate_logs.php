<?php

declare(strict_types=1);

/**
 * CLI-скрипт для ротации логов.
 * Использование: php bin/rotate_logs.php [макс_размер_в_МБ] [кол-во_бэкапов]
 * Пример: php bin/rotate_logs.php 5 5
 */

require_once __DIR__ . '/../src/autoload.php';

use App\Kit\LogRotator;

$maxSizeMb = (int) ($argv[1] ?? 5);
$maxBackups = (int) ($argv[2] ?? 5);

$maxSizeBytes = $maxSizeMb * 1024 * 1024;

echo "🔄 Проверка логов (лимит: {$maxSizeMb} МБ, бэкапов: {$maxBackups})...\n";

try {
    $rotator = new LogRotator($maxSizeBytes, $maxBackups);
    $stats = $rotator->rotateAll();
    
    if (empty($stats['rotated'])) {
        echo "✅ Ротация не требовалась. Проверено файлов: {$stats['checked']}\n";
    } else {
        echo "✅ Ротация выполнена!\n";
        echo "   Ротированы файлы: " . implode(', ', $stats['rotated']) . "\n";
    }
} catch (Exception $e) {
    echo "❌ Ошибка: " . $e->getMessage() . "\n";
    exit(1);
}
