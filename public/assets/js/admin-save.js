// admin-save.js — сохранение текущего состояния админки в SQLite через API.
// Модуль ES: подключается последним в $pageJsList (см. public/admin.php)
// и вешает saveDataToServer на window для inline-обработчика кнопки.
import { apiPost } from './archive-api.js';

/**
 * Собирает payload контракта save_data.php из глобального состояния админки
 * (persons / photosMetadata / documentsMetadata объявлены в admin-core.js).
 */
function buildPayload() {
    const persons = Array.isArray(window.persons) ? window.persons : [];
    const photosMetadata = window.photosMetadata || {};
    const documentsMetadata = window.documentsMetadata || {};

    // Контракт API принимает только эти три ключа (UNEXPECTED_KEYS иначе).
    const cleanPersons = persons.map((p) => ({
        id: String(p.id ?? ''),
        lastName: p.lastName ?? '',
        firstName: p.firstName ?? '',
        middleName: p.middleName ?? '',
        birthDate: p.birthDate ?? '',
        birthPlace: p.birthPlace ?? '',
        deathDate: p.deathDate ?? '',
        gender: p.gender ?? '',
        mainPhoto: p.mainPhoto ?? '',
        biography: p.biography ?? '',
        gedcomId: p.gedcomId ?? '',
    }));

    const cleanPhotos = {};
    Object.entries(photosMetadata).forEach(([file, ids]) => {
        if (Array.isArray(ids)) {
            cleanPhotos[file] = ids.map(String);
        }
    });

    const cleanDocs = {};
    Object.entries(documentsMetadata).forEach(([file, meta]) => {
        if (meta && typeof meta === 'object') {
            cleanDocs[file] = {
                title: meta.title ?? '',
                type: meta.type ?? '',
                date: meta.date ?? '',
                description: meta.description ?? '',
                people: Array.isArray(meta.people) ? meta.people.map(String) : [],
            };
        }
    });

    return {
        persons: cleanPersons,
        photosMetadata: cleanPhotos,
        documentsMetadata: cleanDocs,
    };
}

async function saveDataToServer() {
    const notify = (msg, kind) => {
        if (typeof window.showMessage === 'function') {
            window.showMessage(msg, kind);
        } else {
            console[kind === 'error' ? 'error' : 'log'](msg);
        }
    };

    try {
        const payload = buildPayload();
        if (!payload.persons.length) {
            notify('Нет данных для сохранения (список персон пуст)', 'error');
            return;
        }
        notify('Сохранение на сервер…', 'info');
        const data = await apiPost('/api/save_data.php', payload);
        notify(
            `Сохранено на сервер: персон ${data.persons}, фото ${data.photos}, документов ${data.documents}`,
            'success'
        );
    } catch (e) {
        if (e.code === 'CSRF_INVALID') {
            notify('Сессия истекла — обновите страницу и войдите заново', 'error');
        } else {
            notify('Ошибка сохранения: ' + e.message, 'error');
        }
    }
}

window.saveDataToServer = saveDataToServer;
