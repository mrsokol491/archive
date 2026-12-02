const meta = document.querySelector('meta[name="app-base"]');
export const BASE_PATH = meta ? meta.content : '';

export async function apiGet(path, params = {}) {
    const url = new URL(BASE_PATH + path, window.location.origin);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    let payload = null;
    try { payload = await res.json(); } catch { payload = null; }
    if (!res.ok || !payload || payload.ok !== true) {
        const err = new Error((payload && payload.error) || ('HTTP ' + res.status));
        err.code = (payload && payload.error_code) || 'HTTP_ERROR';
        throw err;
    }
    return payload.data;
}

export const mediaPhoto = (file) => BASE_PATH + '/media/photos/' + encodeURIComponent(file);
export const mediaDocument = (file) => BASE_PATH + '/media/documents/' + encodeURIComponent(file);
