<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
$pageTitle = 'Родословное древо';
$pageCss = 'tree.css';
$pageJs = 'FamilyTreeApp.js'; // Оставляем оригинальный JS, но модифицируем его инициализацию
require_once __DIR__ . '/../src/Support/header.php';

$gedcomPath = GEDCOM_FILE;
$gedcomContent = '';
$errorMessage = '';

if (file_exists(GEDCOM_FILE)) {
    $gedcomContent = file_get_contents(GEDCOM_FILE);
} else {
    $errorMessage = 'Файл data/gedcom.ged не найден. Убедитесь, что он загружен в папку Project/data/';
}

$startId = trim($_GET['start'] ?? '');
?>

<main class="container tree-page">
    <a href="index.php" class="btn-back">← Назад к поиску</a>
    
    <div class="tree-controls">
        <label for="personId">ID персоны в древе (например, I155):</label>
        <input type="text" id="personId" placeholder="Введите ID" value="<?php echo htmlspecialchars($startId); ?>">
        <button id="loadBtn" class="btn-primary">Показать древо</button>
        <span id="status" class="status-message"><?php echo $errorMessage ?: 'Готово к работе'; ?></span>
    </div>

    <div id="tree-container" class="tree-visualization">
        <?php if ($errorMessage): ?>
            <div style="color: red; padding: 20px; text-align: center;">
                <strong>Ошибка загрузки древа</strong><br>
                <?php echo htmlspecialchars($errorMessage); ?>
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

<?php if (!$errorMessage): ?>
<script>
    // Передаем содержимое GEDCOM напрямую в JS, минуя медленный fetch
    window.PRELOADED_GEDCOM_CONTENT = <?php echo json_encode($gedcomContent); ?>;
    window.PRELOADED_START_ID = <?php echo json_encode($startId); ?>;
</script>
<?php endif; ?>

<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>