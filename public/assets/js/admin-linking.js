// ==================== js/admin-linking.js ====================
// Связывание персон GEDCOM <-> SQLite. Источники: api/gedcom_persons.php и api/persons.php.
// Персист: api/link_person.php (POST, CSRF). persons.json не используется.

let gedcomPeopleCache = [];
let jsonPeopleCache = [];

function apiUrl(path) {
    if (window.ArchivePaths && typeof ArchivePaths.api === 'function') {
        return ArchivePaths.api(path);
    }
    const base = (document.querySelector('meta[name="app-base"]')?.content || '').replace(/\/$/, '');
    return base + '/api/' + path.replace(/^\//, '');
}

function csrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.content || '';
}

function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function notify(msg, kind) {
    if (typeof window.showMessage === 'function') {
        window.showMessage(msg, kind);
    } else {
        alert(msg);
    }
}

async function getJson(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j || j.ok !== true) {
        throw new Error((j && j.error) || ('HTTP ' + res.status));
    }
    return j.data;
}

async function postJson(url, payload) {
    const res = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-TOKEN': csrfToken()
        },
        body: JSON.stringify(payload)
    });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j || j.ok !== true) {
        const e = new Error((j && j.error) || ('HTTP ' + res.status));
        e.code = (j && j.error_code) || 'HTTP_ERROR';
        throw e;
    }
    return j.data;
}

function normalizePerson(row) {
    const id = String(row.legacy_id ?? row.id ?? '').trim();
    const fullName = [
        row.last_name ?? row.lastName ?? '',
        row.first_name ?? row.firstName ?? '',
        row.middle_name ?? row.middleName ?? ''
    ].filter(Boolean).join(' ').trim();
    const gedcom = String(row.gedcom_id ?? row.gedcomId ?? '').trim();
    return { id, fullName: fullName || 'Без имени', gedcom };
}

// Синхронизируем глобал persons, чтобы остальные вкладки админки видели связь сразу
function syncGlobalPerson(legacyId, gedcomId) {
    if (typeof persons === 'undefined' || !Array.isArray(persons)) return;
    const p = persons.find((x) => String(x.id ?? '') === legacyId || String(x.legacy_id ?? '') === legacyId);
    if (!p) return;
    if (gedcomId) {
        p.gedcomId = gedcomId;
        p.gedcom_id = gedcomId;
    } else {
        delete p.gedcomId;
        delete p.gedcom_id;
    }
}

async function initLinkingTab() {
    const selectGedcom = document.getElementById('select-gedcom');
    const selectJson = document.getElementById('select-json');

    if (!selectGedcom || !selectJson) {
        console.error('Элементы управления связыванием не найдены в DOM');
        return;
    }

    selectGedcom.innerHTML = '<option>Загрузка GEDCOM...</option>';
    selectJson.innerHTML = '<option>Загрузка архива...</option>';
    document.getElementById('gedcom-preview').textContent = '...';
    document.getElementById('json-preview').textContent = '...';
    document.getElementById('linked-list').innerHTML = '<li>Загрузка...</li>';
    updateLinkingButtons();

    try {
        await loadGedcomData();
        await loadJsonData();
        renderLinkedPairsList();
    } catch (error) {
        console.error('Ошибка инициализации связывания:', error);
        selectGedcom.innerHTML = '<option>Ошибка загрузки GEDCOM</option>';
        selectJson.innerHTML = '<option>Ошибка загрузки архива</option>';
        document.getElementById('linked-list').innerHTML = '<li style="color:red">Ошибка: ' + esc(error.message) + '</li>';
    }
}

async function loadGedcomData() {
    const select = document.getElementById('select-gedcom');
    const data = await getJson(apiUrl('gedcom_persons.php'));
    gedcomPeopleCache = (data.persons || []).map((p) => ({
        id: String(p.id || ''),
        name: String(p.name || [p.surname, p.given].filter(Boolean).join(' ') || 'Без имени'),
        birth: String(p.birth || ''),
        death: String(p.death || '')
    })).filter((p) => p.id !== '');
    gedcomPeopleCache.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    populateSelect(select, gedcomPeopleCache, 'gedcom');
}

async function loadJsonData() {
    const select = document.getElementById('select-json');
    const data = await getJson(apiUrl('persons.php?limit=500'));
    jsonPeopleCache = (data.persons || []).map(normalizePerson).filter((p) => p.id !== '');
    jsonPeopleCache.sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'));
    populateSelect(select, jsonPeopleCache, 'json');
}

