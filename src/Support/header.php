<?php
declare(strict_types=1);
require_once __DIR__ . '/../config.php'; 

$pageTitle = $pageTitle ?? 'Онлайн-архив';
?>
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES, 'UTF-8') ?>">
    <meta name="csrf-token" content="<?= htmlspecialchars(csrfToken(), ENT_QUOTES, 'UTF-8') ?>">
    <title><?php echo htmlspecialchars($pageTitle); ?></title>
    
    <!-- ИСПРАВЛЕННЫЕ ПУТИ К CSS -->
    <link rel="stylesheet" href="<?php echo WEB_CSS_PATH; ?>/common.css">
    <?php if (isset($pageCss)): ?>
        <link rel="stylesheet" href="<?php echo WEB_CSS_PATH; ?>/<?php echo htmlspecialchars($pageCss); ?>">
    <?php endif; ?>
</head>
<body>
    <header>
        <div class="container" style="display: flex; justify-content: space-between; align-items: center;">
            <a href="<?php echo WEB_PROJECT_PATH; ?>/index.php" class="back-link" style="font-size: 1.2rem; font-weight: bold; text-decoration: none; color: white;">
                🏛️ Онлайн-архив
            </a>
            <nav>
                <a href="<?php echo WEB_PROJECT_PATH; ?>/index.php" style="color: white; margin-right: 15px; text-decoration: none;">Поиск</a>
                <a href="<?php echo WEB_PROJECT_PATH; ?>/tree.php" style="color: white; margin-right: 15px; text-decoration: none;">Древо</a>
                <a href="<?php echo WEB_PROJECT_PATH; ?>/admin.php" style="color: #fbbf24; text-decoration: none; font-weight: bold;">⚙️ Админ-панель</a>
            </nav>
        </div>
    </header>
    <main class="container">