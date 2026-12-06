// js/admin-main.js
// Мгновенные CRUD-операции. Инициализация.

document.addEventListener('DOMContentLoaded', async function() {
    // Инициализация полей дат при загрузке
    if (typeof updateDatePlaceholder === 'function') {
        updateDatePlaceholder('birth');
        updateDatePlaceholder('death');
    }

    try {
        await loadData();
    } catch (error) {
        console.error('Ошибка инициализации админ-панели:', error);
        if (typeof showMessage === 'function') showMessage('Ошибка загрузки админ-панели', 'error');
    }
});

// Общий хелпер для API
async function apiCrud(action, payload) {
    const res = await fetch(ArchivePaths.api('admin_crud.php'), {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content
        },
        body: JSON.stringify({ action, payload })
    });
    const json = await res.json();
    if (!res.ok || !json.ok) throw new Error(json.error || 'HTTP ' + res.status);
    return json.data;
}

// ==================== РЕДАКТИРОВАНИЕ ====================
function editPerson(personId) {
    const person = personsMap.get(String(personId));
    if (!person) { showMessage('Персона не найдена', 'error'); return; }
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
    if (birthDateFormat) { birthDateFormat.value = detectDateFormat(person.birthDate); updateDatePlaceholder('birth'); }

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
}

function editPhoto(photoFilename) {
    const photoData = photosMap.get(photoFilename);
    if (!photoData) { showMessage('Фото не найдено', 'error'); return; }
    showTab('forms');
    const photoFilenameInput = document.getElementById('photoFilename');
    if (photoFilenameInput) { photoFilenameInput.value = photoFilename; photoFilenameInput.readOnly = true; }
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
}

function editDocument(documentFilename) {
    const docInfo = documentsMap.get(documentFilename);
    if (!docInfo) { showMessage('Документ не найден', 'error'); return; }
    showTab('forms');
    const documentFilenameInput = document.getElementById('documentFilename');
    if (documentFilenameInput) { documentFilenameInput.value = documentFilename; documentFilenameInput.readOnly = true; }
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
}

// ==================== УДАЛЕНИЕ ====================
async function deletePerson(personId) {
    const person = personsMap.get(String(personId));
    if (!person) { showMessage('Персона не найдена', 'error'); return; }
    if (!confirm(`Удалить персону "${person.lastName} ${person.firstName}"?`)) return;

    try {
        await apiCrud('delete_person', { legacy_id: personId });
        persons = persons.filter(p => String(p.id) !== String(personId));
        for (const [photo, ids] of Object.entries(photosMetadata)) {
            photosMetadata[photo] = ids.filter(id => String(id) !== String(personId));
            if (!photosMetadata[photo].length) delete photosMetadata[photo];
        }
        for (const [doc, info] of Object.entries(documentsMetadata)) {
            if (info.people) {
                documentsMetadata[doc].people = info.people.filter(id => String(id) !== String(personId));
                if (!documentsMetadata[doc].people.length) delete documentsMetadata[doc];
            }
        }
        rebuildMaps();
        saveToLocalStorage();
        updateNavCounters();
        updatePersonsList();
        updatePhotosList();
        updateDocumentsList();
        showMessage(`Персона удалена`, 'success');
    } catch (e) {
        console.error(e);
        showMessage('Ошибка удаления: ' + e.message, 'error');
    }
}

async function deletePhoto(photoFilename) {
    const photoData = photosMap.get(photoFilename);
    if (!photoData) { showMessage('Фото не найдено', 'error'); return; }
    if (!confirm(`Удалить фото "${photoFilename}"?`)) return;
    try {
        await apiCrud('delete_photo', { filename: photoFilename });
        delete photosMetadata[photoFilename];
        photosMap.delete(photoFilename);
        saveToLocalStorage();
        updateNavCounters();
        updatePhotosList();
        showMessage(`Фото "${photoFilename}" удалено`, 'success');
    } catch (e) {
        console.error(e);
        showMessage('Ошибка удаления фото: ' + e.message, 'error');
    }
}

