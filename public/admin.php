<?php
declare(strict_types=1);
require_once __DIR__ . '/../src/bootstrap.php';
// САМАЯ ПЕРВАЯ СТРОКА: Проверка авторизации. Если не вошел, покажет форму входа и сделает exit.
require_once __DIR__ . '/../src/auth.php';

$pageTitle = 'Админ-панель';
$pageClass = 'admin-page';
$pageJsList = [
    'vendor/heic2any.min.js',
    'admin-paths.js',
    'admin-core.js',
    'admin-data.js',
    'admin-ui.js',
    'admin-forms.js',
    'admin-linking.js',
    'admin-suggest.js',
    'admin-import-export.js',
    'admin-main.js',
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
    </div>

    <nav class="admin-nav">
        <ul>
            <li><a href="#" class="active" onclick="showTab('persons'); return false;">👥 Персоны <span class="nav-badge" id="count-persons"><?php echo $personsCount; ?></span></a></li>
            <li><a href="#" onclick="showTab('photos'); return false;">📷 Фотографии <span class="nav-badge" id="count-photos"><?php echo $photosCount; ?></span></a></li>
            <li><a href="#" onclick="showTab('documents'); return false;">📄 Документы <span class="nav-badge" id="count-docs"><?php echo $docsCount; ?></span></a></li>
            <li><a href="#" onclick="showTab('linking'); return false;">🔗 Связывание</a></li>
            <li><a href="#" onclick="showTab('forms'); return false;">✏️ Формы</a></li>
            <li><a href="#" onclick="showTab('import-export'); return false;">📥 Импорт/Экспорт</a></li>
            <li><a href="#" onclick="showTab('trash'); return false;">🗑️ Корзина</a></li>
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
            <button class="page-button" onclick="changePage('persons', -1)">Предыдущий</button>
            <span id="page-info-persons" class="page-info">Показано: 0 из 0</span>
            <button class="page-button" onclick="changePage('persons', 1)">Следующий</button>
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
            <button class="page-button" onclick="changePage('photos', -1)">Предыдущий</button>
            <span id="page-info-photos" class="page-info">Показано: 0 из 0</span>
            <button class="page-button" onclick="changePage('photos', 1)">Следующий</button>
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
            <button class="page-button" onclick="changePage('documents', -1)">Предыдущий</button>
            <span id="page-info-documents" class="page-info">Показано: 0 из 0</span>
            <button class="page-button" onclick="changePage('documents', 1)">Следующий</button>
        </div>
    </section>

    <!-- Раздел: Связывание -->
    <section id="tab-linking" class="admin-section tab-content">
        <h2>🔗 Связывание персон (GEDCOM ↔ SQLite)</h2>
        <p>Свяжите записи из родословного древа с записями архива для автоматической подгрузки фото и документов.</p>
        <div style="margin:12px 0;display:flex;gap:18px;align-items:center;flex-wrap:wrap;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:10px 14px;">
            <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="filter-hide-linked" style="width:auto;"> Скрыть уже связанных</label>
            <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" id="filter-only-linked" style="width:auto;"> Только связанные</label>
            <span id="linking-counts" style="margin-left:auto;font-size:0.85rem;color:#6b7280;"></span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:12px;">
            <div>
                <label>Из GEDCOM (Древо):</label>
                <input type="text" id="input-gedcom" placeholder="Начните вводить имя или ID..." autocomplete="off" style="width:100%;padding:8px 10px;border:1px solid #d1d5db;border-radius:6px;margin:6px 0;">
                <ul id="sugg-gedcom" style="display:none;list-style:none;margin:0;padding:0;border:1px solid #d1d5db;border-radius:6px;background:#ffffff;max-height:180px;overflow-y:auto;position:relative;z-index:5;"></ul>
                <select id="select-gedcom" class="form-select" style="width:100%;margin-top:6px;"></select>
                <div id="gedcom-preview" style="margin-top:8px;font-style:italic;color:#666;">Выберите персону...</div>
            </div>
            <div>
                <label>Из архива (SQLite):</label>
                <input type="text" id="input-json" placeholder="Начните вводить ФИО или ID..." autocomplete="off" style="width:100%;padding:8px 10px;border:1px solid #d1d5db;border-radius:6px;margin:6px 0;">
                <ul id="sugg-json" style="display:none;list-style:none;margin:0;padding:0;border:1px solid #d1d5db;border-radius:6px;background:#ffffff;max-height:180px;overflow-y:auto;position:relative;z-index:5;"></ul>
                <select id="select-json" class="form-select" style="width:100%;margin-top:6px;"></select>
                <div id="json-preview" style="margin-top:8px;font-style:italic;color:#666;">Выберите персону...</div>
            </div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px;">
            <button id="btn-link" class="filter-button" disabled>СВЯЗАТЬ</button>
            <button id="btn-unlink" class="reset-button" style="display:none;background:#e74c3c;color:white;">❌ Разорвать связь</button>
        </div>
        <div style="margin-top:24px;">
            <h3>Уже связанные пары:</h3>
            <ul id="linked-list" style="list-style:none;padding:15px;max-height:300px;overflow-y:auto;background:#f8f9fa;border-radius:8px;"></ul>
        <div style="margin-top:24px;">
            <h3>Автоподбор совпадений (GEDCOM и архив)</h3>
            <p style="color:#6b7280;font-size:0.9rem;">Сервер сравнивает несвязанных персон по фамилии, имени, отчеству, датам и кровным родственникам, уже связанным ранее. Пары с уровнем <strong>high</strong> обычно безопасно связывать пакетом; <strong>medium</strong> и <strong>low</strong> просмотрите вручную.</p>
            <button id="btn-suggest" class="filter-button">Предложить совпадения</button>
            <div id="suggest-summary" style="display:none;margin-top:12px;padding:10px 14px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;font-size:0.95rem;"></div>
            <div id="suggest-filters" style="display:none;margin-top:10px;gap:16px;align-items:center;flex-wrap:wrap;padding:10px 14px;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;">
                <strong>Фильтр:</strong>
                <label><input type="radio" name="suggest-conf" value="all" checked> Все</label>
                <label><input type="radio" name="suggest-conf" value="high"> Только high</label>
                <label><input type="radio" name="suggest-conf" value="medium"> Medium и выше</label>
                <label><input type="radio" name="suggest-conf" value="low"> Только low</label>
                <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">
                    <button id="btn-link-high" class="filter-button" style="background:#27ae60;" disabled>Связать все high</button>
                    <button id="btn-link-selected" class="filter-button">Связать выбранные</button>
                    <button id="btn-skip-selected" class="reset-button">Пропустить выбранные</button>
                </div>
            </div>
            <div style="margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 24px;">
                <h3>👻 Восстановление пропущенных персон</h3>
                <p style="color:#6b7280;font-size:0.9rem;">Персоны, которые есть в GEDCOM, имеют связанных родственников в архиве, но сами отсутствуют в БД. После создания их можно будет сразу связать.</p>
                <button id="btn-find-missing" class="filter-button">Найти пропущенных</button>
                <ul id="missing-list" style="list-style:none;padding:0;margin-top:12px;display:flex;flex-direction:column;gap:8px;"></ul>
            </div>
            <div style="margin-top:12px;max-height:520px;overflow-y:auto;border-radius:8px;background:#f8f9fa;">
                <table id="suggest-table" style="width:100%;display:none;border-collapse:collapse;font-size:0.9rem;">
                    <thead style="position:sticky;top:0;background:#f1f5f9;z-index:1;">
                        <tr>
                            <th style="padding:8px;width:32px;"><input type="checkbox" id="suggest-select-all"></th>
                            <th style="padding:8px;text-align:left;">БД</th>
                            <th style="padding:8px;text-align:left;">GEDCOM</th>
                            <th style="padding:8px;width:60px;">Score</th>
                            <th style="padding:8px;width:100px;">Confidence</th>
                            <th style="padding:8px;text-align:left;">Причины</th>
                            <th style="padding:8px;width:110px;"></th>
                        </tr>
                    </thead>
                    <tbody id="suggest-tbody"></tbody>
                </table>
            </div>
        </div>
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
                <div style="margin-bottom:15px;">
                    <label for="photoFileUpload">Загрузить файл (HEIC/JPEG/PNG):</label>
                    <input type="file" id="photoFileUpload" accept=".heic,.jpg,.jpeg,.png,.gif,.webp,.bmp" style="width:100%;padding:8px;border:1px solid #ccc;border-radius:4px;">
                    <small style="color:#666;">HEIC-файлы конвертируются автоматически в JPEG</small>
                </div>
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

        <!-- Раздел: Корзина -->
    <section id="tab-trash" class="admin-section tab-content">
        <h2>🗑️ Корзина</h2>
        <p>Файлы, удаленные из админки, перемещаются сюда. Вы можете восстановить их или удалить навсегда.</p>
        <div id="trash-list" class="data-grid">
            <div class="loading">Загрузка...</div>
        </div>
    </section>
    <section id="tab-import-export" class="admin-section tab-content">
        <h2>📥 Импорт / 📤 Экспорт данных</h2>
        <div class="import-export-actions">
            <div class="import-export-button" style="border-color: #6366f1; background: #eef2ff;">
                <h3>🖼️ Фото из GEDCOM</h3>
                <p>Скачать все фото из GEDCOM и привязать их к персонам.</p>
                <button id="btn-import-gedcom-photos" class="filter-button" style="background: #6366f1;" onclick="importGedcomPhotos()">Импортировать фото</button>
            </div>
            <div class="import-export-button" style="border-color: #f59e0b; background: #fff7ed;">
                <h3>📂 Сканировать медиа-папки</h3>
                <p>Найти файлы в Doc/photos и Doc/documents, которых нет в базе, и добавить их вручную.</p>
                <button class="filter-button" style="background: #f59e0b;" onclick="scanUnindexedFiles()">Сканировать</button>
            </div>
            <div class="import-export-button">
                <h3>📊 Экспорт персон (CSV)</h3>
                <p>Скачать список персон из SQLite в CSV для редактирования в Excel.</p>
                <button class="filter-button" onclick="exportPersonsToCSV()">Скачать CSV</button>
            </div>
            <div class="import-export-button">
                <h3>📥 Импорт персон (CSV)</h3>
                <p>Загрузить персон из CSV. Данные сразу уйдут в базу.</p>
                <input type="file" id="csvImportFile" accept=".csv" style="display: none;" onchange="handleCSVImport(event)">
                <button class="filter-button" onclick="document.getElementById('csvImportFile').click()">Загрузить CSV</button>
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