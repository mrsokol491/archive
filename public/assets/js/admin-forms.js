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
            placeholder = 'между гггг и гггг';
            example = 'Пример: между 1941 и 1945';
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
            placeholder = 'неизвестно';
            example = 'Пример: неизвестно';
            break;
        case 'none':
            placeholder = 'оставить пустым';
            example = '';
            break;
    }

    dateInput.placeholder = placeholder;
    if (exampleElement) {
        exampleElement.textContent = example;
    }

    if (format === 'none') {
        dateInput.value = '';
        dateInput.required = false;
    } else {
        dateInput.required = true;
    }
}

// ==================== ВАЛИДАЦИЯ ИМЕНИ ФАЙЛА ====================
function validateFilename(filename) {
    if (!filename || filename.trim() === '') {
        return { valid: false, message: 'Имя файла не может быть пустым' };
    }
    
    // Проверка на допустимые символы (кириллица, латиница, цифры, дефис, подчеркивание, точка)
    const validPattern = /^[a-zA-Z0-9_\-\.\u0400-\u04FF]+$/;
    if (!validPattern.test(filename)) {
        return { 
            valid: false, 
            message: 'Имя файла содержит недопустимые символы. Разрешены: буквы (рус/анг), цифры, дефис, подчеркивание, точка' 
        };
    }

    // Проверка длины
    const maxLength = 100;
    if (filename.length > maxLength) {
        return { 
            valid: false, 
            message: `Имя файла слишком длинное (макс. ${maxLength} символов)` 
        };
    }

    // Проверка на расширение
    const validExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.pdf', '.doc', '.docx', '.txt'];
    const hasValidExtension = validExtensions.some(ext => filename.toLowerCase().endsWith(ext));
    if (!hasValidExtension) {
        return { 
            valid: false, 
            message: 'Недопустимое расширение файла. Разрешены: jpg, jpeg, png, gif, bmp, webp, pdf, doc, docx, txt' 
        };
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
        const validation = validateFilename(mainPhoto);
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
    const photoFilename = document.getElementById('photoFilename').value.trim();
    if (!photoFilename) {
        showMessage('Укажите имя файла фото', 'error');
        return;
    }

    // Валидация имени файла
    const validation = validateFilename(photoFilename);
    if (!validation.valid) {
        showMessage(`Ошибка: ${validation.message}`, 'error');
        return;
    }

    const selectedPersonCheckboxes = document.querySelectorAll('#photoPersonsList input[type="checkbox"]:checked');
    const selectedPersonIds = Array.from(selectedPersonCheckboxes).map(cb => parseInt(cb.value));

    if (selectedPersonIds.length === 0) {
        showMessage('Выберите хотя бы одну персону на фото', 'error');
        return;
    }

    try {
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
                showMessage('Фото с таким именем уже существует. Используйте другое имя или отредактируйте существующее.', 'error');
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
    const validation = validateFilename(documentFilename);
    if (!validation.valid) {
        showMessage(`Ошибка: ${validation.message}`, 'error');
        return;
    }

    const selectedPersonCheckboxes = document.querySelectorAll('#documentPersonsList input[type="checkbox"]:checked');
    const selectedPersonIds = Array.from(selectedPersonCheckboxes).map(cb => parseInt(cb.value));

    if (selectedPersonIds.length === 0) {
        showMessage('Выберите хотя бы одну персону', 'error');
        return;
    }

    const documentData = {
        title: documentTitle,
        type: documentType,
        date: document.getElementById('documentDate').value.trim() || null,
        description: document.getElementById('documentDescription').value.trim() || null,
        people: selectedPersonIds
    };

    try {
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
window.validateFilename = validateFilename;
window.savePerson = savePerson;
window.savePhoto = savePhoto;
window.saveDocument = saveDocument;