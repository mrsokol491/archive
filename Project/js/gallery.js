// js/person-photos.js
// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let persons = [];
let photosMetadata = {};
let photosByPersonId = new Map();
let currentPerson = null;
let currentPersonId = null;
let currentPersonIndex = -1;
let allPhotos = [];
let filteredPhotos = [];
let displayedPhotos = [];

// Настройки галереи
let currentViewMode = 'grid';
let currentPage = 1;
let itemsPerPage = 12;
let currentSort = 'filename_asc';
let currentFilters = {
    people: 'all',
    type: 'all'
};

// Выделение фото
let selectedPhotos = new Set();
let isSelectionMode = false;

// ==================== НОРМАЛИЗАЦИЯ ДАННЫХ ====================
function normalizeDate(dateString) {
    if (!dateString || dateString === 'null' || dateString === '') return null;
    if (dateString.toLowerCase() === 'неизвестно') return 'неизвестно';
    
    const twoDigitYear = dateString.match(/\b(\d{2})\.(\d{2})\.(\d{2})\b/);
    if (twoDigitYear) {
        const year = parseInt(twoDigitYear[3]);
        const fullYear = year > 50 ? `19${year}` : `20${year}`;
        return dateString.replace(/\b(\d{2})\.(\d{2})\.(\d{2})\b/, `$1.$2.${fullYear}`);
    }
    return dateString;
}

function normalizeAllData() {
    persons.forEach(person => {
        if (person.birthDate) person.birthDate = normalizeDate(person.birthDate);
        if (person.deathDate) person.deathDate = normalizeDate(person.deathDate);
        if (person.birthPlace === 'null' || person.birthPlace === '') person.birthPlace = null;
    });
    
    Object.entries(photosMetadata).forEach(([filename, personIds]) => {
        if (Array.isArray(personIds)) {
            photosMetadata[filename] = [...new Set(personIds)];
        }
    });
}

// ==================== ЗАГРУЗКА ДАННЫХ ====================
async function loadGalleryData() {
    const urlParams = new URLSearchParams(window.location.search);
    const personId = parseInt(urlParams.get('id') || urlParams.get('person'));
    
    if (!personId || isNaN(personId)) {
        showError('ID человека не указан или указан некорректно');
        return;
    }

    currentPersonId = personId;
    showLoading();

    try {
        // 🚀 PHP ОПТИМИЗАЦИЯ: Если данные уже переданы через PHP, используем их мгновенно
        if (window.INITIAL_GALLERY_DATA) {
            console.log('Используем данные, переданные от PHP (без fetch)');
            processData(window.INITIAL_GALLERY_DATA, personId);
            return;
        }

        // Fallback: старая логика загрузки (на случай прямого открытия без PHP-обертки)
        const cachedData = await loadFromCache();
        if (cachedData) {
            processData(cachedData, personId);
        } else {
            await loadFromServer(personId);
        }
    } catch (error) {
        console.error('Ошибка загрузки:', error);
        showError(`Ошибка загрузки данных: ${error.message}`);
    }
}

async function loadFromCache() {
    try {
        const savedData = localStorage.getItem('archiveData');
        return savedData ? JSON.parse(savedData) : null;
    } catch (e) {
        return null;
    }
}

async function loadFromServer(personId) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    try {
        const response = await fetch('/Data/persons.json', {
            signal: controller.signal,
            headers: { 'Cache-Control': 'no-cache' }
        });
        clearTimeout(timeoutId);
        
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        
        const data = await response.json();
        processData(data, personId);
        
        try { localStorage.setItem('archiveData', JSON.stringify(data)); } catch (e) {}
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') throw new Error('Превышено время ожидания (10 сек)');
        throw error;
    }
}

