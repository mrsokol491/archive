// js/FamilyTreeApp.js
// Основное приложение для визуализации родословного древа.
// Оптимизировано для работы с данными, предварительно загруженными через PHP.

class FamilyTreeApp {
    constructor() {
        this.parser = new GEDCOMParser();
        this.renderer = new GraphRenderer('tree-container');
        this.input = document.getElementById('personId');
        this.loadBtn = document.getElementById('loadBtn');
        this.status = document.getElementById('status');
    }

    async init() {
        try {
            this.setStatus('Инициализация древа...');
            
            let gedcomContent = '';

            // 🚀 PHP ОПТИМИЗАЦИЯ: Используем данные, переданные от PHP, если они есть
            if (window.PRELOADED_GEDCOM_CONTENT) {
                console.log('Используем GEDCOM-данные, переданные от PHP (без fetch)');
                gedcomContent = window.PRELOADED_GEDCOM_CONTENT;
            } else {
                // Fallback: загрузка через fetch, если страница открыта без PHP-обертки
                console.log('PHP-данные не найдены, загружаем GEDCOM через fetch...');
                const response = await fetch('/Doc/GEDCOM/family.ged'); // Обновленный абсолютный путь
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

            if (this.parser.people.size === 0) {
                throw new Error('В файле GEDCOM не найдено ни одной персоны');
            }

            // Определяем начальную персону для отображения
            let initialId = window.PRELOADED_START_ID || null;

            if (initialId) {
                // Нормализуем ID (добавляем @, если их нет)
                if (!initialId.startsWith('@')) initialId = `@${initialId}@`;
                else if (!initialId.endsWith('@')) initialId = `${initialId.slice(0, -1)}@`;
                
                if (!this.parser.people.has(initialId)) {
                    console.warn(`Персона ${initialId} не найдена в древе, используем первую доступную.`);
                    initialId = this.parser.people.keys().next().value;
                }
            } else {
                initialId = this.parser.people.keys().next().value;
            }

            // Устанавливаем значение в поле ввода (без символов @)
            if (this.input) {
                this.input.value = initialId.replace(/@/g, '');
            }

            this.setStatus('Готово к работе');
            this.loadFamily(initialId);

            // Привязка событий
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

        // Нормализуем ID
        if (!id.startsWith('@')) id = `@${id}@`;
        else if (!id.endsWith('@')) id = `${id.slice(0, -1)}@`;

        if (!this.parser.people.has(id)) {
            this.setStatus(`Персона с ID ${id} не найдена в древе`, 'error');
            return;
        }

        this.setStatus('Построение графа...');
        this.loadFamily(id);
    }

    loadFamily(personId) {
        try {
            const familyData = this.parser.extractFamily(personId);
            this.renderer.render(familyData, personId);
            this.setStatus(`Отображено древо для: ${personId}`, 'success');
        } catch (error) {
            this.setStatus('Ошибка построения графа: ' + error.message, 'error');
            console.error(error);
        }
    }

    setStatus(message, type = 'info') {
        if (!this.status) return;
        this.status.textContent = message;
        this.status.className = 'status-message';
        if (type === 'error') this.status.classList.add('error');
        if (type === 'success') this.status.classList.add('success');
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
            statusEl.classList.add('error');
        }
        return;
    }

    const app = new FamilyTreeApp();
    app.init();
    
    // Делаем экземпляр доступным глобально для отладки
    window.familyTreeApp = app;
});