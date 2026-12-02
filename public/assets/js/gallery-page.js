import { apiGet, mediaPhoto } from './archive-api.js';

const grid = document.getElementById('galleryGrid');
const countEl = document.getElementById('galleryCount');

async function load() {
    grid.innerHTML = '<p class="loading-state">Загрузка галереи…</p>';
    try {
        const data = await apiGet('/api/photos.php', { limit: 300 });
        countEl.textContent = 'Всего фотографий: ' + data.total;
        if (!data.photos.length) { grid.innerHTML = '<p class="error-state">Фотографий пока нет.</p>'; return; }
        grid.innerHTML = '';
        data.photos.forEach((p) => {
            const a = document.createElement('a');
            a.className = 'gallery-item';
            a.href = mediaPhoto(p.filename);
            a.target = '_blank';
            a.rel = 'noopener';
            const img = document.createElement('img');
            img.loading = 'lazy';
            img.src = mediaPhoto(p.filename);
            img.alt = p.title || p.filename;
            a.appendChild(img);
            grid.appendChild(a);
        });
    } catch (e) {
        grid.innerHTML = '<p class="error-state">Не удалось загрузить галерею.</p>';
    }
}
load();