function processData(data, personId) {
    if (data.persons && Array.isArray(data.persons)) {
        persons = data.persons;
        photosMetadata = data.photosMetadata || {};
    } else {
        throw new Error('Неизвестная структура данных');
    }
    
    normalizeAllData();
    buildPhotoIndexes();

    currentPerson = persons.find(p => p.id == personId);
    if (!currentPerson) {
        hideLoading();
        showError('Человек с указанным ID не найден');
        return;
    }

    currentPersonIndex = persons.findIndex(p => p.id == personId);
    allPhotos = photosByPersonId.get(currentPersonId) || [];

    initializeGallery();
    updatePersonHeader();
    updateNavigationButtons();
    updateGalleryStats();
    applyFilters();
    hideLoading();
}

function buildPhotoIndexes() {
    photosByPersonId.clear();
    Object.entries(photosMetadata).forEach(([filename, personIds]) => {
        personIds.forEach(personId => {
            if (!photosByPersonId.has(personId)) photosByPersonId.set(personId, []);
            const existingPhotos = photosByPersonId.get(personId);
            if (!existingPhotos.includes(filename)) existingPhotos.push(filename);
        });
    });
}

// ==================== ОБРАБОТЧИК ОШИБОК ИЗОБРАЖЕНИЙ ====================
function handleImageError(imgElement) {
    imgElement.style.display = 'none';
    const errorDiv = document.createElement('div');
    errorDiv.className = 'image-error';
    errorDiv.textContent = 'Фото недоступно';
    errorDiv.style.cssText = `display: flex !important; align-items: center !important; justify-content: center !important; background: #f8d7da !important; color: #721c24 !important; font-size: 0.9rem !important; padding: 20px !important; border-radius: 4px !important; text-align: center !important; min-height: 200px !important;`;
    
    const container = imgElement.closest('.gallery-image-container');
    if (container && !container.querySelector('.image-error')) {
        container.appendChild(errorDiv);
    }
}

// ==================== ИНИЦИАЛИЗАЦИЯ ГАЛЕРЕИ ====================
function initializeGallery() {
    const galleryContainer = document.getElementById('galleryContainer');
    if (galleryContainer) galleryContainer.style.display = 'block';
    
    setupEventListeners();
    loadGallerySettings();
    preloadFirstPhotos();
}

function setupEventListeners() {
    const sortSelect = document.getElementById('sortSelect');
    if (sortSelect) {
        sortSelect.value = currentSort;
        sortSelect.addEventListener('change', () => {
            currentSort = sortSelect.value;
            applyFilters();
            saveGallerySettings();
        });
    }

    const peopleFilter = document.getElementById('peopleFilter');
    if (peopleFilter) {
        peopleFilter.addEventListener('change', () => {
            currentFilters.people = peopleFilter.value;
            applyFilters();
            saveGallerySettings();
        });
    }

    const typeFilter = document.getElementById('typeFilter');
    if (typeFilter) {
        typeFilter.addEventListener('change', () => {
            currentFilters.type = typeFilter.value;
            applyFilters();
            saveGallerySettings();
        });
    }
}

function loadGallerySettings() {
    try {
        const settings = JSON.parse(localStorage.getItem('gallerySettings') || '{}');
        if (settings.viewMode) setViewMode(settings.viewMode);
        if (settings.itemsPerPage && [12, 24, 48].includes(settings.itemsPerPage)) itemsPerPage = settings.itemsPerPage;
        if (settings.sort) {
            currentSort = settings.sort;
            const sortSelect = document.getElementById('sortSelect');
            if (sortSelect) sortSelect.value = settings.sort;
        }
        if (settings.filters) {
            currentFilters = settings.filters;
            const peopleFilter = document.getElementById('peopleFilter');
            const typeFilter = document.getElementById('typeFilter');
            if (peopleFilter) peopleFilter.value = settings.filters.people || 'all';
            if (typeFilter) typeFilter.value = settings.filters.type || 'all';
        }
    } catch (e) {}
}

function saveGallerySettings() {
    try {
        localStorage.setItem('gallerySettings', JSON.stringify({
            viewMode: currentViewMode,
            itemsPerPage: itemsPerPage,
            sort: currentSort,
            filters: currentFilters
        }));
    } catch (e) {}
}

