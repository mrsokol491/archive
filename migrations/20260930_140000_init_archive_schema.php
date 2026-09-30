<?php

declare(strict_types=1);

/**
 * Миграция: создание основной схемы базы данных archive.
 * Таблицы: persons, photos, documents, families, person_photo, person_document, person_family.
 */

require_once __DIR__ . '/../src/autoload.php';

use App\Database;
use App\Logger;

$logPath = getenv('LOG_PATH') ?: __DIR__ . '/../data/logs/app.log';
$logger = new Logger($logPath);
$logger->info('Начало миграции: 20260930_140000_init_archive_schema');

try {
    $pdo = Database::getInstance();
    
    $pdo->exec('BEGIN TRANSACTION;');
    
    // Таблица персон
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS persons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            legacy_id TEXT UNIQUE,
            last_name TEXT NOT NULL,
            first_name TEXT NOT NULL,
            middle_name TEXT,
            birth_date TEXT,
            birth_place TEXT,
            death_date TEXT,
            gender TEXT CHECK(gender IN ("male", "female", "unknown")),
            main_photo TEXT,
            biography TEXT,
            gedcom_id TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
    ');
    
    // Таблица фотографий
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS photos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT UNIQUE NOT NULL,
            title TEXT,
            description TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
    ');
    
    // Таблица документов
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT UNIQUE NOT NULL,
            title TEXT NOT NULL,
            type TEXT,
            date TEXT,
            description TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
    ');
    
    // Таблица семей (для GEDCOM)
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS families (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            gedcom_id TEXT UNIQUE NOT NULL,
            husband_id INTEGER,
            wife_id INTEGER,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (husband_id) REFERENCES persons(id) ON DELETE SET NULL,
            FOREIGN KEY (wife_id) REFERENCES persons(id) ON DELETE SET NULL
        );
    ');
    
    // Связующая таблица: персоны <-> фотографии
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS person_photo (
            person_id INTEGER NOT NULL,
            photo_id INTEGER NOT NULL,
            PRIMARY KEY (person_id, photo_id),
            FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE,
            FOREIGN KEY (photo_id) REFERENCES photos(id) ON DELETE CASCADE
        );
    ');
    
    // Связующая таблица: персоны <-> документы
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS person_document (
            person_id INTEGER NOT NULL,
            document_id INTEGER NOT NULL,
            PRIMARY KEY (person_id, document_id),
            FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE,
            FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
        );
    ');
    
    // Связующая таблица: персоны <-> семьи (родители/дети)
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS person_family (
            person_id INTEGER NOT NULL,
            family_id INTEGER NOT NULL,
            role TEXT NOT NULL CHECK(role IN ("husband", "wife", "child")),
            PRIMARY KEY (person_id, family_id, role),
            FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE,
            FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
        );
    ');
    
    // Индексы для ускорения поиска
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_persons_last_name ON persons(last_name);');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_persons_legacy_id ON persons(legacy_id);');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_persons_gedcom_id ON persons(gedcom_id);');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_photos_filename ON photos(filename);');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_documents_filename ON documents(filename);');
    
    $pdo->exec('COMMIT;');
    
    $logger->info('Миграция 20260930_140000 успешно завершена');
    echo "✅ Миграция 20260930_140000_init_archive_schema завершена\n";
    
} catch (Exception $e) {
    $pdo->exec('ROLLBACK;');
    $logger->error('Ошибка миграции: ' . $e->getMessage());
    echo " Ошибка миграции: " . $e->getMessage() . "\n";
    exit(1);
}
