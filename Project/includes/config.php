<?php
session_start();

// 1. Абсолютные пути на сервере (используются PHP для чтения/записи)
define('BASE_DIR', dirname(__DIR__, 2)); 
define('DATA_DIR', BASE_DIR . '/Data');
define('DOC_DIR', BASE_DIR . '/Doc');

// 2. Пути к конкретным файлам
define('PERSONS_JSON', DATA_DIR . '/persons.json');
define('GEDCOM_FILE', DOC_DIR . '/GEDCOM/family.ged'); 

// 3. Относительные пути для браузера (используются в HTML-тегах)
// Слэш в начале означает "от корня домена" (например, http://localhost/Project/...)
define('WEB_PROJECT_PATH', '/Project');
define('WEB_CSS_PATH', WEB_PROJECT_PATH . '/css');
define('WEB_JS_PATH', WEB_PROJECT_PATH . '/js');
define('WEB_DOC_PATH', '/Doc');
define('WEB_PHOTOS_PATH', '/Doc/photos');
define('WEB_DOCS_PATH', '/Doc/documents');

// 4. Настройки безопасности админки
define('ADMIN_USER', 'admin');
define('ADMIN_PASS', 'admin'); // ИЗМЕНИТЕ ЭТОТ ПАРОЛЬ!

// Функция для получения и очистки данных из JSON
function getArchiveData() {
    if (!file_exists(PERSONS_JSON)) {
        return ['persons' => [], 'photosMetadata' => [], 'documentsMetadata' => []];
    }
    
    $rawData = json_decode(file_get_contents(PERSONS_JSON), true);
    if (!is_array($rawData)) {
        return ['persons' => [], 'photosMetadata' => [], 'documentsMetadata' => []];
    }

    $cleanData = [];
    foreach ($rawData as $key => $value) {
        $cleanData[trim($key)] = $value;
    }

    return [
        'persons' => $cleanData['persons'] ?? [],
        'photosMetadata' => $cleanData['photosMetadata'] ?? [],
        'documentsMetadata' => $cleanData['documentsMetadata'] ?? []
    ];
}
?>