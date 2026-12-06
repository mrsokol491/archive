import { BASE_PATH, apiGet, mediaPhoto } from './archive-api.js';

const grid = document.getElementById('searchResults');
const stateBox = document.getElementById('gridState');
const title = document.getElementById('resultsTitle');
const subtitle = document.getElementById('resultsSubtitle');
const form = document.getElementById('searchForm');
const input = document.getElementById('searchInput');

const esc = (s) => { const d = document.createElement('div'); d.textContent = String(s ?? ''); return d.innerHTML; };
const fullName = (p) => [p.last_name, p.first_name, p.middle_name].filter(Boolean).join(' ').trim() || 'Без имени';
let requestSeq = 0;
let debounceTimer = 0;

function setState(kind, html) {
    stateBox.hidden = !kind;
    stateBox.className = 'grid-state' + (kind ? ' ' + kind : '');
    stateBox.innerHTML = html || '';
}

function skeletons(n) {
    grid.innerHTML = '';
    for (let i = 0; i < n; i++) {
        const d = document.createElement('div');
        d.className = 'family-member-card skeleton';
        d.innerHTML = '<div class="family-photo-container"></div><div class="family-info"><div class="sk-line"></div><div class="sk-line short"></div></div>';
        grid.appendChild(d);
    }
}

function card(p, i) {
    const name = fullName(p);
    const el = document.createElement('article');
    el.className = 'family-member-card';
    el.tabIndex = 0;
    el.style.animationDelay = (Math.min(i, 8) * 60) + 'ms';
    const photo = document.createElement('div');
    photo.className = 'family-photo-container';
    if ((p.avatar||p.main_photo)) {
        const img = document.createElement('img');
        img.className = 'family-photo';
        img.loading = 'lazy';
        img.alt = name;
        img.src = mediaPhoto((p.avatar||p.main_photo));
        img.addEventListener('error', () => img.remove());
        photo.appendChild(img);
    } else {
        const mono = document.createElement('div');
        mono.className = 'mono-avatar';
        mono.textContent = '👤';
        photo.appendChild(mono);
    }
    const info = document.createElement('div');
    info.className = 'family-info';
    const h3 = document.createElement('h3');
    h3.textContent = name;
    info.appendChild(h3);
    const years = [p.birth_date, p.death_date].filter(Boolean).join(' — ');
    if (years) { const y = document.createElement('p'); y.className = 'person-years'; y.textContent = years; info.appendChild(y); }
    const stats = document.createElement('div');
    stats.className = 'family-stats';
    if (Number(p.photo_count) > 0) stats.insertAdjacentHTML('beforeend', '<span class="stat-icon photo-count">📸 ' + Number(p.photo_count) + '</span>');
    if (Number(p.document_count) > 0) stats.insertAdjacentHTML('beforeend', '<span class="stat-icon doc-count">📄 ' + Number(p.document_count) + '</span>');
    info.appendChild(stats);
    const open = () => { window.location.href = BASE_PATH + '/person.php?id=' + encodeURIComponent(p.legacy_id ?? p.id); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    el.append(photo, info);
    return el;
}

function render(list) { grid.innerHTML = ''; list.forEach((p, i) => grid.appendChild(card(p, i))); }

function animateStats(stats) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('[data-stat]').forEach((node) => {
        const target = Number(stats[node.dataset.stat] || 0);
        if (reduce) { node.textContent = String(target); return; }
        const t0 = performance.now();
        const step = (t) => {
            const k = Math.min((t - t0) / 700, 1);
            node.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
            if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    });
}

function failPanel(msg, retry) {
    grid.innerHTML = '';
    setState('error', esc(msg) + ' <button type="button" class="btn btn-danger" id="retryBtn">Повторить</button>');
    document.getElementById('retryBtn').addEventListener('click', retry);
}

async function loadRandom() {
    const seq = ++requestSeq;
    title.textContent = 'Знакомьтесь с семьей';
    subtitle.textContent = 'Случайная выборка из архива. Нажмите на карточку для подробной информации.';
    setState(null); skeletons(6);
    try {
        const data = await apiGet('/api/persons.php', { limit: 6, order: 'random' });
        if (seq !== requestSeq) return;
        render(data.persons);
        animateStats(data.stats);
        if (!data.persons.length) setState('empty', 'Архив пока пуст. Добавьте первых персон через админ-панель.');
    } catch (e) { if (seq === requestSeq) failPanel('Не удалось загрузить данные архива.', loadRandom); }
}

async function runSearch(q) {
    const seq = ++requestSeq;
    title.textContent = 'Результаты поиска';
    setState(null); skeletons(3);
    try {
        const data = await apiGet('/api/search.php', { q });
        if (seq !== requestSeq) return;
        render(data.results);
        subtitle.textContent = 'Запрос: «' + q + '» — найдено: ' + data.results.length;
        if (!data.results.length) setState('empty', 'Ничего не найдено. Попробуйте изменить запрос.');
    } catch (e) { if (seq === requestSeq) failPanel('Не удалось выполнить поиск.', () => runSearch(q)); }
}

form.addEventListener('submit', (e) => { e.preventDefault(); const q = input.value.trim(); if (q.length >= 2) runSearch(q); else loadRandom(); });
input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = input.value.trim();
    debounceTimer = setTimeout(() => { if (q.length >= 2) runSearch(q); else if (q.length === 0) loadRandom(); }, 250);
});
input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { input.value = ''; loadRandom(); } });
document.addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); } });
loadRandom();
