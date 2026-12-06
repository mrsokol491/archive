<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';

$pageTitle = 'Карточка персоны — Онлайн-архив';
$pageJs = 'person-page.js';
$pageJsModule = true;
$pageClass = 'person-page';

$pageMainClass = 'person-page-main';
require_once __DIR__ . '/../src/Support/header.php';
?>
<section class="person-wrap">
    <div id="personCard" class="person-card loading"><div class="person-loading">Загрузка…</div></div>
</section>
<noscript><p class="person-error">Для просмотра карточки включите JavaScript.</p></noscript>
<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>
