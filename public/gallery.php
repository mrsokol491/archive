<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';

$pageTitle = 'Галерея — Онлайн-архив';
$pageJs = 'gallery-page.js';
$pageJsModule = true;
$pageClass = 'gallery-page';

require_once __DIR__ . '/../src/Support/header.php';
?>
<section class="gallery-head">
    <h1>Галерея фотографий</h1>
    <p id="galleryCount">Загрузка…</p>
</section>
<div id="galleryGrid" class="thumb-grid"></div>
<noscript><p class="error-state">Для просмотра галереи включите JavaScript.</p></noscript>
<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>
