<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
// САМАЯ ПЕРВАЯ СТРОКА: Проверка авторизации. Если не вошел, покажет форму входа и сделает exit.
require_once __DIR__ . '/../src/auth.php';

$pageTitle = 'Админ-панель';
$pageClass = 'admin-page';
$pageJsList = [
    'admin-paths.js',
    'admin-core.js',
    'admin-data.js',
    'admin-ui.js',
    'admin-forms.js',
    'admin-linking.js',
    'admin-import-export.js',
    'admin-main.js',
    'admin-save.js', // ES-модуль: saveDataToServer() → POST /api/save_data.php (CSRF из meta)
];
$pageCss = 'admin.css';
require_once __DIR__ . '/../src/Support/header.php';
require_once __DIR__ . '/../src/Support/functions.php';

$data = getArchiveData();
$personsCount = count($data['persons']);
$photosCount = count($data['photosMetadata']);
$docsCount = count($data['documentsMetadata']);
?>

<main class="container">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
        <h1>🛠️ Админ-панель архива</h1>
        <a href="index.php" class="btn-back">← К архиву</a>
    </div>

    <nav class="admin-nav">
        <ul>
            <li><a href="#" class="active" onclick="showTab('persons'); return false;">👥 Персоны <span class="nav-badge" id="count-persons"><?php echo $personsCount; ?></span></a></li>
            <li><a href="#" onclick="showTab('photos'); return false;">📷 Фотографии <span class="nav-badge" id="count-photos"><?php echo $photosCount; ?></span></a></li>
            <li><a href="#" onclick="showTab('documents'); return false;">📄 Документы <span class="nav-badge" id="count-docs"><?php echo $docsCount; ?></span></a></li>
            <li><a href="#" onclick="showTab('linking'); return false;">🔗 Связывание</a></li>
            <li><a href="#" onclick="showTab('forms'); return false;">✏️ Формы</a></li>
            <li><a href="#" onclick="showTab('import-export'); return false;">📥 Импорт/Экспорт</a></li>
        </ul>
    </nav>

    <!-- Раздел: Персоны -->
    <section id="tab-persons" class="admin-section tab-content" style="display: block;">
        <h2>Управление персонами</h2>
        <div class="search-filters">
            <input type="text" id="search-persons" class="admin-search-input" placeholder="Поиск по имени, фамилии или ID...">
            <select id="filter-sex" class="filter-select">
                <option value="">Все полы</option>
                <option value="Мужской">Мужской</option>
                <option value="Женский">Женский</option>
            </select>
            <select id="filter-status" class="filter-select">
                <option value="">Все</option>
                <option value="Живые">Живые</option>
                <option value="Умершие">Умершие</option>
            </select>
            <button class="filter-button" onclick="applyFilters('persons')">🔍 Найти</button>
            <button class="reset-button" onclick="resetFilters('persons')">♻️ Сброс</button>
        </div>
        <div id="persons-list" class="data-grid">
            <div class="loading">Загрузка персон...</div>
        </div>
        <div class="pagination">
            <button id="prev-persons" class="page-button">← Предыдущий</button>
            <span id="page-info-persons" class="page-info">Показано: 0 из 0</span>
            <button id="next-persons" class="page-button">Следующий →</button>
        </div>
    </section>

    <!-- Раздел: Фотографии (сокращенно, структура аналогична персонам) -->
    <section id="tab-photos" class="admin-section tab-content">
        <h2>Управление фотографиями</h2>
        <div class="search-filters">
            <input type="text" id="search-photos" class="admin-search-input" placeholder="Поиск по имени файла...">
            <select id="filter-photos-linked" class="filter-select">
                <option value="">Все фото</option>
                <option value="linked">С персонами</option>
                <option value="unlinked">Без персон</option>
            </select>
            <button class="filter-button" onclick="applyFilters('photos')">🔍 Найти</button>
            <button class="reset-button" onclick="resetFilters('photos')">♻️ Сброс</button>
        </div>
        <div id="photos-list" class="data-grid">
            <div class="loading">Загрузка фотографий...</div>
        </div>
        <div class="pagination">
            <button id="prev-photos" class="page-button">← Предыдущий</button>
            <span id="page-info-photos" class="page-info">Показано: 0 из 0</span>
            <button id="next-photos" class="page-button">Следующий →</button>
        </div>
    </section>

    <!-- Раздел: Документы (сокращенно) -->
    <section id="tab-documents" class="admin-section tab-content">
        <h2>Управление документами</h2>
        <div class="search-filters">
            <input type="text" id="search-docs" class="admin-search-input" placeholder="Поиск по названию или файлу...">
            <select id="filter-doc-type" class="filter-select">
                <option value="">Все типы</option>
                <option value="свидетельство">Свидетельство</option>
                <option value="паспорт">Паспорт</option>
                <option value="диплом">Диплом/Аттестат</option>
                <option value="другое">Другое</option>
            </select>
            <button class="filter-button" onclick="applyFilters('documents')">🔍 Найти</button>
            <button class="reset-button" onclick="resetFilters('documents')">♻️ Сброс</button>
        </div>
        <div id="docs-list" class="data-grid">
            <div class="loading">Загрузка документов...</div>
        </div>
        <div class="pagination">
            <button id="prev-documents" class="page-button">← Предыдущий</button>
            <span id="page-info-documents" class="page-info">Показано: 0 из 0</span>
            <button id="next-documents" class="page-button">Следующий →</button>
        </div>
    </section>

    <!-- Раздел: Связывание -->
    <section id="tab-linking" class="admin-section tab-content">
        <h2>🔗 Связывание персон (GEDCOM ↔ JSON)</h2>
        <p>Свяжите записи из родословного древа с записями архива для автоматической подгрузки фото и документов.</p>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px;">
            <div>
                <label>Из GEDCOM (Древо):</label>
                <select id="select-gedcom" class="form-select" style="width: 100%; height: 200px;"></select>
                <div id="gedcom-preview" style="margin-top: 10px; font-style: italic; color: #666;">Выберите персону...</div>
            </div>
            <div>
                <label>Из JSON (Архив):</label>
                <select id="select-json" class="form-select" style="width: 100%; height: 200px;"></select>
                <div id="json-preview" style="margin-top: 10px; font-style: italic; color: #666;">Выберите персону...</div>
            </div>
        </div>
        <div style="margin-top: 20px; display: flex; gap: 10px;">
            <button id="btn-link" class="filter-button" disabled>⬅️ СВЯЗАТЬ ➡️</button>
            <button id="btn-unlink" class="reset-button" style="display: none; background: #e74c3c; color: white;">❌ Разорвать связь</button>
        </div>
        <div style="margin-top: 30px;">
            <h3>Уже связанные пары:</h3>
            <ul id="linked-list" style="list-style: none; padding: 0; max-height: 300px; overflow-y: auto; background: #f8f9fa; padding: 15px; border-radius: 8px;">
                <li>Загрузка списка связей...</li>
            </ul>
        </div>
    </section>

    <!-- Раздел: Формы и Импорт/Экспорт (оставляем структуру из вашего admin.html, она будет работать с существующими JS) -->
    <section id="tab-forms" class="admin-section tab-content">
        <div id="formsSection">
            <!-- Форма 1: Персона -->
            <div class="form-section" style="margin-bottom: 30px; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                <h2 id="personFormTitle">Добавить новую персону</h2>
                <form id="addPersonForm" onsubmit="event.preventDefault(); savePerson();">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                        <div>
                            <label for="lastName">Фамилия *</label>
                            <input type="text" id="lastName" required style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                        </div>
                        <div>
                            <label for="firstName">Имя *</label>
                            <input type="text" id="firstName" required style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                        </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                        <div>
                            <label for="middleName">Отчество *</label>
                            <input type="text" id="middleName" required style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                        </div>
                        <div>
                            <label for="gender">Пол *</label>
                            <select id="gender" required style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                                <option value="">Выберите пол</option>
                                <option value="Мужской">Мужской</option>
                                <option value="Женский">Женский</option>
                            </select>
                        </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 15px; margin-bottom: 15px;">
                        <div>
                            <label for="birthDate">Дата рождения *</label>
                            <input type="text" id="birthDate" required placeholder="дд.мм.гггг" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                            <small id="birthDateExample" style="color: #666; font-style: italic;">Пример: 01.01.1990</small>
                        </div>
                        <div>
                            <label for="birthDateFormat">Формат даты</label>
                            <select id="birthDateFormat" onchange="updateDatePlaceholder('birth')" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                                <option value="exact">Точная дата</option>
                                <option value="year">Только год</option>
                                <option value="about">Примерно</option>
                                <option value="range">Диапазон</option>
                                <option value="month_year">Месяц и год</option>
                                <option value="text">Текст</option>
                                <option value="unknown">Неизвестно</option>
                                <option value="none">Не указывать</option>
                            </select>
                        </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 15px; margin-bottom: 15px;">
                        <div>
                            <label for="deathDate">Дата смерти</label>
                            <input type="text" id="deathDate" placeholder="дд.мм.гггг" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                            <small id="deathDateExample" style="color: #666; font-style: italic;">Необязательное поле</small>
                        </div>
                        <div>
                            <label for="deathDateFormat">Формат даты</label>
                            <select id="deathDateFormat" onchange="updateDatePlaceholder('death')" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                                <option value="none">Не указывать</option>
                                <option value="exact">Точная дата</option>
                                <option value="year">Только год</option>
                                <option value="about">Примерно</option>
                                <option value="range">Диапазон</option>
                                <option value="month_year">Месяц и год</option>
                                <option value="text">Текст</option>
                                <option value="unknown">Неизвестно</option>
                            </select>
                        </div>
                    </div>
                    <div style="margin-bottom: 15px;">
                        <label for="birthPlace">Место рождения</label>
                        <input type="text" id="birthPlace" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                    </div>
                    <div style="margin-bottom: 15px;">
                        <label for="mainPhoto">Основное фото (имя файла)</label>
                        <input type="text" id="mainPhoto" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                    </div>
                    <div style="margin-bottom: 15px;">
                        <label for="biography">Биография</label>
                        <textarea id="biography" rows="4" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;"></textarea>
                    </div>
                    <button type="submit" class="filter-button">Добавить персону</button>
                    <button type="button" class="reset-button" onclick="resetForms()" style="margin-left: 10px;">Сбросить</button>
                </form>
            </div>

            <!-- Форма 2: Фотография -->
            <div class="form-section" style="margin-bottom: 30px; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                <h2 id="photoFormTitle">Добавить новую фотографию</h2>
                <form id="addPhotoForm" onsubmit="event.preventDefault(); savePhoto();">
                    <div style="margin-bottom: 15px;">
                        <label for="photoFilename">Имя файла фото *</label>
                        <input type="text" id="photoFilename" required style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                    </div>
                    <div style="margin-bottom: 15px;">
                        <label>Привязать к персоне:</label>
                        <div id="photoPersonsList" style="max-height: 200px; overflow-y: auto; padding: 10px; border: 1px solid #eee; border-radius: 4px; margin-top: 5px;"></div>
                    </div>
                    <button type="submit" class="filter-button">Добавить фото</button>
                    <button type="button" class="reset-button" onclick="resetForms()" style="margin-left: 10px;">Сбросить</button>
                </form>
            </div>

            <!-- Форма 3: Документ -->
            <div class="form-section" style="margin-bottom: 30px; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                <h2 id="documentFormTitle">Добавить новый документ</h2>
                <form id="addDocumentForm" onsubmit="event.preventDefault(); saveDocument();">
                    <div style="margin-bottom: 15px;">
                        <label for="documentFilename">Имя файла документа *</label>
                        <input type="text" id="documentFilename" required style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                        <div>
                            <label for="documentTitle">Название *</label>
                            <input type="text" id="documentTitle" required style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                        </div>
                        <div>
                            <label for="documentType">Тип *</label>
                            <select id="documentType" required style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                                <option value="">Выберите тип</option>
                                <option value="свидетельство">Свидетельство</option>
                                <option value="паспорт">Паспорт</option>
                                <option value="диплом">Диплом/Аттестат</option>
                                <option value="другое">Другое</option>
                            </select>
                        </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                        <div>
                            <label for="documentDate">Дата документа</label>
                            <input type="text" id="documentDate" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">
                        </div>
                        <div>
                            <label for="documentDescription">Описание</label>
                            <textarea id="documentDescription" rows="1" style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;"></textarea>
                        </div>
                    </div>
                    <div style="margin-bottom: 15px;">
                        <label>Привязать к персоне:</label>
                        <div id="documentPersonsList" style="max-height: 200px; overflow-y: auto; padding: 10px; border: 1px solid #eee; border-radius: 4px; margin-top: 5px;"></div>
                    </div>
                    <button type="submit" class="filter-button">Добавить документ</button>
                    <button type="button" class="reset-button" onclick="resetForms()" style="margin-left: 10px;">Сбросить</button>
                </form>
            </div>
        </div>
    </section>

    <section id="tab-import-export" class="admin-section tab-content">
        <h2>📥 Импорт / 📤 Экспорт данных</h2>
        <div class="import-export-actions">
            <div class="import-export-button">
                <h3>📊 Экспорт персон</h3>
                <p>Скачать список всех персон в CSV для редактирования в Excel.</p>
                <button class="filter-button" onclick="exportPersonsToCSV()">Скачать CSV</button>
            </div>
            <div class="import-export-button">
                <h3>📥 Импорт персон</h3>
                <p>Загрузить персон из CSV файла.</p>
                <input type="file" id="csvImportFile" accept=".csv" style="display: none;" onchange="handleCSVImport(event)">
                <button class="filter-button" onclick="document.getElementById('csvImportFile').click()">Загрузить</button>
            </div>
            
            <!-- НОВАЯ КНОПКА: Сохранение на сервер -->
            <div class="import-export-button" style="border-color: #27ae60; background: #f0fdf4;">
                <h3>💾 Сохранить все изменения на сервере</h3>
                <p>Перезаписывает файл data/persons.json напрямую. Требует прав на запись.</p>
                <button class="filter-button" style="background: #27ae60;" onclick="saveDataToServer()">Сохранить на сервере</button>
            </div>

            <div class="import-export-button" style="border-color: #e74c3c;">
                <h3>⚠️ Восстановление из бэкапа</h3>
                <p>Загрузите файл резервной копии (.json) для восстановления данных.</p>
                <input type="file" id="restoreFile" accept=".json" style="display: none;" onchange="handleRestoreFile(event)">
                <button class="filter-button" style="background: #e74c3c;" onclick="document.getElementById('restoreFile').click()">Восстановить данные</button>
            </div>
        </div>
    </section>

</main>

<!-- Модальное окно статистики (из вашего admin.html) -->
<div id="stats-modal" class="quick-preview-modal" onclick="if(event.target === this) this.style.display='none'">
    <div class="quick-preview-content">
        <h2>Статистика архива</h2>
        <div id="stats-content">Загрузка...</div>
        <button class="reset-button" style="margin-top: 20px; width: 100%;" onclick="document.getElementById('stats-modal').style.display='none'">Закрыть</button>
    </div>
</div>

<script>
// Передаем начальные данные в JS, чтобы админка открывалась мгновенно без fetch
window.INITIAL_ADMIN_DATA = <?php echo json_encode($data, JSON_UNESCAPED_UNICODE); ?>;
</script>

<?php require_once __DIR__ . '/../src/Support/footer.php'; ?>