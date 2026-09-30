<?php

declare(strict_types=1);

/**
 * CLI-скрипт для создания бэкапа базы данных.
 * Использование: php bin/backup.php
 */

require_once __DIR__ . '/../src/autoload.php';

use App\Kit\BackupManager;

echo "🔄 Запуск создания бэкапа...\n";

try {
    $manager = new BackupManager();
    $meta = $manager->createBackup();
    
    echo "✅ Бэкап успешно создан!\n";
    echo "   Файл: {$meta['timestamp']}.sqlite\n";
    echo "   Размер: " . number_format($meta['size_bytes']) . " байт\n";
    echo "   SHA256: {$meta['sha256']}\n";
    
} catch (Exception $e) {
    echo "❌ Ошибка создания бэкапа: " . $e->getMessage() . "\n";
    exit(1);
}
