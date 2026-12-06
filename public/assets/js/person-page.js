import { BASE_PATH, apiGet, mediaPhoto } from './archive-api.js';

const container = document.getElementById('personCard');
document.body.classList.add('person-page');

const rawId = (new URLSearchParams(window.location.search).get('id') || '').trim();

const esc = (s) => { const d = document.createElement('div'); d.textContent = String(s ?? ''); return d.innerHTML; };

function setState(html, kind) {
    container.className = 'person-card' + (kind ? ' ' + kind : '');
    container.innerHTML = html;
}

function fail(msg, retry) {
    setState('<p class="person-error">' + esc(msg) + '</p><button type="button" class="retry-button" id="personRetry">Повторить</button>', 'error');
    document.getElementById('personRetry').addEventListener('click', retry);
}

function treeButton(person) {
    const xref = String(person.gedcom_xref || person.gedcom_id || '').trim();
    if (xref === '') return '';
    const clean = xref.replace(/@/g, '');
    return '<div style="margin:14px 0;">' +
        '<a href="' + BASE_PATH + '/tree.php?start=' + encodeURIComponent(clean) + '"' +
        ' style="display:inline-block;background:#2563eb;color:#ffffff;border-radius:8px;padding:9px 18px;font-weight:600;text-decoration:none;">' +
        'Посмотреть древо от этой персоны</a></div>';
}

function photoBlock(photos, gedcomUrls) {
    const urls = Array.isArray(gedcomUrls) ? gedcomUrls : [];
    const localItems = photos.map((p) => (
        '<a class="gallery-item" href="' + mediaPhoto(p.filename) + '" target="_blank" rel="noopener">' +
        '<img loading="lazy" src="' + mediaPhoto(p.filename) + '" alt="' + esc(p.title || p.filename) + '"></a>'
    )).join('');
    const gedcomItems = urls.map((url) => (
        '<a class="gallery-item gedcom-photo" href="' + esc(url) + '" target="_blank" rel="noopener" title="Фото из GEDCOM (не скачано)">' +
        '<img loading="lazy" src="' + esc(url) + '" alt="GEDCOM photo"></a>'
    )).join('');
    const total = photos.length + urls.length;
    if (total === 0) return '';
    return '<section class="person-photos"><h2>Фотографии (' + total + ')</h2>' +
        '<div class="thumb-grid">' + localItems + gedcomItems + '</div></section>';
}

function docBlock(docs) {
    if (!docs.length) return '';
    const items = docs.map((d) => (
        '<li><a href="' + BASE_PATH + '/media/documents/' + encodeURIComponent(d.filename) + '" target="_blank" rel="noopener">' + esc(d.title || d.filename) + '</a></li>'
    )).join('');
    return '<section class="person-docs"><h2>Документы (' + docs.length + ')</h2><ul>' + items + '</ul></section>';
}

function render(person, photos, docs) {
    const full = [person.last_name, person.first_name, person.middle_name].filter(Boolean).join(' ');
    const years = [person.birth_date, person.death_date].filter(Boolean).join(' — ');
    setState(
        '<div class="person-head">' +
        (person.main_photo
            ? '<img class="person-main-photo" src="' + mediaPhoto(person.main_photo) + '" alt="' + esc(full) + '">'
            : ((person.gedcom_photo_urls && person.gedcom_photo_urls[0])
                ? '<img class="person-main-photo gedcom-photo" src="' + esc(person.gedcom_photo_urls[0]) + '" alt="' + esc(full) + '" title="Фото из GEDCOM">'
                : '<div class="person-main-photo mono-avatar">👤</div>')) +
        '<div><h1>' + esc(full || 'Без имени') + '</h1>' +
        (years ? '<p class="person-years">' + esc(years) + '</p>' : '') +
        (person.birth_place ? '<p class="person-place">Место рождения: ' + esc(person.birth_place) + '</p>' : '') +
        '</div></div>' +
        treeButton(person) +
        (person.biography ? '<section class="person-bio"><h2>Биография</h2><p>' + esc(person.biography) + '</p></section>' : '') +
        photoBlock(photos, person.gedcom_photo_urls) + docBlock(docs),
        ''
    );
}

async function load() {
    if (!rawId) { fail('Не указан идентификатор персоны.', load); return; }
    setState('<div class="person-loading">Загрузка…</div>', 'loading');
    try {
        const data = await apiGet('/api/person.php', { id: rawId });
        render(data.person, data.photos || [], data.documents || []);
    } catch (e) {
        fail('Не удалось загрузить карточку персоны.', load);
    }
}

load();
