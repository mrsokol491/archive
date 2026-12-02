// js/admin-main.js - Основная инициализация
// ==================== ИНИЦИАЛИЗАЦИЯ ====================
document.addEventListener('DOMContentLoaded', async function() {
    console.log('Админ-панель: инициализация...');
    try {
        // initNavigation(); // отключено: HTML использует inline onclick="showTab(...)"
        initForms();
        initFilters();
        initPagination();
        initEventHandlers();
        
        await loadData();
        
        console.log('Админ-панель: инициализация завершена');
    } catch (error) {
        console.error('Ошибка инициализации админ-панели:', error);
        showMessage('Ошибка загрузки админ-панели', 'error');
    }
});

function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
            
            const sectionId = this.dataset.section + 'Section';
            document.querySelectorAll('.admin-section').forEach(section => {
                section.classList.remove('active');
            });
            
            const activeSection = document.getElementById(sectionId);
            if (activeSection) {
                activeSection.classList.add('active');
                updateSection(sectionId);
                
                setTimeout(() => {
                    activeSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 50);
            }
        });
    });
}

function initForms() {
    const addPersonForm = document.getElementById('addPersonForm');
    if (addPersonForm) {
        addPersonForm.addEventListener('submit', function(e) {
            e.preventDefault();
            savePerson();
        });
    }
    
    const addPhotoForm = document.getElementById('addPhotoForm');
    if (addPhotoForm) {
        addPhotoForm.addEventListener('submit', function(e) {
            e.preventDefault();
            savePhoto();
        });
    }
    
    const addDocumentForm = document.getElementById('addDocumentForm');
    if (addDocumentForm) {
        addDocumentForm.addEventListener('submit', function(e) {
            e.preventDefault();
            saveDocument();
        });
    }
    
    const birthDateFormat = document.getElementById('birthDateFormat');
    const deathDateFormat = document.getElementById('deathDateFormat');
    
    if (birthDateFormat) {
        birthDateFormat.addEventListener('change', function() {
            updateDatePlaceholder('birth');
        });
    }
    
    if (deathDateFormat) {
        deathDateFormat.addEventListener('change', function() {
            updateDatePlaceholder('death');
        });
    }
}

function initFilters() {
    const searchPersonsBtn = document.getElementById('searchPersonsBtn');
    const resetPersonsBtn = document.getElementById('resetPersonsBtn');
    if (searchPersonsBtn) {
        searchPersonsBtn.addEventListener('click', filterPersons);
    }
    if (resetPersonsBtn) {
        resetPersonsBtn.addEventListener('click', resetPersonFilters);
    }
    
    const searchPhotosBtn = document.getElementById('searchPhotosBtn');
    const resetPhotosBtn = document.getElementById('resetPhotosBtn');
    if (searchPhotosBtn) {
        searchPhotosBtn.addEventListener('click', filterPhotos);
    }
    if (resetPhotosBtn) {
        resetPhotosBtn.addEventListener('click', resetPhotoFilters);
    }
    
    const searchDocumentsBtn = document.getElementById('searchDocumentsBtn');
    const resetDocumentsBtn = document.getElementById('resetDocumentsBtn');
    if (searchDocumentsBtn) {
        searchDocumentsBtn.addEventListener('click', filterDocuments);
    }
    if (resetDocumentsBtn) {
        resetDocumentsBtn.addEventListener('click', resetDocumentFilters);
    }
}

function initPagination() {
    const prevPageBtn = document.getElementById('prevPage');
    const nextPageBtn = document.getElementById('nextPage');
    if (prevPageBtn) {
        prevPageBtn.addEventListener('click', function() {
            if (currentPersonsPage > 1) {
                currentPersonsPage--;
                updatePersonsList();
            }
        });
    }
    if (nextPageBtn) {
        nextPageBtn.addEventListener('click', function() {
            const totalPages = Math.ceil(persons.length / ITEMS_PER_PAGE);
            if (currentPersonsPage < totalPages) {
                currentPersonsPage++;
                updatePersonsList();
            }
        });
    }
}

