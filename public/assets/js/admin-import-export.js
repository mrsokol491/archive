// js/admin-import-export.js - Импорт/экспорт данных
// ==================== СТАТИСТИКА ====================
function updateStats() {
    const statsInfo = document.getElementById('statsInfo');
    if (!statsInfo) return;
    
    const stats = {
        totalPersons: persons.length,
        totalPhotos: Object.keys(photosMetadata).length,
        totalDocuments: Object.keys(documentsMetadata).length,
        livingPersons: persons.filter(p => !p.deathDate || p.deathDate.toLowerCase() === 'неизвестно').length,
        personsWithPhotos: persons.filter(p => p.mainPhoto).length,
        personsWithBiography: persons.filter(p => p.biography).length,
        photosWithoutPeople: Object.values(photosMetadata).filter(ids => !ids || ids.length === 0).length,
        maleCount: persons.filter(p => p.gender === 'мужской').length,
        femaleCount: persons.filter(p => p.gender === 'женский').length
    };

    statsInfo.innerHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-number">${stats.totalPersons}</div>
                <div class="stat-label">Персон в архиве</div>
                <div class="stat-details">
                    ${stats.maleCount} мужчин, ${stats.femaleCount} женщин
                </div>
            </div>
            
            <div class="stat-card photos">
                <div class="stat-number">${stats.totalPhotos}</div>
                <div class="stat-label">Фотографий</div>
                <div class="stat-details">
                    ${stats.photosWithoutPeople} без персон
                </div>
            </div>
            
            <div class="stat-card documents">
                <div class="stat-number">${stats.totalDocuments}</div>
                <div class="stat-label">Документов</div>
                <div class="stat-details">
                    ${stats.personsWithBiography} с биографией
                </div>
            </div>
        </div>
        
        <div class="additional-stats">
            <h3>Дополнительная статистика</h3>
            <div class="stats-grid-small">
                <div class="stat-item-small">
                    <div class="stat-label-small">Живые персоны</div>
                    <div class="stat-number-small">${stats.livingPersons}</div>
                </div>
                <div class="stat-item-small">
                    <div class="stat-label-small">Персоны с фото</div>
                    <div class="stat-number-small">${stats.personsWithPhotos}</div>
                </div>
                <div class="stat-item-small">
                    <div class="stat-label-small">Фото без персон</div>
                    <div class="stat-number-small">${stats.photosWithoutPeople}</div>
                </div>
                <div class="stat-item-small">
                    <div class="stat-label-small">Средний возраст</div>
                    <div class="stat-number-small">${calculateAverageAge()}</div>
                </div>
            </div>
        </div>
    `;
}

function calculateAverageAge() {
    const livingPersons = persons.filter(p => !p.deathDate || p.deathDate.toLowerCase() === 'неизвестно');
    if (livingPersons.length === 0) return 'н/д';
    
    let totalAge = 0;
    let count = 0;
    const currentYear = new Date().getFullYear();

    livingPersons.forEach(person => {
        const birthYear = extractYear(person.birthDate);
        if (birthYear) {
            totalAge += (currentYear - birthYear);
            count++;
        }
    });

    if (count === 0) return 'н/д';
    return Math.round(totalAge / count);
}

// ==================== СКАЧИВАНИЕ ОБНОВЛЁННЫХ ДАННЫХ ====================
function downloadUpdatedData() {
    if (persons.length === 0) {
        showMessage('Нет данных для скачивания', 'error');
        return;
    }
    
    try {
        const updatedData = {
            persons: persons,
            photosMetadata: photosMetadata,
            documentsMetadata: documentsMetadata
        };
        
        const dataStr = JSON.stringify(updatedData, null, 2);
        const dataBlob = new Blob([dataStr], {type: 'application/json'});
        
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'persons.json';
        link.style.display = 'none';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        showMessage('Обновленный файл данных предложен для скачивания. Замените им файл data/persons.json на сервере.', 'success');
        
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(dataStr).then(() => {
                showMessage('Данные также скопированы в буфер обмена', 'info');
            }).catch(err => {
                console.error('Не удалось скопировать в буфер обмена:', err);
            });
        }
        
    } catch (error) {
        console.error('Ошибка при скачивании данных:', error);
        showMessage('Ошибка при скачивании данных', 'error');
    }
}

// ==================== ЭКСПОРТ В CSV ====================
function exportPersonsToCSV() {
    if (persons.length === 0) {
        showMessage('Нет данных для экспорта', 'error');
        return;
    }
    
    try {
        const headers = ['ID', 'Фамилия', 'Имя', 'Отчество', 'Дата рождения', 'Место рождения', 'Дата смерти', 'Пол', 'Главное фото', 'Биография'];
        const csvRows = [headers.join(';')];
        
        persons.forEach(person => {
            const row = [
                person.id,
                `"${person.lastName}"`,
                `"${person.firstName}"`,
                `"${person.middleName}"`,
                `"${person.birthDate || ''}"`,
                `"${person.birthPlace || ''}"`,
                `"${person.deathDate || ''}"`,
                `"${person.gender}"`,
                `"${person.mainPhoto || ''}"`,
                `"${(person.biography || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`
            ];
            csvRows.push(row.join(';'));
        });
        
        const csvString = csvRows.join('\n');
        downloadFile(csvString, 'persons_export.csv', 'text/csv;charset=utf-8');
        showMessage('Экспорт персон в CSV завершен', 'success');
        
    } catch (error) {
        console.error('Ошибка при экспорте в CSV:', error);
        showMessage('Ошибка при экспорте в CSV', 'error');
    }
}

