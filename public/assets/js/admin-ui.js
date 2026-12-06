// js/admin-ui.js
// Управление интерфейсом админ-панели: вкладки, фильтры, пагинация и отрисовка списков

// ==================== УПРАВЛЕНИЕ ВКЛАДКАМИ ====================

/**
 * Переключение между вкладками админ-панели
 * @param {string} tabName - Имя вкладки ('persons', 'photos', 'documents', 'linking', 'forms', 'import-export')
 */
function showTab(tabName) {
    currentTab = tabName;
    
    // Обновляем активный класс в навигации
    document.querySelectorAll('.admin-nav a').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('onclick')?.includes(`'${tabName}'`)) {
            link.classList.add('active');
        }
    });

    // Скрываем все секции, показываем нужную
    document.querySelectorAll('.admin-section').forEach(section => {
        section.style.display = 'none';
        section.classList.remove('active');
    });
    
    const activeSection = document.getElementById(`tab-${tabName}`);
    if (activeSection) {
        activeSection.style.display = 'block';
        activeSection.classList.add('active');
        
        // Если данные уже загружены, рендерим содержимое вкладки
        if (persons.length > 0 || Object.keys(photosMetadata).length > 0) {
            renderCurrentTab();
        }
        if (tabName === 'trash' && typeof window.loadTrash === 'function') { window.loadTrash(); }
    }
}

// ==================== ФИЛЬТРАЦИЯ И ПОИСК ====================

/**
 * Применение фильтров для конкретной вкладки
 * @param {string} tab - Имя вкладки
 */
function applyFilters(tab) {
    currentPage[tab] = 1; // Сброс на первую страницу при новом поиске
    
    if (tab === 'persons') {
        currentFilters.persons.search = (document.getElementById('search-persons')?.value || '').toLowerCase().trim();
        currentFilters.persons.sex = document.getElementById('filter-sex')?.value || '';
        currentFilters.persons.status = document.getElementById('filter-status')?.value || '';
        renderPersonsList();
    } else if (tab === 'photos') {
        currentFilters.photos.search = (document.getElementById('search-photos')?.value || '').toLowerCase().trim();
        currentFilters.photos.linked = document.getElementById('filter-photos-linked')?.value || '';
        renderPhotosList();
    } else if (tab === 'documents') {
        currentFilters.documents.search = (document.getElementById('search-docs')?.value || '').toLowerCase().trim();
        currentFilters.documents.type = document.getElementById('filter-doc-type')?.value || '';
        renderDocumentsList();
    }
}

/**
 * Сброс фильтров для конкретной вкладки
 * @param {string} tab - Имя вкладки
 */
function resetFilters(tab) {
    if (tab === 'persons') {
        document.getElementById('search-persons').value = '';
        document.getElementById('filter-sex').value = '';
        document.getElementById('filter-status').value = '';
    } else if (tab === 'photos') {
        document.getElementById('search-photos').value = '';
        document.getElementById('filter-photos-linked').value = '';
    } else if (tab === 'documents') {
        document.getElementById('search-docs').value = '';
        document.getElementById('filter-doc-type').value = '';
    }
    
    applyFilters(tab);
}

// ==================== ОТРИСОВКА СПИСКОВ ====================

/**
 * Отрисовка списка персон с учетом фильтров и пагинации
 */
