<?php
declare(strict_types=1);
?>
    </main>
    <footer class="site-footer">
        <div class="container">Онлайн-архив © 2026 | Локальная WiFi сеть</div>
    </footer>
    <?php
    // Поддержка списка скриптов ($pageJsList) для страниц с несколькими зависимостями
    if (!empty($pageJsList) && is_array($pageJsList)):
        foreach ($pageJsList as $jsFile):
            $isModule = !empty($pageJsModule) && str_ends_with($jsFile, '.module.js');
    ?>
    <script<?= $isModule ? ' type="module"' : '' ?> src="<?= WEB_JS_PATH ?>/<?= htmlspecialchars($jsFile, ENT_QUOTES, 'UTF-8') ?>"></script>
    <?php
        endforeach;
    elseif (!empty($pageJs)):
    ?>
        <?php if (!empty($pageJsModule)): ?>
    <script type="module" src="<?= WEB_JS_PATH ?>/<?= htmlspecialchars($pageJs, ENT_QUOTES, 'UTF-8') ?>"></script>
        <?php else: ?>
    <script src="<?= WEB_JS_PATH ?>/<?= htmlspecialchars($pageJs, ENT_QUOTES, 'UTF-8') ?>" defer></script>
        <?php endif; ?>
    <?php endif; ?>
</body>
</html>
