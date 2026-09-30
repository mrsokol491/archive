<?php

declare(strict_types=1);

namespace App;

class Logger
{
    private string $logPath;

    public function __construct(string $logPath)
    {
        $this->logPath = $logPath;
        $dir = dirname($this->logPath);
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
    }

    public function info(string $message, array $context = []): void
    {
        $this->write('INFO', $message, $context);
    }

    public function error(string $message, array $context = []): void
    {
        $this->write('ERROR', $message, $context);
    }

    public function security(string $message, array $context = []): void
    {
        $this->write('SECURITY', $message, $context);
    }

    private function write(string $level, string $message, array $context): void
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'cli';
        $contextStr = empty($context) ? '' : ' ' . json_encode($context, JSON_UNESCAPED_UNICODE);
        $logLine = sprintf(
            "[%s] %s [%s] %s%s\n",
            date('Y-m-d H:i:s'),
            $level,
            $ip,
            $message,
            $contextStr
        );
        @file_put_contents($this->logPath, $logLine, FILE_APPEND | LOCK_EX);
    }
}
