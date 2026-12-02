import { BASE_PATH, apiGet } from './archive-api.js';

const meta = document.getElementById('docMeta');
const viewer = document.getElementById('docViewer');
const people = document.getElementById('docPeople');
const file = new URLSearchParams(window.location.search).get('file') || '';

async function load() {
    if (!file) { viewer.innerHTML = '<p class="error-state">Файл не указан.</p>'; return; }
    viewer.innerHTML = '<p class="loading-state">Загрузка…</p>';
    try {
        const data = await apiGet('/api/documents.php', { file });
        const d = data.document;
        meta.textContent = [d.title, d.type, d.date].filter(Boolean).join(' · ') || d.filename;
        viewer.innerHTML = '';
        if (d.filename.toLowerCase().endsWith('.pdf')) {
            const f = document.createElement('iframe');
            f.src = BASE_PATH + '/media/documents/' + encodeURIComponent(d.filename);
            f.title = d.title || d.filename;
            viewer.appendChild(f);
        } else {
            const img = document.createElement('img');
            img.src = BASE_PATH + '/media/documents/' + encodeURIComponent(d.filename);
            img.alt = d.title || d.filename;
            viewer.appendChild(img);
        }
        people.innerHTML = '';
        (data.persons || []).forEach((p) => {
            const a = document.createElement('a');
            a.className = 'person-chip';
            a.href = BASE_PATH + '/person.php?id=' + encodeURIComponent(p.legacy_id ?? p.id);
            a.textContent = [p.last_name, p.first_name].filter(Boolean).join(' ') || 'Без имени';
            people.appendChild(a);
        });
    } catch (e) {
        viewer.innerHTML = '<p class="error-state">Документ не найден или недоступен.</p>';
    }
}
load();