function exportPhotosMetadata() {
    if (Object.keys(photosMetadata).length === 0) {
        showMessage('Нет данных для экспорта', 'error');
        return;
    }
    
    try {
        const headers = ['Порядковый номер', 'Формат фото', 'ID персон', 'Альбом'];
        const csvRows = [headers.join(';')];
        
        let index = 1;
        Object.entries(photosMetadata).forEach(([filename, personIds]) => {
            const orderNumber = index;
            const format = filename.split('.').pop().toLowerCase();
            const personIdsString = personIds.length > 0 ? `"${personIds.join(';')}"` : '';
            const album = '';
            
            const row = [orderNumber, format, personIdsString, album];
            csvRows.push(row.join(';'));
            index++;
        });
        
        const csvString = csvRows.join('\n');
        downloadFile(csvString, 'photos_metadata.csv', 'text/csv;charset=utf-8');
        showMessage('Экспорт метаданных фото в CSV завершен', 'success');
        
    } catch (error) {
        console.error('Ошибка при экспорте метаданных фото в CSV:', error);
        showMessage('Ошибка при экспорте метаданных фото в CSV', 'error');
    }
}

function exportDocumentsMetadata() {
    if (Object.keys(documentsMetadata).length === 0) {
        showMessage('Нет данных для экспорта', 'error');
        return;
    }
    
    try {
        const headers = ['Имя файла', 'Название', 'Тип', 'Дата', 'Описание', 'Персоны'];
        const csvRows = [headers.join(';')];
        
        Object.entries(documentsMetadata).forEach(([filename, docInfo]) => {
            const peopleString = docInfo.people && docInfo.people.length > 0 ? `"${docInfo.people.join(',')}"` : '';
            
            const row = [
                `"${filename}"`,
                `"${(docInfo.title || '').replace(/"/g, '""')}"`,
                `"${(docInfo.type || '').replace(/"/g, '""')}"`,
                `"${(docInfo.date || '').replace(/"/g, '""')}"`,
                `"${(docInfo.description || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
                peopleString
            ];
            csvRows.push(row.join(';'));
        });
        
        const csvString = csvRows.join('\n');
        downloadFile(csvString, 'documents_metadata.csv', 'text/csv;charset=utf-8');
        showMessage('Экспорт метаданных документов в CSV завершен', 'success');
        
    } catch (error) {
        console.error('Ошибка при экспорте метаданных документов в CSV:', error);
        showMessage('Ошибка при экспорте метаданных документов в CSV', 'error');
    }
}

// ==================== РЕЗЕРВНОЕ КОПИРОВАНИЕ ====================
function backupAllData() {
    if (persons.length === 0) {
        showMessage('Нет данных для резервного копирования', 'error');
        return;
    }
    
    try {
        const backupData = {
            persons: persons,
            photosMetadata: photosMetadata,
            documentsMetadata: documentsMetadata,
            backupDate: new Date().toISOString(),
            backupVersion: '1.0',
            totalPersons: persons.length,
            totalPhotos: Object.keys(photosMetadata).length,
            totalDocuments: Object.keys(documentsMetadata).length
        };
        
        const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        downloadFile(JSON.stringify(backupData, null, 2), `archive_backup_${dateStr}.json`, 'application/json');
        showMessage('Резервная копия создана успешно', 'success');
        
    } catch (error) {
        console.error('Ошибка при создании резервной копии:', error);
        showMessage('Ошибка при создании резервной копии', 'error');
    }
}

function restoreFromBackup() {
    document.getElementById('restoreFile').click();
}

// ==================== ВОССТАНОВЛЕНИЕ ИЗ БЭКАПА ====================
async function handleRestoreFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (!confirm('Восстановление данных из резервной копии заменит все текущие данные. Продолжить?')) {
        event.target.value = '';
        return;
    }

    try {
        const reader = new FileReader();
        
        reader.onload = async function(e) {
            try {
                const data = JSON.parse(e.target.result);
                
                if (!data.persons || !Array.isArray(data.persons)) {
                    throw new Error('Неверный формат файла резервной копии');
                }
                
                persons = data.persons;
                photosMetadata = data.photosMetadata || {};
                documentsMetadata = data.documentsMetadata || {};
                
                rebuildMaps();
                saveToLocalStorage();
                
                updateNavCounters();
                updatePersonsLists();
                updatePersonsList();
                updatePhotosList();
                updateDocumentsList();
                updateStats();
                
                showMessage('Данные восстановлены из резервной копии', 'success');
                
            } catch (error) {
                console.error('Ошибка обработки файла:', error);
                showMessage(`Ошибка: ${error.message}`, 'error');
            }
            
            event.target.value = '';
        };
        
        reader.onerror = function() {
            showMessage('Ошибка чтения файла', 'error');
            event.target.value = '';
        };
        
        reader.readAsText(file);
        
    } catch (error) {
        console.error('Ошибка при восстановлении:', error);
        showMessage('Ошибка при восстановлении данных', 'error');
        event.target.value = '';
    }
}

// ==================== ПАРСИНГ CSV ====================
function parseCSVLine(line, delimiter) {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === delimiter && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }

    result.push(current);
    return result;
}

function detectCSVFileType(csvText) {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length < 2) {
        return 'unknown';
    }
    
    const firstLine = lines[0].toLowerCase();
    const delimiter = firstLine.includes(';') ? ';' : ',';
    const headers = parseCSVLine(firstLine, delimiter).map(h => 
        h.trim().replace(/^"|"$/g, '').toLowerCase()
    );

    const newPhotoHeaders = ['порядковый номер', 'формат фото', 'id персон', 'альбом']; 
    const hasNewPhotoHeaders = newPhotoHeaders.some(header => headers.includes(header));

    const oldPhotoHeaders = ['имя файла', 'filename', 'file', 'персоны на фото'];
    const hasOldPhotoHeaders = oldPhotoHeaders.some(header => headers.includes(header));

    const personHeaders = ['фамилия', 'имя', 'отчество', 'lastname', 'firstname', 'middlename'];
    const hasPersonHeaders = personHeaders.some(header => headers.includes(header));

    const documentHeaders = ['название', 'title', 'тип', 'type', 'описание', 'description'];
    const hasDocumentHeaders = documentHeaders.some(header => headers.includes(header));

    if ((hasNewPhotoHeaders || hasOldPhotoHeaders) && !hasPersonHeaders && !hasDocumentHeaders) {
        return 'photos';
    } else if (hasPersonHeaders && !hasNewPhotoHeaders && !hasOldPhotoHeaders && !hasDocumentHeaders) {
        return 'persons';
    } else if (hasDocumentHeaders && !hasPersonHeaders && !hasNewPhotoHeaders && !hasOldPhotoHeaders) {
        return 'documents';
    } else {
        if (hasPersonHeaders && (headers.includes('фамилия') || headers.includes('lastname'))) {
            return 'persons';
        } else if (hasDocumentHeaders && (headers.includes('название') || headers.includes('title'))) {
            return 'documents';
        } else if (hasNewPhotoHeaders || hasOldPhotoHeaders) {
            return 'photos';
        }
    }

    return 'unknown';
}

function parseCSV(csvText) {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length < 2) {
        return [];
    }
    
    const firstLine = lines[0];
    const delimiter = firstLine.includes(';') ? ';' : ',';

    const headers = parseCSVLine(firstLine, delimiter).map((h, index) => {
        const header = h.trim().replace(/^"|"$/g, '').toLowerCase();
        return { name: header, index };
    });

    const persons = [];

    for (let i = 1; i < lines.length; i++) {
        let line = lines[i].trim();
        if (line === '') continue;
        
        const fields = parseCSVLine(line, delimiter);
        const person = {};
        
        headers.forEach(header => {
            if (header.index < fields.length) {
                let value = fields[header.index].trim();
                value = value.replace(/^"|"$/g, '');
                
                switch (header.name) {
                    case 'id':
                    case 'ид':
                        if (value !== '') {
                            person.id = value;
                        }
                        break;
                    case 'фамилия':
                    case 'lastname':
                    case 'last name':
                    case 'surname':
                        person.lastName = value;
                        break;
                    case 'имя':
                    case 'firstname':
                    case 'first name':
                    case 'name':
                        person.firstName = value;
                        break;
                    case 'отчество':
                    case 'middlename':
                    case 'middle name':
                    case 'patronymic':
                        person.middleName = value;
                        break;
                    case 'дата рождения':
                    case 'birthdate':
                    case 'birth date':
                    case 'датарождения':
                    case 'birth':
                        person.birthDate = value; 
                        break;
                    case 'место рождения':
                    case 'birthplace':
                    case 'birth place':
                    case 'месторождения':
                        person.birthPlace = value;
                        break;
                    case 'дата смерти':
                    case 'deathdate':
                    case 'death date':
                    case 'датасмерти':
                    case 'death':
                        person.deathDate = value;
                        break;
                    case 'пол':
                    case 'gender':
                    case 'sex':
                        if (value.toLowerCase() === 'female' || value === 'женский') {
                            person.gender = 'женский';
                        } else {
                            person.gender = 'мужской';
                        }
                        break;
                    case 'главное фото':
                    case 'mainphoto':
                    case 'main photo':
                    case 'фото':
                    case 'photo':
                        person.mainPhoto = value;
                        break;  
                    case 'биография':
                    case 'biography':
                    case 'био':
                    case 'bio':
                        person.biography = value;
                        break;
                }
            }
        });
        
        if (person.lastName && person.firstName && person.middleName) {
            persons.push(person);
        }
    }

    return persons;
}

function parsePhotosCSV(csvText) {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length < 2) {
        return [];
    }
    
    const firstLine = lines[0];
    const delimiter = firstLine.includes(';') ? ';' : ',';

    const headers = parseCSVLine(firstLine, delimiter).map(h => 
        h.trim().replace(/^"|"$/g, '').toLowerCase()
    );

    const isNewFormat = headers.includes('порядковый номер') || headers.includes('номер') || 
                        headers.includes('формат фото') || headers.includes('формат');
    const isOldFormat = headers.includes('имя файла') || headers.includes('filename');

    const photos = [];

    for (let i = 1; i < lines.length; i++) {
        let line = lines[i].trim();
        if (line === '') continue;
        
        const fields = parseCSVLine(line, delimiter);
        const photo = {
            filename: '',
            personIds: []
        };
        
        if (isNewFormat) {
            let orderNumber = '';
            let format = 'jpg';
            let personIdsString = '';
            let album = '';
            
            headers.forEach((header, index) => {
                if (index < fields.length) {
                    let value = fields[index].trim();
                    value = value.replace(/^"|"$/g, '');
                    
                    switch (header) {
                        case 'порядковый номер':
                        case 'номер':
                        case 'number':
                        case 'order':
                            orderNumber = value;
                            break;
                        case 'формат фото':
                        case 'формат':
                        case 'format':
                            format = value || 'jpg';
                            break;
                        case 'id персон':
                        case 'персоны':
                        case 'people':
                        case 'personids':
                        case 'person_ids':
                            personIdsString = value;
                            break;
                        case 'альбом':
                        case 'album':
                            album = value;
                            break;
                    }
                }
            });
            
            if (orderNumber) {
                photo.filename = `photo${orderNumber}.${format.toLowerCase()}`;
            }
            
            if (personIdsString) {
                const ids = personIdsString.split(/[;,\s]+/).filter(id => id.trim() !== '');
                photo.personIds = ids.map(id => parseInt(id)).filter(id => !isNaN(id));
            }
            
        } else if (isOldFormat) {
            headers.forEach((header, index) => {
                if (index < fields.length) {
                    let value = fields[index].trim();
                    value = value.replace(/^"|"$/g, '');
                    
                    switch (header) {
                        case 'имя файла':
                        case 'filename':
                        case 'file':
                            photo.filename = value;
                            break;
                        case 'персоны на фото':
                        case 'персоны':
                        case 'people':
                        case 'personids':
                        case 'person_ids':
                            if (value) {
                                const ids = value.split(/[,;\s]+/).filter(id => id.trim() !== '');
                                photo.personIds = ids.map(id => parseInt(id)).filter(id => !isNaN(id));
                            }
                            break;
                    }
                }
            });
        }
        
        if (photo.filename) {
            photos.push(photo); 
        }
    }

    return photos;
}

function parseDocumentsCSV(csvText) {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length < 2) {
        return [];
    }
    
    const firstLine = lines[0];
    const delimiter = firstLine.includes(';') ? ';' : ',';

    const headers = parseCSVLine(firstLine, delimiter).map(h => 
        h.trim().replace(/^"|"$/g, '').toLowerCase()
    );

    const documents = [];

    for (let i = 1; i < lines.length; i++) {
        let line = lines[i].trim();
        if (line === '') continue;
        
        const fields = parseCSVLine(line, delimiter);
        const document = {
            filename: '',
            title: '',
            type: '',
            date: '',
            description: '',
            people: []
        };
        
        headers.forEach((header, index) => {
            if (index < fields.length) {
                let value = fields[index].trim();
                value = value.replace(/^"|"$/g, '');
                
                switch (header) {
                    case 'имя файла':
                    case 'filename':
                    case 'file':
                        document.filename = value;
                        break;
                    case 'название':
                    case 'title':
                        document.title = value;
                        break;
                    case 'тип':
                    case 'type':
                        document.type = value;
                        break;
                    case 'дата':
                    case 'date':
                        document.date = value;
                        break;
                    case 'описание':
                    case 'description':
                    case 'desc':
                        document.description = value;
                        break;
                    case 'персоны':
                    case 'people':
                    case 'personids':
                    case 'person_ids':
                        if (value) {
                            const ids = value.split(/[,;\s]+/).filter(id => id.trim() !== '');
                            document.people = ids.map(id => parseInt(id)).filter(id => !isNaN(id));
                        }
                        break;
                }
            }
        });
        
        if (document.filename && document.title) {
            documents.push(document);
        }
    }

    return documents;
}

// ==================== ИМПОРТ CSV ====================
async function handleCSVImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();

    reader.onload = function(e) {
        try {
            const csvText = e.target.result;
            const fileType = detectCSVFileType(csvText);
            
            if (fileType === 'photos') {
                const userChoice = confirm(
                    'Вы пытаетесь импортировать файл с данными о фотографиях в раздел персон.\n\n' +
                    'Выберите действие:\n' +
                    '• OK - импортировать эти данные в раздел "Фотографии"\n' +
                    '• Отмена - выбрать другой файл'
                );
                
                if (userChoice) {
                    handlePhotosImport(event);
                } else {
                    event.target.value = '';
                }
                return;
            }
            
            if (fileType === 'documents') {
                const userChoice = confirm(
                    'Вы пытаетесь импортировать файл с данными о документах в раздел персон.\n\n' +
                    'Выберите действие:\n' +
                    '• OK - импортировать эти данные в раздел "Документы"\n' +
                    '• Отмена - выбрать другой файл'
                );
                
                if (userChoice) {
                    handleDocumentsImport(event);
                } else { 
                    event.target.value = '';
                }
                return;
            }
            
            if (fileType === 'unknown') {
                showMessage('Не удалось определить тип данных в файле. Убедитесь, что файл содержит корректные заголовки для персон.', 'error');
                event.target.value = '';
                return;
            }
            
            const importedPersons = parseCSV(csvText);
            
            if (importedPersons.length === 0) {
                showMessage('В файле нет данных для импорта', 'error');
                return;
            }

            if (!confirm(`Найдено ${importedPersons.length} персон для импорта. Обновить существующие (по ID) и добавить новые?`)) {
                event.target.value = '';
                return;
            }

            let addedCount = 0;
            let updatedCount = 0;
            let maxId = persons.length > 0 ? Math.max(...persons.map(p => p.id)) : 0;
            
            const existingIds = persons.map(p => p.id);
            maxId = Math.max(maxId, ...existingIds);
            
            importedPersons.forEach(personData => {
                if (personData.id && !isNaN(parseInt(personData.id))) {
                    const personId = parseInt(personData.id);
                    const existingPersonIndex = persons.findIndex(p => p.id === personId);
                    
                    if (existingPersonIndex !== -1) {
                        persons[existingPersonIndex] = {
                            id: personId,
                            lastName: personData.lastName || persons[existingPersonIndex].lastName,
                            firstName: personData.firstName || persons[existingPersonIndex].firstName,
                            middleName: personData.middleName || persons[existingPersonIndex].middleName,
                            birthDate: personData.birthDate !== undefined ? personData.birthDate : persons[existingPersonIndex].birthDate,
                            birthPlace: personData.birthPlace !== undefined ? personData.birthPlace : persons[existingPersonIndex].birthPlace,
                            deathDate: personData.deathDate !== undefined ? personData.deathDate : persons[existingPersonIndex].deathDate,
                            gender: personData.gender || persons[existingPersonIndex].gender,
                            mainPhoto: personData.mainPhoto !== undefined ? personData.mainPhoto : persons[existingPersonIndex].mainPhoto,
                            biography: personData.biography !== undefined ? personData.biography : persons[existingPersonIndex].biography
                        };
                        updatedCount++;
                    } else {
                        const newPerson = {
                            id: personId,
                            lastName: personData.lastName || '',
                            firstName: personData.firstName || '',
                            middleName: personData.middleName || '',
                            birthDate: personData.birthDate || null,
                            birthPlace: personData.birthPlace || '',
                            deathDate: personData.deathDate || null,
                            gender: personData.gender || 'мужской',
                            mainPhoto: personData.mainPhoto || null,
                            biography: personData.biography || null
                        };
                        
                        persons.push(newPerson);
                        addedCount++;
                        
                        if (personId > maxId) {
                            maxId = personId;
                        }
                    }
                } else {
                    maxId++;
                    const newPerson = {
                        id: maxId,
                        lastName: personData.lastName || '',
                        firstName: personData.firstName || '',
                        middleName: personData.middleName || '',
                        birthDate: personData.birthDate || null,
                        birthPlace: personData.birthPlace || '',
                        deathDate: personData.deathDate || null,
                        gender: personData.gender || 'мужской',
                        mainPhoto: personData.mainPhoto || null,
                        biography: personData.biography || null
                    };
                    
                    persons.push(newPerson);
                    addedCount++;
                }
            });

            persons.sort((a, b) => a.id - b.id);
            
            rebuildMaps();
            saveToLocalStorage();
            
            updateNavCounters();
            updatePersonsLists();
            updatePersonsList();
            updateStats();
            
            showMessage(`Импорт завершен. Добавлено: ${addedCount}, обновлено: ${updatedCount}`, 'success');
            
        } catch (error) {
            console.error('Ошибка при импорте CSV:', error);
            showMessage(`Ошибка при импорте CSV: ${error.message}`, 'error');
        }
        
        event.target.value = '';
    };

    reader.onerror = function() {
        showMessage('Ошибка чтения файла', 'error');
        event.target.value = '';
    };

    reader.readAsText(file, 'UTF-8');
}

async function handlePhotosImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();

    reader.onload = function(e) {
        try {
            const csvText = e.target.result;
            const fileType = detectCSVFileType(csvText);
            
            if (fileType === 'persons') {
                const userChoice = confirm(
                    'Вы пытаетесь импортировать файл с данными о персонах в раздел фотографий.\n\n' +
                    'Выберите действие:\n' +
                    '• OK - импортировать эти данные в раздел "Персоны"\n' +
                    '• Отмена - выбрать другой файл'
                );
                
                if (userChoice) {
                    handleCSVImport(event);
                } else {
                    event.target.value = '';
                }
                return;
            }
            
            if (fileType === 'documents') {
                const userChoice = confirm(
                    'Вы пытаетесь импортировать файл с данными о документах в раздел фотографий.\n\n' +
                    'Выберите действие:\n' +
                    '• OK - импортировать эти данные в раздел "Документы"\n' +
                    '• Отмена - выбрать другой файл'
                );
                
                if (userChoice) {
                    handleDocumentsImport(event);
                } else { 
                    event.target.value = '';
                }
                return;
            }
            
            if (fileType === 'unknown') {
                showMessage('Не удалось определить тип данных в файле.', 'error');
                event.target.value = '';
                return;
            }
            
            const importedPhotos = parsePhotosCSV(csvText);
            
            if (importedPhotos.length === 0) {
                showMessage('В файле нет данных для импорта', 'error');
                return;
            }

            if (!confirm(`Найдено ${importedPhotos.length} записей о фотографиях. Обновить существующие (по имени файла) и добавить новые?`)) {
                event.target.value = '';
                return;
            }

            let addedCount = 0;
            let updatedCount = 0;
            
            importedPhotos.forEach(photoData => {
                const filename = photoData.filename;
                const personIds = photoData.personIds || [];
                
                if (photosMetadata[filename]) {
                    photosMetadata[filename] = personIds;
                    updatedCount++;
                } else {
                    photosMetadata[filename] = personIds;
                    addedCount++;
                }
            });
            
            rebuildMaps();
            saveToLocalStorage();
            
            updateNavCounters();
            updatePhotosList();
            updateStats();
            
            showMessage(`Импорт метаданных фото из CSV завершен. Добавлено: ${addedCount}, обновлено: ${updatedCount}`, 'success');
            
        } catch (error) {
            console.error('Ошибка при импорте метаданных фото из CSV:', error);
            showMessage(`Ошибка при импорте метаданных фото из CSV: ${error.message}`, 'error');
        }
        
        event.target.value = '';
    };

    reader.onerror = function() {
        showMessage('Ошибка чтения файла', 'error');
        event.target.value = '';
    };

    reader.readAsText(file, 'UTF-8');
}

async function handleDocumentsImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();

    reader.onload = function(e) {
        try {
            const csvText = e.target.result;
            const fileType = detectCSVFileType(csvText);
            
            if (fileType === 'persons') {
                const userChoice = confirm(
                    'Вы пытаетесь импортировать файл с данными о персонах в раздел документов.\n\n' +
                    'Выберите действие:\n' +
                    '• OK - импортировать эти данные в раздел "Персоны"\n' +
                    '• Отмена - выбрать другой файл'
                );
                
                if (userChoice) {
                    handleCSVImport(event);
                } else {
                    event.target.value = '';
                }
                return;
            }
            
            if (fileType === 'photos') {
                const userChoice = confirm(
                    'Вы пытаетесь импортировать файл с данными о фотографиях в раздел документов.\n\n' +
                    'Выберите действие:\n' +
                    '• OK - импортировать эти данные в раздел "Фотографии"\n' +
                    '• Отмена - выбрать другой файл'
                );
                
                if (userChoice) {
                    handlePhotosImport(event);
                } else {
                    event.target.value = '';
                }
                return;
            }
            
            if (fileType === 'unknown') {
                showMessage('Не удалось определить тип данных в файле.', 'error');
                event.target.value = '';
                return;
            }
            
            const importedDocs = parseDocumentsCSV(csvText);
            
            if (importedDocs.length === 0) {
                showMessage('В файле нет данных для импорта', 'error');
                return;
            }

            if (!confirm(`Найдено ${importedDocs.length} записей о документах. Обновить существующие (по имени файла) и добавить новые?`)) {
                event.target.value = '';
                return;
            }

            let addedCount = 0;
            let updatedCount = 0;
            
            importedDocs.forEach(docData => {
                const filename = docData.filename;
                const documentData = {
                    title: docData.title || '',
                    type: docData.type || '',
                    date: docData.date || null,
                    description: docData.description || null,
                    people: docData.people || []
                };
                
                if (documentsMetadata[filename]) {
                    documentsMetadata[filename] = documentData;
                    updatedCount++;
                } else {
                    documentsMetadata[filename] = documentData;
                    addedCount++;
                }
            });
            
            rebuildMaps();
            saveToLocalStorage();
            
            updateNavCounters();
            updateDocumentsList();
            updateStats();
            
            showMessage(`Импорт метаданных документов из CSV завершен. Добавлено: ${addedCount}, обновлено: ${updatedCount}`, 'success');
            
        } catch (error) {
            console.error('Ошибка при импорте метаданных документов из CSV:', error);
            showMessage(`Ошибка при импорте метаданных документов из CSV: ${error.message}`, 'error');
        }
        
        event.target.value = '';
    };

    reader.onerror = function() {
        showMessage('Ошибка чтения файла', 'error');
        event.target.value = '';
    };

    reader.readAsText(file, 'UTF-8');
}

// ==================== ГЛОБАЛЬНЫЕ ФУНКЦИИ ====================
window.importPersonsFromCSV = function() {
    document.getElementById('csvImportFile').click();
};

window.importPhotosMetadata = function() {
    document.getElementById('photosImportFile').click();
};

window.importDocumentsMetadata = function() {
    document.getElementById('documentsImportFile').click();
};

window.downloadUpdatedData = downloadUpdatedData;
window.backupAllData = backupAllData;
window.restoreFromBackup = restoreFromBackup;
window.exportPersonsToCSV = exportPersonsToCSV;
window.exportPhotosMetadata = exportPhotosMetadata;
window.exportDocumentsMetadata = exportDocumentsMetadata;
window.handleCSVImport = handleCSVImport;
window.handlePhotosImport = handlePhotosImport;
window.handleDocumentsImport = handleDocumentsImport;
window.handleRestoreFile = handleRestoreFile;