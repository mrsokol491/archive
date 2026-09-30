// ==================== js/admin-linking.js ====================
let gedcomPeopleCache = [];
let jsonPeopleCache = [];

async function initLinkingTab() {
    const selectGedcom = document.getElementById('select-gedcom');
    const selectJson = document.getElementById('select-json');
    
    if (!selectGedcom || !selectJson) {
        console.error('Элементы управления связыванием не найдены в DOM');
        return;
    }
    
    selectGedcom.innerHTML = 'Загрузка GEDCOM...';
    selectJson.innerHTML = 'Загрузка JSON...';
    document.getElementById('gedcom-preview').textContent = '...';
    document.getElementById('json-preview').textContent = '...';
    updateLinkingButtons();
    document.getElementById('linked-list').innerHTML = '<li>Загрузка...</li>';
    
    try {
        await loadGedcomData();
        await loadJsonData();
        renderLinkedPairsList();
    } catch (error) {
        console.error('Ошибка инициализации связывания:', error);
        selectGedcom.innerHTML = 'Ошибка загрузки GEDCOM';
        selectJson.innerHTML = 'Ошибка загрузки JSON';
        document.getElementById('linked-list').innerHTML = `<li style="color:red">Ошибка: ${error.message}</li>`;
    }
}

async function loadGedcomData() {
    const select = document.getElementById('select-gedcom');
    try {
        const response = await fetch('data/gedcom.ged');
        
        if (!response.ok) throw new Error(`HTTP ${response.status}: Файл GEDCOM не найден`);

        const text = await response.text();
        const lines = text.split('\n');

        let currentId = '';
        let currentName = '';
        let tempPeople = [];

        for (let line of lines) {
            line = line.trim();
            
            if (line.startsWith('0 @') && line.includes('INDI')) {
                if (currentId) {
                    tempPeople.push({ id: currentId, name: currentName || 'Без имени' });
                }
                const match = line.match(/@([^@]+)@/);
                currentId = match ? '@' + match[1] + '@' : '';
                currentName = '';
            } 
            else if (line.startsWith('1 NAME') && currentId) {
                currentName = line.replace('1 NAME ', '').replace(/\//g, '').trim();
            }
        }
        
        if (currentId) {
            tempPeople.push({ id: currentId, name: currentName || 'Без имени' });
        }

        gedcomPeopleCache = tempPeople.sort((a, b) => a.name.localeCompare(b.name));
        populateSelect(select, gedcomPeopleCache, 'gedcom');
    } catch (e) {
        console.error(e);
        select.innerHTML = 'Ошибка: проверьте путь к файлу GEDCOM';
    }
}

async function loadJsonData() {
    const select = document.getElementById('select-json');
    
    if (typeof allPersons !== 'undefined' && Array.isArray(allPersons) && allPersons.length > 0) {
        jsonPeopleCache = [...allPersons];
        populateSelect(select, jsonPeopleCache, 'json');
        return;
    }
    
    try {
        const response = await fetch('data/persons.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        
        const rawData = await response.json();
        
        if (Array.isArray(rawData)) {
            jsonPeopleCache = rawData;
        } else if (rawData.persons || rawData["persons "]) {
            const key = Object.keys(rawData).find(k => k.trim() === 'persons');
            jsonPeopleCache = rawData[key] || [];
        } else {
            jsonPeopleCache = [];
        }

        populateSelect(select, jsonPeopleCache, 'json');
    } catch (e) {
        console.error(e);
        select.innerHTML = 'Ошибка загрузки persons.json';
    }
}

function populateSelect(selectElement, data, type) {
    selectElement.innerHTML = '-- Выберите персону --';
    
    data.forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        let label = '';
        let isLinked = false;

        if (type === 'gedcom') {
            label = `${p.name} (${p.id})`;
        } else {
            isLinked = !!p.gedcomId;
            const fullName = `${p.lastName || p.surname || ''} ${p.firstName || p.name || ''} ${p.middleName || p.patronymic || ''}`.trim();
            label = `${fullName} (ID: ${p.id})`;

            if (isLinked) {
                label += ` [Связано: ${p.gedcomId}]`;
                option.style.fontWeight = 'bold';
                option.style.color = '#2e7d32';
                option.style.backgroundColor = '#e8f5e9';
            }
        }

        option.textContent = label;
        selectElement.appendChild(option);
    });
    
    selectElement.onchange = () => handleSelectionChange(type);
}

function handleSelectionChange(type) {
    const selGedcomId = document.getElementById('select-gedcom').value;
    const selJsonId = document.getElementById('select-json').value;
    const previewGedcom = document.getElementById('gedcom-preview');
    const previewJson = document.getElementById('json-preview');
    
    if (type === 'gedcom' && selGedcomId) {
        const p = gedcomPeopleCache.find(x => x.id === selGedcomId);
        previewGedcom.textContent = p ? `${p.name} (${p.id})` : '';
    } else if (!selGedcomId) {
        previewGedcom.textContent = 'Выберите персону...';
    }
    
    if (type === 'json' && selJsonId) {
        const p = jsonPeopleCache.find(x => x.id == selJsonId);
        if (p) {
            const status = p.gedcomId 
                ? `✅ СВЯЗАНО с ${p.gedcomId}` 
                : '❌ Нет связи';
            const color = p.gedcomId ? 'green' : 'red';
            previewJson.innerHTML = `<span style="color:${color}; font-weight:bold;">${status}</span>`;
        }
    } else if (!selJsonId) {
        previewJson.textContent = 'Выберите персону...';
    }
    
    updateLinkingButtons();
}

