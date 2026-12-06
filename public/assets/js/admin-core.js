// js/admin-core.js
// Глобальные переменные, утилиты и функции валидации для админ-панели

// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let persons = [];
let photosMetadata = {};
let documentsMetadata = {};

// Состояние пагинации и фильтров
let currentTab = 'persons';
let currentPage = { persons: 1, photos: 1, documents: 1 };
let itemsPerPage = 15;
let currentFilters = {
    persons: { search: '', sex: '', status: '' },
    photos: { search: '', linked: '' },
    documents: { search: '', type: '' }
};

// Режимы редактирования
let editMode = {
    person: false,
    photo: false,
    document: false
};
let currentEditId = null;

// ID/имена файлов редактируемых записей
let editingPersonId = null;
let editingPhotoFilename = null;
let editingDocumentFilename = null;

// Карты для быстрого доступа
let photosMap = new Map();
let documentsMap = new Map();
let personsMap = new Map();
let personsMap = new Map();

/**
 * Перестраивает карты photosMap и documentsMap из метаданных
 */
function rebuildMaps() {
    photosMap.clear();
    documentsMap.clear();
    personsMap.clear();
    (Array.isArray(persons) ? persons : []).forEach(function(p){ if (p && p.id !== undefined && p.id !== null) personsMap.set(String(p.id), p); });
    personsMap.clear();
    (Array.isArray(persons) ? persons : []).forEach(function(p){ if (p && p.id !== undefined && p.id !== null) personsMap.set(String(p.id), p); });
    
    Object.entries(photosMetadata).forEach(([filename, personIds]) => {
        photosMap.set(filename, personIds);
    });
    
    Object.entries(documentsMetadata).forEach(([filename, meta]) => {
        documentsMap.set(filename, meta);
    });
}

/**
 * Определяет формат даты из строки значения
 */
function detectDateFormat(dateString) {
    if (!dateString || dateString.toLowerCase() === 'неизвестно') return 'unknown';
    
    if (/^\d{2}\.\d{2}\.\d{4}$/.test(dateString)) {
        return 'exact';
    }
    if (/^\d{4}\s*г\.?$/.test(dateString)) {
        return 'year';
    }
    if (/^около\s+\d{4}/i.test(dateString)) {
        return 'about';
    }
    if (/^между\s+\d{4}\s+и\s+\d{4}/i.test(dateString)) {
        return 'range';
    }
    if (/^[а-яёa-z]+\s+\d{4}/i.test(dateString)) {
        return 'month_year';
    }
    if (/^\d{4}$/.test(dateString)) {
        return 'year';
    }
    return 'text';
}

// ==================== УТИЛИТЫ ====================

/**
 * Показывает всплывающее сообщение
 * @param {string} text - Текст сообщения
 * @param {string} type - Тип: 'success', 'error', 'warning', 'info'
 */
