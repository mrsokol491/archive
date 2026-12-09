// js/admin-forms.js
// Сохранение данных через API (без пакетного сохранения).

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

// js/admin-forms.js
// Формы и редактирование данных в админ-панели

// ==================== УТИЛИТЫ ДАТ ====================
function updateDatePlaceholder(type) {
    const formatSelect = document.getElementById(`${type}DateFormat`);
    const dateInput = document.getElementById(`${type}Date`);
    const exampleElement = document.getElementById(`${type}DateExample`);
    
    if (!formatSelect || !dateInput) return;

    const format = formatSelect.value;
    let placeholder = '';
    let example = '';

    const existingRange = document.getElementById(`${type}DateRangeContainer`);
    if (existingRange) existingRange.remove();
    
    dateInput.style.display = 'block';
    dateInput.readOnly = false;
    dateInput.value = dateInput.value || ''; // сохраняем старое значение

    switch (format) {
        case 'exact':
            placeholder = 'дд.мм.гггг';
            example = 'Пример: 01.01.1990';
            break;
        case 'year':
            placeholder = 'гггг г.';
            example = 'Пример: 1990 г.';
            break;
        case 'about':
            placeholder = 'около гггг';
            example = 'Пример: около 1990';
            break;
        case 'range':
            placeholder = '';
            example = 'Пример: между 1941 и 1945';
            dateInput.style.display = 'none';
            
            const rangeDiv = document.createElement('div');
            rangeDiv.id = `${type}DateRangeContainer`;
            rangeDiv.style.display = 'flex';
            rangeDiv.style.gap = '8px';
            rangeDiv.style.alignItems = 'center';
            rangeDiv.innerHTML = `
                между <input type="text" id="${type}DateRangeStart" style="width: 80px; padding: 8px; border: 1px solid #ccc; border-radius: 4px;" placeholder="гггг">
                и <input type="text" id="${type}DateRangeEnd" style="width: 80px; padding: 8px; border: 1px solid #ccc; border-radius: 4px;" placeholder="гггг">
            `;
            dateInput.parentNode.insertBefore(rangeDiv, dateInput);
            
            if (dateInput.value) {
                const match = dateInput.value.match(/^между\s+(\d{4})\s+и\s+(\d{4})$/i);
                if (match) {
                    document.getElementById(`${type}DateRangeStart`).value = match[1];
                    document.getElementById(`${type}DateRangeEnd`).value = match[2];
                } else {
                    dateInput.value = ''; 
                }
            }

            const startInput = document.getElementById(`${type}DateRangeStart`);
            const endInput = document.getElementById(`${type}DateRangeEnd`);
            const updateRangeValue = () => {
                const start = startInput.value.trim();
                const end = endInput.value.trim();
                if (start || end) {
                    dateInput.value = `между ${start} и ${end}`;
                } else {
                    dateInput.value = '';
                }
            };
            startInput.addEventListener('input', updateRangeValue);
            endInput.addEventListener('input', updateRangeValue);
            break;
        case 'month_year':
            placeholder = 'месяц гггг';
            example = 'Пример: январь 1990';
            break;
        case 'text':
            placeholder = 'текстовое описание';
            example = 'Пример: весна 1990 года';
            break;
        case 'unknown':
            dateInput.value = 'неизвестно';
            dateInput.readOnly = true;
            placeholder = '';
            example = '';
            break;
        case 'none':
            dateInput.value = '';
            dateInput.readOnly = true;
            placeholder = 'оставить пустым';
            example = '';
            break;
    }

    dateInput.placeholder = placeholder;
    if (exampleElement) exampleElement.textContent = example;

    if (format === 'none' || format === 'unknown') {
        dateInput.required = false;
    } else {
        dateInput.required = true;
    }
}

// ==================== ВАЛИДАЦИЯ ИМЕНИ ФАЙЛА ====================
function validatePhotoFilename(filename) {
    if (!filename || filename.trim() === '') {
        return { valid: false, message: 'Имя файла не может быть пустым' };
    }
    const validPattern = /^[a-zA-Z0-9_\-\.\u0400-\u04FF ]+$/;
    if (!validPattern.test(filename)) {
        return { valid: false, message: 'Имя файла содержит недопустимые символы. Разрешены: буквы, цифры, дефис, подчеркивание, точка, пробел' };
    }
    if (filename.length > 100) {
        return { valid: false, message: 'Имя файла слишком длинное (макс. 100 символов)' };
    }
    const validExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.heic'];
    if (!validExtensions.some(ext => filename.toLowerCase().endsWith(ext))) {
        return { valid: false, message: 'Недопустимое расширение. Разрешены: jpg, jpeg, png, gif, webp, bmp, heic' };
    }
    return { valid: true, message: '' };
}

