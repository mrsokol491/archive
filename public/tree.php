<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/bootstrap.php';

use App\Database;
use App\Kit\GedcomDirectory;

$pageTitle = 'Родословное древо';
$pageCss = 'tree.css';
// Классические скрипты: порядок = выполнение (parser -> renderer -> app)
$pageJsList = ['GEDCOMParser.js', 'GraphRenderer.js', 'FamilyTreeApp.js'];

require_once __DIR__ . '/../src/Support/header.php';

$gedcomContent = '';
$errorMessage = '';
$gedPath = GEDCOM_FILE;

if (file_exists(GEDCOM_FILE)) {
    $gedcomContent = (string) file_get_contents(GEDCOM_FILE);
} else {
    $errorMessage = 'Файл не найден: ' . GEDCOM_FILE . '. Разместите family.ged в каталоге Doc/GEDCOM/.';
}

$startId = trim((string) ($_GET['start'] ?? ''));

// Карта: текущий XREF -> отображаемое имя из БД.
// Для связанных персон в древе показывается текущая фамилия: "Соколюк (Авдюкова) Есения Андреевна".
$nameOverrides = [];
if ($errorMessage === '') {
    try {
        $fpToXref = [];
        foreach (GedcomDirectory::listFromFile($gedPath) as $rec) {
            $fpToXref[$rec['fp']] = $rec['id'];
        }
        $pdo = Database::getInstance();
        $stmt = $pdo->query("SELECT last_name, first_name, middle_name, gedcom_fp FROM persons WHERE gedcom_fp IS NOT NULL AND gedcom_fp <> ''");
        foreach ($stmt as $row) {
            $xref = $fpToXref[$row['gedcom_fp']] ?? null;
            if ($xref !== null) {
                $nameOverrides[$xref] = [
                    'lastName' => (string) $row['last_name'],
                    'firstName' => (string) $row['first_name'],
                    'middleName' => (string) ($row['middle_name'] ?? ''),
                ];
            }
        }
    } catch (Throwable $e) {
        $nameOverrides = [];
    }
}
?>

<main class="container tree-page">
    <a href="index.php" style="display:inline-block;margin-bottom:12px;color:#1d4ed8;text-decoration:underline;">Назад к поиску</a>

    <div class="tree-controls" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#ffffff;padding:12px 16px;border:1px solid #e5e7eb;border-radius:12px;margin-bottom:16px;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);">
        <label for="personId" style="font-weight:600;color:#374151;white-space:nowrap;">ID персоны в древе (например, I155):</label>
        <input type="text" id="personId" placeholder="Введите ID" value="<?= htmlspecialchars($startId, ENT_QUOTES, 'UTF-8') ?>" style="flex:1;min-width:150px;padding:8px 12px;border:1px solid #d1d5db;border-radius:8px;font-family:monospace;font-size:0.9rem;">
        <button id="loadBtn" style="background:#2563eb;color:#ffffff;border:none;border-radius:8px;padding:9px 18px;font-weight:600;cursor:pointer;">Показать древо</button>
        <span id="status" class="status-message" style="margin-left:auto;font-size:0.875rem;color:#6b7280;"><?= htmlspecialchars($errorMessage !== '' ? $errorMessage : 'Готово к работе', ENT_QUOTES, 'UTF-8') ?></span>
    </div>

    <div id="tree-container" class="tree-visualization">
        <?php if ($errorMessage !== ''): ?>
            <div style="color:#dc2626;padding:20px;text-align:center;">
                <strong>Ошибка загрузки древа</strong><br>
                <?= htmlspecialchars($errorMessage, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php else: ?>
            <div style="padding:20px;text-align:center;color:#6b7280;">
                Введите ID персоны и нажмите "Показать древо", или нажмите на карточку персоны в архиве.
            </div>
        <?php endif; ?>
    </div>

    <div class="tree-help" style="margin-top:16px;padding:10px 14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;color:#1d4ed8;font-size:0.875rem;">
        💡 Клик по узлу перестроит древо от этой персоны. Кнопка «Открыть карточку персоны» рядом с «Показать древо» ведёт на карточку центральной персоны.
    </div>
</main>

<?php if ($errorMessage === ''): ?>
<script>
    // Передаем содержимое GEDCOM и карту имён напрямую в JS, минуя медленный fetch
    window.PRELOADED_GEDCOM_CONTENT = <?= json_encode($gedcomContent, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?>;
    window.PRELOADED_START_ID = <?= json_encode($startId, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?>;
    window.PRELOADED_NAME_OVERRIDES = <?= json_encode($nameOverrides, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?>;
</script>
<?php endif; ?>

<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>
