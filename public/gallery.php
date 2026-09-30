<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
require_once __DIR__ . '/../src/config.php';
require_once __DIR__ . '/../src/Support/functions.php';

$mode = '';
$pageTitle = 'Галерея';
$pageCss = 'gallery.css';
$pageJs = '';

// 1. Определяем режим: одно фото или галерея персоны
if (isset($_GET['photo']) && trim($_GET['photo']) !== '') {
    $mode = 'single';
    $pageTitle = 'Просмотр фотографии';
    $pageJs = 'photo.js';
} elseif (isset($_GET['id']) || isset($_GET['person'])) {
    $mode = 'person_gallery';
    $pageTitle = 'Фотографии персоны';
    $pageJs = 'person-photos.js';
} else {
    header('Location: index.php');
    exit;
}

require_once __DIR__ . '/../src/Support/header.php';
$data = getArchiveData();

// ==========================================
// РЕЖИМ 1: Просмотр одной фотографии
// ==========================================
if ($mode === 'single') {
    $photoFile = trim($_GET['photo']);
    $contextPersonId = trim($_GET['person'] ?? $_GET['id'] ?? '');
    
    $peopleOnPhoto = [];
    $photoMeta = $data['photosMetadata'][$photoFile] ?? [];

    if (is_array($photoMeta)) {
        foreach ($photoMeta as $pId) {
            $p = getPersonById($pId);
            if ($p) $peopleOnPhoto[] = $p;
        }
    }

    // Сортируем: контекстная персона (если есть) идет первой
    usort($peopleOnPhoto, function($a, $b) use ($contextPersonId) {
        if ($contextPersonId && $a['id'] == $contextPersonId) return -1;
        if ($contextPersonId && $b['id'] == $contextPersonId) return 1;
        return 0;
    });
    ?>

    <main class="container photo-page">
        <a href="<?php echo $contextPersonId ? 'gallery.php?id=' . urlencode($contextPersonId) : 'index.php'; ?>" class="btn-back">
            ← <?php echo $contextPersonId ? 'К галерее персоны' : 'К поиску'; ?>
        </a>

        <div class="photo-view">
            <h1 class="text-2xl font-bold mb-4">Фотография: <?php echo htmlspecialchars($photoFile); ?></h1>
            
            <div class="photo-full-container">
                <img src="<?php echo WEB_PHOTOS_PATH . '/' . htmlspecialchars($photoFile); ?>" 
                     alt="<?php echo htmlspecialchars($photoFile); ?>" 
                     class="photo-full" 
                     id="photoImage"
                     onerror="this.style.display='none'; document.getElementById('photoError').style.display='flex';">
                
                <div id="photoError" class="loading-gallery" style="display: none;">
                    <div class="spinner"></div>
                    <p>Изображение не найдено в папке Doc/photos/</p>
                </div>
            </div>

            <div class="photo-actions">
                <button class="action-button fullscreen" id="fullscreenBtn">⛶ Полный экран</button>
                <a href="<?php echo WEB_PHOTOS_PATH . '/' . htmlspecialchars($photoFile); ?>" download class="action-button download">⬇️ Скачать</a>
            </div>

            <div class="persons-on-photo">
                <h3>На фотографии изображены (<?php echo count($peopleOnPhoto); ?>):</h3>
                <?php if (count($peopleOnPhoto) > 0): ?>
                    <ul class="persons-list">
                        <?php foreach ($peopleOnPhoto as $person): ?>
                            <?php 
                                $fullName = trim(($person['lastName'] ?? '') . ' ' . ($person['firstName'] ?? '') . ' ' . ($person['middleName'] ?? ''));
                                $isContext = ($contextPersonId && $person['id'] == $contextPersonId);
                            ?>
                            <li class="person-on-photo-item <?php echo $isContext ? 'current-person-highlight' : ''; ?>">
                                <a href="person.php?id=<?php echo urlencode($person['id']); ?>" class="person-link">
                                    <span class="person-name">
                                        <?php echo htmlspecialchars($fullName ?: 'Без имени'); ?>
                                        <?php if ($isContext): ?>
                                            <span class="current-person-badge">Эта персона</span>
                                        <?php endif; ?>
                </span>
                                    <span class="person-dates">
                                        <?php echo formatDate($person['birthDate'] ?? ''); ?> – <?php echo formatDate($person['deathDate'] ?? 'н.в.'); ?>
                                    </span>
                                </a>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                <?php else: ?>
                    <p class="no-persons">Информация о людях на этом фото отсутствует.</p>
                <?php endif; ?>
            </div>
        </div>
    </main>

    <script>
        // Передаем данные для photo.js, чтобы он не делал fetch
        window.photoData = {
            filename: <?php echo json_encode($photoFile); ?>,
            peopleCount: <?php echo count($peopleOnPhoto); ?>
        };
    </script>

    <?php
} 
// ==========================================
// РЕЖИМ 2: Галерея фотографий персоны
// ==========================================
elseif ($mode === 'person_gallery') {
    // Поддержка и ?id=, и ?person= для обратной совместимости со старыми ссылками
    $personId = trim($_GET['id'] ?? $_GET['person'] ?? '');
    $person = getPersonById($personId);

    if (!$person) {
        echo '<main class="container"><div class="error-state">Персона не найдена.<br><a href="index.php" class="btn-back">← Вернуться к поиску</a></div></main>';
        require_once __DIR__ . '/../src/Support/footer.php';
        exit;
    }

    // Собираем все фото этой персоны
    $personPhotos = [];
    foreach ($data['photosMetadata'] as $filename => $pIds) {
        if (is_array($pIds) && in_array((int)$personId, $pIds)) {
            $personPhotos[] = $filename;
        }
    }

    $fullName = trim(($person['lastName'] ?? '') . ' ' . ($person['firstName'] ?? '') . ' ' . ($person['middleName'] ?? ''));
    ?>

    <main class="container">
        <a href="person.php?id=<?php echo urlencode($personId); ?>" class="btn-back">← Вернуться к карточке: <?php echo htmlspecialchars($fullName); ?></a>
        
        <div class="person-header">
            <h1><?php echo htmlspecialchars($fullName); ?></h1>
            <p class="dates"><?php echo formatDate($person['birthDate'] ?? ''); ?> – <?php echo formatDate($person['deathDate'] ?? 'н.в.'); ?></p>
            <p>Всего фотографий в архиве: <strong><?php echo count($personPhotos); ?></strong></p>
        </div>

        <div id="galleryContainer" style="display: block;">
            <div class="gallery-controls">
                <div class="sort-controls">
                    <label>Сортировка:</label>
                    <select id="sortSelect" class="sort-select">
                        <option value="filename_asc">По имени файла (А-Я)</option>
                        <option value="filename_desc">По имени файла (Я-А)</option>
                        <option value="people_asc">По количеству людей (по возрастанию)</option>
                        <option value="people_desc">По количеству людей (по убыванию)</option>
                    </select>
                </div>
                <div class="filter-controls">
                    <label>Людей на фото:</label>
                    <select id="peopleFilter" class="filter-select">
                        <option value="all">Все фото</option>
                        <option value="solo">Только эта персона</option>
                        <option value="group">С другими людьми</option>
                    </select>
                    <label>Тип:</label>
                    <select id="typeFilter" class="filter-select">
                        <option value="all">Все</option>
                        <option value="jpg">Только JPG</option>
                        <option value="png">Только PNG</option>
                        <option value="other">Другие форматы</option>
                    </select>
                </div>
                <div class="view-toggle">
                    <button class="view-button active" id="gridViewBtn" onclick="setViewMode('grid')">▦</button>
                    <button class="view-button" id="listViewBtn" onclick="setViewMode('list')">≡</button>
                </div>
            </div>

            <div id="galleryGrid" class="gallery-grid grid-view">
                <div class="loading-gallery">
                    <div class="spinner"></div>
                    <p>Загрузка фотографий...</p>
                </div>
            </div>
            
            <div class="pagination" id="pagination" style="display: none;">
                <button id="firstPageBtn" class="page-button" onclick="goToFirstPage()">« Первая</button>
                <button id="prevPageBtn" class="page-button" onclick="goToPrevPage()">← Назад</button>
                <span class="page-info">Страница <input type="number" id="pageInput" class="page-input" min="1" onchange="goToPage(parseInt(this.value))"> из <span id="totalPages">1</span></span>
                <button id="nextPageBtn" class="page-button" onclick="goToNextPage()">Вперед →</button>
                <button id="lastPageBtn" class="page-button" onclick="goToLastPage()">Последняя »</button>
            </div>
        </div>

        <div class="export-section" style="margin-top: 2rem; padding: 1.5rem; background: #f8f9fa; border-radius: 8px; border: 1px solid #e0e0e0; text-align: center;">
            <h3>Экспорт фотографий</h3>
            <p style="color: #666; margin-bottom: 1rem;">Вы можете экспортировать все фотографии этой персоны</p>
            <div class="export-buttons" style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
                <button class="action-button download" onclick="exportAsZip()">📦 Скачать ZIP-архив</button>
                <button class="action-button" onclick="createPDFAlbum()">📄 Создать PDF-альбом</button>
            </div>
        </div>
    </main>

    <script>
        // КРИТИЧЕСКИ ВАЖНО: Передаем данные сразу, чтобы person-photos.js не делал лишний fetch
        window.INITIAL_GALLERY_DATA = {
            personId: <?php echo (int)$personId; ?>,
            photos: <?php echo json_encode($personPhotos); ?>,
            allPersons: <?php echo json_encode($data['persons']); ?>,
            photosMetadata: <?php echo json_encode($data['photosMetadata']); ?>
        };
    </script>

    <?php
}

require_once __DIR__ . '/../src/Support/footer.php';
?>