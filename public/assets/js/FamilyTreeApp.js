// js/FamilyTreeApp.js
// Основное приложение для визуализации родословного древа.
// Клик по узлу строит древо от этой персоны; переход на карточку — кнопкой «Открыть карточку».

class FamilyTreeApp {
    constructor() {
        this.parser = new GEDCOMParser();
        this.renderer = new GraphRenderer('tree-container');
        this.input = document.getElementById('personId');
        this.loadBtn = document.getElementById('loadBtn');
        this.status = document.getElementById('status');
        this.centerId = null;

        // Кнопка перехода на карточку текущей (центральной) персоны
        this.openCardBtn = document.createElement('button');
        this.openCardBtn.id = 'openCardBtn';
        this.openCardBtn.textContent = '📄 Открыть карточку персоны';
        this.openCardBtn.disabled = true;
        this.openCardBtn.style.background = '#2563eb';
        this.openCardBtn.style.color = '#ffffff';
        this.openCardBtn.style.border = 'none';
        this.openCardBtn.style.borderRadius = '8px';
        this.openCardBtn.style.padding = '9px 18px';
        this.openCardBtn.style.fontWeight = '600';
        this.openCardBtn.style.cursor = 'pointer';
        this.openCardBtn.style.marginLeft = '10px';
        if (this.loadBtn && this.loadBtn.parentNode) {
            this.loadBtn.parentNode.insertBefore(this.openCardBtn, this.loadBtn.nextSibling);
        }
        this.openCardBtn.addEventListener('click', () => this.openCenterCard());

        // Клик по узлу: перестраиваем древо от выбранной персоны
        this.renderer.onNodeClick = (id) => {
            if (this.input) {
                this.input.value = id.replace(/@/g, '');
            }
            this.loadFamily(id);
        };
    }

    openCenterCard() {
        if (!this.centerId) return;
        const cleanId = this.centerId.replace(/@/g, '');
        const base = (document.querySelector('meta[name="app-base"]')?.content || '').replace(/\/$/, '');
        window.location.href = `${base}/person.php?id=${encodeURIComponent(cleanId)}`;
    }

    // Подмена девичьих фамилий на текущие из БД (для связанных персон)
    applyNameOverrides() {
        const overrides = window.PRELOADED_NAME_OVERRIDES || {};
        Object.keys(overrides).forEach((xref) => {
            const person = this.parser.people.get(xref);
            const ov = overrides[xref];
            if (!person || !ov) return;
            if (ov.lastName) person.surname = ov.lastName;
            const given = [ov.firstName, ov.middleName].filter(Boolean).join(' ');
            if (given !== '') person.givenName = given;
            person.name = [ov.lastName, ov.firstName, ov.middleName].filter(Boolean).join(' ') || person.name;
        });
    }

    async init() {
        try {
            this.setStatus('Инициализация древа...');

            let gedcomContent = '';

            if (window.PRELOADED_GEDCOM_CONTENT) {
                gedcomContent = window.PRELOADED_GEDCOM_CONTENT;
            } else {
                const response = await fetch('/Doc/GEDCOM/family.ged');
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: Не удалось загрузить файл древа`);
                }
                gedcomContent = await response.text();
            }

            if (!gedcomContent || gedcomContent.trim() === '') {
                throw new Error('Файл GEDCOM пуст или не найден. Проверьте папку /Doc/GEDCOM/');
            }

            this.setStatus('Парсинг данных GEDCOM...');
            this.parser.parse(gedcomContent);
            this.applyNameOverrides();

            if (this.parser.people.size === 0) {
                throw new Error('В файле GEDCOM не найдено ни одной персоны');
            }

            let initialId = window.PRELOADED_START_ID || null;

            if (initialId) {
                if (!initialId.startsWith('@')) initialId = `@${initialId}@`;
                else if (!initialId.endsWith('@')) initialId = `${initialId.slice(0, -1)}@`;

                if (!this.parser.people.has(initialId)) {
                    console.warn(`Персона ${initialId} не найдена в древе, используем первую доступную.`);
                    initialId = this.parser.people.keys().next().value;
                }
            } else {
                initialId = this.parser.people.keys().next().value;
            }

            if (this.input) {
                this.input.value = initialId.replace(/@/g, '');
            }

            this.setStatus('Готово к работе');
            this.loadFamily(initialId);

            if (this.loadBtn) {
                this.loadBtn.addEventListener('click', () => this.onLoadClick());
            }
            if (this.input) {
                this.input.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') this.onLoadClick();
                });
            }

        } catch (error) {
            this.setStatus('Ошибка: ' + error.message, 'error');
            console.error('Ошибка инициализации древа:', error);
        }
    }

    onLoadClick() {
        if (!this.input) return;

        let id = this.input.value.trim();
        if (!id) {
            this.setStatus('Введите ID персоны', 'error');
            return;
        }

        if (!id.startsWith('@')) id = `@${id}@`;
        else if (!id.endsWith('@')) id = `${id.slice(0, -1)}@`;

        if (!this.parser.people.has(id)) {
            this.setStatus(`Персона с ID ${id} не найдена в древе`, 'error');
            return;
        }

        this.loadFamily(id);
    }

    loadFamily(personId) {
        try {
            const familyData = this.parser.extractFamily(personId);
            this.centerId = personId;
            this.openCardBtn.disabled = false;
            this.openCardBtn.title = 'Открыть карточку персоны ' + personId.replace(/@/g, '');
            this.renderer.render(familyData, personId);
            this.setStatus(`Отображено древо для: ${personId}. Клик по узлу перестроит древо от него.`, 'success');
        } catch (error) {
            this.setStatus('Ошибка построения графа: ' + error.message, 'error');
            console.error(error);
        }
    }

    setStatus(message, type = 'info') {
        if (!this.status) return;
        this.status.textContent = message;
        this.status.className = 'status-message';
        this.status.style.marginLeft = 'auto';
        this.status.style.fontSize = '0.875rem';
        this.status.style.color = type === 'error' ? '#dc2626' : (type === 'success' ? '#16a34a' : '#6b7280');
        this.status.style.fontWeight = type === 'info' ? '400' : '600';
    }
}

// Инициализация приложения при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
    // Проверяем, загружены ли зависимости
    if (typeof GEDCOMParser === 'undefined' || typeof GraphRenderer === 'undefined') {
        console.error('Зависимости GEDCOMParser или GraphRenderer не найдены. Проверьте порядок подключения скриптов.');
        const statusEl = document.getElementById('status');
        if (statusEl) {
            statusEl.textContent = 'Ошибка: не загружены модули парсера или рендерера.';
            statusEl.style.color = '#dc2626';
        }
        return;
    }

    const app = new FamilyTreeApp();
    app.init();

    // Делаем экземпляр доступным глобально для отладки
    window.familyTreeApp = app;
});
