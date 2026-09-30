<?php
declare(strict_types=1);
// Подключаем конфигурацию, чтобы функции видели пути к Data/ и Doc/
require_once __DIR__ . '/../config.php';

// Безопасное получение персоны по ID
function getPersonById($id) {
    $data = getArchiveData();
    $id = trim($id);
    
    foreach ($data['persons'] as $person) {
        if (trim((string)$person['id']) === $id) {
            return $person;
        }
        // Проверка на случай, если ищем по GEDCOM ID
        if (isset($person['gedcomId']) && trim($person['gedcomId']) === $id) {
            return $person;
        }
    }
    return null;
}

// Подсчет фото и документов для персоны
function getPersonStats($personId, $data) {
    $photoCount = 0;
    $docCount = 0;
    $personId = (int)$personId;

    foreach ($data['photosMetadata'] as $peopleIds) {
        if (is_array($peopleIds) && in_array($personId, $peopleIds)) {
            $photoCount++;
        }
    }

    foreach ($data['documentsMetadata'] as $doc) {
        if (isset($doc['people']) && is_array($doc['people']) && in_array($personId, $doc['people'])) {
            $docCount++;
        }
    }

    return ['photos' => $photoCount, 'documents' => $docCount];
}

// Форматирование даты (защита от null и пустых строк)
function formatDate($date) {
    if (empty($date) || strtolower(trim($date)) === 'неизвестно' || strtolower(trim($date)) === 'null') {
        return 'н.в.';
    }
    return htmlspecialchars(trim($date));
}
?>