async function deleteDocument(documentFilename) {
    const docInfo = documentsMap.get(documentFilename);
    if (!docInfo) { showMessage('Документ не найден', 'error'); return; }
    if (!confirm(`Удалить документ "${docInfo.title || documentFilename}"?`)) return;
    try {
        await apiCrud('delete_document', { filename: documentFilename });
        delete documentsMetadata[documentFilename];
        documentsMap.delete(documentFilename);
        saveToLocalStorage();
        updateNavCounters();
        updateDocumentsList();
        showMessage(`Документ "${docInfo.title || documentFilename}" удалён`, 'success');
    } catch (e) {
        console.error(e);
        showMessage('Ошибка удаления документа: ' + e.message, 'error');
    }
}

window.deletePerson = deletePerson;
window.deletePhoto = deletePhoto;
window.deleteDocument = deleteDocument;
window.editPerson = editPerson;
window.editPhoto = editPhoto;
window.editDocument = editDocument;

// ==================== СКАНЕР ПАПОК ====================
window.scanUnindexedFiles = async function() {
    try {
        const res = await fetch(ArchivePaths.api('scan_unindexed.php')); // Фикс пути
        if (!res.ok) throw new Error('HTTP ' + res.status);
        
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || 'Ошибка сервера');
        
        const p = json.data.photos.length;
        const d = json.data.documents.length;
        
        if (p === 0 && d === 0) {
            alert('Неиндексированных файлов не найдено.');
            return;
        }
        
        let html = '<h3 style="margin-top:0">Найдено файлов:</h3>';
        if (p) {
            html += '<h4>Фото (' + p + '):</h4><ul style="max-height:200px;overflow-y:auto;">' + 
                json.data.photos.map(f => 
                    '<li style="margin-bottom:5px;display:flex;justify-content:space-between;">' +
                    '<a href="/media/photos/' + encodeURIComponent(f) + '" target="_blank">' + f + '</a> ' +
                    '<button onclick="addPhotoFromScan(\'' + f + '\')" style="background:#27ae60;color:#fff;border:none;border-radius:4px;padding:2px 8px;cursor:pointer;">Добавить</button>' +
                    '</li>'
                ).join('') + '</ul>';
        }
        if (d) {
            html += '<h4>Документы (' + d + '):</h4><ul>' + json.data.documents.map(f => '<li>' + f + '</li>').join('') + '</ul>';
        }

        const modal = document.createElement('div');
        modal.className = 'quick-preview-modal';
        modal.style.display = 'flex';
        modal.innerHTML = '<div class="quick-preview-content">' + html + 
            '<button style="margin-top:20px;width:100%;padding:10px;background:#e74c3c;color:#fff;border:none;border-radius:8px;cursor:pointer;" onclick="this.closest(\'.quick-preview-modal\').remove()">Закрыть</button></div>';
        document.body.appendChild(modal);
        
    } catch (e) {
        alert('Ошибка сканирования: ' + e.message);
    }
};

window.addPhotoFromScan = async function(filename) {
    try {
        const res = await fetch(ArchivePaths.api('admin_crud.php'), {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json', 
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content 
            },
            body: JSON.stringify({ action: 'save_photo', payload: { filename: filename, people: [] } })
        });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error);
        alert('Фото ' + filename + ' добавлено в базу');
        event.target.closest('li').remove();
    } catch (e) {
        alert('Ошибка: ' + e.message);
    }
};

// ==================== ИМПОРТ ФОТО ИЗ GEDCOM ====================
window.importGedcomPhotos = async function() {
    if (!confirm('Скачать фото из GEDCOM и привязать к персонам? Процесс может занять несколько минут.')) return;
    
    const btn = document.getElementById('btn-import-gedcom-photos');
    const originalText = btn.textContent;
    btn.textContent = 'Скачивание...';
    btn.disabled = true;

    try {
        const res = await fetch(ArchivePaths.api('import_gedcom_photos.php'));
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || 'Ошибка сервера');
        
        alert('Готово! Скачано фото: ' + json.data.downloaded + '\nОшибок/пропущено: ' + json.data.skipped);
        await loadData(); // Перезагружаем данные
        
    } catch (e) {
        alert('Ошибка импорта: ' + e.message);
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
};