function initEventHandlers() {
    const restoreFileInput = document.getElementById('restoreFile');
    if (restoreFileInput) {
        restoreFileInput.addEventListener('change', handleRestoreFile);
    }
    
    const csvImportFile = document.getElementById('csvImportFile');
    if (csvImportFile) {
        csvImportFile.addEventListener('change', handleCSVImport);
    }
    
    const photosImportFile = document.getElementById('photosImportFile');
    if (photosImportFile) {
        photosImportFile.addEventListener('change', handlePhotosImport);
    }
    
    const documentsImportFile = document.getElementById('documentsImportFile');
    if (documentsImportFile) {
        documentsImportFile.addEventListener('change', handleDocumentsImport);
    }
}

// ==================== НОВЫЕ ФУНКЦИИ (ИСПРАВЛЕНИЕ ОШИБОК) ====================

/**
 * Обновление контента раздела при переключении вкладок
 */
function updateSection(sectionId) {
    console.log('Переключение раздела:', sectionId);
    
    // Обновляем статистику при переходе на вкладку импорта/экспорта
    if (sectionId === 'import-exportSection') {
        if (typeof updateStats === 'function') {
            updateStats();
        }
    }
    
    // Инициализируем вкладку связывания
    if (sectionId === 'linkingSection') {
        if (typeof window.initLinkingTab === 'function') {
            setTimeout(() => {
                window.initLinkingTab();
            }, 100);
        }
    }
    
    // Обновляем списки при переходе на основные вкладки
    if (sectionId === 'personsSection') {
        if (typeof renderPersonsList === 'function') {
            renderPersonsList(1);
        }
    }
    
    if (sectionId === 'photosSection') {
        if (typeof renderPhotosList === 'function') {
            renderPhotosList(1);
        }
    }
    
    if (sectionId === 'documentsSection') {
        if (typeof renderDocumentsList === 'function') {
            renderDocumentsList(1);
        }
    }
}

/**
 * Переход на страницу пагинации
 */
function goToPage(page) {
    const totalPages = Math.ceil(persons.length / ITEMS_PER_PAGE);
    
    if (page < 1) page = 1;
    if (page > totalPages) page = totalPages;
    
    currentPersonsPage = page;
    updatePersonsList();
}

// ==================== ФИЛЬТРАЦИЯ ====================
function applyPersonFilters(personList) {
    const searchInput = document.getElementById('personsSearch');
    const genderFilter = document.getElementById('genderFilter');
    const aliveFilter = document.getElementById('aliveFilter');
    let filtered = personList;
    
    if (searchInput && searchInput.value.trim()) {
        const searchTerm = searchInput.value.trim().toLowerCase();
        filtered = filtered.filter(person => {
            const fullName = `${person.lastName} ${person.firstName} ${person.middleName}`.toLowerCase();
            const birthPlace = person.birthPlace ? person.birthPlace.toLowerCase() : '';
            const biography = person.biography ? person.biography.toLowerCase() : '';
            
            return fullName.includes(searchTerm) ||
                   birthPlace.includes(searchTerm) ||
                   biography.includes(searchTerm);
        });
    }
    
    if (genderFilter && genderFilter.value) {
        filtered = filtered.filter(person => person.gender === genderFilter.value);
    }
    
    if (aliveFilter && aliveFilter.value) {
        if (aliveFilter.value === 'alive') {
            filtered = filtered.filter(person => !person.deathDate || person.deathDate.toLowerCase() === 'неизвестно');
        } else if (aliveFilter.value === 'dead') {
            filtered = filtered.filter(person => person.deathDate && person.deathDate.toLowerCase() !== 'неизвестно');
        }
    }
    
    return filtered;
}

