<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Построение URL с учётом BASE_PATH (интеграция с хабом).
 * Использование: Url::to('/admin/index.php'), Url::asset('/assets/css/common.css')
 */
class Url
{
    /**
     * Абсолютный URL внутри проекта (с префиксом BASE_PATH).
     */
    public static function to(string $path): string
    {
        $path = '/' . ltrim($path, '/');
        return BASE_PATH . $path;
    }

    /**
     * URL ассета (css/js/изображения).
     */
    public static function asset(string $path): string
    {
        return self::to('/assets' . $path);
    }

    /**
     * URL API-эндпоинта.
     */
    public static function api(string $endpoint): string
    {
        return self::to('/api/' . ltrim($endpoint, '/'));
    }

    /**
     * Мета-тег для передачи BASE_PATH в JS (без window-глобалов).
     */
    public static function baseMetaTag(): string
    {
        return '<meta name="app-base" content="' . htmlspecialchars(BASE_PATH, ENT_QUOTES, 'UTF-8') . '">';
    }
}
