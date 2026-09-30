<?php

declare(strict_types=1);

/**
 * Проверка доступа к админ-панели.
 * P0: пароль через password_verify() с хэшем из .env.
 */

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/config.php';

if (!isset($_SESSION['admin_logged_in']) || $_SESSION['admin_logged_in'] !== true) {

    if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['username'], $_POST['password'])) {
        $username = (string) $_POST['username'];
        $password = (string) $_POST['password'];

        $loginOk = hash_equals(ADMIN_USER, $username);
        $passOk  = ADMIN_PASS_HASH !== '' && password_verify($password, ADMIN_PASS_HASH);

        if ($loginOk && $passOk) {
            session_regenerate_id(true);
            $_SESSION['admin_logged_in'] = true;
            logSecurity('admin login ok: ' . $username);
            header('Location: ' . \App\Support\Url::to('/admin/index.php'));
            exit;
        }

        logSecurity('admin login FAILED: ' . $username);
        $error = 'Неверный логин или пароль';
    }
    ?>
    <!DOCTYPE html>
    <html lang="ru">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <?= \App\Support\Url::baseMetaTag() ?>
        <title>Вход в админ-панель</title>
        <link rel="stylesheet" href="<?= \App\Support\Url::asset('/css/common.css') ?>">
        <style>
            .login-box { max-width: 400px; margin: 100px auto; padding: 30px; background: white; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.1); }
            .login-box h2 { text-align: center; margin-bottom: 20px; color: #2c3e50; }
            .login-box input { width: 100%; padding: 12px; margin-bottom: 15px; border: 1px solid #ddd; border-radius: 6px; box-sizing: border-box; }
            .login-box button { width: 100%; padding: 12px; background: #3498db; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 16px; }
            .login-box button:hover { background: #2980b9; }
            .error-msg { color: #e74c3c; text-align: center; margin-bottom: 15px; font-size: 14px; }
        </style>
    </head>
    <body>
        <div class="login-box">
            <h2>🔒 Вход для администратора</h2>
            <?php if (isset($error)): ?>
                <div class="error-msg"><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></div>
            <?php endif; ?>
            <form method="POST">
                <input type="text" name="username" placeholder="Логин" required autofocus>
                <input type="password" name="password" placeholder="Пароль" required>
                <button type="submit">Войти</button>
            </form>
            <p style="text-align: center; margin-top: 20px;">
                <a href="<?= \App\Support\Url::to('/') ?>" style="color: #7f8c8d; text-decoration: none;">← Вернуться к архиву</a>
            </p>
        </div>
    </body>
    </html>
    <?php
    exit;
}