function renderPersonsList() {
    const container = document.getElementById('persons-list');
    if (!container) return;

    let filtered = persons.filter(p => {
        const fullName = getFullName(p).toLowerCase();
        const matchesSearch = !currentFilters.persons.search || 
                              fullName.includes(currentFilters.persons.search) || 
                              String(p.id).includes(currentFilters.persons.search);
        
        let matchesSex = true;
        if (currentFilters.persons.sex) {
            const target = currentFilters.persons.sex.toLowerCase();
            const pSex = (p.sex || '').toLowerCase();
            const pGender = (p.gender || '').toLowerCase();
            const effective = pSex || (
                (pGender === 'male' || pGender === 'м' || pGender === 'мужской') ? 'мужской' :
                (pGender === 'female' || pGender === 'ж' || pGender === 'женский') ? 'женский' : ''
            );
            matchesSex = effective === target;
        }
        
        let matchesStatus = true;
        if (currentFilters.persons.status === 'Живые') {
            matchesStatus = !p.deathDate || p.deathDate.toLowerCase() === 'неизвестно' || p.deathDate === 'null';
        } else if (currentFilters.persons.status === 'Умершие') {
            matchesStatus = p.deathDate && p.deathDate.toLowerCase() !== 'неизвестно' && p.deathDate !== 'null';
        }
        
        return matchesSearch && matchesSex && matchesStatus;
    });

    // Сортировка по фамилии
    filtered.sort((a, b) => (a.lastName || '').localeCompare(b.lastName || ''));

    renderGrid(container, filtered, 'persons', (p, index) => {
        const photoCount = countPhotosForPerson(p.id);
        const docCount = countDocumentsForPerson(p.id);
        const mainPhoto = p.mainPhoto ? `<img src="${ArchivePaths.photo(p.mainPhoto)}" class="admin-avatar" onerror="this.style.display='none'">` : '<div class="admin-avatar admin-avatar-placeholder">👤</div>';
        
        return `
            <div class="grid-item" onclick="editPerson('${p.id}')">
                <div style="display:flex;align-items:center;">
                    ${mainPhoto}
                    <div>
                        <div class="item-title">${getFullName(p)}</div>
                        <div class="item-meta">ID: ${p.id} | ${formatDate(p.birthDate)} – ${formatDate(p.deathDate)}</div>
                    </div>
                </div>
                <div class="item-stats">
                    ${photoCount > 0 ? `<span class="stat-badge photos">📸 ${photoCount}</span>` : ''}
                    ${docCount > 0 ? `<span class="stat-badge documents">📄 ${docCount}</span>` : ''}
                </div>
                <div class="item-actions">
                    <button class="edit-button" onclick="event.stopPropagation(); editPerson('${p.id}')">✏️ Изменить</button>
                    <button class="delete-button" onclick="event.stopPropagation(); deletePerson('${p.id}')">🗑️ Удалить</button>
                </div>
            </div>
        `;
    });
}

/**
 * Отрисовка списка фотографий
 */
function renderPhotosList() {
    const container = document.getElementById('photos-list');
    if (!container) return;

    const allPhotos = Object.keys(photosMetadata);
    let filtered = allPhotos.filter(filename => {
        const matchesSearch = !currentFilters.photos.search || filename.toLowerCase().includes(currentFilters.photos.search);
        
        let matchesLinked = true;
        const peopleIds = photosMetadata[filename] || [];
        if (currentFilters.photos.linked === 'linked') {
            matchesLinked = peopleIds.length > 0;
        } else if (currentFilters.photos.linked === 'unlinked') {
            matchesLinked = peopleIds.length === 0;
        }
        
        return matchesSearch && matchesLinked;
    });

    filtered.sort((a, b) => a.localeCompare(b));

    renderGrid(container, filtered, 'photos', (filename) => {
        const peopleIds = photosMetadata[filename] || [];
        const peopleNames = peopleIds.map(id => {
            const p = persons.find(x => String(x.id) === String(id));
            return p ? getFullName(p) : id;
        }).join(', ');

        return `
            <div class="grid-item" onclick="editPhoto('${filename}')">
                <div style="display:flex;align-items:center;margin-bottom:10px;">
                    <img src="${ArchivePaths.photo(filename)}" style="width:60px;height:60px;object-fit:cover;border-radius:8px;margin-right:10px;background:#eee;" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2260%22 height=%2260%22><rect width=%2260%22 height=%2260%22 fill=%22%23eee%22/><text x=%2250%%22 y=%2250%%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23999%22>📷</text></svg>'">
                    <div class="item-title" style="word-break:break-all;">${getShortFilename(filename, 30)}</div>
                </div>
                <div class="item-meta">Связано с: ${peopleNames || 'Никем'}</div>
                <div class="item-actions">
                    <button class="edit-button" onclick="event.stopPropagation(); editPhoto('${filename}')">✏️ Изменить</button>
                    <button class="delete-button" onclick="event.stopPropagation(); deletePhoto('${filename}')">🗑️ Удалить</button>
                </div>
            </div>
        `;
    });
}

/**
 * Отрисовка списка документов
 */
