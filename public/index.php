<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
$pageTitle = 'Онлайн-архив';
$pageCss = 'style.css';
$pageJs = 'search.js';
require_once __DIR__ . '/../src/Support/header.php';
require_once __DIR__ . '/../src/Support/functions.php';

$data = getArchiveData();
$persons = $data['persons'];

// Статистика
$stats = [
    'persons' => count($persons),
    'photos' => count($data['photosMetadata']),
    'documents' => count($data['documentsMetadata'])
];

// 6 случайных персон
$randomPersons = $persons;
shuffle($randomPersons);
$randomPersons = array_slice($randomPersons, 0, 6);
?>

<main class="container">
    <section class="search-section">
        <h2>Поиск по архиву</h2>
        <p>Введите запрос для поиска персон в архиве</p>
        <div class="search-container">
            <input type="text" id="searchInput" placeholder="Фамилия, имя, место рождения..." autocomplete="off">
            <button class="search-button" onclick="searchPersons()">Найти</button>
        </div>
        <p class="search-info">Поиск осуществляется по фамилии, имени, отчеству, месту рождения и биографии</p>
    </section>

    <div id="resultsHeader" class="results-header">
        <h2>Знакомьтесь с семьей</h2>
        <p>Случайная выборка из архива. Нажмите на карточку для подробной информации</p>
    </div>

    <div id="searchResults" class="family-grid">
        <?php foreach ($randomPersons as $person): ?>
            <?php 
                $fullName = trim(($person['lastName'] ?? '') . ' ' . ($person['firstName'] ?? '') . ' ' . ($person['middleName'] ?? ''));
                $photoCount = getPersonStats($person['id'], $data)['photos'];
                $docCount = getPersonStats($person['id'], $data)['documents'];
                $photoHtml = !empty($person['mainPhoto']) 
                    ? '<img src="' . WEB_PHOTOS_PATH . '/' . htmlspecialchars($person['mainPhoto']) . '" alt="' . htmlspecialchars($fullName) . '" class="family-photo">' 
                    : '<div class="no-photo-icon family">👤</div>';
            ?>
            <div class="family-member-card" onclick="window.location.href='person.php?id=<?php echo urlencode($person['id']); ?>'">
                <div class="family-photo-container">
                    <?php echo $photoHtml; ?>
                </div>
                <div class="family-info">
                    <h3><?php echo htmlspecialchars($fullName ?: 'Без имени'); ?></h3>
                    <div class="family-stats">
                        <?php if ($photoCount > 0): ?>
                            <span class="stat-icon photo-count">📸 <?php echo $photoCount; ?></span>
                        <?php endif; ?>
                        <?php if ($docCount > 0): ?>
                            <span class="stat-icon doc-count">📄 <?php echo $docCount; ?></span>
                        <?php endif; ?>
                    </div>
                </div>
            </div>
        <?php endforeach; ?>
    </div>


        <section class="stats-section" id="statsSection">
        <h2>Статистика архива</h2>
        <div class="stats-grid">
            <div class="stat-item">
                <div class="stat-number"><?php echo $stats['persons']; ?></div>
                <div class="stat-label">Персон в архиве</div>
            </div>
            <div class="stat-item">
                <div class="stat-number"><?php echo $stats['photos']; ?></div>
                <div class="stat-label">Фотографий</div>
            </div>
            <div class="stat-item">
                <div class="stat-number"><?php echo $stats['documents']; ?></div>
                <div class="stat-label">Документов</div>
            </div>
        </div>
    </section>
</main>

<script>
    // Передаем данные напрямую в JS, избавляясь от fetch при загрузке
    const archiveData = <?php echo json_encode($data, JSON_UNESCAPED_UNICODE); ?>;
</script>

<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>
