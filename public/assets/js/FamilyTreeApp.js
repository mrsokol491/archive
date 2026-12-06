// js/FamilyTreeApp.js
// Визуализация родословного древа: старт от PRELOADED_START_ID или первой персоны.
// Клик по узлу перестраивает древо от него; карточка открывается отдельной кнопкой.

class FamilyTreeApp {
    constructor() {
        this.parser = new GEDCOMParser();
        this.renderer = new GraphRenderer('tree-container');
        this.status = document.getElementById('status');
        this.centerId = null;

        const actions = document.getElementById('tree-actions');
        this.openCardBtn = document.createElement('button');
        this.openCardBtn.id = 'openCardBtn';
        this.openCardBtn.textContent = 'Открыть карточку персоны';
        this.openCardBtn.disabled = true;
        this.openCardBtn.style.background = '#2563eb';
        this.openCardBtn.style.color = '#ffffff';
        this.openCardBtn.style.border = 'none';
        this.openCardBtn.style.borderRadius = '8px';
        this.openCardBtn.style.padding = '9px 18px';
        this.openCardBtn.style.fontWeight = '600';
        this.openCardBtn.style.cursor = 'pointer';
        if (actions) {
            actions.appendChild(this.openCardBtn);
        }
        this.openCardBtn.addEventListener('click', () => this.openCenterCard());

        this.renderer.onNodeClick = (id) => {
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
            let gedcomContent = '';

            if (window.PRELOADED_GEDCOM_CONTENT) {
                gedcomContent = window.PRELOADED_GEDCOM_CONTENT;
            } else {
                const response = await fetch('/Doc/GEDCOM/family.ged');
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: не удалось загрузить файл древа`);
                }
                gedcomContent = await response.text();
            }

            if (!gedcomContent || gedcomContent.trim() === '') {
                throw new Error('Файл GEDCOM пуст или не найден.');
            }

            this.parser.parse(gedcomContent);
            this.applyNameOverrides();

            if (this.parser.people.size === 0) {
                throw new Error('В файле GEDCOM не найдено ни одной персоны.');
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

            this.loadFamily(initialId);

        } catch (error) {
            this.setStatus('Ошибка: ' + error.message, 'error');
            console.error('Ошибка инициализации древа:', error);
        }
    }

    loadFamily(personId) {
        try {
            const familyData = this.parser.extractFamily(personId);
            this.centerId = personId;
            this.openCardBtn.disabled = false;
            this.openCardBtn.title = 'Открыть карточку персоны ' + personId.replace(/@/g, '');
            this.renderer.render(familyData, personId);
            this.setStatus('', 'success');
        } catch (error) {
            this.setStatus('Ошибка построения графа: ' + error.message, 'error');
            console.error(error);
        }
    }

    setStatus(message, type = 'info') {
        if (!this.status) return;
        this.status.textContent = message;
        this.status.style.color = type === 'error' ? '#dc2626' : '#6b7280';
        this.status.style.fontWeight = type === 'error' ? '600' : '400';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (typeof GEDCOMParser === 'undefined' || typeof GraphRenderer === 'undefined') {
        console.error('Зависимости GEDCOMParser или GraphRenderer не найдены.');
        const statusEl = document.getElementById('status');
        if (statusEl) {
            statusEl.textContent = 'Ошибка: не загружены модули парсера или рендерера.';
            statusEl.style.color = '#dc2626';
        }
        return;
    }

    const app = new FamilyTreeApp();
    app.init();

    window.familyTreeApp = app;
});
