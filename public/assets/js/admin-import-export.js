// ==================== js/admin-import-export.js ====================
// CSV экспорт/импорт персон. Источник истины: SQLite.
// JSON-экспорт и JSON-восстановление удалены как рудимент;
// серверные бэкапы делает kit/backup (VACUUM INTO) при сохранении.

function ieNotify(msg, kind) {
    if (typeof window.showMessage === 'function') {
        window.showMessage(msg, kind);
    } else {
        alert(msg);
    }
}

function csvEscape(value) {
    const s = String(value ?? '');
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function exportPersonsToCSV() {
    if (typeof persons === 'undefined' || !Array.isArray(persons) || persons.length === 0) {
        ieNotify('Нет персон для экспорта.', 'error');
        return;
    }
    const cols = ['id', 'lastName', 'firstName', 'middleName', 'gender', 'birthDate', 'birthPlace', 'deathDate', 'mainPhoto', 'biography', 'gedcomId'];
    const lines = [cols.join(';')];
    persons.forEach((p) => {
        lines.push(cols.map((c) => csvEscape(p[c])).join(';'));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'persons-export-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    ieNotify('CSV экспортирован: ' + persons.length + ' персон.', 'success');
}

// Разбор CSV с разделителем ';' и кавычками (state machine)
function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuotes) {
            if (ch === '"') {
                if (text[i + 1] === '"') { cell += '"'; i++; }
                else { inQuotes = false; }
            } else {
                cell += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ';') {
            row.push(cell); cell = '';
        } else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && text[i + 1] === '\n') i++;
            row.push(cell); cell = '';
            rows.push(row); row = [];
        } else {
            cell += ch;
        }
    }
    if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

function handleCSVImport(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const rows = parseCsv(String(reader.result));
            if (rows.length < 2) throw new Error('CSV пуст или без строк данных');
            const header = rows[0].map((h) => String(h).trim());
            if (!header.includes('id')) throw new Error('В CSV нет колонки id');
            let added = 0;
            let updated = 0;

            // API-хелпер прямо здесь (модуль импорта независим)
            const apiCrud = async (action, payload) => {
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
            };

            (async () => {
                for (const r of rows.slice(1)) {
                    const obj = {};
                    header.forEach((h, i) => { obj[h] = r[i] ?? ''; });
                    const id = String(obj.id ?? '').trim();
                    if (id === '') continue;
                    obj.id = id;
                    
                    try {
                        await apiCrud('save_person', obj);
                        const existing = persons.find((p) => String(p.id) === id);
                        if (existing) { Object.assign(existing, obj); updated++; }
                        else { persons.push(obj); added++; }
                    } catch (e) {
                        console.error('CSV row error', obj, e);
                    }
                }

                if (typeof rebuildMaps === 'function') rebuildMaps();
                if (typeof updateNavBadges === 'function') updateNavBadges();
                if (typeof renderCurrentTab === 'function') renderCurrentTab();
                ieNotify('CSV импортирован на сервер: добавлено ' + added + ', обновлено ' + updated + '.', 'success');
            })();
        } catch (e) {
            ieNotify('Ошибка импорта CSV: ' + e.message, 'error');
        }
        event.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
}

window.exportPersonsToCSV = exportPersonsToCSV;
window.handleCSVImport = handleCSVImport;
