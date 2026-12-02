// js/person-photos.js - Галерея фотографий персоны с PHP-оптимизацией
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
    if (!dateString || dateString === 'null' || dateString === '') {
        return null;
    }
    if (dateString.toLowerCase() === 'неизвестно') {
        return 'неизвестно';
    }
    // Исправляем 2-значный год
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
    // Поддержка и ?id=, и ?person= для обратной совместимости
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

        // Fallback: старая логика загрузки, если по какой-то причине PHP не передал данные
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
        if (!savedData) return null;
        return JSON.parse(savedData);
    } catch (e) {
        console.error('Ошибка чтения кэша:', e);
        return null;
    }
}

async function loadFromServer(personId) {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        
        const response = await fetch('./data/persons.json', {
            signal: controller.signal,
            headers: { 'Cache-Control': 'no-cache' }
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        processData(data, personId);
        
        try {
            localStorage.setItem('archiveData', JSON.stringify(data));
        } catch (e) {
            console.warn('Не удалось сохранить в localStorage:', e);
        }
    } catch (error) {
        if (error.name === 'AbortError') throw new Error('Превышено время ожидания загрузки (10 сек)');
        if (error.message.includes('Failed to fetch')) throw new Error('Нет подключения к сети. Проверьте WiFi.');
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
        const uniqueIds = [...new Set(personIds)];
        personIds.forEach(personId => {
            if (!photosByPersonId.has(personId)) {
                photosByPersonId.set(personId, []);
            }
            const existingPhotos = photosByPersonId.get(personId);
            if (!existingPhotos.includes(filename)) {
                existingPhotos.push(filename);
            }
        });
    });
}

// ==================== ОБРАБОТЧИК ОШИБОК ИЗОБРАЖЕНИЙ ====================
function handleImageError(imgElement) {
    console.error('Ошибка загрузки изображения:', imgElement.src);
    imgElement.style.display = 'none';
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'image-error';
    errorDiv.textContent = 'Фото недоступно';
    errorDiv.style.cssText = `
        display: flex !important; align-items: center !important; justify-content: center !important;
        background: #f8d7da !important; color: #721c24 !important; font-size: 0.9rem !important;
        padding: 20px !important; border-radius: 4px !important; text-align: center !important; min-height: 200px !important;
    `;

    const container = imgElement.closest('.gallery-image-container');
    if (container) {
        const existingError = container.querySelector('.image-error');
        if (!existingError) container.appendChild(errorDiv);
    }
    showMessage('Фотография не найдена в папке photos/', 'warning');
}

// ==================== ИНИЦИАЛИЗАЦИЯ ГАЛЕРЕИ ====================
function initializeGallery() {
    const galleryContainer = document.getElementById('galleryContainer');
    if (galleryContainer) galleryContainer.style.display = 'block';
    
    const filterSection = document.getElementById('filterSection'); // Если есть в HTML
    if (filterSection) filterSection.style.display = 'block';
    
    setupEventListeners();
    loadGallerySettings();
    preloadFirstPhotos();
}

function setupEventListeners() {
    const backLink = document.getElementById('backToPersonLink');
    if (backLink) {
        const base = (document.querySelector('meta[name="app-base"]')?.content || '').replace(/\/$/, '');
        backLink.href = `${base}/person.php?id=${encodeURIComponent(currentPersonId)}`; // prefix-safe
    }

    document.addEventListener('keydown', handleKeyPress);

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
    } catch (e) {
        console.warn('Не удалось загрузить настройки галереи:', e);
    }
}

function saveGallerySettings() {
    try {
        localStorage.setItem('gallerySettings', JSON.stringify({
            viewMode: currentViewMode,
            itemsPerPage: itemsPerPage,
            sort: currentSort,
            filters: currentFilters
        }));
    } catch (e) {
        console.warn('Не удалось сохранить настройки:', e);
    }
}