function showMessage(text, type = 'info') {
    const msg = document.createElement('div');
    msg.textContent = text;
    
    const colors = {
        success: { bg: '#d4edda', color: '#155724', border: '#c3e6cb' },
        error: { bg: '#f8d7da', color: '#721c24', border: '#f5c6cb' },
        warning: { bg: '#fff3cd', color: '#856404', border: '#ffeaa7' },
        info: { bg: '#d1ecf1', color: '#0c5460', border: '#bee5eb' }
    };
    
    const c = colors[type] || colors.info;
    msg.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 12px 24px; 
        border-radius: 8px; z-index: 10000; background: ${c.bg}; color: ${c.color}; 
        border: 1px solid ${c.border}; box-shadow: 0 4px 12px rgba(0,0,0,0.15); 
        animation: fadeInOut 3s ease-in-out forwards; font-weight: 500;
    `;
    
    document.body.appendChild(msg);
    setTimeout(() => { if (msg.parentElement) msg.remove(); }, 3000);
}

/**
 * Форматирует дату для отображения
 */
function formatDate(dateString) {
    if (!dateString || dateString.toLowerCase() === 'неизвестно' || dateString === 'null' || dateString.trim() === '') {
        return 'Неизвестно';
    }
    return dateString;
}

/**
 * Обрезает длинное имя файла
 */
function getShortFilename(filename, maxLength = 25) {
    if (!filename) return '';
    if (filename.length <= maxLength) return filename;
    const extension = filename.split('.').pop();
    const name = filename.substring(0, filename.length - extension.length - 1);
    return `${name.substring(0, maxLength - extension.length - 3)}...${extension}`;
}

/**
 * Получает полное имя персоны
 */
function getFullName(person) {
    if (!person) return 'Без имени';
    return `${person.lastName || ''} ${person.firstName || ''} ${person.middleName || ''}`.trim() || 'Без имени';
}

/**
 * Подсчитывает количество фото у персоны
 */
function countPhotosForPerson(personId) {
    let count = 0;
    Object.values(photosMetadata).forEach(peopleIds => {
        if (Array.isArray(peopleIds) && peopleIds.includes(personId)) {
            count++;
        }
    });
    return count;
}

/**
 * Подсчитывает количество документов у персоны
 */
function countDocumentsForPerson(personId) {
    let count = 0;
    Object.values(documentsMetadata).forEach(doc => {
        if (doc && doc.people && Array.isArray(doc.people) && doc.people.includes(personId)) {
            count++;
        }
    });
    return count;
}

// ==================== ВАЛИДАЦИЯ ФОРМ ====================

/**
 * Валидация данных персоны перед сохранением
 */
function validatePersonData(data) {
    const errors = [];
    
    if (!data.id || data.id.toString().trim() === '') {
        errors.push('ID персоны не может быть пустым');
    }
    
    // Проверка на уникальность ID (кроме случая редактирования той же персоны)
    const existingPerson = persons.find(p => p.id.toString() === data.id.toString());
    if (existingPerson && (!editMode.person || currentEditId.toString() !== data.id.toString())) {
        errors.push(`Персона с ID ${data.id} уже существует`);
    }
    
    if (!data.firstName && !data.lastName && !data.middleName) {
        errors.push('Необходимо указать хотя бы имя, фамилию или отчество');
    }
    
    return errors;
}

/**
 * Валидация данных фотографии
 */
function validatePhotoData(filename, peopleIds) {
    const errors = [];
    
    if (!filename || filename.trim() === '') {
        errors.push('Имя файла не может быть пустым');
    }
    
    if (!Array.isArray(peopleIds) || peopleIds.length === 0) {
        errors.push('Необходимо выбрать хотя бы одну персону для связи с фото');
    }
    
    return errors;
}

/**
 * Валидация данных документа
 */
function validateDocumentData(filename, title, type, peopleIds) {
    const errors = [];
    
    if (!filename || filename.trim() === '') {
        errors.push('Имя файла не может быть пустым');
    }
    
    if (!title || title.trim() === '') {
        errors.push('Название документа не может быть пустым');
    }
    
    if (!Array.isArray(peopleIds) || peopleIds.length === 0) {
        errors.push('Необходимо выбрать хотя бы одну персону для связи с документом');
    }
    
    return errors;
}

// ==================== УПРАВЛЕНИЕ СОСТОЯНИЕМ ====================

/**
 * Сброс режима редактирования
 */
function resetEditMode() {
    editMode = { person: false, photo: false, document: false };
    currentEditId = null;
    
    // Сброс заголовков форм (если они есть в DOM)
    const personFormTitle = document.getElementById('personFormTitle');
    if (personFormTitle) personFormTitle.textContent = 'Добавление новой персоны';
    
    const photoFormTitle = document.getElementById('photoFormTitle');
    if (photoFormTitle) photoFormTitle.textContent = 'Добавление новой фотографии';
    
    const docFormTitle = document.getElementById('documentFormTitle');
    if (docFormTitle) docFormTitle.textContent = 'Добавление нового документа';
}

/**
 * Обновление счетчиков в навигации админки
 */
function updateNavBadges() {
    const personsCount = document.getElementById('count-persons');
    const photosCount = document.getElementById('count-photos');
    const docsCount = document.getElementById('count-docs');
    
    if (personsCount) personsCount.textContent = persons.length;
    if (photosCount) photosCount.textContent = Object.keys(photosMetadata).length;
    if (docsCount) docsCount.textContent = Object.keys(documentsMetadata).length;
}

/**
 * Сброс всех форм к начальному состоянию
 */
function resetForms() {
    const personForm = document.getElementById('addPersonForm');
    const photoForm = document.getElementById('addPhotoForm');
    const documentForm = document.getElementById('addDocumentForm');
    
    if (personForm) {
        personForm.reset();
        const birthDateFormat = document.getElementById('birthDateFormat');
        const deathDateFormat = document.getElementById('deathDateFormat');
        if (birthDateFormat) birthDateFormat.value = 'exact';
        if (deathDateFormat) deathDateFormat.value = 'none';
        updateDatePlaceholder('birth');
        updateDatePlaceholder('death');
    }
    
    if (photoForm) {
        photoForm.reset();
        const photoFilenameInput = document.getElementById('photoFilename');
        if (photoFilenameInput) photoFilenameInput.readOnly = false;
        document.querySelectorAll('#photoPersonsList input[type="checkbox"]').forEach(cb => {
            cb.checked = false;
        });
    }
    
    if (documentForm) {
        documentForm.reset();
        const documentFilenameInput = document.getElementById('documentFilename');
        if (documentFilenameInput) documentFilenameInput.readOnly = false;
        document.querySelectorAll('#documentPersonsList input[type="checkbox"]').forEach(cb => {
            cb.checked = false;
        });
    }
    
    const personFormTitle = document.getElementById('personFormTitle');
    if (personFormTitle) personFormTitle.textContent = 'Добавить новую персону';
    
    const photoFormTitle = document.getElementById('photoFormTitle');
    if (photoFormTitle) photoFormTitle.textContent = 'Добавить новую фотографию';
    
    const docFormTitle = document.getElementById('documentFormTitle');
    if (docFormTitle) docFormTitle.textContent = 'Добавить новый документ';
    
    resetEditMode();
    editingPersonId = null;
    editingPhotoFilename = null;
    editingDocumentFilename = null;
}

window.resetForms = resetForms;

// Добавляем стили анимации для сообщений, если их еще нет
if (!document.getElementById('admin-core-anim')) {
    const style = document.createElement('style');
    style.id = 'admin-core-anim';
    style.textContent = `
        @keyframes fadeInOut { 
            0% { opacity: 0; transform: translateY(-20px); } 
            10% { opacity: 1; transform: translateY(0); } 
            90% { opacity: 1; transform: translateY(0); } 
            100% { opacity: 0; transform: translateY(-20px); } 
        }
    `;
    document.head.appendChild(style);
}

// ==================== СОВМЕСТИМОСТЬ: легаси-алиасы ====================
// admin-forms.js / admin-main.js вызывают эти имена после CRUD —
// раньше они отсутствовали, из-за чего всё падало в try-блоке.
function updateNavCounters() { updateNavBadges(); }
function updatePersonsList() { if (typeof renderPersonsList === 'function') renderPersonsList(); }
function updatePersonsLists() { updatePersonsList(); }
function updatePhotosList() { if (typeof renderPhotosList === 'function') renderPhotosList(); }
function updateDocumentsList() { if (typeof renderDocumentsList === 'function') renderDocumentsList(); }

window.updateNavCounters   = updateNavCounters;
window.updatePersonsList   = updatePersonsList;
window.updatePersonsLists  = updatePersonsLists;
window.updatePhotosList    = updatePhotosList;
window.updateDocumentsList = updateDocumentsList;
