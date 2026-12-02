// js/admin-data.js
// Загрузка, обработка и нормализация данных для админ-панели

/**
 * Основная функция загрузки данных
 */
async function loadData() {
    showLoadingState();

    try {
        // 🚀 PHP ОПТИМИЗАЦИЯ: Если данные уже переданы через PHP, используем их мгновенно
        if (window.INITIAL_ADMIN_DATA) {
            console.log('Используем данные, переданные от PHP (без fetch)');
            processData(window.INITIAL_ADMIN_DATA);
            return;
        }

        // Fallback: загрузка через fetch, если страница открыта без PHP-обертки
        console.log('PHP-данные не найдены, загружаем persons.json через fetch...');
        const response = await fetch(ArchivePaths.api('persons.php?limit=500'), {
            headers: { 'Cache-Control': 'no-cache' }
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: Не удалось загрузить файл данных`);
        }

        const data = await response.json();
        processData(data);

    } catch (error) {
        console.error('Ошибка загрузки данных:', error);
        showMessage(`Ошибка загрузки данных: ${error.message}`, 'error');
        hideLoadingState();
    }
}

/**
 * Обработка и нормализация полученных данных
 * @param {Object} rawData - Сырые данные из JSON
 */
function processData(rawData) {
    try {
        // Нормализация ключей (убираем пробелы вроде "persons ", "photosMetadata ")
        const cleanData = {};
        Object.keys(rawData).forEach(key => {
            cleanData[key.trim()] = rawData[key];
        });

        persons = Array.isArray(cleanData.persons) ? cleanData.persons : [];
        photosMetadata = cleanData.photosMetadata || {};
        documentsMetadata = cleanData.documentsMetadata || {};

        // Дополнительная нормализация данных
        normalizePersonsData();
        normalizeMetadataKeys();

        // Перестраиваем карты для быстрого доступа
        rebuildMaps();

        // Обновляем счетчики в навигации
        updateNavBadges();

        // Инициализируем отображение текущей вкладки
        renderCurrentTab();

        // Генерируем чекбоксы персон для форм фото и документов
        if (typeof populatePersonCheckboxes === 'function') {
            populatePersonCheckboxes('photoPersonsList');
            populatePersonCheckboxes('documentPersonsList');
        }

        hideLoadingState();
        showMessage('Данные успешно загружены', 'success');

    } catch (error) {
        console.error('Ошибка обработки данных:', error);
        showMessage('Ошибка обработки данных: ' + error.message, 'error');
        hideLoadingState();
    }
}

/**
 * Нормализация массива персон (очистка дат, приведение типов)
 */
function normalizePersonsData() {
    persons.forEach(person => {
        // Приводим ID к строке для надежного сравнения
        person.id = String(person.id).trim();
        
        // Очистка дат
        if (person.birthDate) person.birthDate = normalizeDate(person.birthDate);
        if (person.deathDate) person.deathDate = normalizeDate(person.deathDate);
        
        // Очистка пустых строк
        if (person.birthPlace === 'null' || person.birthPlace === '') person.birthPlace = null;
        if (person.biography === 'null' || person.biography === '') person.biography = null;
        
        // Приведение пола к стандартному виду
        if (person.sex) {
            person.sex = person.sex.trim().toLowerCase() === 'м' || person.sex.trim().toLowerCase() === 'male' ? 'Мужской' : 'Женский';
        }
    });
}

/**
 * Нормализация ключей в метаданных (убираем пробелы в именах файлов, если они есть)
 */
function normalizeMetadataKeys() {
    const cleanPhotos = {};
    Object.entries(photosMetadata).forEach(([filename, personIds]) => {
        const cleanFilename = filename.trim();
        // Убеждаемся, что массив ID персон содержит строки и уникален
        if (Array.isArray(personIds)) {
            cleanPhotos[cleanFilename] = [...new Set(personIds.map(id => String(id).trim()))];
        } else {
            cleanPhotos[cleanFilename] = [];
        }
    });
    photosMetadata = cleanPhotos;

    const cleanDocs = {};
    Object.entries(documentsMetadata).forEach(([filename, meta]) => {
        const cleanFilename = filename.trim();
        if (meta && typeof meta === 'object') {
            cleanDocs[cleanFilename] = {
                ...meta,
                people: Array.isArray(meta.people) 
                    ? [...new Set(meta.people.map(id => String(id).trim()))] 
                    : []
            };
        }
    });
    documentsMetadata = cleanDocs;
}

/**
 * Нормализация строки даты (исправление 2-значных годов и т.д.)
 */
function normalizeDate(dateString) {
    if (!dateString || dateString === 'null' || dateString.trim() === '') {
        return null;
    }
    if (dateString.toLowerCase() === 'неизвестно') {
        return 'неизвестно';
    }
    
    // Исправляем 2-значный год (например, 15.04.23 -> 15.04.1923 или 2023)
    const twoDigitYear = dateString.match(/\b(\d{2})\.(\d{2})\.(\d{2})\b/);
    if (twoDigitYear) {
        const year = parseInt(twoDigitYear[3], 10);
        const fullYear = year > 50 ? `19${year}` : `20${year}`;
        return dateString.replace(/\b(\d{2})\.(\d{2})\.(\d{2})\b/, `$1.$2.${fullYear}`);
    }
    
    return dateString.trim();
}

/**
 * Отображение состояния загрузки
 */
function showLoadingState() {
    const activeSection = document.querySelector(`#tab-${currentTab}`);
    if (activeSection) {
        const grid = activeSection.querySelector('.data-grid');
        if (grid) {
            grid.innerHTML = '<div class="loading"><div class="loading-spinner"></div><p>Загрузка данных...</p></div>';
        }
    }
}

/**
 * Скрытие состояния загрузки
 */
function hideLoadingState() {
    // Реализуется в функциях рендеринга конкретной вкладки
}

/**
 * Рендеринг текущей активной вкладки
 */
function renderCurrentTab() {
    switch (currentTab) {
        case 'persons':
            applyFilters('persons');
            break;
        case 'photos':
            applyFilters('photos');
            break;
        case 'documents':
            applyFilters('documents');
            break;
        case 'linking':
            if (typeof renderLinkingTab === 'function') renderLinkingTab();
            break;
    }
}

/**
 * Сохраняет текущее состояние в localStorage (ключ 'archiveData') —
 * синхронизация между вкладками см. window.addEventListener('storage') в admin-data.js.
 * Ранее функция называлась saveToLocalStorage(), но её определение отсутствовало
 * в репозитории, хотя вызывалось из 8 мест — восстановлена при реконструкции.
 */
function saveToLocalStorage() {
    try {
        const payload = {
            persons: persons,
            photosMetadata: photosMetadata,
            documentsMetadata: documentsMetadata,
        };
        localStorage.setItem('archiveData', JSON.stringify(payload));
    } catch (e) {
        console.error('Не удалось сохранить в localStorage:', e);
    }
}

window.saveToLocalStorage = saveToLocalStorage;

/**
 * Принудительное обновление данных из localStorage (если пользователь сделал изменения в другой вкладке)
 */
window.addEventListener('storage', function(event) {
    if (event.key === 'archiveData' && event.newValue) {
        try {
            const newData = JSON.parse(event.newValue);
            processData(newData);
            showMessage('Данные обновлены из другого источника', 'info');
        } catch (e) {
            console.error('Ошибка парсинга обновленных данных из localStorage:', e);
        }
    }
});

/**
 * Генерирует чекбоксы всех персон для привязки к фото/документам
 * @param {string} containerId - ID контейнера для чекбоксов
 */
function populatePersonCheckboxes(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    container.innerHTML = '';
    
    if (persons.length === 0) {
        container.innerHTML = '<p style="color: #666; font-style: italic;">Нет персон для привязки</p>';
        return;
    }
    
    persons.forEach(person => {
        const label = document.createElement('label');
        label.style.display = 'block';
        label.style.marginBottom = '5px';
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = person.id;
        checkbox.style.marginRight = '8px';
        
        const personName = `${person.lastName || ''} ${person.firstName || ''} (${person.id})`.trim() || `Персона ${person.id}`;
        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(personName));
        
        container.appendChild(label);
    });
}

window.populatePersonCheckboxes = populatePersonCheckboxes;