<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
$pageTitle = 'Карточка человека';
$pageCss = 'person.css';
$pageJs = 'person.js'; // Оставляем только для интерактива (например, открытие фото)
require_once __DIR__ . '/../src/Support/header.php';
require_once __DIR__ . '/../src/Support/functions.php';

$rawId = trim($_GET['id'] ?? '');
if (!$rawId) {
    echo '<main class="container"><div class="error-state">ID персоны не указан.<br><a href="index.php" class="btn-back">← Вернуться к поиску</a></div></main>';
    require_once __DIR__ . '/../src/Support/footer.php';
    exit;
}

$data = getArchiveData();
$person = getPersonById($rawId);

if (!$person) {
    echo '<main class="container"><div class="error-state"><h3>Персона не найдена</h3><p>ID: ' . htmlspecialchars($rawId) . '</p><a href="index.php" class="btn-back">← Вернуться к поиску</a></div></main>';
    require_once __DIR__ . '/../src/Support/footer.php';
    exit;
}

$stats = getPersonStats($person['id'], $data);
$fullName = trim(($person['lastName'] ?? '') . ' ' . ($person['firstName'] ?? '') . ' ' . ($person['middleName'] ?? ''));
$birthDate = formatDate($person['birthDate'] ?? '');
$deathDate = formatDate($person['deathDate'] ?? '');
if (!$deathDate || strtolower($deathDate) === 'н.в.') $deathDate = 'н.в.';

// Определение источника данных для бейджа
$source = 'json';
if (!empty($person['gedcomId'])) {
    // Здесь можно добавить легкую проверку наличия ID в GEDCOM, если критично
    $source = 'linked'; 
}

// Сбор связанных фото
$relatedPhotos = [];
foreach ($data['photosMetadata'] as $filename => $pIds) {
    if (is_array($pIds) && in_array((int)$person['id'], $pIds)) {
        $relatedPhotos[] = $filename;
    }
}

// Сбор связанных документов
$relatedDocs = [];
foreach ($data['documentsMetadata'] as $filename => $meta) {
    if (isset($meta['people']) && is_array($meta['people']) && in_array((int)$person['id'], $meta['people'])) {
        $relatedDocs[] = ['filename' => $filename, 'meta' => $meta];
    }
}
?>

<main class="container person-page">
    <a href="index.php" class="btn-back">← Назад к поиску</a>

    <div class="person-header">
        <div class="person-main-info">
            <h1 class="person-name-h1"><?php echo htmlspecialchars($fullName ?: 'Без имени'); ?></h1>
            <div class="person-dates">📅 <?php echo htmlspecialchars($birthDate); ?> – <?php echo htmlspecialchars($deathDate); ?></div>
            
            <div class="badges">
                <?php if ($source === 'linked'): ?>
                    <span class="badge badge-source-linked">✅ Древо + Архив</span>
                <?php else: ?>
                    <span class="badge badge-source-json">📝 Ручная запись</span>
                <?php endif; ?>
            </div>

            <div class="action-buttons">
                <?php if (!empty($person['gedcomId'])): ?>
                    <a href="tree.php?start=<?php echo urlencode(str_replace('@', '', $person['gedcomId'])); ?>" class="btn-tree">🌳 Показать в древе</a>
                <?php endif; ?>
                <a href="admin.php" class="btn-edit">✎ Редактировать</a>
            </div>
        </div>
        <div class="person-photo-block">
            <?php if (!empty($person['mainPhoto'])): ?>
                <img src="<?php echo WEB_PHOTOS_PATH . '/' . htmlspecialchars($person['mainPhoto']); ?>" alt="<?php echo htmlspecialchars($fullName); ?>" class="main-photo" onerror="this.style.display='none'">
                <small>Главное фото</small>
            <?php else: ?>
                <div class="no-photo-placeholder" style="width:250px;height:350px;background:#f0f0f0;display:flex;align-items:center;justify-content:center;border-radius:8px;color:#999;">Нет фото</div>
            <?php endif; ?>
        </div>
    </div>

    <div class="bio-section">
        <h2 class="section-title">Биография</h2>
        <div class="bio-content"><?php echo nl2br(htmlspecialchars($person['biography'] ?? 'Нет данных.')); ?></div>
    </div>

    <div class="photos-section">
        <h2 class="section-title">Фотографии <span class="section-count">(<?php echo $stats['photos']; ?>)</span></h2>
        <?php if (count($relatedPhotos) > 0): ?>
            <div class="related-photos-grid">
                <?php foreach ($relatedPhotos as $file): ?>
                    <div class="photo-card" onclick="window.location.href='photo.php?photo=<?php echo urlencode($file); ?>&person=<?php echo urlencode($person['id']); ?>'">
                        <img src="<?php echo WEB_PHOTOS_PATH . '/' . htmlspecialchars($file); ?>" alt="<?php echo htmlspecialchars($file); ?>" loading="lazy" onerror="this.style.display='none'">
                        <div class="photo-card-caption"><?php echo htmlspecialchars($file); ?></div>
                    </div>
                <?php endforeach; ?>
            </div>
        <?php else: ?>
            <div class="empty-state">Нет связанных фотографий.</div>
        <?php endif; ?>
    </div>

    <div class="docs-section">
        <h2 class="section-title">Документы <span class="section-count">(<?php echo $stats['documents']; ?>)</span></h2>
        <?php if (count($relatedDocs) > 0): ?>
            <ul class="docs-list">
                <?php foreach ($relatedDocs as $doc): ?>
                    <li class="doc-item">
                        <div class="doc-info">
                            <strong>📄 <?php echo htmlspecialchars($doc['meta']['title'] ?? $doc['filename']); ?></strong><br>
                            <small>Тип: <?php echo htmlspecialchars($doc['meta']['type'] ?? 'Документ'); ?> <?php if(!empty($doc['meta']['date'])) echo '| Дата: ' . htmlspecialchars($doc['meta']['date']); ?></small>
                        </div>
                        <div class="doc-actions">
                            <a href="<?php echo WEB_DOCS_PATH . '/' . htmlspecialchars($doc['filename']); ?>" target="_blank" class="btn-view">👁️</a>
                            <a href="<?php echo WEB_DOCS_PATH . '/' . htmlspecialchars($doc['filename']); ?>" download class="btn-download">⬇️</a>
                        </div>
                    </li>
                <?php endforeach; ?>
            </ul>
        <?php else: ?>
            <div class="empty-state">Нет связанных документов.</div>
        <?php endif; ?>
    </div>

    <div class="info-box">
        <strong>Техническая информация:</strong><br>
        <?php if (!empty($person['gedcomId'])): ?>
            GEDCOM ID: <code><?php echo htmlspecialchars($person['gedcomId']); ?></code><br>
        <?php endif; ?>
        JSON ID: <code><?php echo htmlspecialchars($person['id']); ?></code><br>
        Режим: <strong><?php echo $source === 'linked' ? 'Объединенный (GEDCOM + JSON)' : 'Ручной ввод (JSON)'; ?></strong>
    </div>
</main>

<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>