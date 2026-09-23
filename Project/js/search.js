// js/search.js
let allPersons = [];
let allPhotos = {};
let allDocuments = {};
let isSearching = false;

document.addEventListener('DOMContentLoaded', function() {
    loadData();
    
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                searchPersons();
            }
        });
        
        // Живой поиск при вводе (от 2-х символов)
        searchInput.addEventListener('input', function() {
            if (this.value.trim().length >= 2) {
                searchPersons();
            } else if (this.value.trim().length === 0) {
                displayAllPersons();
            }
        });
    }
});

function loadData() {
    // 🚀 PHP ОПТИМИЗАЦИЯ: Если данные уже переданы через PHP, используем их мгновенно
    if (window.archiveData) {
        console.log('Используем данные, переданные от PHP (без fetch)');
        let personsKey = Object.keys(window.archiveData).find(k => k.trim() === 'persons');
        let photosKey = Object.keys(window.archiveData).find(k => k.trim() === 'photosMetadata');
        let docsKey = Object.keys(window.archiveData).find(k => k.trim() === 'documentsMetadata');
        
        allPersons = personsKey ? window.archiveData[personsKey] : [];
        allPhotos = photosKey ? window.archiveData[photosKey] : {};
        allDocuments = docsKey ? window.archiveData[docsKey] : {};
        
        displayStats();
        displayAllPersons();
        return;
    }

    // Fallback: загрузка через fetch, если по какой-то причине данные не переданы
    fetch('/Data/persons.json') // Обновленный абсолютный путь
        .then(response => {
            if (!response.ok) {
                throw new Error('Ошибка загрузки данных');
            }
            return response.json();
        })
        .then(data => {
            let personsKey = Object.keys(data).find(k => k.trim() === 'persons');
            let photosKey = Object.keys(data).find(k => k.trim() === 'photosMetadata');
            let docsKey = Object.keys(data).find(k => k.trim() === 'documentsMetadata');
            
            allPersons = personsKey ? data[personsKey] : [];
            allPhotos = photosKey ? data[photosKey] : {};
            allDocuments = docsKey ? data[docsKey] : {};
            
            displayStats();
            displayAllPersons();
        })
        .catch(error => {
            console.error('Ошибка загрузки данных:', error);
            showError('Не удалось загрузить данные архива.');
        });
}

function searchPersons() {
    const searchInput = document.getElementById('searchInput');
    const query = searchInput.value.trim().toLowerCase();
    
    if (!query) {
        isSearching = false;
        displayAllPersons();
        return;
    }

    isSearching = true;

    const results = allPersons.filter(person => {
        const fullName = `${person.lastName || ''} ${person.firstName || ''} ${person.middleName || ''}`.toLowerCase();
        const birthPlace = person.birthPlace ? person.birthPlace.toLowerCase() : '';
        const biography = person.biography ? person.biography.toLowerCase() : '';
        
        return fullName.includes(query) || 
               birthPlace.includes(query) || 
               biography.includes(query);
    });

    displaySearchResults(results);
}

function displayAllPersons() {
    isSearching = false;
    showFamilyHeader();
    const randomPersons = getRandomPersons(6);
    displayFamilyMembers(randomPersons);
}

function getRandomPersons(count) {
    if (allPersons.length <= count) {
        return [...allPersons];
    }
    const shuffled = [...allPersons];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, count);
}

function displayFamilyMembers(persons) {
    const resultsContainer = document.getElementById('searchResults');
    if (!resultsContainer) return;

    if (persons.length === 0) {
        resultsContainer.innerHTML = '<div class="no-results">В архиве пока нет персон.</div>';
        return;
    }

    let html = '<div class="family-grid">';
    persons.forEach(person => {
        html += createFamilyMemberCardHTML(person);
    });
    html += '</div>';

    resultsContainer.innerHTML = html;
}

function displaySearchResults(persons) {
    const resultsContainer = document.getElementById('searchResults');
    if (!resultsContainer) return;

    if (persons.length === 0) {
        showSearchHeader(0);
        resultsContainer.innerHTML = '<div class="no-results">По вашему запросу ничего не найдено.</div>';
        return;
    }

    showSearchHeader(persons.length);
    persons.sort((a, b) => (a.lastName || '').localeCompare(b.lastName || ''));

    let html = '';
    persons.forEach(person => {
        html += createPersonItemHTML(person);
    });

    resultsContainer.innerHTML = html;
}

function showFamilyHeader() {
    const header = document.getElementById('resultsHeader');
    if (header) {
        header.innerHTML = '<h2>Знакомьтесь с семьей</h2><p>Случайная выборка из архива. Нажмите на карточку для подробной информации</p>';
        header.style.display = 'block';
    }
}

function showSearchHeader(count) {
    const header = document.getElementById('resultsHeader');
    if (header) {
        header.innerHTML = `<h2>Результаты поиска</h2><p>Найдено персон: ${count}</p>`;
        header.style.display = 'block';
    }
}