// ==================== ОТОБРАЖЕНИЕ ДАННЫХ ====================
function updatePersonHeader() {
    const header = document.querySelector('.person-header');
    if (!header || !currentPerson) return;
    
    const fullName = `${currentPerson.lastName || ''} ${currentPerson.firstName || ''} ${currentPerson.middleName || ''}`.trim();
    header.innerHTML = `
        <h1>${fullName || 'Без имени'}</h1>
        <p class="dates">${formatDate(currentPerson.birthDate)} - ${currentPerson.deathDate ? formatDate(currentPerson.deathDate) : 'н.в.'}</p>
        <p>Всего фотографий в архиве: <strong>${allPhotos.length}</strong></p>
    `;
}

function updateGalleryStats() {
    const statsContainer = document.getElementById('galleryStats');
    if (!statsContainer) return;
    
    const soloPhotos = allPhotos.filter(photo => (photosMetadata[photo] || []).length === 1).length;
    const groupPhotos = allPhotos.length - soloPhotos;
    const jpgCount = allPhotos.filter(p => p.toLowerCase().endsWith('.jpg') || p.toLowerCase().endsWith('.jpeg')).length;
    const pngCount = allPhotos.filter(p => p.toLowerCase().endsWith('.png')).length;

    statsContainer.innerHTML = `
        <div class="stat-card"><div class="stat-number">${allPhotos.length}</div><div class="stat-label">Всего фото</div></div>
        <div class="stat-card"><div class="stat-number">${soloPhotos}</div><div class="stat-label">Индивидуальных</div></div>
        <div class="stat-card"><div class="stat-number">${groupPhotos}</div><div class="stat-label">Групповых</div></div>
        <div class="stat-card"><div class="stat-number">${jpgCount + pngCount}</div><div class="stat-label">JPG/PNG</div></div>
    `;
    statsContainer.style.display = 'grid';
}

function updateGalleryDisplay() {
    const galleryGrid = document.getElementById('galleryGrid');
    if (!galleryGrid) return;
    
    if (filteredPhotos.length === 0) {
        galleryGrid.innerHTML = `<div class="no-photos"><h3>Фотографии не найдены</h3><p>Попробуйте изменить фильтры поиска</p></div>`;
        const pagination = document.getElementById('pagination');
        if (pagination) pagination.style.display = 'none';
        return;
    }

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    displayedPhotos = filteredPhotos.slice(startIndex, endIndex);

    const photosHTML = displayedPhotos.map((photo) => {
        const personIds = photosMetadata[photo] || [];
        const peopleCount = personIds.length;
        const isSolo = peopleCount === 1;
        const extension = photo.split('.').pop().toLowerCase();
        
        const otherPeople = persons.filter(p => personIds.includes(p.id) && p.id !== currentPersonId).slice(0, 3);
        
        return `
            <div class="gallery-item ${currentViewMode === 'list' ? 'list-item' : ''} fade-in" data-photo="${photo}">
                ${isSelectionMode ? `<input type="checkbox" class="photo-select" ${selectedPhotos.has(photo) ? 'checked' : ''} onchange="togglePhotoSelection('${photo}', this.checked)" style="position:absolute; top:10px; left:10px; z-index:10; width:20px; height:20px;">` : ''}
                
                <a href="gallery.php?photo=${encodeURIComponent(photo)}&person=${currentPersonId}" class="gallery-link" onclick="${isSelectionMode ? 'event.preventDefault(); togglePhotoSelection(\'' + photo + '\'); return false;' : ''}">
                    <div class="gallery-image-container">
                        <img src="/Doc/photos/${photo}" alt="Фотография: ${photo}" loading="lazy" onerror="handleImageError(this)">
                        <div class="gallery-overlay">${extension.toUpperCase()}</div>
                    </div>
                    <div class="gallery-info">
                        <div class="photo-filename">${getShortFilename(photo)}</div>
                        <div class="photo-meta">
                            <div class="people-count"><span>👥 ${peopleCount}</span></div>
                        </div>
                        ${otherPeople.length > 0 ? `
                            <div style="margin-top: 0.5rem; font-size: 0.85rem; color: #666;">
                                С: ${otherPeople.map(p => `<span title="${p.lastName} ${p.firstName}">${p.lastName.charAt(0)}.</span>`).join(', ')}
                                ${peopleCount > 4 ? '...' : ''}
                            </div>
                        ` : ''}
                    </div>
                </a>
                
                <div style="padding: 0.5rem; border-top: 1px solid #f0f0f0; display: flex; gap: 5px;">
                    <button class="nav-button" style="padding: 4px 8px; font-size: 0.8rem; flex: 1; border:1px solid #ddd; background:#fff; border-radius:4px; cursor:pointer;" onclick="event.stopPropagation(); openQuickView('${photo}')">🔍 Просмотр</button>
                    <button class="nav-button" style="padding: 4px 8px; font-size: 0.8rem; background: #27ae60; color: white; border:none; border-radius:4px; cursor:pointer;" onclick="event.stopPropagation(); downloadSinglePhoto('${photo}')">⬇️</button>
                </div>
            </div>
        `;
    }).join('');

    galleryGrid.innerHTML = photosHTML;
    updatePagination();
    initLazyLoading();
}

