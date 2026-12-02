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

export async function apiPost(path, payload) {
    const meta = document.querySelector('meta[name="csrf-token"]');
    const res = await fetch(BASE_PATH + path, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...(meta ? { 'X-CSRF-TOKEN': meta.content } : {}),
        },
        body: JSON.stringify(payload),
    });
    let out = null;
    try { out = await res.json(); } catch { out = null; }
    if (!res.ok || !out || out.ok !== true) {
        const err = new Error((out && out.error) || ('HTTP ' + res.status));
        err.code = (out && out.error_code) || 'HTTP_ERROR';
        throw err;
    }
    return out.data;
}

export const csrfToken = () =>
    document.querySelector('meta[name="csrf-token"]')?.content || '';

export const mediaPhoto = (file) => BASE_PATH + '/media/photos/' + encodeURIComponent(file);
export const mediaDocument = (file) => BASE_PATH + '/media/documents/' + encodeURIComponent(file);