function createFamilyMemberCardHTML(person) {
    const fullName = `${person.lastName || ''} ${person.firstName || ''} ${person.middleName || ''}`.trim();
    const photoCount = countPhotosForPerson(person.id);
    const documentCount = countDocumentsForPerson(person.id);
    
    let photoHTML = '';
    if (person.mainPhoto) {
        // 🚨 ВАЖНО: Обновлен путь к папке Doc
        photoHTML = `<img src="/Doc/photos/${person.mainPhoto}" alt="${fullName}" class="family-photo" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                     <div class="no-photo-icon family" style="display:none;">👤</div>`;
    } else {
        photoHTML = '<div class="no-photo-icon family">👤</div>';
    }

    return `
        <div class="family-member-card" onclick="window.location.href='person.php?id=${person.id}'">
            <div class="family-photo-container">
                ${photoHTML}
            </div>
            <div class="family-info">
                <h3>${fullName || 'Без имени'}</h3>
                <div class="family-stats">
                    ${photoCount > 0 ? `<span class="stat-icon photo-count">📸 ${photoCount}</span>` : ''}
                    ${documentCount > 0 ? `<span class="stat-icon doc-count">📄 ${documentCount}</span>` : ''}
                </div>
            </div>
        </div>
    `;
}

function createPersonItemHTML(person) {
    const fullName = `${person.lastName || ''} ${person.firstName || ''} ${person.middleName || ''}`.trim();
    const dates = formatPersonDates(person);
    
    let photoHTML = '';
    if (person.mainPhoto) {
        // 🚨 ВАЖНО: Обновлен путь к папке Doc
        photoHTML = `<img src="/Doc/photos/${person.mainPhoto}" alt="${fullName}" class="preview-photo" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                     <div class="no-photo-icon" style="display:none;">👤</div>`;
    } else {
        photoHTML = '<div class="no-photo-icon">👤</div>';
    }

    const photoCount = countPhotosForPerson(person.id);
    const documentCount = countDocumentsForPerson(person.id);

    let bioPreview = '';
    if (person.biography) {
        bioPreview = person.biography.length > 150 ? person.biography.substring(0, 150) + '...' : person.biography;
    }

    return `
        <div class="person-item" onclick="window.location.href='person.php?id=${person.id}'">
            <div class="person-preview">
                <div class="preview-photo-placeholder">
                    ${photoHTML}
                </div>
                <div class="preview-info">
                    <h3>${fullName || 'Без имени'}</h3>
                    <div class="dates">${dates}</div>
                    ${person.birthPlace ? `<div class="birth-place">📍 ${person.birthPlace}</div>` : ''}
                    ${bioPreview ? `<div class="biography-preview">${bioPreview}</div>` : ''}
                    <div class="person-stats" style="margin-top: 8px; font-size: 0.8rem; color: #666;">
                        ${photoCount > 0 ? `<span style="margin-right: 10px;">📸 ${photoCount}</span>` : ''}
                        ${documentCount > 0 ? `<span>📄 ${documentCount}</span>` : ''}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function countPhotosForPerson(personId) {
    let count = 0;
    Object.values(allPhotos).forEach(peopleIds => {
        if (Array.isArray(peopleIds) && peopleIds.includes(personId)) {
            count++;
        }
    });
    return count;
}

function countDocumentsForPerson(personId) {
    let count = 0;
    Object.values(allDocuments).forEach(doc => {
        if (doc && doc.people && Array.isArray(doc.people) && doc.people.includes(personId)) {
            count++;
        }
    });
    return count;
}

function formatPersonDates(person) {
    let result = '';
    if (person.birthDate && person.birthDate.toLowerCase() !== 'неизвестно' && person.birthDate !== 'null') {
        result += person.birthDate;
    } else {
        result += '?';
    }

    result += ' - ';

    if (person.deathDate && person.deathDate.toLowerCase() !== 'неизвестно' && person.deathDate !== 'null' && person.deathDate !== '') {
        result += person.deathDate;
    } else {
        result += 'н.в.';
    }

    return result;
}

function displayStats() {
    const statsSection = document.getElementById('statsSection');
    if (!statsSection) return;

    if (!allPersons.length) {
        statsSection.innerHTML = '<div class="error-message">Нет данных для статистики</div>';
        return;
    }

    const personsCount = allPersons.length;
    const photosCount = Object.keys(allPhotos).length;
    const documentsCount = Object.keys(allDocuments).length;

    const statsHTML = `
        <div class="stats-grid">
            <div class="stat-item">
                <div class="stat-number">${personsCount}</div>
                <div class="stat-label">Персон в архиве</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${photosCount}</div>
                <div class="stat-label">Фотографий</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${documentsCount}</div>
                <div class="stat-label">Документов</div>
            </div>
        </div>
    `;

    const existingHeader = statsSection.querySelector('h2');
    statsSection.innerHTML = '';
    if (existingHeader) statsSection.appendChild(existingHeader);
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = statsHTML;
    statsSection.appendChild(tempDiv.firstElementChild);
}

function showError(message) {
    const statsSection = document.getElementById('statsSection');
    if (statsSection) {
        statsSection.innerHTML = `<div class="error-message">${message}</div>`;
    }
}