// ==================== ФИЛЬТРАЦИЯ И СОРТИРОВКА ====================
function applyFilters() {
    filteredPhotos = [...allPhotos];

    if (currentFilters.people === 'solo') {
        filteredPhotos = filteredPhotos.filter(photo => (photosMetadata[photo] || []).length === 1);
    } else if (currentFilters.people === 'group') {
        filteredPhotos = filteredPhotos.filter(photo => (photosMetadata[photo] || []).length > 1);
    }

    if (currentFilters.type === 'jpg') {
        filteredPhotos = filteredPhotos.filter(p => p.toLowerCase().endsWith('.jpg') || p.toLowerCase().endsWith('.jpeg'));
    } else if (currentFilters.type === 'png') {
        filteredPhotos = filteredPhotos.filter(p => p.toLowerCase().endsWith('.png'));
    } else if (currentFilters.type === 'other') {
        filteredPhotos = filteredPhotos.filter(p => !p.toLowerCase().endsWith('.jpg') && !p.toLowerCase().endsWith('.jpeg') && !p.toLowerCase().endsWith('.png'));
    }

    sortPhotos();
    currentPage = 1;
    updateGalleryDisplay();
}

function sortPhotos() {
    filteredPhotos.sort((a, b) => {
        const personIdsA = photosMetadata[a] || [];
        const personIdsB = photosMetadata[b] || [];
        switch (currentSort) {
            case 'filename_asc': return a.localeCompare(b);
            case 'filename_desc': return b.localeCompare(a);
            case 'people_asc': return personIdsA.length - personIdsB.length;
            case 'people_desc': return personIdsB.length - personIdsA.length;
            default: return 0;
        }
    });
}

// ==================== ПАГИНАЦИЯ ====================
function updatePagination() {
    const totalPages = Math.ceil(filteredPhotos.length / itemsPerPage);
    const pagination = document.getElementById('pagination');
    if (!pagination) return;

    if (totalPages <= 1) {
        pagination.style.display = 'none';
        return;
    }

    pagination.style.display = 'flex';
    
    const pageInput = document.getElementById('pageInput');
    const totalPagesSpan = document.getElementById('totalPages');
    if (pageInput) pageInput.value = currentPage;
    if (totalPagesSpan) totalPagesSpan.textContent = totalPages;

    const firstBtn = document.getElementById('firstPageBtn');
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    const lastBtn = document.getElementById('lastPageBtn');

    if (firstBtn) firstBtn.disabled = currentPage <= 1;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    if (lastBtn) lastBtn.disabled = currentPage >= totalPages;
}

