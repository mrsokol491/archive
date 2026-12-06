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
        const res = await fetch(ArchivePaths.api('scan_unindexed.php'));
        if (!res.ok) throw new Error('HTTP ' + res.status);
        
        const json = await res.json();
        if (!json.ok) throw new Error(json.error || 'Ошибка сервера');
        
        const p = json.data.photos_added;
        const d = json.data.docs_added;
        
        if (p === 0 && d === 0) {
            showMessage('Новых файлов не найдено. Все уже в базе.', 'info');
            return;
        }
        
        showMessage(`Успешно добавлено: Фото — ${p}, Документов — ${d}`, 'success');
        
        // Перезагружаем данные, чтобы они появились в списках
        await loadData();
        
    } catch (e) {
        showMessage('Ошибка сканирования: ' + e.message, 'error');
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

// ==================== КОРЗИНА ====================
window.loadTrash = async function() {
    const container = document.getElementById('trash-list');
    if (!container) return;
    container.innerHTML = '<div style="padding:20px;text-align:center;">Загрузка...</div>';

    try {
        const res = await fetch(ArchivePaths.api('trash.php?action=list'));
        const json = await res.json();
        if (!json.ok) throw new Error(json.error);

        if (json.data.photos.length === 0 && json.data.documents.length === 0) {
            container.innerHTML = '<div style="padding:20px;text-align:center;color:#666;">Корзина пуста</div>';
            return;
        }

        let html = '';
        json.data.photos.forEach(p => {
            html += `
                <div class="grid-item" style="opacity:0.8; border-color:#f87171;">
                    <div class="item-title">📸 ${p.filename}</div>
                    <div class="item-meta" style="color:#dc2626;">Удалено: ${p.deleted_at}</div>
                    <div class="item-actions" style="display:flex; gap:8px;">
                        <button class="edit-button" style="background:#dcfce7; color:#166534;" onclick="restoreTrashItem('photo', '${p.filename}')">♻️ Восстановить</button>
                        <button class="delete-button" onclick="deleteTrashItem('photo', '${p.filename}')">❌ Удалить навсегда</button>
                    </div>
                </div>`;
        });

        json.data.documents.forEach(d => {
            html += `
                <div class="grid-item" style="opacity:0.8; border-color:#f87171;">
                    <div class="item-title">📄 ${d.title || d.filename}</div>
                    <div class="item-meta" style="color:#dc2626;">Удалено: ${d.deleted_at}</div>
                    <div class="item-actions" style="display:flex; gap:8px;">
                        <button class="edit-button" style="background:#dcfce7; color:#166534;" onclick="restoreTrashItem('document', '${d.filename}')">♻️ Восстановить</button>
                        <button class="delete-button" onclick="deleteTrashItem('document', '${d.filename}')">❌ Удалить навсегда</button>
                    </div>
                </div>`;
        });

        container.innerHTML = html;
    } catch (e) {
        container.innerHTML = '<div style="color:red; padding:20px;">Ошибка: ' + e.message + '</div>';
    }
};

window.restoreTrashItem = async function(type, filename) {
    if (!confirm('Восстановить ' + filename + '?')) return;
    try {
        const res = await fetch(ArchivePaths.api('trash.php?action=restore'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type, filename })
        });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error);
        showMessage('Файл восстановлен', 'success');
        loadTrash();
        await loadData();
    } catch (e) {
        showMessage(e.message, 'error');
    }
};

window.deleteTrashItem = async function(type, filename) {
    if (!confirm('Удалить файл ' + filename + ' НАВСЕГДА? Это действие необратимо.')) return;
    try {
        const res = await fetch(ArchivePaths.api('trash.php?action=delete_permanently'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type, filename })
        });
        const json = await res.json();
        if (!json.ok) throw new Error(json.error);
        showMessage('Удалено навсегда', 'success');
        loadTrash();
    } catch (e) {
        showMessage(e.message, 'error');
    }
};