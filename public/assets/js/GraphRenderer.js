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
        this.lastPositions = null;

        // Inline-стили контейнера: раскладка не зависит от наличия/версии tree.css
        this.container.style.position = 'relative';
        this.container.style.overflow = 'hidden';
        this.container.style.width = '100%';
        this.container.style.height = 'calc(100vh - 250px)';
        this.container.style.minHeight = '420px';
        this.container.style.background = '#f9fafb';
        this.container.style.border = '1px solid #e5e7eb';
        this.container.style.borderRadius = '12px';
        this.container.style.backgroundImage =
            'linear-gradient(#e5e7eb 1px, transparent 1px), linear-gradient(90deg, #e5e7eb 1px, transparent 1px)';
        this.container.style.backgroundSize = '40px 40px';
        this.container.style.cursor = 'grab';

        this.initSVG();
        this.initInteractions();

        // Перемер после полной загрузки страницы и при изменении окна
        window.addEventListener('load', () => this.recenter());
        window.addEventListener('resize', () => this.recenter());
    }

    recenter() {
        if (this.lastPositions) {
            this.centerGraph(this.lastPositions, 180, 70);
        }
    }

    initSVG() {
        // Очищаем контейнер
        this.container.innerHTML = '';

        // Создаем SVG элемент
        this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        this.svg.setAttribute('width', '100%');
        this.svg.setAttribute('height', '100%');
        this.svg.style.width = '100%';
        this.svg.style.height = '100%';
        this.svg.style.display = 'block';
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
        // Inline: панель видима всегда, даже без CSS-правила .zoom-controls
        controls.style.position = 'absolute';
        controls.style.right = '16px';
        controls.style.bottom = '16px';
        controls.style.display = 'flex';
        controls.style.flexDirection = 'column';
        controls.style.gap = '8px';
        controls.style.zIndex = '10';
        controls.innerHTML = `
            <button class="zoom-btn" id="zoomIn" title="Увеличить">+</button>
            <button class="zoom-btn" id="zoomReset" title="Сбросить">⟲</button>
            <button class="zoom-btn" id="zoomOut" title="Уменьшить">−</button>
        `;
        this.container.appendChild(controls);

        controls.querySelectorAll('button').forEach((btn) => {
            btn.style.width = '36px';
            btn.style.height = '36px';
            btn.style.background = '#ffffff';
            btn.style.border = '1px solid #d1d5db';
            btn.style.borderRadius = '8px';
            btn.style.cursor = 'pointer';
            btn.style.fontSize = '1.2rem';
            btn.style.color = '#374151';
            btn.style.display = 'flex';
            btn.style.alignItems = 'center';
            btn.style.justifyContent = 'center';
            btn.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.1)';
        });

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

        const positions = this.calculateLayout(familyData, nodeWidth, nodeHeight, levelHeight, siblingGap);
        this.lastPositions = positions;

        // 1. Рисуем связи (ребра)
        this.drawEdges(familyData, positions, highlightId);

        // 2. Рисуем узлы (вершины)
        this.drawNodes(familyData, positions, nodeWidth, nodeHeight, highlightId);

        // Центрируем граф сейчас и после финальной раскладки страницы
        this.centerGraph(positions, nodeWidth, nodeHeight);
        requestAnimationFrame(() => this.centerGraph(positions, nodeWidth, nodeHeight));
    }

    calculateLayout(familyData, nodeWidth, nodeHeight, levelHeight, siblingGap) {
        const positions = new Map();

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
            nodesAtLevel.sort((a, b) => (a.person.lastName || '').localeCompare(b.person.lastName || ''));

            let startX = 0;
            nodesAtLevel.forEach((node) => {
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
            let d;

            if (sourcePos.y === targetPos.y) {
                // Один уровень (супруги/сиблинги) — горизонтальная связь
                const y = sourcePos.y + sourcePos.height / 2;
                const left = sourcePos.x < targetPos.x ? sourcePos : targetPos;
                const right = sourcePos.x < targetPos.x ? targetPos : sourcePos;
                d = `M ${left.x + left.width} ${y} L ${right.x} ${y}`;
            } else {
                // Кривая Безье для плавной межпоколенной связи
                const startX = sourcePos.x + sourcePos.width / 2;
                const startY = sourcePos.y + sourcePos.height;
                const endX = targetPos.x + targetPos.width / 2;
                const endY = targetPos.y;
                const controlY = (startY + endY) / 2;
                d = `M ${startX} ${startY} C ${startX} ${controlY}, ${endX} ${controlY}, ${endX} ${endY}`;
            }

            path.setAttribute('d', d);
            path.setAttribute('class', 'tree-edge');

            const isHi = edge.source === highlightId || edge.target === highlightId;
            if (isHi) {
                path.classList.add('highlighted');
            }
            // Inline-стиль сильнее таблицы стилей: ребро видно при любом локальном CSS
            path.style.fill = 'none';
            path.style.stroke = isHi ? '#3b82f6' : '#9ca3af';
            path.style.strokeWidth = isHi ? '3px' : '2px';

            this.g.appendChild(path);
        });
    }

    drawNodes(familyData, positions, nodeWidth, nodeHeight, highlightId) {
        familyData.people.forEach((person, id) => {
            const pos = positions.get(id);
            if (!pos) return;

            const isHi = id === highlightId;
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('class', 'tree-node' + (isHi ? ' highlighted' : ''));
            g.setAttribute('transform', `translate(${pos.x}, ${pos.y})`);
            g.style.cursor = 'pointer';

            // Прямоугольник узла
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', nodeWidth);
            rect.setAttribute('height', nodeHeight);
            rect.setAttribute('rx', 8);
            // Inline-стили: карточка не может стать чёрной из-за локального CSS
            rect.style.fill = isHi ? '#f0fdf4' : '#ffffff';
            rect.style.stroke = isHi ? '#22c55e' : '#d1d5db';
            rect.style.strokeWidth = isHi ? '3px' : '2px';
            g.appendChild(rect);

            // Имя
            const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textName.setAttribute('x', nodeWidth / 2);
            textName.setAttribute('y', nodeHeight / 2 - 5);
            textName.setAttribute('text-anchor', 'middle');
            textName.setAttribute('class', 'node-name');
            textName.style.fill = '#1f2937';
            textName.style.fontSize = '14px';
            textName.style.fontWeight = '600';

            const fullName = `${person.lastName || ''} ${person.firstName || ''}`.trim() || 'Неизвестно';
            textName.textContent = fullName.length > 20 ? fullName.substring(0, 18) + '...' : fullName;
            g.appendChild(textName);

            // Даты
            const textDates = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textDates.setAttribute('x', nodeWidth / 2);
            textDates.setAttribute('y', nodeHeight / 2 + 15);
            textDates.setAttribute('text-anchor', 'middle');
            textDates.setAttribute('class', 'node-dates');
            textDates.style.fill = '#6b7280';
            textDates.style.fontSize = '12px';

            const dates = `${person.birthDate || '?'} – ${person.deathDate || 'н.в.'}`;
            textDates.textContent = dates.length > 20 ? dates.substring(0, 18) + '...' : dates;
            g.appendChild(textDates);

            // ID (мелким шрифтом)
            const textId = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textId.setAttribute('x', nodeWidth / 2);
            textId.setAttribute('y', nodeHeight - 8);
            textId.setAttribute('text-anchor', 'middle');
            textId.setAttribute('class', 'node-id');
            textId.style.fill = '#9ca3af';
            textId.style.fontSize = '10px';
            textId.textContent = id.replace(/@/g, '');
            g.appendChild(textId);

            // Клик по узлу -> переход на страницу персоны
            g.addEventListener('click', () => {
                const cleanId = id.replace(/@/g, '');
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

        // Защита от замера до финальной раскладки: fallback на размеры окна
        const containerWidth = this.container.clientWidth || (window.innerWidth - 80);
        const containerHeight = this.container.clientHeight || 480;

        const padding = 40;
        const scaleX = (containerWidth - padding * 2) / graphWidth;
        const scaleY = (containerHeight - padding * 2) / graphHeight;

        this.scale = Math.min(scaleX, scaleY, 1);
        if (this.scale < 0.2) this.scale = 0.2;

        this.panX = (containerWidth - graphWidth * this.scale) / 2 - minX * this.scale;
        this.panY = (containerHeight - graphHeight * this.scale) / 2 - minY * this.scale;

        this.updateTransform();
    }

    zoom(factor) {
        this.scale *= factor;
        this.scale = Math.max(0.1, Math.min(this.scale, 5));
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
