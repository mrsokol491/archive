<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
require_once __DIR__ . '/../src/config.php';

$file = basename((string) ($_GET['file'] ?? ''));
$allowedExt = ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp'];
$ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
$valid = $file !== '' && in_array($ext, $allowedExt, true) && is_file(DOC_DIR . '/documents/' . $file);

$pageTitle = $valid ? 'Документ — Онлайн-архив' : 'Документ не найден';
$pageClass = 'document-page';
if ($valid) { $pageJs = 'document-page.js'; $pageJsModule = true; }

require_once __DIR__ . '/../src/Support/header.php';
?>
<div class="doc-wrap">
    <?php if (!$valid): ?>
        <p class="error-state">Документ не найден или недоступен.</p>
    <?php else: ?>
    <article class="doc-card">
        <h1 class="doc-title"><?= htmlspecialchars($file, ENT_QUOTES, 'UTF-8') ?></h1>
        <p id="docMeta" class="doc-meta">Загрузка метаданных…</p>
        <div id="docViewer" class="doc-viewer"><p class="loading-state">Загрузка…</p></div>
        <div id="docPeople" class="doc-people"></div>
    </article>
    <?php endif; ?>
</div>
<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>
