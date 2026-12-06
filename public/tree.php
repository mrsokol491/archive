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
// Один fp может соответствовать нескольким XREF (коллизии/дубли в файле) — подменяем все.
$nameOverrides = [];
if ($errorMessage === '') {
    try {
        $fpToXrefs = [];
        foreach (GedcomDirectory::listFromFile($gedPath) as $rec) {
            $fpToXrefs[$rec['fp']][] = $rec['id'];
        }
        $pdo = Database::getInstance();
        $stmt = $pdo->query("SELECT last_name, first_name, middle_name, gedcom_fp FROM persons WHERE gedcom_fp IS NOT NULL AND gedcom_fp <> ''");
        foreach ($stmt as $row) {
            foreach ($fpToXrefs[$row['gedcom_fp']] ?? [] as $xref) {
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

<main class="container tree-page" style="display:flex;flex-direction:column;min-height:calc(100vh - 132px);width:100%;max-width:none;">
    <div class="tree-controls" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#ffffff;padding:12px 16px;border:1px solid #e5e7eb;border-radius:12px;margin-bottom:16px;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);">
        <div id="tree-actions" style="display:flex;gap:10px;align-items:center;"></div>
        <span id="status" class="status-message" style="margin-left:auto;font-size:0.875rem;color:#6b7280;"><?= htmlspecialchars($errorMessage, ENT_QUOTES, 'UTF-8') ?></span>
        <span style="font-size:0.875rem;color:#6b7280;">Клик по узлу перестроит древо от этой персоны.</span>
    </div>

    <div id="tree-container" class="tree-visualization">
        <?php if ($errorMessage !== ''): ?>
            <div style="color:#dc2626;padding:20px;text-align:center;">
                <strong>Ошибка загрузки древа</strong><br>
                <?= htmlspecialchars($errorMessage, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>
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
