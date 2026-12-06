<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';

$pageTitle = 'Онлайн-архив — семейная память';
$pageJs = 'search.js';
$pageJsModule = true;
$pageClass = 'home-page';

require_once __DIR__ . '/../src/Support/header.php';
?>
<section class="hero-card" aria-labelledby="searchTitle">
    <h2 id="searchTitle">Поиск по архиву</h2>
    <p class="hero-sub">Фамилии, имена, места рождения и биографии — вся память семьи в одном месте.</p>
    <form id="searchForm" class="search-container" role="search" autocomplete="off">
        <input type="search" id="searchInput" class="input" placeholder="Фамилия, имя, место рождения…" aria-label="Поиск по архиву">
        <button type="submit" class="btn btn-primary">Найти</button>
    </form>
</section>

<section class="results-block" aria-live="polite">
    <div id="resultsHeader" class="results-header">
        <h2 id="resultsTitle">Знакомьтесь с семьей</h2>
        <p id="resultsSubtitle">Случайная выборка из архива. Нажмите на карточку для подробной информации.</p>
    </div>
    <div id="searchResults" class="family-grid"></div>
    <div id="gridState" class="grid-state" hidden></div>
</section>

<section class="stats-section" aria-labelledby="statsTitle">
    <h2 id="statsTitle">Статистика архива</h2>
    <div class="stats-grid">
        <div class="stat-item"><div class="stat-number" data-stat="persons">0</div><div class="stat-label">Персон в архиве</div></div>
        <div class="stat-item"><div class="stat-number" data-stat="tree">0</div><div class="stat-label">Персон в древе</div></div>
        <div class="stat-item"><div class="stat-number" data-stat="photos">0</div><div class="stat-label">Фотографий</div></div>
        <div class="stat-item"><div class="stat-number" data-stat="documents">0</div><div class="stat-label">Документов</div></div>
    </div>
</section>
<noscript><p class="error-state">Для работы поиска включите JavaScript.</p></noscript>
<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>