function applyPhotoFilters(photoList) {
    const searchInput = document.getElementById('photosSearch');
    const photosFilter = document.getElementById('photosFilter');
    let filtered = photoList;
    
    if (searchInput && searchInput.value.trim()) {
        const searchTerm = searchInput.value.trim().toLowerCase();
        filtered = filtered.filter(photo => photo.toLowerCase().includes(searchTerm));
    }
    
    if (photosFilter && photosFilter.value) {
        switch (photosFilter.value) {
            case 'with_people':
                filtered = filtered.filter(photo => photosMetadata[photo] && photosMetadata[photo].length > 0);
                break;
            case 'without_people':
                filtered = filtered.filter(photo => !photosMetadata[photo] || photosMetadata[photo].length === 0);
                break;
            case 'multiple_people':
                filtered = filtered.filter(photo => photosMetadata[photo] && photosMetadata[photo].length > 1);
                break;
        }
    }
    
    return filtered;
}

function applyDocumentFilters(documentList) {
    const searchInput = document.getElementById('documentsSearch');
    const typeFilter = document.getElementById('documentsTypeFilter');
    let filtered = documentList;
    
    if (searchInput && searchInput.value.trim()) {
        const searchTerm = searchInput.value.trim().toLowerCase();
        filtered = filtered.filter(doc => {
            const docInfo = documentsMetadata[doc];
            const title = docInfo.title ? docInfo.title.toLowerCase() : '';
            const description = docInfo.description ? docInfo.description.toLowerCase() : '';
            
            return title.includes(searchTerm) || description.includes(searchTerm);
        });
    }
    
    if (typeFilter && typeFilter.value) {
        filtered = filtered.filter(doc => {
            const docInfo = documentsMetadata[doc];
            return docInfo.type === typeFilter.value;
        });
    }
    
    return filtered;
}

function filterPersons() {
    currentPersonsPage = 1;
    updatePersonsList();
}

function filterPhotos() {
    currentPhotosPage = 1;
    updatePhotosList();
}

function filterDocuments() {
    currentDocumentsPage = 1;
    updateDocumentsList();
}

function resetPersonFilters() {
    const searchInput = document.getElementById('personsSearch');
    const genderFilter = document.getElementById('genderFilter');
    const aliveFilter = document.getElementById('aliveFilter');
    if (searchInput) searchInput.value = '';
    if (genderFilter) genderFilter.value = '';
    if (aliveFilter) aliveFilter.value = '';
    filterPersons();
}

function resetPhotoFilters() {
    const searchInput = document.getElementById('photosSearch');
    const photosFilter = document.getElementById('photosFilter');
    if (searchInput) searchInput.value = '';
    if (photosFilter) photosFilter.value = '';
    filterPhotos();
}

function resetDocumentFilters() {
    const searchInput = document.getElementById('documentsSearch');
    const typeFilter = document.getElementById('documentsTypeFilter');
    if (searchInput) searchInput.value = '';
    if (typeFilter) typeFilter.value = '';
    filterDocuments();
}

// ==================== РЕДАКТИРОВАНИЕ ====================
function editPerson(personId) {
    const person = personsMap.get(parseInt(personId));
    if (!person) {
        showMessage('Персона не найдена', 'error');
        return;
    }
    
    document.querySelector('[data-section="forms"]').click();
    
    document.getElementById('lastName').value = person.lastName;
    document.getElementById('firstName').value = person.firstName;
    document.getElementById('middleName').value = person.middleName;
    document.getElementById('birthPlace').value = person.birthPlace;
    document.getElementById('gender').value = person.gender;
    document.getElementById('mainPhoto').value = person.mainPhoto || '';
    document.getElementById('biography').value = person.biography || '';
    document.getElementById('birthDate').value = person.birthDate || '';
    
    const birthDateFormat = document.getElementById('birthDateFormat');
    if (birthDateFormat) {
        birthDateFormat.value = detectDateFormat(person.birthDate);
        updateDatePlaceholder('birth');
    }
    
    if (person.deathDate) {
        document.getElementById('deathDate').value = person.deathDate;
        const deathDateFormat = document.getElementById('deathDateFormat');
        if (deathDateFormat) {
            deathDateFormat.value = detectDateFormat(person.deathDate);
            updateDatePlaceholder('death');
        }
    } else {
        document.getElementById('deathDate').value = '';
        const deathDateFormat = document.getElementById('deathDateFormat');
        if (deathDateFormat) {
            deathDateFormat.value = 'none';
            updateDatePlaceholder('death');
        }
    }
    
    editingPersonId = personId;
    
    const formTitle = document.querySelector('#formsSection .form-section:first-child h2');
    const submitButton = document.querySelector('#addPersonForm button[type="submit"]');
    
    if (formTitle) formTitle.textContent = 'Редактировать персону';
    if (submitButton) submitButton.textContent = 'Сохранить изменения';
    
    setTimeout(() => {
        const personForm = document.querySelector('#formsSection .form-section:first-child');
        if (personForm) {
            personForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
            personForm.style.borderLeft = '5px solid #3498db';
            personForm.style.transition = 'border-left 0.3s';
            setTimeout(() => {
                personForm.style.borderLeft = '';
            }, 3000);
        }
    }, 100);
}

