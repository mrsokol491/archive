// js/admin-main.js
// Только CRUD-операции админки. Инициализация, рендер, фильтры —
// в admin-data.js и admin-ui.js. Мёртвые initNavigation/initForms/
// initFilters/initPagination/initEventHandlers/apply*Filters/filter*/reset*Filters
// удалены (не вызывались из HTML, а initForms дублировал inline onsubmit → savePerson
// выполнялся дважды; initEventHandlers дублировал onchange у csvImportFile).

document.addEventListener('DOMContentLoaded', async function() {
    try {
        await loadData();
    } catch (error) {
        console.error('Ошибка инициализации админ-панели:', error);
        if (typeof showMessage === 'function') showMessage('Ошибка загрузки админ-панели', 'error');
    }
});

// ==================== РЕДАКТИРОВАНИЕ ====================
function editPerson(personId) {
    const person = personsMap.get(String(personId));
    if (!person) {
        showMessage('Персона не найдена', 'error');
        return;
    }

    showTab('forms');

    document.getElementById('lastName').value = person.lastName || '';
    document.getElementById('firstName').value = person.firstName || '';
    document.getElementById('middleName').value = person.middleName || '';
    document.getElementById('birthPlace').value = person.birthPlace || '';
    document.getElementById('gender').value = person.gender || '';
    document.getElementById('mainPhoto').value = person.mainPhoto || '';
    document.getElementById('biography').value = person.biography || '';
    document.getElementById('birthDate').value = person.birthDate || '';

    const birthDateFormat = document.getElementById('birthDateFormat');
    if (birthDateFormat) {
        birthDateFormat.value = detectDateFormat(person.birthDate);
        updateDatePlaceholder('birth');
    }

    const deathDateFormat = document.getElementById('deathDateFormat');
    if (person.deathDate) {
        document.getElementById('deathDate').value = person.deathDate;
        if (deathDateFormat) { deathDateFormat.value = detectDateFormat(person.deathDate); updateDatePlaceholder('death'); }
    } else {
        document.getElementById('deathDate').value = '';
        if (deathDateFormat) { deathDateFormat.value = 'none'; updateDatePlaceholder('death'); }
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
            setTimeout(() => { personForm.style.borderLeft = ''; }, 3000);
        }
    }, 100);
}

function editPhoto(photoFilename) {
    const photoData = photosMap.get(photoFilename);
    if (!photoData) {
        showMessage('Фото не найдено', 'error');
        return;
    }

    showTab('forms');

    const photoFilenameInput = document.getElementById('photoFilename');
    if (photoFilenameInput) {
        photoFilenameInput.value = photoFilename;
        photoFilenameInput.readOnly = true;
    }

    setTimeout(() => {
        document.querySelectorAll('#photoPersonsList input[type="checkbox"]').forEach(cb => {
            cb.checked = photoData.map(String).includes(String(cb.value));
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
            setTimeout(() => { photoForm.style.borderLeft = ''; }, 3000);
        }
    }, 150);
}

function editDocument(documentFilename) {
    const docInfo = documentsMap.get(documentFilename);
    if (!docInfo) {
        showMessage('Документ не найден', 'error');
        return;
    }

    showTab('forms');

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
        document.querySelectorAll('#documentPersonsList input[type="checkbox"]').forEach(cb => {
            cb.checked = (docInfo.people || []).map(String).includes(String(cb.value));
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
            setTimeout(() => { documentForm.style.borderLeft = ''; }, 3000);
        }
    }, 150);
}

// ==================== УДАЛЕНИЕ ====================
async function deletePerson(personId) {
    const person = personsMap.get(String(personId));
    if (!person) {
        showMessage('Персона не найдена', 'error');
        return;
    }

    if (!confirm(`Удалить персону "${person.lastName} ${person.firstName}"? Эта операция необратима.`)) return;

    try {
        persons = persons.filter(p => String(p.id) !== String(personId));

        for (const [photo, peopleIds] of Object.entries(photosMetadata)) {
            photosMetadata[photo] = peopleIds.filter(id => String(id) !== String(personId));
            if (photosMetadata[photo].length === 0) delete photosMetadata[photo];
        }

        for (const [doc, docInfo] of Object.entries(documentsMetadata)) {
            if (docInfo.people) {
                documentsMetadata[doc].people = docInfo.people.filter(id => String(id) !== String(personId));
                if (documentsMetadata[doc].people.length === 0) delete documentsMetadata[doc];
            }
        }

        rebuildMaps();
        saveToLocalStorage();
        updateNavCounters();
        updatePersonsList();
        updatePhotosList();
        updateDocumentsList();

        showMessage(`Персона "${person.lastName} ${person.firstName}" удалена`, 'success');
    } catch (error) {
        console.error('Ошибка удаления персоны:', error);
        showMessage('Ошибка удаления персоны', 'error');
    }
}

async function deletePhoto(photoFilename) {
    const photoData = photosMap.get(photoFilename);
    if (!photoData) { showMessage('Фото не найдено', 'error'); return; }
    if (!confirm(`Удалить фото "${photoFilename}"?`)) return;
    try {
        delete photosMetadata[photoFilename];
        photosMap.delete(photoFilename);
        saveToLocalStorage();
        updateNavCounters();
        updatePhotosList();
        showMessage(`Фото "${photoFilename}" удалено`, 'success');
    } catch (error) {
        console.error(error);
        showMessage('Ошибка удаления фото', 'error');
    }
}

async function deleteDocument(documentFilename) {
    const docInfo = documentsMap.get(documentFilename);
    if (!docInfo) { showMessage('Документ не найден', 'error'); return; }
    if (!confirm(`Удалить документ "${docInfo.title || documentFilename}"?`)) return;
    try {
        delete documentsMetadata[documentFilename];
        documentsMap.delete(documentFilename);
        saveToLocalStorage();
        updateNavCounters();
        updateDocumentsList();
        showMessage(`Документ "${docInfo.title || documentFilename}" удалён`, 'success');
    } catch (error) {
        console.error(error);
        showMessage('Ошибка удаления документа', 'error');
    }
}

// ==================== ГЛОБАЛЫ ====================
window.deletePerson = deletePerson;
window.deletePhoto = deletePhoto;
window.deleteDocument = deleteDocument;
window.editPerson = editPerson;
window.editPhoto = editPhoto;
window.editDocument = editDocument;

// Fallback: если admin-save.js (ES-модуль) не загрузится — даём понятную ошибку.
if (typeof window.saveDataToServer !== 'function') {
    window.saveDataToServer = function() {
        showMessage('Модуль сохранения не загружен (admin-save.js/archive-api.js)', 'error');
    };
}
