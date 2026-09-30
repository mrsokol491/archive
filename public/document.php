<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
$pageTitle = 'Просмотр документа';
$pageCss = 'document.css';
$pageJs = 'document.js';
require_once __DIR__ . '/../src/Support/header.php';
require_once __DIR__ . '/../src/Support/functions.php';

$docFile = trim($_GET['doc'] ?? '');

if (!$docFile) {
    echo '<main class="container"><div class="error-state">Документ не указан.<br><a href="index.php" class="btn-back">← Вернуться к поиску</a></div></main>';
    require_once __DIR__ . '/../src/Support/footer.php';
    exit;
}

$data = getArchiveData();
$docMeta = $data['documentsMetadata'][$docFile] ?? null;

if (!$docMeta) {
    echo '<main class="container"><div class="error-state">Документ не найден в базе.<br><a href="index.php" class="btn-back">← Вернуться к поиску</a></div></main>';
    require_once __DIR__ . '/../src/Support/footer.php';
    exit;
}

$peopleInDoc = [];
if (isset($docMeta['people']) && is_array($docMeta['people'])) {
    foreach ($docMeta['people'] as $pId) {
        $p = getPersonById($pId);
        if ($p) $peopleInDoc[] = $p;
    }
}

$fileExt = strtolower(pathinfo($docFile, PATHINFO_EXTENSION));
$isImage = in_array($fileExt, ['jpg', 'jpeg', 'png', 'gif', 'webp']);
$isPdf = ($fileExt === 'pdf');
?>

<main class="container document-view">
    <a href="index.php" class="btn-back">← Назад к поиску</a>

    <div class="document-info-card">
        <h2><?php echo htmlspecialchars($docMeta['title'] ?? $docFile); ?></h2>
        <div class="metadata-grid">
            <div class="metadata-item">
                <span class="metadata-label">Имя файла</span>
                <span class="metadata-value"><?php echo htmlspecialchars($docFile); ?></span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">Тип документа</span>
                <span class="metadata-value">
                    <span class="document-type-badge <?php echo getDocumentTypeClass($docMeta['type'] ?? ''); ?>">
                        <?php echo getDocumentTypeIcon($docMeta['type'] ?? '') . ' ' . htmlspecialchars($docMeta['type'] ?? 'Другое'); ?>
                    </span>
                </span>
            </div>
            <div class="metadata-item">
                <span class="metadata-label">Дата</span>
                <span class="metadata-value"><?php echo htmlspecialchars($docMeta['date'] ?? 'Не указана'); ?></span>
            </div>
       3</div>
        
        <div class="document-description" style="margin-top: 1.5rem;">
            <h3>Описание:</h3>
            <div class="description-content"><?php echo nl2br(htmlspecialchars($docMeta['description'] ?? 'Описание отсутствует.')); ?></div>
        </div>

        <div class="document-action-buttons" style="margin-top: 1.5rem;">
            <a href="<?php echo WEB_DOCS_PATH . '/' . htmlspecialchars($docFile); ?>" download class="download-button">⬇️ Скачать файл</a>
            <?php if ($isImage || $isPdf): ?>
                <a href="<?php echo WEB_DOCS_PATH . '/' . htmlspecialchars($docFile); ?>" target="_blank" class="open-button">👁️ Открыть в новой вкладке</a>
            <?php endif; ?>
        </div>
    </div>

    <div class="persons-in-document">
        <h3>Люди, связанные с документом (<?php echo count($peopleInDoc); ?>):</h3>
        <?php if (count($peopleInDoc) > 0): ?>
            <div class="persons-grid">
                <?php foreach ($peopleInDoc as $person): ?>
                    <?php 
                        $fullName = trim(($person['lastName'] ?? '') . ' ' . ($person['firstName'] ?? '') . ' ' . ($person['middleName'] ?? ''));
                        $photoHtml = !empty($person['mainPhoto']) 
                            ? '<img src="' . WEB_PHOTOS_PATH . '/' . htmlspecialchars($person['mainPhoto']) . '" class="person-avatar" onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';">'
                            : '';
                    ?>
                    <div class="person-card" onclick="window.location.href='person.php?id=<?php echo urlencode($person['id']); ?>'">
                        <div class="person-header">
                            <?php echo $photoHtml; ?>
                            <div class="no-avatar" style="<?php echo empty($person['mainPhoto']) ? '' : 'display:none;'; ?>">👤</div>
                            <div class="person-info">
                                <div class="person-name"><?php echo htmlspecialchars($fullName ?: 'Без имени'); ?></div>
                                <div class="person-dates"><?php echo formatDate($person['birthDate'] ?? ''); ?> – <?php echo formatDate($person['deathDate'] ?? 'н.в.'); ?></div>
                            </div>
                        </div>
                        <?php if (!empty($person['biography'])): ?>
                            <div class="person-bio"><?php echo htmlspecialchars(mb_substr($person['biography'], 0, 100)) . (mb_strlen($person['biography']) > 100 ? '...' : ''); ?></div>
                        <?php endif; ?>
                    </div>
                <?php endforeach; ?>
            </div>
        <?php else: ?>
            <div class="no-persons">Связанные персоны не указаны.</div>
        <?php endif; ?>
    </div>
</main>

<?php
// Вспомогательные функции для классов (можно вынести в functions.php)
function getDocumentTypeClass($type) {
    $type = mb_strtolower($type);
    if (mb_strpos($type, 'свидетельство') !== false) return 'type-svidetelstvo';
    if (mb_strpos($type, 'паспорт') !== false) return 'type-pasport';
    if (mb_strpos($type, 'диплом') !== false || mb_strpos($type, 'аттестат') !== false) return 'type-diplom';
    return 'type-drugoe';
}
function getDocumentTypeIcon($type) {
    $type = mb_strtolower($type);
    if (mb_strpos($type, 'рожд') !== false) return '👶';
    if (mb_strpos($type, 'смерт') !== false) return '⚰️';
    if (mb_strpos($type, 'брак') !== false) return '💍';
    if (mb_strpos($type, 'паспорт') !== false) return '📘';
    if (mb_strpos($type, 'диплом') !== false || mb_strpos($type, 'аттестат') !== false) return '🎓';
    return '📄';
}
?>

<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>