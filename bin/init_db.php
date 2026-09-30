<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/autoload.php';

use App\Config;
use App\Database;
use App\Logger;

// Инициализация конфига
Config::load(__DIR__ . '/../.env');

$logPath = Config::get('LOG_PATH', __DIR__ . '/../data/logs/app.log');
$logger = new Logger($logPath);
$logger->info('Начало инициализации базы данных');

try {
    $pdo = Database::getInstance();
    
    // Схема БД согласно STANDARD.md
    $schema = <<<SQL
CREATE TABLE IF NOT EXISTS persons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    last_name TEXT NOT NULL,
    first_name TEXT NOT NULL,
    middle_name TEXT,
    birth_date TEXT,
    death_date TEXT,
    gender TEXT,
    main_photo TEXT,
    biography TEXT,
    gedcom_id TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS photo_person (
    photo_filename TEXT NOT NULL,
    person_id INTEGER NOT NULL,
    PRIMARY KEY (photo_filename, person_id),
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS documents (
    filename TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    type TEXT,
    date TEXT,
    description TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS document_person (
    document_filename TEXT NOT NULL,
    person_id INTEGER NOT NULL,
    PRIMARY KEY (document_filename, person_id),
    FOREIGN KEY (document_filename) REFERENCES documents(filename) ON DELETE CASCADE,
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS event_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level TEXT NOT NULL,
    message TEXT NOT NULL,
    context TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
SQL;

    $pdo->exec($schema);
    $logger->info('Схема базы данных успешно создана или проверена');
    echo "✅ База данных инициализирована успешно.\n";
} catch (Exception $e) {
    $logger->error('Ошибка инициализации БД: ' . $e->getMessage());
    echo "❌ Ошибка: " . $e->getMessage() . "\n";
    exit(1);
}
