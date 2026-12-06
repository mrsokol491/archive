// ==================== js/admin-suggest.js ====================
// Автоподбор пар GEDCOM ↔ архив: сервер (GedcomMatcher) предлагает,
// человек подтверждает. Использует глобалы admin-linking.js:
//   apiUrl, getJson, csrfToken, applyLink, notify.
// Bulk-связывание — через link_person_batch.php (одна транзакция).
// Одиночное — через applyLink (link_person.php).

(function () {
    let allSuggestions = [];
    const skippedKeys = new Set();

    const keyOf = (s) => s.legacy_id + ':' + s.xref;

    function esc(s) {
        return String(s ?? '').replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }

    function notifyWrap(msg, kind) {
        if (typeof window.showMessage === 'function') {
            window.showMessage(msg, kind);
        } else if (typeof notify === 'function') {
            notify(msg, kind);
        } else {
            alert(msg);
        }
    }

    function currentFilter() {
        const r = document.querySelector('input[name="suggest-conf"]:checked');
        return r ? r.value : 'all';
    }

    function visible() {
        const f = currentFilter();
        return allSuggestions.filter((s) => {
            if (skippedKeys.has(keyOf(s))) return false;
            if (f === 'all') return true;
            if (f === 'high') return s.confidence === 'high';
            if (f === 'medium') return s.confidence === 'high' || s.confidence === 'medium';
            return s.confidence === 'low';
        });
    }

    function confBadge(c) {
        const cls = c === 'high' ? 'conf-high' : (c === 'medium' ? 'conf-medium' : 'conf-low');
        return '<span class="conf-badge ' + cls + '">' + esc(c || 'low') + '</span>';
    }

    function renderSummary() {
        const sum = { high: 0, medium: 0, low: 0 };
        allSuggestions.forEach((s) => {
            if (skippedKeys.has(keyOf(s))) return;
            const c = s.confidence || 'low';
            sum[c] = (sum[c] || 0) + 1;
        });
        const total = sum.high + sum.medium + sum.low;
        const el = document.getElementById('suggest-summary');
        if (!el) return;
        if (total === 0) {
            el.style.display = 'none';
        } else {
            el.style.display = 'block';
            el.innerHTML = 'Найдено <strong>' + total + '</strong> пар: ' +
                '<span class="conf-badge conf-high">' + sum.high + ' high</span> ' +
                '<span class="conf-badge conf-medium">' + sum.medium + ' medium</span> ' +
                '<span class="conf-badge conf-low">' + sum.low + ' low</span>';
        }
        const btnHigh = document.getElementById('btn-link-high');
        if (btnHigh) {
            btnHigh.disabled = sum.high === 0;
            btnHigh.textContent = 'Связать все high (' + sum.high + ')';
        }
    }

    function renderTable() {
        const tbody = document.getElementById('suggest-tbody');
        const table = document.getElementById('suggest-table');
        const filters = document.getElementById('suggest-filters');
        if (!tbody || !table) return;

        const list = visible();
        if (list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#6b7280;padding:20px;">Нет предложений по выбранному фильтру</td></tr>';
        } else {
            tbody.innerHTML = list.map((s) => (
                '<tr>' +
                '<td style="padding:6px 8px;text-align:center;"><input type="checkbox" class="suggest-cb" data-legacy="' + esc(s.legacy_id) + '" data-xref="' + esc(s.xref) + '"></td>' +
                '<td style="padding:6px 8px;">' + esc(s.db_name) + '<br><small style="color:#6b7280;">ID ' + esc(s.legacy_id) + (s.db_birth ? ' · ' + esc(s.db_birth) : '') + '</small></td>' +
                '<td style="padding:6px 8px;">' + esc(s.ged_name) + '<br><small style="color:#6b7280;">' + esc(s.xref) + (s.ged_birth ? ' · ' + esc(s.ged_birth) : '') + '</small></td>' +
                '<td style="padding:6px 8px;text-align:center;font-weight:600;">' + s.score + '</td>' +
                '<td style="padding:6px 8px;">' + confBadge(s.confidence) + '</td>' +
                '<td style="padding:6px 8px;font-size:0.82rem;color:#4b5563;">' + esc((s.reasons || []).join(', ')) + '</td>' +
                '<td style="padding:6px 8px;"><button class="link-row-btn" data-legacy="' + esc(s.legacy_id) + '" data-xref="' + esc(s.xref) + '">Связать</button></td>' +
                '</tr>'
            )).join('');
        }
        table.style.display = 'table';
        filters.style.display = 'flex';
    }

    function selectedPairs() {
        return Array.from(document.querySelectorAll('.suggest-cb:checked')).map((cb) => ({
            legacy_id: cb.dataset.legacy,
            gedcom_id: cb.dataset.xref,
        }));
    }

    async function batchLink(pairs) {
        if (!pairs.length) return;
        if (!confirm('Связать ' + pairs.length + ' пар? Конфликты будут пропущены.')) return;
        try {
            const res = await fetch(apiUrl('link_person_batch.php'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
                body: JSON.stringify({ pairs }),
            });
            const json = await res.json().catch(() => null);
            if (!res.ok || !json || json.ok !== true) {
                throw new Error((json && json.error) || ('HTTP ' + res.status));
            }
            const d = json.data;
            let msg = 'Связано: ' + d.linked;
            if (d.skipped) msg += ', пропущено: ' + d.skipped;
            notifyWrap(msg, d.skipped ? 'warning' : 'success');
            await loadSuggestions();
        } catch (e) {
            notifyWrap('Ошибка пакетного связывания: ' + e.message, 'error');
        }
    }

    async function linkOne(legacyId, xref) {
        try {
            await applyLink(legacyId, xref);
            notifyWrap('Связано: ' + xref + ' ↔ ID ' + legacyId, 'success');
            await loadSuggestions();
        } catch (e) {
            notifyWrap('Ошибка связывания: ' + e.message, 'error');
        }
    }

    async function loadSuggestions() {
        const tbody = document.getElementById('suggest-tbody');
        const summary = document.getElementById('suggest-summary');
        const filters = document.getElementById('suggest-filters');
        const table = document.getElementById('suggest-table');
        if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:20px;">Загрузка…</td></tr>';
        if (summary) summary.style.display = 'none';
        if (filters) filters.style.display = 'none';
        if (table) table.style.display = 'table';
        try {
            const data = await getJson(apiUrl('match_suggest.php'));
            allSuggestions = data.suggestions || [];
            skippedKeys.clear();
            renderSummary();
            renderTable();
        } catch (e) {
            if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="color:#dc2626;text-align:center;padding:20px;">Ошибка: ' + esc(e.message) + '</td></tr>';
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const btnMissing = document.getElementById('btn-find-missing');
        if (btnMissing) {
            btnMissing.addEventListener('click', async () => {
                const list = document.getElementById('missing-list');
                list.innerHTML = '<li>Поиск...</li>';
                try {
                    const data = await getJson(apiUrl('gedcom_missing.php'));
                    if (!data.missing || !data.missing.length) {
                        list.innerHTML = '<li>Пропущенных персон не найдено.</li>';
                        return;
                    }
                    list.innerHTML = data.missing.map(m => (
                        '<li style="padding:10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">' +
                        '<span><strong>' + esc(m.name) + '</strong> (' + esc(m.xref) + ') · родственников: ' + m.relatives_count + '</span>' +
                        '<button class="btn-create-missing" data-xref="' + esc(m.xref) + '">Создать и связать</button>' +
                        '</li>'
                    )).join('');
                } catch(e) {
                    list.innerHTML = '<li style="color:red">Ошибка: ' + esc(e.message) + '</li>';
                }
            });
        }
        const btn = document.getElementById('btn-suggest');
        if (btn) btn.addEventListener('click', loadSuggestions);

        document.querySelectorAll('input[name="suggest-conf"]').forEach((r) => {
            r.addEventListener('change', renderTable);
        });

        const selectAll = document.getElementById('suggest-select-all');
        if (selectAll) {
            selectAll.addEventListener('change', () => {
                document.querySelectorAll('.suggest-cb').forEach((cb) => { cb.checked = selectAll.checked; });
            });
        }

        const btnHigh = document.getElementById('btn-link-high');
        if (btnHigh) {
            btnHigh.addEventListener('click', () => {
                const pairs = allSuggestions
                    .filter((s) => s.confidence === 'high' && !skippedKeys.has(keyOf(s)))
                    .map((s) => ({ legacy_id: s.legacy_id, gedcom_id: s.xref }));
                batchLink(pairs);
            });
        }

        const btnSel = document.getElementById('btn-link-selected');
        if (btnSel) btnSel.addEventListener('click', () => batchLink(selectedPairs()));

        const btnSkip = document.getElementById('btn-skip-selected');
        if (btnSkip) {
            btnSkip.addEventListener('click', () => {
                document.querySelectorAll('.suggest-cb:checked').forEach((cb) => {
                    skippedKeys.add(cb.dataset.legacy + ':' + cb.dataset.xref);
                });
                renderSummary();
                renderTable();
            });
        }

        document.addEventListener('click', (e) => {
            const t = e.target;
            if (t && t.classList && t.classList.contains('link-row-btn')) {
                linkOne(t.dataset.legacy, t.dataset.xref);
            }
        });
    });

    // Обработчик для кнопок "Создать и связать" (пропущенные персоны)
    document.addEventListener('click', async (e) => {
        const t = e.target;
        if (t && t.classList && t.classList.contains('btn-create-missing')) {
            const xref = t.dataset.xref;
            if (!xref) return;
            
            if (!confirm('Создать персону ' + xref + ' в базе и связать?')) return;
            
            try {
                const res = await fetch(apiUrl('create_from_gedcom.php'), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': csrfToken()
                    },
                    body: JSON.stringify({ xref: xref })
                });
                const json = await res.json();
                if (!res.ok || !json.ok) throw new Error(json.error || 'HTTP ' + res.status);
                
                notifyWrap('Персона ' + xref + ' создана и связана!', 'success');
                
                // Обновляем список пропущенных
                const btnMissing = document.getElementById('btn-find-missing');
                if (btnMissing) btnMissing.click();
                
                // Обновляем основной кэш админки
                if (typeof loadData === 'function') await loadData();
                
            } catch (e) {
                notifyWrap('Ошибка создания: ' + e.message, 'error');
            }
        }
    });
})();