function goToPage(page) {
    const totalPages = Math.ceil(filteredPhotos.length / itemsPerPage);
    if (page < 1) page = 1;
    if (page > totalPages) page = totalPages;
    currentPage = page;
    updateGalleryDisplay();
    document.getElementById('galleryContainer').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function goToPrevPage() { if (currentPage > 1) goToPage(currentPage - 1); }
function goToNextPage() {
    const totalPages = Math.ceil(filteredPhotos.length / itemsPerPage);
    if (currentPage < totalPages) goToPage(currentPage + 1);
}
function goToFirstPage() { goToPage(1); }
function goToLastPage() { goToPage(Math.ceil(filteredPhotos.length / itemsPerPage)); }

// ==================== РЕЖИМ ПРОСМОТРА ====================
function setViewMode(mode) {
    currentViewMode = mode;
    const gridBtn = document.getElementById('gridViewBtn');
    const listBtn = document.getElementById('listViewBtn');
    if (gridBtn) gridBtn.classList.toggle('active', mode === 'grid');
    if (listBtn) listBtn.classList.toggle('active', mode === 'list');

    const galleryGrid = document.getElementById('galleryGrid');
    if (galleryGrid) {
        galleryGrid.classList.remove('grid-view', 'list-view');
        galleryGrid.classList.add(`${mode}-view`);
    }

    saveGallerySettings();
    itemsPerPage = mode === 'list' ? 6 : 12;
    updateGalleryDisplay();
}

// ==================== ВЫДЕЛЕНИЕ ФОТО ====================
function toggleSelectAll() {
    if (!isSelectionMode) {
        isSelectionMode = true;
        displayedPhotos.forEach(photo => selectedPhotos.add(photo));
    } else {
        selectedPhotos.clear();
        isSelectionMode = false;
    }
    updateGalleryDisplay();
}

function togglePhotoSelection(photo, checked) {
    if (checked === undefined) checked = !selectedPhotos.has(photo);
    if (checked) selectedPhotos.add(photo);
    else selectedPhotos.delete(photo);
}

// ==================== БЫСТРЫЙ ПРОСМОТР ====================
function openQuickView(photo) {
    // Простая реализация: открываем gallery.php в режиме single photo
    window.location.href = `gallery.php?photo=${encodeURIComponent(photo)}&person=${currentPersonId}`;
}

// ==================== ЭКСПОРТ И СКАЧИВАНИЕ ====================
function downloadSinglePhoto(photo) {
    const link = document.createElement('a');
    link.href = `/Doc/photos/${photo}`;
    link.download = photo;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showMessage('Начато скачивание фотографии', 'success');
}

function exportAsZip() {
    showMessage('Подготовка ZIP-архива...', 'info');
    setTimeout(() => {
        if (allPhotos.length > 0) {
            downloadSinglePhoto(allPhotos[0]);
            showMessage('В демо-режиме скачивается первая фотография. Для полноценного ZIP используйте серверный скрипт.', 'info');
        } else {
            showMessage('Нет фотографий для экспорта', 'warning');
        }
    }, 1000);
}

function createPDFAlbum() {
    showMessage('Функция создания PDF-альбома в разработке', 'info');
}

// ==================== НАВИГАЦИЯ МЕЖДУ ПЕРСОНАМИ ====================
function updateNavigationButtons() {
    const prevBtn = document.getElementById('prevPersonBtn');
    const nextBtn = document.getElementById('nextPersonBtn');
    if (!prevBtn || !nextBtn) return;

    prevBtn.disabled = currentPersonIndex <= 0;
    nextBtn.disabled = currentPersonIndex >= persons.length - 1;
}

function navigateToPrevPerson() {
    if (currentPersonIndex > 0) {
        window.location.href = `gallery.php?id=${persons[currentPersonIndex - 1].id}`;
    }
}

function navigateToNextPerson() {
    if (currentPersonIndex < persons.length - 1) {
        window.location.href = `gallery.php?id=${persons[currentPersonIndex + 1].id}`;
    }
}

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================
function getShortFilename(filename, maxLength = 20) {
    if (filename.length <= maxLength) return filename;
    const extension = filename.split('.').pop();
    const name = filename.substring(0, filename.length - extension.length - 1);
    return `${name.substring(0, maxLength - extension.length - 3)}...${extension}`;
}

function formatDate(dateString) {
    if (!dateString || dateString.toLowerCase() === 'неизвестно' || dateString === 'null') return 'Неизвестно';
    return dateString;
}

function preloadFirstPhotos() {
    displayedPhotos.slice(0, 4).forEach(photo => {
        const img = new Image();
        img.src = `/Doc/photos/${photo}`;
    });
}

function initLazyLoading() {
    if ('IntersectionObserver' in window) {
        const imageObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    if (img.dataset.src) img.src = img.dataset.src;
                    observer.unobserve(img);
                }
            });
        });
        document.querySelectorAll('img[loading="lazy"]').forEach(img => imageObserver.observe(img));
    }
}

