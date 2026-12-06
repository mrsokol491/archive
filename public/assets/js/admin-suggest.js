// ==================== js/admin-suggest.js ====================
// Автоподбор пар GEDCOM и архива: сервер предлагает, человек подтверждает.
// Использует глобалы admin-linking.js: apiUrl, getJson, applyLink, refreshKeepingSelection, notify, esc.

(function () {
    const skipped = new Set();

    function rowKey(s) {
        return s.legacy_id + ':' + s.xref;
    }

    function renderSuggestions(items, list) {
        list.innerHTML = '';
        const visible = items.filter((s) => !skipped.has(rowKey(s)));
        if (visible.length === 0) {
            list.innerHTML = '<li>Предложений нет: несвязанные персоны не дали уверенных совпадений.</li>';
            return;
        }
        visible.forEach((s) => {
            const li = document.createElement('li');
            li.style.cssText = 'padding:6px 0;border-bottom:1px solid #eee;display:flex;gap:10px;align-items:center;flex-wrap:wrap;';

            const info = document.createElement('span');
            info.innerHTML = '<strong>' + esc(s.db_name) + '</strong> (ID ' + esc(s.legacy_id) + ') и <strong>' +
                esc(s.ged_name) + '</strong> (' + esc(s.xref) + ') — оценка ' + Number(s.score) +
                ' (' + esc((s.reasons || []).join(', ')) + ')';

            const ok = document.createElement('button');
            ok.textContent = 'Связать';
            ok.style.cssText = 'background:#27ae60;color:#fff;border:none;border-radius:4px;padding:4px 10px;cursor:pointer;';
            ok.addEventListener('click', async () => {
                ok.disabled = true;
                try {
                    await applyLink(s.legacy_id, s.xref);
                    notify('Связано: ' + s.xref + ' и ID ' + s.legacy_id, 'success');
                    await refreshKeepingSelection(s.legacy_id);
                    li.remove();
                } catch (e) {
                    notify('Ошибка связывания: ' + e.message, 'error');
                    ok.disabled = false;
                }
            });

            const no = document.createElement('button');
            no.textContent = 'Пропустить';
            no.style.cssText = 'background:#e74c3c;color:#fff;border:none;border-radius:4px;padding:4px 10px;cursor:pointer;';
            no.addEventListener('click', () => {
                skipped.add(rowKey(s));
                li.remove();
            });

            li.appendChild(info);
            li.appendChild(ok);
            li.appendChild(no);
            list.appendChild(li);
        });
    }

    async function loadSuggestions() {
        const list = document.getElementById('suggest-list');
        if (!list) return;
        list.innerHTML = '<li>Загрузка предложений...</li>';
        try {
            const data = await getJson(apiUrl('match_suggest.php'));
            renderSuggestions(data.suggestions || [], list);
        } catch (e) {
            list.innerHTML = '<li style="color:red">Ошибка: ' + esc(e.message) + '</li>';
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const btn = document.getElementById('btn-suggest');
        if (btn) btn.addEventListener('click', loadSuggestions);
    });
})();