function editPhoto(photoFilename) {
    const photoData = photosMap.get(photoFilename);
    if (!photoData) {
        showMessage('Фото не найдено', 'error');
        return;
    }
    
    document.querySelector('[data-section="forms"]').click();
    
    const photoFilenameInput = document.getElementById('photoFilename');
    if (photoFilenameInput) {
        photoFilenameInput.value = photoFilename;
        photoFilenameInput.readOnly = true;
    }
    
    setTimeout(() => {
        const checkboxes = document.querySelectorAll('#photoPersonsList input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            const personId = parseInt(checkbox.value);
            checkbox.checked = photoData.includes(personId);
        });
    }, 100);
    
    editingPhotoFilename = photoFilename;
    
    const formTitle = document.querySelector('#formsSection .form-section:nth-child(2) h2');
    const submitButton = document.querySelector('#addPhotoForm button[type="submit"]');
    
    if (formTitle) formTitle.textContent = 'Редактировать фотографию';
    if (submitButton) submitButton.textContent = 'Сохранить изменения';
    
    setTimeout(() => {
        const photoForm = document.querySelector('#formsSection .form-section:nth-child(2)');
        if (photoForm) {
            photoForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
            photoForm.style.borderLeft = '5px solid #e67e22';
            photoForm.style.transition = 'border-left 0.3s';
            setTimeout(() => {
                photoForm.style.borderLeft = '';
            }, 3000);
        }
    }, 150);
}

function editDocument(documentFilename) {
    const docInfo = documentsMap.get(documentFilename);
    if (!docInfo) {
        showMessage('Документ не найден', 'error');
        return;
    }
    
    document.querySelector('[data-section="forms"]').click();
    
    const documentFilenameInput = document.getElementById('documentFilename');
    if (documentFilenameInput) {
        documentFilenameInput.value = documentFilename;
        documentFilenameInput.readOnly = true;
    }
    
    document.getElementById('documentTitle').value = docInfo.title || '';
    document.getElementById('documentType').value = docInfo.type || '';
    document.getElementById('documentDate').value = docInfo.date || '';
    document.getElementById('documentDescription').value = docInfo.description || '';
    
    setTimeout(() => {
        const checkboxes = document.querySelectorAll('#documentPersonsList input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            const personId = parseInt(checkbox.value);
            checkbox.checked = (docInfo.people || []).includes(personId);
        });
    }, 100);
    
    editingDocumentFilename = documentFilename;
    
    const formTitle = document.querySelector('#formsSection .form-section:nth-child(3) h2');
    const submitButton = document.querySelector('#addDocumentForm button[type="submit"]');
    
    if (formTitle) formTitle.textContent = 'Редактировать документ';
    if (submitButton) submitButton.textContent = 'Сохранить изменения';
    
    setTimeout(() => {
        const documentForm = document.querySelector('#formsSection .form-section:nth-child(3)');
        if (documentForm) {
            documentForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
            documentForm.style.borderLeft = '5px solid #27ae60';
            documentForm.style.transition = 'border-left 0.3s';
            setTimeout(() => {
                documentForm.style.borderLeft = '';
            }, 3000);
        }
    }, 150);
}

