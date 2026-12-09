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



// ==================== ПАНЕЛЬ ПРОГРЕССА ====================
window.AdminProgress = (function () {
    let panel = null, bar = null, label = null, count = null, logEl = null, cancelBtn = null, doneBox = null, titleEl = null;
    let cancelled = false;

    function ensure() {
        if (panel) return;
        const st = document.createElement('style');
        st.textContent = '@keyframes ap-slide{from{background-position:0 0}to{background-position:40px 0}}';
        document.head.appendChild(st);

        panel = document.createElement('div');
        panel.id = 'admin-progress-panel';
        panel.style.cssText = 'position:fixed;right:16px;bottom:16px;width:340px;background:#ffffff;border:1px solid #d1d5db;border-radius:12px;box-shadow:0 10px 25px rgba(0,0,0,0.15);padding:14px 16px;z-index:1000;font-size:0.875rem;';
        panel.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
            '<strong id="ap-title">Обработка</strong>' +
            '<button id="ap-cancel" type="button" style="background:#e74c3c;color:#fff;border:none;border-radius:6px;padding:4px 10px;cursor:pointer;">Стоп</button>' +
            '</div>' +
            '<div id="ap-label" style="color:#374151;margin-bottom:6px;word-break:break-all;"></div>' +
            '<div style="height:10px;background:#e5e7eb;border-radius:6px;overflow:hidden;margin-bottom:6px;">' +
            '<div id="ap-bar" style="height:100%;width:0%;background:#2563eb;transition:width .2s;"></div>' +
            '</div>' +
            '<div id="ap-count" style="color:#6b7280;margin-bottom:6px;"></div>' +
            '<ul id="ap-log" style="list-style:none;margin:0;padding:0;max-height:120px;overflow-y:auto;color:#dc2626;"></ul>' +
            '<div id="ap-done" style="display:none;margin-top:8px;">' +
            '<button id="ap-close" type="button" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:6px 12px;cursor:pointer;">Закрыть</button>' +
            '</div>';
        document.body.appendChild(panel);
        bar = panel.querySelector('#ap-bar');
        label = panel.querySelector('#ap-label');
        count = panel.querySelector('#ap-count');
        logEl = panel.querySelector('#ap-log');
        cancelBtn = panel.querySelector('#ap-cancel');
        doneBox = panel.querySelector('#ap-done');
        titleEl = panel.querySelector('#ap-title');
        cancelBtn.addEventListener('click', () => {
            cancelled = true;
            cancelBtn.disabled = true;
            cancelBtn.textContent = 'Останавливаем…';
        });
        panel.querySelector('#ap-close').addEventListener('click', hide);
    }

    function start(title, total) {
        ensure();
        cancelled = false;
        panel.style.display = 'block';
        titleEl.textContent = title;
        doneBox.style.display = 'none';
        cancelBtn.style.display = '';
        cancelBtn.disabled = false;
        cancelBtn.textContent = 'Стоп';
        logEl.innerHTML = '';
        bar.style.animation = '';
        bar.style.background = '#2563eb';
        setProgress(0, total, '');
    }

    function setProgress(done, total, currentName) {
        ensure();
        const pct = total > 0 ? Math.round(done / total * 100) : 0;
        bar.style.width = pct + '%';
        count.textContent = done + ' / ' + total + ' (' + pct + '%)';
        if (currentName !== undefined) label.textContent = currentName;
    }

    function indeterminate(title, text) {
        start(title, 0);
        label.textContent = text;
        count.textContent = 'идёт конвертация…';
        cancelBtn.style.display = 'none';
        bar.style.width = '100%';
        bar.style.background = 'repeating-linear-gradient(45deg,#2563eb,#2563eb 10px,#60a5fa 10px,#60a5fa 20px)';
        bar.style.backgroundSize = '40px 40px';
        bar.style.animation = 'ap-slide 1s linear infinite';
    }

    function stopIndeterminate() {
        if (!bar) return;
        bar.style.animation = '';
        bar.style.background = '#2563eb';
    }

    function error(msg) {
        ensure();
        const li = document.createElement('li');
        li.textContent = msg;
        li.style.padding = '2px 0';
        li.style.borderBottom = '1px solid #f0f0f0';
        logEl.appendChild(li);
        logEl.scrollTop = logEl.scrollHeight;
    }

    function finish(summary) {
        ensure();
        stopIndeterminate();
        bar.style.width = '100%';
        label.textContent = summary;
        count.textContent = '';
        cancelBtn.style.display = 'none';
        doneBox.style.display = 'block';
    }

    function hide() {
        if (panel) panel.style.display = 'none';
    }

    function isCancelled() {
        return cancelled;
    }

    return { start, setProgress, indeterminate, stopIndeterminate, error, finish, hide, isCancelled };
})();