function validateDocumentFilename(filename) {
    if (!filename || filename.trim() === '') {
        return { valid: false, message: 'Имя файла не может быть пустым' };
    }
    const validPattern = /^[a-zA-Z0-9_\-\.\u0400-\u04FF ]+$/;
    if (!validPattern.test(filename)) {
        return { valid: false, message: 'Имя файла содержит недопустимые символы. Разрешены: буквы, цифры, дефис, подчеркивание, точка, пробел' };
    }
    if (filename.length > 100) {
        return { valid: false, message: 'Имя файла слишком длинное (макс. 100 символов)' };
    }
    const validExtensions = ['.pdf', '.doc', '.docx', '.txt'];
    if (!validExtensions.some(ext => filename.toLowerCase().endsWith(ext))) {
        return { valid: false, message: 'Недопустимое расширение. Разрешены: pdf, doc, docx, txt' };
    }
    return { valid: true, message: '' };
}
// ==================== СОХРАНЕНИЕ ПЕРСОНЫ ====================
async function savePerson() {
    const lastName = document.getElementById('lastName').value.trim();
    const firstName = document.getElementById('firstName').value.trim();
    const middleName = document.getElementById('middleName').value.trim();
    const birthDate = document.getElementById('birthDate').value.trim();
    const birthPlace = document.getElementById('birthPlace').value.trim();
    const deathDate = document.getElementById('deathDate').value.trim();
    const gender = document.getElementById('gender').value;
    const mainPhoto = document.getElementById('mainPhoto').value.trim();
    const biography = document.getElementById('biography').value.trim();

    if (!lastName || !firstName || !middleName || !birthDate || !birthPlace || !gender) {
        showMessage('Заполните все обязательные поля', 'error');
        return;
    }

    // Валидация имени фото, если указано
    if (mainPhoto) {
        const validation = validatePhotoFilename(mainPhoto);
        if (!validation.valid) {
            showMessage(`Ошибка в имени фото: ${validation.message}`, 'error');
            return;
        }
    }

    try {
        if (editingPersonId) {
            const personIndex = persons.findIndex(p => String(p.id) === String(editingPersonId));
            if (personIndex !== -1) {
                persons[personIndex] = {
                    ...persons[personIndex],
                    lastName,
                    firstName,
                    middleName,
                    birthDate: birthDate || null,
                    birthPlace,
                    deathDate: deathDate || null,
                    gender,
                    mainPhoto: mainPhoto || null,
                    biography: biography || null
                };
                showMessage('Персона обновлена', 'success');
                editingPersonId = null;
            }
        } else {
            const numericIds = persons.map(p => parseInt(p.id)).filter(n => !isNaN(n));
            const newId = numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1;
            const newPerson = {
                id: newId,
                lastName,
                firstName,
                middleName,
                birthDate: birthDate || null,
                birthPlace,
                deathDate: deathDate || null,
                gender,
                mainPhoto: mainPhoto || null,
                biography: biography || null
            };
            persons.push(newPerson);
            showMessage('Персона добавлена', 'success');
        }
        
        rebuildMaps();
        saveToLocalStorage();
        
        updateNavCounters(); 
        updatePersonsLists();
        updatePersonsList();
        
        const form = document.getElementById('addPersonForm');
        if (form) {
            form.reset();
            const birthDateFormat = document.getElementById('birthDateFormat');
            const deathDateFormat = document.getElementById('deathDateFormat');
            
            if (birthDateFormat) {
                birthDateFormat.value = 'exact';
                updateDatePlaceholder('birth');
            }
            if (deathDateFormat) {
                deathDateFormat.value = 'none';
                updateDatePlaceholder('death');
            }
        }
        
        const formTitle = document.querySelector('#formsSection .form-section:first-child h2');
        const submitButton = document.querySelector('#addPersonForm button[type="submit"]');
        
        if (formTitle) formTitle.textContent = 'Добавить новую персону';
        if (submitButton) submitButton.textContent = 'Добавить персону';
        
    } catch (error) {
        console.error('Ошибка при сохранении персоны:', error);
        showMessage('Ошибка при сохранении персоны', 'error');
    }
}