// ==================== УДАЛЕНИЕ ====================
async function deletePerson(personId) {
    const person = personsMap.get(parseInt(personId));
    if (!person) {
        showMessage('Персона не найдена', 'error');
        return;
    }
    
    if (!confirm(`Удалить персону "${person.lastName} ${person.firstName}"? Эта операция необратима.`)) {
        return;
    }
    
    try {
        persons = persons.filter(p => p.id !== parseInt(personId));
        
        for (const [photo, peopleIds] of Object.entries(photosMetadata)) {
            photosMetadata[photo] = peopleIds.filter(id => id !== parseInt(personId));
            if (photosMetadata[photo].length === 0) {
                delete photosMetadata[photo];
            }
        }
        
        for (const [doc, docInfo] of Object.entries(documentsMetadata)) {
            if (docInfo.people) {
                documentsMetadata[doc].people = docInfo.people.filter(id => id !== parseInt(personId));
                if (documentsMetadata[doc].people.length === 0) {
                    delete documentsMetadata[doc];
                }
            }
        }
        
        rebuildMaps();
        saveToLocalStorage();
        
        updateNavCounters();
        updatePersonsLists();
        updatePersonsList();
        updatePhotosList();
        updateDocumentsList();
        
        showMessage(`Персона "${person.lastName} ${person.firstName}" удалена`, 'success');
    } catch (error) {
        console.error('Ошибка при удалении персоны:', error);
        showMessage('Ошибка при удалении персоны', 'error');
    }
}

async function deletePhoto(photoFilename) {
    const photoData = photosMap.get(photoFilename);
    if (!photoData) {
        showMessage('Фото не найдено', 'error');
        return;
    }
    
    if (!confirm(`Удалить фото "${photoFilename}"? Эта операция необратима.`)) {
        return;
    }
    
    try {
        delete photosMetadata[photoFilename];
        photosMap.delete(photoFilename);
        
        saveToLocalStorage();
        
        updateNavCounters();
        updatePhotosList();
        
        showMessage(`Фото "${photoFilename}" удалено`, 'success');
    } catch (error) {
        console.error('Ошибка при удалении фото:', error);
        showMessage('Ошибка при удалении фото', 'error');
    }
}

async function deleteDocument(documentFilename) {
    const docInfo = documentsMap.get(documentFilename);
    if (!docInfo) {
        showMessage('Документ не найден', 'error');
        return;
    }
    
    if (!confirm(`Удалить документ "${docInfo.title || documentFilename}"? Эта операция необратима.`)) {
        return;
    }
    
    try {
        delete documentsMetadata[documentFilename];
        documentsMap.delete(documentFilename);
        
        saveToLocalStorage();
        
        updateNavCounters();
        updateDocumentsList();
        
        showMessage(`Документ "${docInfo.title || documentFilename}" удален`, 'success');
    } catch (error) {
        console.error('Ошибка при удалении документа:', error);
        showMessage('Ошибка при удалении документа', 'error');
    }
}

// ==================== ГЛОБАЛЬНЫЕ ФУНКЦИИ ====================
window.deletePerson = deletePerson;
window.deletePhoto = deletePhoto;
window.deleteDocument = deleteDocument;
window.editPerson = editPerson;
window.editPhoto = editPhoto;
window.editDocument = editDocument;
window.goToPage = goToPage;
window.updateDatePlaceholder = updateDatePlaceholder;
window.updateSection = updateSection;

window.batchDeletePersons = function() {
    showMessage('Функция массового удаления находится в разработке', 'info');
};

window.batchExportPersons = function() {
    showMessage('Функция массового экспорта находится в разработке', 'info');
};

window.batchDeletePhotos = function() {
    showMessage('Функция массового удаления находится в разработке', 'info');
};

window.batchDeleteDocuments = function() {
    showMessage('Функция массового удаления находится в разработке', 'info');
};

console.log('Админ-панель готова');