// ==================== КОНВЕРТЕР HEIC -> JPEG ====================
// Единая точка: heic2any + даунскейл до 2560px @0.85,
// чтобы файл проходил лимиты загрузки и не раздувал архив.
window.convertHeicToJpeg = async function (blob, filename) {
    const out = await heic2any({ blob: blob, toType: 'image/jpeg', quality: 0.92 });
    const jpegBlob = Array.isArray(out) ? out[0] : out;

    const bmp = await createImageBitmap(jpegBlob);
    const MAX = Number.POSITIVE_INFINITY;
    const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
    let finalBlob = jpegBlob;
    if (scale < 1) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
        finalBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    }
    if (typeof bmp.close === 'function') bmp.close();

    return new File([finalBlob], filename, { type: 'image/jpeg' });
};
// ==================== СКАНЕР ПАПОК ====================
window.scanUnindexedFiles = async function() {
    if (window.__scanRunning) return;
    window.__scanRunning = true;
    try {
        const res = await fetch(ArchivePaths.api('scan_unindexed.php'));
        if (!res.ok) throw new Error('HTTP ' + res.status);

        const json = await res.json();
        if (!json.ok) throw new Error(json.error || 'Ошибка сервера');

        const p = json.data.photos_added;
        const d = json.data.docs_added;
        const heic = json.data.heic_pending || [];

        let converted = 0;
        let failed = 0;

        if (heic.length > 0 && typeof heic2any === 'undefined') {
            showMessage('Найдено HEIC: ' + heic.length + ', но библиотека heic2any не загружена', 'error');
        }

        if (heic.length > 0 && typeof heic2any !== 'undefined') {
            AdminProgress.start('Конвертация HEIC', heic.length);
            for (let i = 0; i < heic.length; i++) {
                if (AdminProgress.isCancelled()) break;
                const name = heic[i];
                AdminProgress.setProgress(i, heic.length, 'Конвертация: ' + name);
                try {
                    const blobRes = await fetch(ArchivePaths.photo(name));
                    if (!blobRes.ok) throw new Error('HTTP ' + blobRes.status);
                    const srcBlob = await blobRes.blob();

                    const newName = name.replace(/\.(heic|heif)$/i, '') + '.jpg';
                    const file = await window.convertHeicToJpeg(srcBlob, newName);

                    const fd = new FormData();
                    fd.append('filename', newName);
                    fd.append('people', '[]');
                    fd.append('delete_source', name);
                    fd.append('file', file, newName);

                    const up = await fetch(ArchivePaths.api('upload_photo.php'), {
                        method: 'POST',
                        headers: { 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content },
                        body: fd
                    });
                    const upJson = await up.json();
                    if (!up.ok || !upJson.ok) throw new Error(upJson.error || 'HTTP ' + up.status);
                    converted++;
                } catch (err) {
                    failed++;
                    AdminProgress.error(name + ': ' + err.message);
                    console.error('HEIC convert failed: ' + name, err);
                }
                AdminProgress.setProgress(i + 1, heic.length, 'Конвертация: ' + name);
            }
            AdminProgress.finish(
                'Готово: конвертировано ' + converted + ', ошибок ' + failed +
                (AdminProgress.isCancelled() ? ', остановлено пользователем' : '')
            );
        }

        if (p === 0 && d === 0 && heic.length === 0) {
            showMessage('Новых файлов не найдено. Все уже в базе.', 'info');
            return;
        }

        let msg = 'Добавлено: фото — ' + p + ', документов — ' + d;
        if (converted > 0) msg += ', HEIC конвертировано — ' + converted;
        if (failed > 0) msg += ', ошибок HEIC — ' + failed;
        showMessage(msg, failed > 0 ? 'info' : 'success');

        await loadData();
    } catch (e) {
        showMessage('Ошибка сканирования: ' + e.message, 'error');
    } finally {
        window.__scanRunning = false;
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