// ==================== СОХРАНЕНИЕ ФОТО ====================
async function savePhoto() {
    const fileInput = document.getElementById('photoFileUpload');
    const hasFile = fileInput && fileInput.files[0];
    const convertedMeta = fileInput?.dataset.convertedFile ? JSON.parse(fileInput.dataset.convertedFile) : null;

    // Если загружается новый файл — отправляем multipart
    if (hasFile && convertedMeta) {
        const photoFilename = convertedMeta.name;
        const validation = validatePhotoFilename(photoFilename);
        if (!validation.valid) {
            showMessage(`Ошибка: ${validation.message}`, 'error');
            return;
        }

        const selectedPersonCheckboxes = document.querySelectorAll('#photoPersonsList input[type="checkbox"]:checked');
        const selectedPersonIds = Array.from(selectedPersonCheckboxes).map(cb => String(cb.value));

        if (selectedPersonIds.length === 0) {
            showMessage('Выберите хотя бы одну персону на фото', 'error');
            return;
        }

        try {
            const formData = new FormData();
            formData.append('action', 'upload_photo');
            formData.append('filename', photoFilename);
            formData.append('people', JSON.stringify(selectedPersonIds));
            if (convertedMeta && convertedMeta.sourceName) {
                formData.append('delete_source', convertedMeta.sourceName);
            }
            formData.append('file', fileInput.files[0], photoFilename);

            const res = await fetch(ArchivePaths.api('upload_photo.php'), {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content },
                body: formData
            });
            const json = await res.json();
            if (!res.ok || !json.ok) throw new Error(json.error || 'HTTP ' + res.status);

            photosMetadata[photoFilename] = selectedPersonIds;
            photosMap.set(photoFilename, selectedPersonIds);
            showMessage('Фото загружено и сохранено: ' + photoFilename, 'success');
            editingPhotoFilename = null;
            fileInput.value = '';
            fileInput.dataset.convertedFile = '';
            saveToLocalStorage();
            renderPhotosList();
            return;
        } catch (err) {
            showMessage('Ошибка загрузки: ' + err.message, 'error');
            return;
        }
    }

    // Стандартная логика (без загрузки файла)
    const photoFilename = document.getElementById('photoFilename').value.trim();
    if (!photoFilename) {
        showMessage('Укажите имя файла фото', 'error');
        return;
    }

    const validation = validatePhotoFilename(photoFilename);
    if (!validation.valid) {
        showMessage(`Ошибка: ${validation.message}`, 'error');
        return;
    }

    const selectedPersonCheckboxes = document.querySelectorAll('#photoPersonsList input[type="checkbox"]:checked');
    const selectedPersonIds = Array.from(selectedPersonCheckboxes).map(cb => String(cb.value));

    if (selectedPersonIds.length === 0) {
        showMessage('Выберите хотя бы одну персону на фото', 'error');
        return;
    }

    try {
        // 1. Отправляем на сервер
        await apiCrud('save_photo', { filename: photoFilename, old_filename: editingPhotoFilename || '', people: selectedPersonIds });

        // 2. Обновляем локальное состояние
        if (editingPhotoFilename) {
            if (editingPhotoFilename !== photoFilename) {
                delete photosMetadata[editingPhotoFilename];
                photosMap.delete(editingPhotoFilename);
            }
            photosMetadata[photoFilename] = selectedPersonIds;
            photosMap.set(photoFilename, selectedPersonIds);
            showMessage('Фото обновлено', 'success');
            editingPhotoFilename = null;
        } else {
            if (photosMetadata[photoFilename]) {
                showMessage('Фото с таким именем уже существует...', 'error');
                return;
            }
            photosMetadata[photoFilename] = selectedPersonIds;
            photosMap.set(photoFilename, selectedPersonIds);
            showMessage('Фото добавлено', 'success');
        }
        
        saveToLocalStorage();
        rebuildMaps();
        updateNavCounters();
        updatePhotosList();
        
        const form = document.getElementById('addPhotoForm');
        if (form) {
            form.reset();
            const photoFilenameInput = document.getElementById('photoFilename');
            if (photoFilenameInput) photoFilenameInput.readOnly = false;
            
            document.querySelectorAll('#photoPersonsList input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
            });
        }
        
        const formTitle = document.querySelector('#formsSection .form-section:nth-child(2) h2');
        const submitButton = document.querySelector('#addPhotoForm button[type="submit"]');
        
        if (formTitle) formTitle.textContent = 'Добавить фотографию';
        if (submitButton) submitButton.textContent = 'Добавить фото';
        
    } catch (error) {
        console.error('Ошибка при сохранении фото:', error);
        showMessage('Ошибка при сохранении фото', 'error');
    }
}

