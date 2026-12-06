<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/bootstrap.php';

$pageTitle = 'Родословное древо';
$pageCss = 'tree.css';
// Классические скрипты: порядок = выполнение (parser -> renderer -> app)
$pageJsList = ['GEDCOMParser.js', 'GraphRenderer.js', 'FamilyTreeApp.js'];

require_once __DIR__ . '/../src/Support/header.php';

$gedcomContent = '';
$errorMessage = '';

if (file_exists(GEDCOM_FILE)) {
    $gedcomContent = (string) file_get_contents(GEDCOM_FILE);
} else {
    $errorMessage = 'Файл не найден: ' . GEDCOM_FILE . '. Разместите family.ged в каталоге Doc/GEDCOM/.';
}

$startId = trim((string) ($_GET['start'] ?? ''));
?>

<main class="container tree-page">
    <a href="index.php" class="btn-back">← Назад к поиску</a>

    <div class="tree-controls">
        <label for="personId">ID персоны в древе (например, I155):</label>
        <input type="text" id="personId" placeholder="Введите ID" value="<?= htmlspecialchars($startId, ENT_QUOTES, 'UTF-8') ?>">
        <button id="loadBtn" class="btn-primary">Показать древо</button>
        <span id="status" class="status-message"><?= htmlspecialchars($errorMessage !== '' ? $errorMessage : 'Готово к работе', ENT_QUOTES, 'UTF-8') ?></span>
    </div>

    <div id="tree-container" class="tree-visualization">
        <?php if ($errorMessage !== ''): ?>
            <div style="color: red; padding: 20px; text-align: center;">
                <strong>Ошибка загрузки древа</strong><br>
                <?= htmlspecialchars($errorMessage, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php else: ?>
            <div style="padding: 20px; text-align: center; color: #666;">
                Введите ID персоны и нажмите "Показать древо", или нажмите на карточку персоны в архиве.
            </div>
        <?php endif; ?>
    </div>

    <div class="tree-help">
        💡 Совет: Вы можете кликнуть на любую карточку в древе, чтобы перейти к полной карточке персоны.
    </div>
</main>

<?php if ($errorMessage === ''): ?>
<script>
    // Передаем содержимое GEDCOM напрямую в JS, минуя медленный fetch
    window.PRELOADED_GEDCOM_CONTENT = <?= json_encode($gedcomContent, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?>;
    window.PRELOADED_START_ID = <?= json_encode($startId, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?>;
</script>
<?php endif; ?>

<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>
