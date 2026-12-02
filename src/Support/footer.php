<?php
declare(strict_types=1);
?>
    </main>
    <footer class="site-footer">
        <div class="container">Онлайн-архив © 2026 | Локальная WiFi сеть</div>
    </footer>
    <?php if (!empty($pageJsList) && is_array($pageJsList)): ?>
        <?php foreach ($pageJsList as $jsFile): ?>
            <?php // admin-*.js — классические скрипты с общими глобалами: без defer, порядок = выполнение; ES-модули (*.module.js / *-save.js) грузятся отложенно сами ?>
            <?php $isModule = str_ends_with($jsFile, '.module.js') || str_ends_with($jsFile, '-save.js'); ?>
            <script<?= $isModule ? ' type="module"' : '' ?> src="<?= WEB_JS_PATH ?>/<?= htmlspecialchars($jsFile, ENT_QUOTES, 'UTF-8') ?>"></script>
        <?php endforeach; ?>
    <?php elseif (!empty($pageJs)): ?>
        <?php if (!empty($pageJsModule)): ?>
    <script type="module" src="<?= WEB_JS_PATH ?>/<?= htmlspecialchars($pageJs, ENT_QUOTES, 'UTF-8') ?>"></script>
        <?php else: ?>
    <script src="<?= WEB_JS_PATH ?>/<?= htmlspecialchars($pageJs, ENT_QUOTES, 'UTF-8') ?>" defer></script>
        <?php endif; ?>
    <?php endif; ?>
</body>
</html>
