<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth.php'; // Защита: только для авторизованных

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Метод не разрешен']);
    exit;
}

$input = file_get_contents('php://input');
$data = json_decode($input, true);

if (json_last_error() !== JSON_ERROR_NONE || !isset($data['persons'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Некорректные JSON-данные']);
    exit;
}

// Нормализуем ключи на случай, если фронтенд прислал их с пробелами
$cleanData = [];
foreach ($data as $key => $value) {
    $cleanData[trim($key)] = $value;
}

// Формируем итоговую структуру
$finalData = [
    'persons' => $cleanData['persons'] ?? [],
    'photosMetadata' => $cleanData['photosMetadata'] ?? [],
    'documentsMetadata' => $cleanData['documentsMetadata'] ?? []
];

// Сохраняем на диск
$result = file_put_contents(
    DATA_DIR . '/persons.json', 
    json_encode($finalData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
);

if ($result !== false) {
    echo json_encode(['success' => true, 'message' => 'Данные успешно сохранены на сервере']);
} else {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Ошибка записи файла. Проверьте права доступа.']);
}
?>