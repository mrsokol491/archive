<?php

declare(strict_types=1);

namespace App;

use PDO;
use PDOException;

class Database
{
    private static ?PDO $instance = null;

    public static function getInstance(): PDO
    {
        if (self::$instance === null) {
            $dbPath = Config::get('DB_PATH', __DIR__ . '/../data/archive.sqlite');
            $dsn = 'sqlite:' . $dbPath;
            if (!is_file($dbPath) && PHP_SAPI !== 'cli') {
                throw new PDOException('Database file missing: ' . $dbPath . ' (run migrations)');
            }
            
            try {
                $pdo = new PDO($dsn, null, null, [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                ]);
                
                // Оптимизация SQLite согласно STANDARD.md (раздел 6)
                $pdo->exec('PRAGMA journal_mode=WAL;');
                $pdo->exec('PRAGMA busy_timeout=30000;');
                $pdo->exec('PRAGMA synchronous=NORMAL;');
                $pdo->exec('PRAGMA foreign_keys=ON;');
                
                self::$instance = $pdo;
            } catch (PDOException $e) {
                error_log('Database connection failed: ' . $e->getMessage());
                throw $e;
            }
        }
        return self::$instance;
    }
}
