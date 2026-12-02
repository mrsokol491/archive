// admin-paths.js — единый резолвер путей legacy-админки (хаб-safe).
// BASE_PATH из meta[name="app-base"]: см. уроки php-gitflic-hub, prefix-safe-hub-integration.
(function () {
    const base = (document.querySelector('meta[name="app-base"]')?.content || '').replace(/\/$/, '');
    window.ArchivePaths = {
        base: base,
        photo: function (f) { return base + '/media/photos/' + encodeURIComponent(f); },
        document: function (f) { return base + '/media/documents/' + encodeURIComponent(f); },
        api: function (p) { return base + '/api/' + p; },
    };
})();