// ==================== ОТОБРАЖЕНИЕ ДАННЫХ ====================
function updatePersonHeader() {
    const header = document.getElementById('personHeader');
    if (!header || !currentPerson) return;
    
    const fullName = `${currentPerson.lastName || ''} ${currentPerson.firstName || ''} ${currentPerson.middleName || ''}`.trim();
    header.innerHTML = `
        <h1>${fullName || 'Без имени'}</h1>
        <p class="dates">${formatDate(currentPerson.birthDate)} - ${currentPerson.deathDate ? formatDate(currentPerson.deathDate) : 'н.в.'}</p>
        <p>Все фотографии: <strong>${allPhotos.length}</strong></p>
    `;
}

function updateGalleryStats() {
    const statsContainer = document.getElementById('galleryStats');
    if (!statsContainer) return;
    
    const soloPhotos = allPhotos.filter(photo => {
        const personIds = photosMetadata[photo] || [];
        return personIds.length === 1;
    }).length;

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

    const photosHTML = displayedPhotos.map((photo, index) => {
        const personIds = photosMetadata[photo] || [];
        const peopleCount = personIds.length;
        const isSolo = peopleCount === 1;
        const extension = photo.split('.').pop().toLowerCase();
        
        const otherPeople = persons.filter(p => personIds.includes(p.id) && p.id !== currentPersonId).slice(0, 3);
        
        return `
            <div class="gallery-item ${currentViewMode === 'list' ? 'list-item' : ''} fade-in" data-photo="${photo}" data-index="${startIndex + index}">
                ${isSelectionMode ? `<input type="checkbox" class="photo-select" ${selectedPhotos.has(photo) ? 'checked' : ''} onchange="togglePhotoSelection('${photo}', this.checked)">` : ''}
                
                <a href="gallery.php?photo=${encodeURIComponent(photo)}&person=${currentPersonId}" class="gallery-link" onclick="${isSelectionMode ? 'event.preventDefault(); togglePhotoSelection(\'' + photo + '\'); return false;' : ''}">
                    <div class="gallery-image-container">
                        <img src="../Doc/photos/${photo}" alt="Фотография: ${photo}" loading="lazy" onerror="handleImageError(this)">
                        <div class="gallery-overlay">${extension.toUpperCase()}</div>
                    </div>
                    <div class="gallery-info">
                        <div class="photo-filename">${getShortFilename(photo)}</div>
                        <div class="photo-meta">
                            <div class="people-count"><span>👥 ${peopleCount}</span></div>
                            <div class="photo-date">${getPhotoDate(photo)}</div>
                        </div>
                        ${otherPeople.length > 0 ? `
                            <div style="margin-top: 0.5rem; font-size: 0.85rem; color: #666;">
                                С: ${otherPeople.map(p => `<span class="tooltip" title="${p.lastName} ${p.firstName}">${p.lastName.charAt(0)}.</span>`).join(', ')}
                                ${peopleCount > 4 ? '...' : ''}
                            </div>
                        ` : ''}
                    </div>
                </a>
                
                <div style="padding: 0.5rem; border-top: 1px solid #f0f0f0; display: flex; gap: 5px;">
                    <button class="nav-button" style="padding: 4px 8px; font-size: 0.8rem; flex: 1;" onclick="event.stopPropagation(); openQuickView('${photo}')">🔍 Быстрый просмотр</button>
                    <button class="nav-button" style="padding: 4px 8px; font-size: 0.8rem; background: #27ae60; color: white;" onclick="event.stopPropagation(); downloadSinglePhoto('${photo}')">⬇️</button>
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

    const gallery = document.querySelector('.photos-gallery') || document.getElementById('galleryContainer');
    if (gallery) gallery.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

    if (mode === 'list') {
        const oldItemsPerPage = itemsPerPage;
        itemsPerPage = 6;
        if (currentPage > Math.ceil(filteredPhotos.length / itemsPerPage)) {
            currentPage = Math.ceil(filteredPhotos.length / itemsPerPage) || 1;
        }
        if (oldItemsPerPage !== itemsPerPage) updateGalleryDisplay();
    } else {
        itemsPerPage = 12;
        updateGalleryDisplay();
    }
}

// ==================== ВЫДЕЛЕНИЕ ФОТО ====================
function toggleSelectAll() {
    if (!isSelectionMode) {
        isSelectionMode = true;
        const selActions = document.getElementById('selectionActions');
        if (selActions) selActions.classList.add('active');
        
        const selectAllBtn = document.getElementById('selectAllBtn');
        if (selectAllBtn) selectAllBtn.textContent = 'Снять выделение';
        
        const galleryGrid = document.getElementById('galleryGrid');
        if (galleryGrid) galleryGrid.classList.add('selection-mode');
        
        displayedPhotos.forEach(photo => selectedPhotos.add(photo));
        updateSelectedCount();
        updateGalleryDisplay();
    } else {
        clearSelection();
    }
}

function togglePhotoSelection(photo, checked) {
    if (checked === undefined) checked = !selectedPhotos.has(photo);
    if (checked) selectedPhotos.add(photo);
    else selectedPhotos.delete(photo);
    updateSelectedCount();
}

function clearSelection() {
    selectedPhotos.clear();
    isSelectionMode = false;
    const selActions = document.getElementById('selectionActions');
    if (selActions) selActions.classList.remove('active');
    
    const selectAllBtn = document.getElementById('selectAllBtn');
    if (selectAllBtn) selectAllBtn.textContent = 'Выбрать все';
    
    const galleryGrid = document.getElementById('galleryGrid');
    if (galleryGrid) galleryGrid.classList.remove('selection-mode');
    
    updateSelectedCount();
    updateGalleryDisplay();
}

function updateSelectedCount() {
    const countEl = document.getElementById('selectedCount');
    if (countEl) countEl.textContent = selectedPhotos.size;
}

// ==================== БЫСТРЫЙ ПРОСМОТР ====================
function openQuickView(photo) {
    const modal = document.getElementById('quickViewModal');
    const image = document.getElementById('quickViewImage');
    const info = document.getElementById('quickViewInfo');
    if (!modal || !image) return;

    const personIds = photosMetadata[photo] || [];
    const otherPeople = persons.filter(p => personIds.includes(p.id) && p.id !== currentPersonId);

    image.src = `../Doc/photos/${photo}`;
    image.alt = `Фотография: ${photo}`;
    image.onerror = function() { showMessage('Не удалось загрузить изображение', 'error'); };

    if (info) {
        info.innerHTML = `
            <strong>${getShortFilename(photo)}</strong><br>
            ${personIds.length} человек на фото<br>
            ${otherPeople.length > 0 ? `С: ${otherPeople.map(p => p.lastName).join(', ')}` : ''}
        `;
    }

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeQuickView() {
    const modal = document.getElementById('quickViewModal');
    if (modal) modal.style.display = 'none';
    document.body.style.overflow = '';
}

function quickViewPrev() {
    const image = document.getElementById('quickViewImage');
    if (!image) return;
    const currentPhoto = image.src.split('/').pop();
    const currentIndex = displayedPhotos.indexOf(currentPhoto);
    if (currentIndex > 0) openQuickView(displayedPhotos[currentIndex - 1]);
}

function quickViewNext() {
    const image = document.getElementById('quickViewImage');
    if (!image) return;
    const currentPhoto = image.src.split('/').pop();
    const currentIndex = displayedPhotos.indexOf(currentPhoto);
    if (currentIndex < displayedPhotos.length - 1) openQuickView(displayedPhotos[currentIndex + 1]);
}

// ==================== ЭКСПОРТ И СКАЧИВАНИЕ ====================
function downloadSinglePhoto(photo) {
    const link = document.createElement('a');
    link.href = `../Doc/photos/${photo}`;
    link.download = photo;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showMessage('Начато скачивание фотографии', 'success');
}

function downloadSelected() {
    if (selectedPhotos.size === 0) {
        showMessage('Выберите фотографии для скачивания', 'warning');
        return;
    }
    if (selectedPhotos.size === 1) {
        downloadSinglePhoto(Array.from(selectedPhotos)[0]);
        return;
    }
    showMessage('Подготовка архива...', 'info');
    setTimeout(() => {
        downloadSinglePhoto(Array.from(selectedPhotos)[0]);
        showMessage('В демо-версии скачивается только первая выбранная фотография', 'info');
    }, 1000);
}

function exportAsZip() {
    showMessage('Подготовка ZIP-архива...', 'info');
    setTimeout(() => {
        if (allPhotos.length > 0) {
            downloadSinglePhoto(allPhotos[0]);
            showMessage('В демо-версии скачивается только первая фотография', 'info');
        } else {
            showMessage('Нет фотографий для экспорта', 'warning');
        }
    }, 1000);
}

function createPDFAlbum() {
    showMessage('Создание PDF-альбома...', 'info');
    setTimeout(() => showMessage('Функция создания PDF-альбома в разработке', 'info'), 1000);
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
        const prevPerson = persons[currentPersonIndex - 1];
        window.location.href = `gallery.php?id=${prevPerson.id}`;
    }
}

function navigateToNextPerson() {
    if (currentPersonIndex < persons.length - 1) {
        const nextPerson = persons[currentPersonIndex + 1];
        window.location.href = `gallery.php?id=${nextPerson.id}`;
    }
}

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================
function getShortFilename(filename, maxLength = 20) {
    if (filename.length <= maxLength) return filename;
    const extension = filename.split('.').pop();
    const name = filename.substring(0, filename.length - extension.length - 1);
    const shortName = name.substring(0, maxLength - extension.length - 3) + '...';
    return `${shortName}.${extension}`;
}

function getPhotoDate(photo) {
    return new Date().toLocaleDateString('ru-RU'); // Заглушка, можно заменить на реальную дату из метаданных
}

function formatDate(dateString) {
    if (!dateString || dateString.toLowerCase() === 'неизвестно' || dateString === 'null') return 'Неизвестно';
    return dateString;
}

function preloadFirstPhotos() {
    const photosToPreload = displayedPhotos.slice(0, 4);
    photosToPreload.forEach(photo => {
        const img = new Image();
        img.src = `../Doc/photos/${photo}`;
    });
}

function initLazyLoading() {
    if ('IntersectionObserver' in window) {
        const imageObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    if (img.dataset.src) {
                        img.src = img.dataset.src;
                    }
                    observer.unobserve(img);
                }
            });
        });
        document.querySelectorAll('img[loading="lazy"]').forEach(img => {
            if (!img.src.includes('data:image/svg+xml')) imageObserver.observe(img);
        });
    }
}

function handleKeyPress(event) {
    const modal = document.getElementById('quickViewModal');
    if (event.key === 'Escape' && modal && modal.style.display === 'flex') {
        closeQuickView();
        event.preventDefault();
    }
    if (modal && modal.style.display === 'flex') {
        if (event.key === 'ArrowLeft') { quickViewPrev(); event.preventDefault(); }
        else if (event.key === 'ArrowRight') { quickViewNext(); event.preventDefault(); }
    }
    if (event.ctrlKey && event.key === 'a') {
        event.preventDefault();
        toggleSelectAll();
    }
}

// ==================== УТИЛИТЫ СООБЩЕНИЙ ====================
function showLoading() {
    const loadingMessage = document.getElementById('loadingMessage');
    const galleryContainer = document.getElementById('galleryContainer');
    const errorMessage = document.getElementById('errorMessage');
    if (loadingMessage) loadingMessage.style.display = 'block';
    if (galleryContainer) galleryContainer.style.display = 'none';
    if (errorMessage) errorMessage.style.display = 'none';
}

function hideLoading() {
    const loadingMessage = document.getElementById('loadingMessage');
    if (loadingMessage) loadingMessage.style.display = 'none';
    const galleryContainer = document.getElementById('galleryContainer');
    if (galleryContainer) galleryContainer.style.display = 'block';
}

function showError(message) {
    const errorMessage = document.getElementById('errorMessage');
    const galleryContainer = document.getElementById('galleryContainer');
    if (errorMessage) {
        errorMessage.textContent = message;
        errorMessage.style.display = 'block';
    }
    if (galleryContainer) galleryContainer.style.display = 'none';
    console.error(message);
}

function showMessage(text, type) {
    const messageEl = document.createElement('div');
    messageEl.className = `message ${type}`;
    messageEl.textContent = text;
    messageEl.style.cssText = `position: fixed; top: 20px; right: 20px; padding: 10px 20px; border-radius: 4px; z-index: 1000; animation: fadeInOut 3s ease-in-out;`;
    
    if (type === 'success') {
        messageEl.style.backgroundColor = '#d4edda'; messageEl.style.color = '#155724'; messageEl.style.border = '1px solid #c3e6cb';
    } else if (type === 'error') {
        messageEl.style.backgroundColor = '#f8d7da'; messageEl.style.color = '#721c24'; messageEl.style.border = '1px solid #f5c6cb';
    } else if (type === 'warning') {
        messageEl.style.backgroundColor = '#fff3cd'; messageEl.style.color = '#856404'; messageEl.style.border = '1px solid #ffeaa7';
    } else {
        messageEl.style.backgroundColor = '#d1ecf1'; messageEl.style.color = '#0c5460'; messageEl.style.border = '1px solid #bee5eb';
    }

    document.body.appendChild(messageEl);
    setTimeout(() => { if (messageEl.parentElement) messageEl.remove(); }, 3000);
}

// ==================== ОБРАБОТЧИК ОБНОВЛЕНИЯ ДАННЫХ ====================
window.addEventListener('storage', function(event) {
    if (event.key === 'archiveData' && event.newValue) {
        try {
            const data = JSON.parse(event.newValue);
            if (data.persons && Array.isArray(data.persons)) {
                persons = data.persons;
                photosMetadata = data.photosMetadata || {};
                normalizeAllData();
                buildPhotoIndexes();
                
                if (currentPersonId) {
                    currentPerson = persons.find(p => p.id == currentPersonId);
                    if (currentPerson) {
                        currentPersonIndex = persons.findIndex(p => p.id == currentPersonId);
                        allPhotos = photosByPersonId.get(currentPersonId) || [];
                        updatePersonHeader();
                        updateNavigationButtons();
                        updateGalleryStats();
                        applyFilters();
                        showMessage('Данные обновлены', 'info');
                    } else {
                        showError('Данная персона была удалена');
                    }
                }
            }
        } catch (e) {
            console.error('Ошибка обработки обновленных данных:', e);
        }
    }
});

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
    window.closeQuickView = closeQuickView;
    window.quickViewPrev = quickViewPrev;
    window.quickViewNext = quickViewNext;
    window.toggleSelectAll = toggleSelectAll;
    window.togglePhotoSelection = togglePhotoSelection;
    window.clearSelection = clearSelection;
    window.downloadSelected = downloadSelected;
    window.exportAsZip = exportAsZip;
    window.createPDFAlbum = createPDFAlbum;
    window.downloadSinglePhoto = downloadSinglePhoto;
    window.handleImageError = handleImageError;
});

// Добавляем стили для анимации сообщений
const style = document.createElement('style');
style.textContent = `@keyframes fadeInOut { 0% { opacity: 0; transform: translateY(-20px); } 10% { opacity: 1; transform: translateY(0); } 90% { opacity: 1; transform: translateY(0); } 100% { opacity: 0; transform: translateY(-20px); } }`;
document.head.appendChild(style);