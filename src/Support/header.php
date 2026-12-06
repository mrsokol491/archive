<?php
declare(strict_types=1);
require_once __DIR__ . '/../bootstrap.php';
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/functions.php';

$pageTitle = $pageTitle ?? 'Онлайн-архив';
$pageClass = $pageClass ?? '';
?>
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <?= \App\Support\Url::baseMetaTag() ?>
    <link rel="icon" href="<?= \App\Support\Url::to('/favicon.ico') ?>">
    <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES, 'UTF-8') ?>">
    <title><?= htmlspecialchars($pageTitle, ENT_QUOTES, 'UTF-8') ?></title>
    <link rel="stylesheet" href="<?= WEB_CSS_PATH ?>/common.css">
    <?php if (!empty($pageCss)): ?>
    <link rel="stylesheet" href="<?= WEB_CSS_PATH ?>/<?= htmlspecialchars($pageCss, ENT_QUOTES, 'UTF-8') ?>">
    <?php endif; ?>
    <?php if (!empty($pageJsModule) && !empty($pageJs)): ?>
    <script type="module" src="<?= WEB_JS_PATH ?>/<?= htmlspecialchars($pageJs, ENT_QUOTES, 'UTF-8') ?>"></script>
    <?php $pageJs = null; ?>
    <?php endif; ?>
</head>
<body<?= !empty($pageClass) ? ' class="' . htmlspecialchars((string) $pageClass, ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
    <header class="site-header">
        <div class="container site-header-row">
            <a href="<?= WEB_PROJECT_PATH ?>/index.php" class="site-title">🏛️ Онлайн-архив</a>
            <nav class="site-nav">
                <a class="nav-link" href="<?= WEB_PROJECT_PATH ?>/index.php">Поиск</a>
                <a class="nav-link" href="<?= WEB_PROJECT_PATH ?>/tree.php">Древо</a>
                <a class="nav-link nav-admin" href="<?= WEB_PROJECT_PATH ?>/admin.php">⚙️ Админ-панель</a>
            </nav>
        </div>
    </header>
    <main class="<?= htmlspecialchars($pageMainClass ?? 'container', ENT_QUOTES, 'UTF-8') ?>">