function populateSelect(selectElement, data, type) {
    selectElement.innerHTML = '<option value="">-- Выберите персону --</option>';

    data.forEach((p) => {
        const option = document.createElement('option');
        option.value = p.id;
        let label = '';

        if (type === 'gedcom') {
            label = p.name + ' (' + p.id + ')';
        } else {
            label = p.fullName + ' (ID: ' + p.id + ')';
            if (p.gedcom) {
                label += ' [Связано: ' + p.gedcom + ']';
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
        const p = gedcomPeopleCache.find((x) => x.id === selGedcomId);
        previewGedcom.textContent = p ? (p.name + ' (' + p.id + ')') : '';
    } else if (!selGedcomId) {
        previewGedcom.textContent = 'Выберите персону...';
    }

    if (type === 'json' && selJsonId) {
        const p = jsonPeopleCache.find((x) => x.id === selJsonId);
        if (p) {
            const status = p.gedcom ? ('✅ СВЯЗАНО с ' + p.gedcom) : '❌ Нет связи';
            const color = p.gedcom ? 'green' : 'red';
            previewJson.innerHTML = '<span style="color:' + color + '; font-weight:bold;">' + esc(status) + '</span>';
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
        btnLink.style.display = '';
        btnUnlink.style.display = 'none';
        return;
    }

    const jsonObj = jsonPeopleCache.find((p) => p.id === selJsonId);
    if (!jsonObj) {
        btnLink.disabled = true;
        btnUnlink.style.display = 'none';
        return;
    }

    if (jsonObj.gedcom === selGedcomId) {
        btnLink.style.display = 'none';
        btnUnlink.style.display = 'inline-block';
        btnUnlink.disabled = false;
        btnUnlink.title = 'Разорвать связь с ' + selGedcomId;
    } else if (jsonObj.gedcom) {
        btnLink.style.display = '';
        btnLink.disabled = true;
        btnLink.title = 'Эта запись уже связана с ' + jsonObj.gedcom + '. Сначала разорвите старую связь.';
        btnUnlink.style.display = 'inline-block';
        btnUnlink.disabled = false;
        btnUnlink.title = 'Разорвать текущую связь (' + jsonObj.gedcom + ')';
    } else {
        btnLink.style.display = '';
        btnLink.disabled = false;
        btnLink.title = '';
        btnUnlink.style.display = 'none';
    }
}

async function refreshKeepingSelection(keepJsonId) {
    await loadGedcomData();
    await loadJsonData();
    renderLinkedPairsList();
    if (keepJsonId) {
        document.getElementById('select-json').value = keepJsonId;
        handleSelectionChange('json');
    }
    updateLinkingButtons();
}

async function applyLink(legacyId, gedcomId) {
    await postJson(apiUrl('link_person.php'), { legacy_id: legacyId, gedcom_id: gedcomId });
    syncGlobalPerson(legacyId, gedcomId || '');
}

document.addEventListener('DOMContentLoaded', () => {
    const btnLink = document.getElementById('btn-link');
    const btnUnlink = document.getElementById('btn-unlink');

    if (btnLink) {
        btnLink.addEventListener('click', async () => {
            const gedcomId = document.getElementById('select-gedcom').value;
            const jsonId = document.getElementById('select-json').value;
            if (!gedcomId || !jsonId) return;

            btnLink.disabled = true;
            try {
                await applyLink(jsonId, gedcomId);
                notify('Связано: ' + gedcomId + ' ↔ ID ' + jsonId + '. Сохранено в SQLite.', 'success');
                await refreshKeepingSelection(jsonId);
            } catch (e) {
                notify('Ошибка связывания: ' + e.message, 'error');
                updateLinkingButtons();
            }
        });
    }

    if (btnUnlink) {
        btnUnlink.addEventListener('click', async () => {
            const jsonId = document.getElementById('select-json').value;
            if (!jsonId) return;
            if (!confirm('Разорвать связь? Фото и документы останутся в архиве, но перестанут подтягиваться в карточку из древа.')) return;

            btnUnlink.disabled = true;
            try {
                await applyLink(jsonId, null);
                notify('Связь разорвана.', 'success');
                await refreshKeepingSelection(jsonId);
            } catch (e) {
                notify('Ошибка разрыва: ' + e.message, 'error');
                updateLinkingButtons();
            }
        });
    }
});

function renderLinkedPairsList() {
    const listContainer = document.getElementById('linked-list');
    if (!listContainer) return;

    listContainer.innerHTML = '';
    const linked = jsonPeopleCache.filter((p) => p.gedcom);

    if (linked.length === 0) {
        listContainer.innerHTML = '<li>Связей пока нет.</li>';
        return;
    }

    linked.forEach((p) => {
        const li = document.createElement('li');
        li.style.padding = '5px';
        li.style.borderBottom = '1px solid #eee';
        li.style.display = 'flex';
        li.style.justifyContent = 'space-between';
        li.style.alignItems = 'center';

        const span = document.createElement('span');
        span.innerHTML = '<strong>' + esc(p.gedcom) + '</strong> ↔ <strong>ID ' + esc(p.id) + '</strong> (' + esc(p.fullName) + ')';

        const btn = document.createElement('button');
        btn.className = 'btn-unlink-small';
        btn.style.background = '#f44336';
        btn.style.color = 'white';
        btn.style.border = 'none';
        btn.style.padding = '2px 6px';
        btn.style.borderRadius = '3px';
        btn.style.cursor = 'pointer';
        btn.textContent = '✕';
        btn.addEventListener('click', () => window.quickUnlink(p.id));

        li.appendChild(span);
        li.appendChild(btn);
        listContainer.appendChild(li);
    });
}

window.quickUnlink = async function (jsonId) {
    if (!confirm('Разорвать эту связь?')) return;
    try {
        await applyLink(String(jsonId), null);
        notify('Связь разорвана.', 'success');
        await refreshKeepingSelection(String(jsonId));
    } catch (e) {
        notify('Ошибка разрыва: ' + e.message, 'error');
    }
};

window.initLinkingTab = initLinkingTab;