function showLoading() {
    const loadingMessage = document.querySelector('.loading-gallery');
    if (loadingMessage) loadingMessage.style.display = 'flex';
    const galleryGrid = document.getElementById('galleryGrid');
    if (galleryGrid) galleryGrid.style.display = 'none';
}

function hideLoading() {
    const loadingMessage = document.querySelector('.loading-gallery');
    if (loadingMessage) loadingMessage.style.display = 'none';
    const galleryGrid = document.getElementById('galleryGrid');
    if (galleryGrid) galleryGrid.style.display = 'grid'; // или grid/list в зависимости от режима
}

function showError(message) {
    const galleryGrid = document.getElementById('galleryGrid');
    if (galleryGrid) {
        galleryGrid.innerHTML = `<div class="error-message" style="grid-column: 1/-1; text-align:center; padding: 2rem;">${message}</div>`;
        galleryGrid.style.display = 'grid';
    }
}

function showMessage(text, type) {
    const messageEl = document.createElement('div');
    messageEl.textContent = text;
    const colors = {
        success: { bg: '#d4edda', color: '#155724', border: '#c3e6cb' },
        error: { bg: '#f8d7da', color: '#721c24', border: '#f5c6cb' },
        warning: { bg: '#fff3cd', color: '#856404', border: '#ffeaa7' },
        info: { bg: '#d1ecf1', color: '#0c5460', border: '#bee5eb' }
    };
    const c = colors[type] || colors.info;
    messageEl.style.cssText = `position: fixed; top: 20px; right: 20px; padding: 12px 24px; border-radius: 8px; z-index: 10000; background: ${c.bg}; color: ${c.color}; border: 1px solid ${c.border}; box-shadow: 0 4px 12px rgba(0,0,0,0.15); animation: fadeInOut 3s ease-in-out forwards;`;
    document.body.appendChild(messageEl);
    setTimeout(() => { if (messageEl.parentElement) messageEl.remove(); }, 3000);
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
document.addEventListener('DOMContentLoaded', function() {
    loadGalleryData();
    
    // Экспорт функций в глобальную область для onclick в HTML
    window.navigateToPrevPerson = navigateToPrevPerson;
    window.navigateToNextPerson = navigateToNextPerson;
    window.setViewMode = setViewMode;
    window.applyFilters = applyFilters;
    window.goToPage = goToPage;
    window.goToPrevPage = goToPrevPage;
    window.goToNextPage = goToNextPage;
    window.goToFirstPage = goToFirstPage;
    window.goToLastPage = goToLastPage;
    window.openQuickView = openQuickView;
    window.toggleSelectAll = toggleSelectAll;
    window.togglePhotoSelection = togglePhotoSelection;
    window.downloadSinglePhoto = downloadSinglePhoto;
    window.exportAsZip = exportAsZip;
    window.createPDFAlbum = createPDFAlbum;
    window.handleImageError = handleImageError;
});

// Добавляем стили для анимации сообщений
const style = document.createElement('style');
style.textContent = `@keyframes fadeInOut { 0% { opacity: 0; transform: translateY(-20px); } 10% { opacity: 1; transform: translateY(0); } 90% { opacity: 1; transform: translateY(0); } 100% { opacity: 0; transform: translateY(-20px); } }`;
document.head.appendChild(style);