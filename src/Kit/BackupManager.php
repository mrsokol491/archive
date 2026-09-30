<?php

declare(strict_types=1);

namespace App\Kit;

use App\Database;
use App\Logger;
use Exception;

/**
 * Менеджер бэкапов SQLite (kit/backup).
 * Реализует VACUUM INTO + SHA256-мета-файл согласно STANDARD.md.
 */
class BackupManager
{
    private string $backupDir;
    private Logger $logger;

    public function __construct()
        {
        $this->backupDir = dirname(__DIR__, 2) . '/data/backups';
        if (!is_dir($this->backupDir)) {
            mkdir($this->backupDir, 0755, true);
        }
        $this->logger = new Logger(dirname(__DIR__, 2) . '/data/logs/app.log');
    }

    /**
     * Создает бэкап текущей базы данных.
     *
     * @return array Метаданные созданного бэкапа
     * @throws Exception
     */
    public function createBackup(): array
    {
        $timestamp = date('Ymd_His');
        $backupDb = $this->backupDir . '/' . $timestamp . '.sqlite';
        $metaFile = $this->backupDir . '/' . $timestamp . '.meta.json';
        
        // Путь к исходной БД (берем из стандартного расположения или можно вынести в Config)
        $sourceDb = dirname(__DIR__, 2) . '/data/archive.sqlite';

        try {
            $pdo = Database::getInstance();
            
            // VACUUM INTO создает компактную копию без мусора. 
            // Файл назначения НЕ должен существовать.
            $pdo->exec("VACUUM INTO '" . str_replace("'", "''", $backupDb) . "'");

            if (!file_exists($backupDb)) {
                throw new Exception('Файл бэкапа не был создан');
            }

            $hash = hash_file('sha256', $backupDb);
            $size = filesize($backupDb);

            $meta = [
                'timestamp' => $timestamp,
                'source_file' => basename($sourceDb),
                'size_bytes' => $size,
                'sha256' => $hash,
                'schema_version' => '1.0',
            ];

            file_put_contents($metaFile, json_encode($meta, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
            
            $this->logger->info("Backup created successfully: {$timestamp}.sqlite ({$size} bytes)");
            
            return $meta;

        } catch (Exception $e) {
            $this->logger->error('Backup failed: ' . $e->getMessage());
            // Очищаем неполный файл, если он был создан
            if (file_exists($backupDb)) {
                unlink($backupDb);
            }
            throw $e;
        }
    }

    /**
     * Возвращает список доступных бэкапов.
     */
    public function getList(): array
    {
        $backups = [];
        $files = glob($this->backupDir . '/*.meta.json');
        
        foreach ($files as $file) {
            $meta = json_decode(file_get_contents($file), true);
            if ($meta) {
                $backups[] = $meta;
            }
        }
        
        // Сортируем по времени (новые сверху)
        usort($backups, fn($a, $b) => strcmp($b['timestamp'], $a['timestamp']));
        
        return $backups;
    }
}