function updateLinkingButtons() {
    const selGedcomId = document.getElementById('select-gedcom').value;
    const selJsonId = document.getElementById('select-json').value;
    const btnLink = document.getElementById('btn-link');
    const btnUnlink = document.getElementById('btn-unlink');
    
    if (!selGedcomId || !selJsonId) {
        btnLink.disabled = true;
        btnUnlink.style.display = 'none';
        return;
    }
    
    const jsonObj = jsonPeopleCache.find(p => p.id == selJsonId);
    
    if (!jsonObj) {
        btnLink.disabled = true;
        btnUnlink.style.display = 'none';
        return;
    }
    
    const isAlreadyLinked = jsonObj.gedcomId === selGedcomId;
    
    if (isAlreadyLinked) {
        btnLink.style.display = 'none';
        btnUnlink.style.display = 'inline-block';
        btnUnlink.disabled = false;
        btnUnlink.title = `Разорвать связь с ${selGedcomId}`;
    } else if (jsonObj.gedcomId) {
        btnLink.disabled = true;
        btnLink.title = `Эта запись уже связана с ${jsonObj.gedcomId}. Сначала разорвите старую связь.`;
        btnUnlink.style.display = 'inline-block';
        btnUnlink.disabled = false;
        btnUnlink.title = `Разорвать текущую связь (${jsonObj.gedcomId})`;
    } else {
        btnLink.disabled = false;
        btnLink.title = '';
        btnUnlink.style.display = 'none';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const btnLink = document.getElementById('btn-link');
    const btnUnlink = document.getElementById('btn-unlink');
    
    if (btnLink) {
        btnLink.addEventListener('click', async () => {
            const gedcomId = document.getElementById('select-gedcom').value;
            const selJsonId = document.getElementById('select-json').value;
            
            const jsonId = jsonPeopleCache.find(p => p.id == selJsonId)?.id;

            if (!gedcomId || !jsonId) return;

            const index = jsonPeopleCache.findIndex(p => p.id == jsonId);
            if (index === -1) return;

            jsonPeopleCache[index].gedcomId = gedcomId;

            if (typeof allPersons !== 'undefined') {
                const globalIndex = allPersons.findIndex(p => p.id == jsonId);
                if (globalIndex !== -1) {
                    allPersons[globalIndex].gedcomId = gedcomId;
                }
            }

            alert(`Успешно связано:\nGEDCOM: ${gedcomId}\nJSON ID: ${jsonId}\n\nНе забудьте скачать обновленный persons.json во вкладке "Импорт/Экспорт"!`);
            
            await initLinkingTab();
            
            document.getElementById('select-json').value = jsonId;
            handleSelectionChange('json');
        });
    }

    if (btnUnlink) {
        btnUnlink.addEventListener('click', async () => {
            const selJsonId = document.getElementById('select-json').value;
            const jsonId = jsonPeopleCache.find(p => p.id == selJsonId)?.id;
            
            if (!jsonId) return;

            if (!confirm('Вы уверены, что хотите разорвать связь? Фото и документы останутся в архиве, но перестанут отображаться на странице персоны из древа.')) {
                return;
            }

            const index = jsonPeopleCache.findIndex(p => p.id == jsonId);
            if (index === -1) return;

            delete jsonPeopleCache[index].gedcomId;

            if (typeof allPersons !== 'undefined') {
                const globalIndex = allPersons.findIndex(p => p.id == jsonId);
                if (globalIndex !== -1) {
                    delete allPersons[globalIndex].gedcomId;
                }
            }

            alert('Связь разорвана.');
            await initLinkingTab();
            
            document.getElementById('select-json').value = jsonId;
            handleSelectionChange('json');
        });
    }
});

function renderLinkedPairsList() {
    const listContainer = document.getElementById('linked-list');
    if (!listContainer) return;
    
    listContainer.innerHTML = '';
    
    const linked = jsonPeopleCache.filter(p => p.gedcomId);
    
    if (linked.length === 0) {
        listContainer.innerHTML = '<li>Связей пока нет.</li>';
        return;
    }
    
    linked.forEach(p => {
        const li = document.createElement('li');
        li.style.padding = '5px';
        li.style.borderBottom = '1px solid #eee';
        li.style.display = 'flex';
        li.style.justifyContent = 'space-between';
        li.style.alignItems = 'center';
        
        const fullName = `${p.lastName || p.surname || ''} ${p.firstName || p.name || ''}`.trim();

        li.innerHTML = `
            <span><strong>${p.gedcomId}</strong> ↔ <strong>ID ${p.id}</strong> (${fullName})</span>
            <button class="btn-unlink-small" style="background:#f44336; color:white; border:none; padding:2px 6px; border-radius:3px; cursor:pointer;" 
               onclick="quickUnlink(${p.id})">✕</button>
        `;
        
        listContainer.appendChild(li);
    });
}

window.quickUnlink = async function(jsonId) {
    if (!confirm('Разорвать эту связь?')) return;
    
    const index = jsonPeopleCache.findIndex(p => p.id == jsonId);
    if (index === -1) return;
    
    delete jsonPeopleCache[index].gedcomId;

    if (typeof allPersons !== 'undefined') {
        const globalIndex = allPersons.findIndex(p => p.id == jsonId);
        if (globalIndex !== -1) {
            delete allPersons[globalIndex].gedcomId;
        }
    }

    await initLinkingTab();
};

window.initLinkingTab = initLinkingTab;