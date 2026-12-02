// js/GraphRenderer.js
// Отвечает за визуализацию графа связей (SVG) в контейнере древа.
// Оптимизирован для работы с данными, переданными из FamilyTreeApp.

class GraphRenderer {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            console.error(`Контейнер с ID '${containerId}' не найден`);
            return;
        }

        this.svg = null;
        this.g = null; // Группа для трансформаций (зум/пан)
        this.scale = 1;
        this.panX = 0;
        this.panY = 0;
        this.isDragging = false;
        this.startX = 0;
        this.startY = 0;

        this.initSVG();
        this.initInteractions();
    }

    initSVG() {
        // Очищаем контейнер
        this.container.innerHTML = '';

        // Создаем SVG элемент
        this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        this.svg.setAttribute('width', '100%');
        this.svg.setAttribute('height', '100%');
        this.svg.style.cursor = 'grab';

        // Создаем группу для применения трансформаций
        this.g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        this.svg.appendChild(this.g);

        this.container.appendChild(this.svg);

        // Добавляем кнопки зума
        this.addZoomControls();
    }

    addZoomControls() {
        const controls = document.createElement('div');
        controls.className = 'zoom-controls';
        controls.innerHTML = `
            <button class="zoom-btn" id="zoomIn" title="Увеличить">+</button>
            <button class="zoom-btn" id="zoomReset" title="Сбросить">⟲</button>
            <button class="zoom-btn" id="zoomOut" title="Уменьшить">−</button>
        `;
        this.container.appendChild(controls);

        document.getElementById('zoomIn').addEventListener('click', () => this.zoom(1.2));
        document.getElementById('zoomOut').addEventListener('click', () => this.zoom(0.8));
        document.getElementById('zoomReset').addEventListener('click', () => this.resetZoom());
    }

    render(familyData, highlightId) {
        if (!this.g) return;

        // Очищаем предыдущий граф
        this.g.innerHTML = '';
        this.resetZoom();

        const nodeWidth = 180;
        const nodeHeight = 70;
        const levelHeight = 120;
        const siblingGap = 40;

        // Простой алгоритм раскладки дерева (упрощенный Reingold-Tilford или послойный)
        // Для полноценного дерева лучше использовать библиотеку типа d3-hierarchy, 
        // но здесь реализуем базовую послойную отрисовку для автономности.
        
        const positions = this.calculateLayout(familyData, nodeWidth, nodeHeight, levelHeight, siblingGap);

        // 1. Рисуем связи (ребра)
        this.drawEdges(familyData, positions, highlightId);

        // 2. Рисуем узлы (вершины)
        this.drawNodes(familyData, positions, nodeWidth, nodeHeight, highlightId);

        // Центрируем граф
        this.centerGraph(positions, nodeWidth, nodeHeight);
    }

    calculateLayout(familyData, nodeWidth, nodeHeight, levelHeight, siblingGap) {
        const positions = new Map();
        let currentX = 0;

        // Группируем по поколениям (уровням)
        const levels = new Map();
        familyData.people.forEach((person, id) => {
            const level = person.level || 0;
            if (!levels.has(level)) levels.set(level, []);
            levels.get(level).push({ id, person });
        });

        // Сортируем уровни и распределяем X
        const sortedLevels = Array.from(levels.keys()).sort((a, b) => a - b);
        
        sortedLevels.forEach(level => {
            const nodesAtLevel = levels.get(level);
            // Простая эвристика: сортируем по ID или имени для стабильности
            nodesAtLevel.sort((a, b) => (a.person.lastName || '').localeCompare(b.person.lastName || ''));
            
            let startX = 0;
            nodesAtLevel.forEach((node, index) => {
                positions.set(node.id, {
                    x: startX,
                    y: level * levelHeight,
                    width: nodeWidth,
                    height: nodeHeight
                });
                startX += nodeWidth + siblingGap;
            });
        });

        return positions;
    }

    drawEdges(familyData, positions, highlightId) {
        familyData.edges.forEach(edge => {
            const sourcePos = positions.get(edge.source);
            const targetPos = positions.get(edge.target);

            if (!sourcePos || !targetPos) return;

            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            
            // Кривая Безье для плавной связи
            const startX = sourcePos.x + sourcePos.width / 2;
            const startY = sourcePos.y + sourcePos.height;
            const endX = targetPos.x + targetPos.width / 2;
            const endY = targetPos.y;
            const controlY = (startY + endY) / 2;

            const d = `M ${startX} ${startY} C ${startX} ${controlY}, ${endX} ${controlY}, ${endX} ${endY}`;
            
            path.setAttribute('d', d);
            path.setAttribute('class', 'tree-edge');
            
            // Подсветка связей, если один из узлов выделен
            if (edge.source === highlightId || edge.target === highlightId) {
                path.classList.add('highlighted');
            }

            this.g.appendChild(path);
        });
    }

    drawNodes(familyData, positions, nodeWidth, nodeHeight, highlightId) {
        familyData.people.forEach((person, id) => {
            const pos = positions.get(id);
            if (!pos) return;

            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('class', 'tree-node');
            if (id === highlightId) {
                g.classList.add('highlighted');
            }
            g.setAttribute('transform', `translate(${pos.x}, ${pos.y})`);
            g.style.cursor = 'pointer';

            // Прямоугольник узла
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', nodeWidth);
            rect.setAttribute('height', nodeHeight);
            rect.setAttribute('rx', 8);
            g.appendChild(rect);

            // Имя
            const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textName.setAttribute('x', nodeWidth / 2);
            textName.setAttribute('y', nodeHeight / 2 - 5);
            textName.setAttribute('text-anchor', 'middle');
            textName.setAttribute('class', 'node-name');
            
            const fullName = `${person.lastName || ''} ${person.firstName || ''}`.trim() || 'Неизвестно';
            // Обрезаем длинное имя
            textName.textContent = fullName.length > 20 ? fullName.substring(0, 18) + '...' : fullName;
            g.appendChild(textName);

            // Даты
            const textDates = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textDates.setAttribute('x', nodeWidth / 2);
            textDates.setAttribute('y', nodeHeight / 2 + 15);
            textDates.setAttribute('text-anchor', 'middle');
            textDates.setAttribute('class', 'node-dates');
            
            const dates = `${person.birthDate || '?'} – ${person.deathDate || 'н.в.'}`;
            textDates.textContent = dates.length > 20 ? dates.substring(0, 18) + '...' : dates;
            g.appendChild(textDates);

            // ID (мелким шрифтом)
            const textId = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textId.setAttribute('x', nodeWidth / 2);
            textId.setAttribute('y', nodeHeight - 8);
            textId.setAttribute('text-anchor', 'middle');
            textId.setAttribute('class', 'node-id');
            textId.textContent = id.replace(/@/g, '');
            g.appendChild(textId);

            // Клик по узлу -> переход на страницу персоны
            g.addEventListener('click', () => {
                // Извлекаем чистый ID для URL (убираем @)
                const cleanId = id.replace(/@/g, '');
                // Перенаправляем на person.php (prefix-safe: BASE_PATH из meta[app-base])
                const base = (document.querySelector('meta[name="app-base"]')?.content || '').replace(/\/$/, '');
                window.location.href = `${base}/person.php?id=${encodeURIComponent(cleanId)}`;
            });

            this.g.appendChild(g);
        });
    }

    centerGraph(positions, nodeWidth, nodeHeight) {
        if (positions.size === 0) return;

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;

        positions.forEach(pos => {
            if (pos.x < minX) minX = pos.x;
            if (pos.x + nodeWidth > maxX) maxX = pos.x + nodeWidth;
            if (pos.y < minY) minY = pos.y;
            if (pos.y + nodeHeight > maxY) maxY = pos.y + nodeHeight;
        });

        const graphWidth = maxX - minX;
        const graphHeight = maxY - minY;

        const containerWidth = this.container.clientWidth;
        const containerHeight = this.container.clientHeight;

        // Вычисляем масштаб, чтобы граф поместился с отступами
        const padding = 40;
        const scaleX = (containerWidth - padding * 2) / graphWidth;
        const scaleY = (containerHeight - padding * 2) / graphHeight;
        
        this.scale = Math.min(scaleX, scaleY, 1); // Не увеличиваем больше 1x при инициализации
        if (this.scale < 0.2) this.scale = 0.2; // Минимальный масштаб

        // Центрируем
        this.panX = (containerWidth - graphWidth * this.scale) / 2 - minX * this.scale;
        this.panY = (containerHeight - graphHeight * this.scale) / 2 - minY * this.scale;

        this.updateTransform();
    }

    zoom(factor) {
        this.scale *= factor;
        this.scale = Math.max(0.1, Math.min(this.scale, 5)); // Ограничения зума
        this.updateTransform();
    }

    resetZoom() {
        this.scale = 1;
        this.panX = 0;
        this.panY = 0;
        this.updateTransform();
    }

    updateTransform() {
        if (this.g) {
            this.g.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.scale})`);
        }
    }

    initInteractions() {
        // Pan (перетаскивание)
        this.svg.addEventListener('mousedown', (e) => {
            if (e.target.tagName === 'svg' || e.target.tagName === 'g') {
                this.isDragging = true;
                this.startX = e.clientX - this.panX;
                this.startY = e.clientY - this.panY;
                this.svg.style.cursor = 'grabbing';
                e.preventDefault();
            }
        });

        window.addEventListener('mousemove', (e) => {
            if (this.isDragging) {
                this.panX = e.clientX - this.startX;
                this.panY = e.clientY - this.startY;
                this.updateTransform();
            }
        });

        window.addEventListener('mouseup', () => {
            this.isDragging = false;
            if (this.svg) this.svg.style.cursor = 'grab';
        });

        // Zoom колесиком мыши
        this.svg.addEventListener('wheel', (e) => {
            e.preventDefault();
            const factor = e.deltaY > 0 ? 0.9 : 1.1;
            this.zoom(factor);
        }, { passive: false });
    }
}