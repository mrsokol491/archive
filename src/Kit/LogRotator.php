<?php

declare(strict_types=1);

namespace App\Kit;

/**
 * Менеджер ротации логов (kit/log).
 * Предотвращает бесконечный рост файлов логов.
 */
class LogRotator
{
    private string $logDir;
    private int $maxSizeBytes;
    private int $maxBackups;

    public function __construct(int $maxSizeBytes = 5242880, int $maxBackups = 5)
    {
        $this->logDir = dirname(__DIR__, 2) . '/data/logs';
        $this->maxSizeBytes = $maxSizeBytes; // По умолчанию 5 МБ
        $this->maxBackups = $maxBackups;     // Хранить 5 последних архивов
        
        if (!is_dir($this->logDir)) {
            mkdir($this->logDir, 0755, true);
        }
    }

    /**
     * Проверяет и ротирует все .log файлы в директории.
     *
     * @return array Статистика ротации
     */
    public function rotateAll(): array
    {
        $files = glob($this->logDir . '/*.log');
        $rotated = [];

        foreach ($files as $file) {
            if (filesize($file) > $this->maxSizeBytes) {
                $this->rotateFile($file);
                $rotated[] = basename($file);
            }
        }

        return [
            'checked' => count($files),
            'rotated' => $rotated,
        ];
    }

    /**
     * Ротирует конкретный файл.
     */
    private function rotateFile(string $filePath): void
    {
        $baseName = basename($filePath);
        $dirName = dirname($filePath);

        // Удаляем самый старый бэкап, если превышен лимит
        $oldestBackup = $dirName . '/' . $baseName . '.' . $this->maxBackups;
        if (file_exists($oldestBackup)) {
            unlink($oldestBackup);
        }

        // Сдвигаем существующие бэкапы: .log.4 -> .log.5, .log.3 -> .log.4 и т.д.
        for ($i = $this->maxBackups - 1; $i >= 1; $i--) {
            $oldName = $dirName . '/' . $baseName . '.' . $i;
            $newName = $dirName . '/' . $baseName . '.' . ($i + 1);
            if (file_exists($oldName)) {
                rename($oldName, $newName);
            }
        }

        // Переименовываем текущий лог в .log.1
        rename($filePath, $dirName . '/' . $baseName . '.1');
        
        // Создаём новый пустой файл с правильными правами
        touch($filePath);
        chmod($filePath, 0644);
    }
}