// ==================== СОХРАНЕНИЕ ДОКУМЕНТА ====================
async function saveDocument() {
    const documentFilename = document.getElementById('documentFilename').value.trim();
    const documentTitle = document.getElementById('documentTitle').value.trim();
    const documentType = document.getElementById('documentType').value;
    
    if (!documentFilename || !documentTitle || !documentType) {
        showMessage('Заполните обязательные поля', 'error');
        return;
    }

    // Валидация имени файла
    const validation = validateDocumentFilename(documentFilename);
    if (!validation.valid) {
        showMessage(`Ошибка: ${validation.message}`, 'error');
        return;
    }

    const selectedPersonCheckboxes = document.querySelectorAll('#documentPersonsList input[type="checkbox"]:checked');
    const selectedPersonIds = Array.from(selectedPersonCheckboxes).map(cb => String(cb.value));

    if (selectedPersonIds.length === 0) {
        showMessage('Выберите хотя бы одну персону', 'error');
        return;
    }

    const documentData = {
        title: documentTitle,
        type: documentType,
        date: document.getElementById('documentDate').value.trim() || '',
        description: document.getElementById('documentDescription').value.trim() || '',
        people: selectedPersonIds
    };

    try {
        // 1. Отправляем на сервер
        await apiCrud('save_document', { filename: documentFilename, meta: documentData, people: selectedPersonIds });

        // 2. Обновляем локальное состояние
        if (editingDocumentFilename) {
            if (editingDocumentFilename !== documentFilename) {
                delete documentsMetadata[editingDocumentFilename];
                documentsMap.delete(editingDocumentFilename);
            }
            documentsMetadata[documentFilename] = documentData;
            documentsMap.set(documentFilename, documentData);
            showMessage('Документ обновлен', 'success');
            editingDocumentFilename = null;
        } else {
            if (documentsMetadata[documentFilename]) {
                showMessage('Документ с таким именем уже существует. Используйте другое имя или отредактируйте существующее.', 'error');
                return;
            }
            documentsMetadata[documentFilename] = documentData;
            documentsMap.set(documentFilename, documentData);
            showMessage('Документ добавлен', 'success');
        }
        
        saveToLocalStorage();
        rebuildMaps();
        updateNavCounters();
        updateDocumentsList();
        
        const form = document.getElementById('addDocumentForm');
        if (form) {
            form.reset();
            const documentFilenameInput = document.getElementById('documentFilename');
            if (documentFilenameInput) documentFilenameInput.readOnly = false;
            
            document.querySelectorAll('#documentPersonsList input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
            });
        }
        
        const formTitle = document.querySelector('#formsSection .form-section:nth-child(3) h2');
        const submitButton = document.querySelector('#addDocumentForm button[type="submit"]');
        
        if (formTitle) formTitle.textContent = 'Добавить документ';
        if (submitButton) submitButton.textContent = 'Добавить документ';
        
    } catch (error) {
        console.error('Ошибка при сохранении документа:', error);
        showMessage('Ошибка при сохранении документа', 'error');
    }
}

// ==================== ЭКСПОРТ ГЛОБАЛЬНЫХ ФУНКЦИЙ ====================
window.updateDatePlaceholder = updateDatePlaceholder;
window.validatePhotoFilename = validatePhotoFilename;
window.validateDocumentFilename = validateDocumentFilename;
window.savePerson = savePerson;
window.savePhoto = savePhoto;

// ==================== ЗАГРУЗКА И КОНВЕРТАЦИЯ HEIC ====================
document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('photoFileUpload');
    const filenameInput = document.getElementById('photoFilename');
    if (!fileInput || !filenameInput) return;

    fileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const ext = file.name.split('.').pop().toLowerCase();
        if (ext === 'heic') {
            if (typeof heic2any === 'undefined') {
                showMessage('Библиотека heic2any не загружена', 'error');
                return;
            }
            showMessage('Конвертация HEIC...', 'info');
            if (window.AdminProgress) window.AdminProgress.indeterminate('Конвертация HEIC', file.name);
            try {
                const baseName = file.name.replace(/\.heic$/i, '');
                const newFilename = baseName + '.jpg';
                const jpegFile = await window.convertHeicToJpeg(file, newFilename);
                
                // Сохраняем в data-атрибут для отправки
                fileInput.dataset.convertedFile = JSON.stringify({
                    name: newFilename,
                    size: jpegFile.size,
                    type: 'image/jpeg',
                    sourceName: file.name
                });
                
                filenameInput.value = newFilename;
                showMessage('HEIC конвертирован в JPEG: ' + newFilename, 'success');
                if (window.AdminProgress) {
                    window.AdminProgress.finish('HEIC конвертирован: ' + newFilename);
                    setTimeout(() => window.AdminProgress.hide(), 2500);
                }
            } catch (err) {
                showMessage('Ошибка конвертации HEIC: ' + err.message, 'error');
                if (window.AdminProgress) {
                    window.AdminProgress.error(err.message);
                    window.AdminProgress.finish('Ошибка конвертации HEIC');
                }
            }
        } else {
            // Обычный файл — просто подставляем имя
            filenameInput.value = file.name;
            fileInput.dataset.convertedFile = '';
        }
    });
});

window.saveDocument = saveDocument;