<?php
declare(strict_types=1);
require_once __DIR__ . '/../config.php';
?>
    </main>
    <footer>
        <div class="container">
            <p>Онлайн-архив © <?php echo date('Y'); ?> | Локальная WiFi сеть</p>
        </div>
    </footer>
    
    <!-- ИСПРАВЛЕННЫЕ ПУТИ К JS -->
    <?php if (isset($pageJs)): ?>
        <script src="<?php echo WEB_JS_PATH; ?>/<?php echo htmlspecialchars($pageJs); ?>"></script>
    <?php endif; ?>
</body>
</html>