function renderDocumentsList() {
    const container = document.getElementById('docs-list');
    if (!container) return;

    const allDocs = Object.keys(documentsMetadata);
    let filtered = allDocs.filter(filename => {
        const meta = documentsMetadata[filename] || {};
        const title = (meta.title || filename).toLowerCase();
        const type = (meta.type || '').toLowerCase();
        
        const matchesSearch = !currentFilters.documents.search || 
                              title.includes(currentFilters.documents.search) || 
                              filename.toLowerCase().includes(currentFilters.documents.search);
        
        let matchesType = true;
        if (currentFilters.documents.type) {
            matchesType = type.includes(currentFilters.documents.type.toLowerCase());
        }
        
        return matchesSearch && matchesType;
    });

    filtered.sort((a, b) => a.localeCompare(b));

    renderGrid(container, filtered, 'documents', (filename) => {
        const meta = documentsMetadata[filename] || {};
        const peopleIds = meta.people || [];
        const peopleNames = peopleIds.map(id => {
            const p = persons.find(x => String(x.id) === String(id));
            return p ? getFullName(p) : id;
        }).join(', ');

        const typeIcon = getTypeIcon(meta.type || 'Другое');

        return `
            <div class="grid-item" onclick="editDocument('${filename}')">
                <div style="display:flex;align-items:center;margin-bottom:10px;">
                    <div style="width:50px;height:50px;background:#f0f4f8;border-radius:8px;margin-right:10px;display:flex;align-items:center;justify-content:center;font-size:1.5rem;">
                        ${typeIcon}
                    </div>
                    <div>
                        <div class="item-title">${getShortFilename(meta.title || filename, 30)}</div>
                        <div class="item-meta" style="margin:0;">Тип: ${meta.type || 'Не указан'} | Дата: ${meta.date || 'Не указана'}</div>
                    </div>
                </div>
                <div class="item-meta">Связано с: ${peopleNames || 'Никем'}</div>
                <div class="item-actions">
                    <button class="edit-button" onclick="event.stopPropagation(); editDocument('${filename}')">✏️ Изменить</button>
                    <button class="delete-button" onclick="event.stopPropagation(); deleteDocument('${filename}')">🗑️ Удалить</button>
                </div>
            </div>
        `;
    });
}

/**
 * Универсальная функция отрисовки сетки с пагинацией
 */
function renderGrid(container, filteredData, tab, itemRenderer) {
    const totalItems = filteredData.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    
    if (currentPage[tab] > totalPages) currentPage[tab] = totalPages;
    
    const startIndex = (currentPage[tab] - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const pageData = filteredData.slice(startIndex, endIndex);

    if (pageData.length === 0) {
        container.innerHTML = '<div class="empty-message">Ничего не найдено. Попробуйте изменить фильтры.</div>';
    } else {
        container.innerHTML = pageData.map((item, index) => itemRenderer(item, startIndex + index)).join('');
    }

    updatePaginationUI(tab, totalPages, totalItems);
}

/**
 * Обновление элементов управления пагинацией
 */
function updatePaginationUI(tab, totalPages, totalItems) {
    const pageInfo = document.getElementById(`page-info-${tab}`);
    const prevBtn = document.getElementById(`prev-${tab}`);
    const nextBtn = document.getElementById(`next-${tab}`);

    if (pageInfo) {
        const start = totalItems === 0 ? 0 : (currentPage[tab] - 1) * itemsPerPage + 1;
        const end = Math.min(currentPage[tab] * itemsPerPage, totalItems);
        pageInfo.textContent = `Показано ${start}-${end} из ${totalItems}`;
    }

    if (prevBtn) prevBtn.disabled = currentPage[tab] <= 1;
    if (nextBtn) nextBtn.disabled = currentPage[tab] >= totalPages;
}

// ==================== ОБРАБОТЧИКИ ПАГИНАЦИИ ====================

function goToPrevPage(tab) {
    if (currentPage[tab] > 1) {
        currentPage[tab]--;
        renderCurrentTab();
    }
}

function goToNextPage(tab) {
    const data = tab === 'persons' ? persons : (tab === 'photos' ? Object.keys(photosMetadata) : Object.keys(documentsMetadata));
    // Примечание: для точного расчета нужно учитывать фильтры, но для простоты берем максимальную страницу
    const totalPages = Math.ceil(data.length / itemsPerPage) || 1;
    if (currentPage[tab] < totalPages) {
        currentPage[tab]++;
        renderCurrentTab();
    }
}

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================

function getTypeIcon(type) {
    const t = (type || '').toLowerCase();
    if (t.includes('свидетельство') || t.includes('рожд') || t.includes('смерт') || t.includes('брак')) return '📜';
    if (t.includes('паспорт')) return '📘';
    if (t.includes('диплом') || t.includes('аттестат')) return '🎓';
    return '📄';
}

// Привязка глобальных обработчиков для кнопок пагинации

// ==================== ПАГИНАЦИЯ (глобальная) ====================

// ==================== ПАГИНАЦИЯ (глобальная) ====================

// ==================== ПАГИНАЦИЯ (глобальная) ====================
window.changePage = function(tab, delta) {
    if (!currentPage[tab]) currentPage[tab] = 1;
    currentPage[tab] += delta;
    if (currentPage[tab] < 1) currentPage[tab] = 1;
    
    // Вызываем конкретный рендер, минуя applyFilters (которая сбрасывает страницу)
    if (tab === 'persons') renderPersonsList();
    else if (tab === 'photos') renderPhotosList();
    else if (tab === 'documents') renderDocumentsList();
};
