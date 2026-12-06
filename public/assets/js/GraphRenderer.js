// js/GraphRenderer.js
// Визуализация графа связей (SVG) в каноничном генеалогическом виде:
// линия супружества между супругами; от её середины ствол вниз до шины детей;
// от шины вертикали к каждому ребёнку. Одинокий родитель — колено.
// Pan (мышь/тач), pinch-zum, зум колесом к курсору. Клик по узлу -> onNodeClick(id).

class GraphRenderer {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            console.error(`Контейнер с ID '${containerId}' не найден`);
            return;
        }

        this.svg = null;
        this.g = null;
        this.scale = 1;
        this.panX = 0;
        this.panY = 0;
        this.lastPositions = null;
        this.pointers = new Map();
        this.pinchDist = 0;
        this.movedDist = 0;
        this.suppressClickUntil = 0;
        this.onNodeClick = null;
        this.nodeWidth = 240;
        this.nodeHeight = 80;

        this.container.style.position = 'relative';
        this.container.style.overflow = 'hidden';
        this.container.style.width = '100%';
        this.container.style.flex = '1 1 auto';
        this.container.style.height = 'auto';
        this.container.style.minHeight = '420px';
        this.container.style.background = '#f9fafb';
        this.container.style.border = '1px solid #e5e7eb';
        this.container.style.borderRadius = '12px';
        this.container.style.backgroundImage =
            'linear-gradient(#e5e7eb 1px, transparent 1px), linear-gradient(90deg, #e5e7eb 1px, transparent 1px)';
        this.container.style.backgroundSize = '40px 40px';
        this.container.style.cursor = 'grab';
        this.container.style.touchAction = 'none';

        this.initSVG();
        this.initInteractions();

        window.addEventListener('load', () => this.recenter());
        window.addEventListener('resize', () => this.recenter());
        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(() => this.recenter());
            this.resizeObserver.observe(this.container);
        }
    }

    recenter() {
        if (this.lastPositions) {
            this.centerGraph(this.lastPositions, this.nodeWidth || 240, this.nodeHeight || 80);
        }
    }

    initSVG() {
        this.container.innerHTML = '';

        this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        this.svg.setAttribute('width', '100%');
        this.svg.setAttribute('height', '100%');
        this.svg.style.width = '100%';
        this.svg.style.height = '100%';
        this.svg.style.display = 'block';
        this.svg.style.cursor = 'grab';
        this.svg.style.touchAction = 'none';

        this.g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        this.svg.appendChild(this.g);
        this.container.appendChild(this.svg);

        this.addZoomControls();
    }

    addZoomControls() {
        const controls = document.createElement('div');
        controls.className = 'zoom-controls';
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

        this.g.innerHTML = '';
        this.resetZoom();

        const nodeWidth = this.nodeWidth || 240;
        const nodeHeight = this.nodeHeight || 80;
        const levelHeight = 150;
        const siblingGap = 44;

        const positions = this.calculateLayout(familyData, nodeWidth, nodeHeight, levelHeight, siblingGap);
        this.lastPositions = positions;

        this.drawEdges(familyData, positions, highlightId);
        this.drawNodes(familyData, positions, nodeWidth, nodeHeight, highlightId);

        this.centerGraph(positions, nodeWidth, nodeHeight);
        requestAnimationFrame(() => this.centerGraph(positions, nodeWidth, nodeHeight));
    }

    calculateLayout(familyData, nodeWidth, nodeHeight, levelHeight, siblingGap) {
        const positions = new Map();

        const levels = new Map();
        familyData.people.forEach((person, id) => {
            const level = person.level || 0;
            if (!levels.has(level)) levels.set(level, []);
            levels.get(level).push({ id, person });
        });

        // Пары одного уровня = супруги: карта смежности для расстановки рядом
        const spouseMap = new Map();
        (familyData.edges || []).forEach((e) => {
            const la = (familyData.people.get(e.source) || {}).level || 0;
            const lb = (familyData.people.get(e.target) || {}).level || 0;
            if (la !== lb) return;
            if (!spouseMap.has(e.source)) spouseMap.set(e.source, []);
            if (!spouseMap.has(e.target)) spouseMap.set(e.target, []);
            spouseMap.get(e.source).push(e.target);
            spouseMap.get(e.target).push(e.source);
        });

        const sortedLevels = Array.from(levels.keys()).sort((a, b) => a - b);

        sortedLevels.forEach((level) => {
            const nodesAtLevel = levels.get(level);
            nodesAtLevel.sort((a, b) => (a.person.lastName || '').localeCompare(b.person.lastName || '', 'ru'));

            const placed = new Set();
            const ordered = [];
            nodesAtLevel.forEach((node) => {
                if (placed.has(node.id)) return;
                placed.add(node.id);
                ordered.push(node);
                (spouseMap.get(node.id) || []).forEach((pid) => {
                    if (placed.has(pid)) return;
                    const partner = nodesAtLevel.find((x) => x.id === pid);
                    if (partner) {
                        placed.add(pid);
                        ordered.push(partner);
                    }
                });
            });

            let startX = 0;
            ordered.forEach((node) => {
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

    addPath(d, highlighted, kind) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        path.setAttribute('class', 'tree-edge' + (highlighted ? ' highlighted' : ''));
        path.style.fill = 'none';
        if (kind === 'marriage') {
            path.style.stroke = highlighted ? '#2563eb' : '#64748b';
            path.style.strokeWidth = highlighted ? '2px' : '1.5px';
        } else {
            path.style.stroke = highlighted ? '#3b82f6' : '#94a3b8';
            path.style.strokeWidth = highlighted ? '2.5px' : '1.5px';
        }
        path.style.strokeLinejoin = 'round';
        this.g.appendChild(path);
    }

    addCircle(x, y, highlighted) {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', x);
        c.setAttribute('cy', y);
        c.setAttribute('r', 3.5);
        c.style.fill = highlighted ? '#2563eb' : '#64748b';
        this.g.appendChild(c);
    }
    drawEdges(familyData, positions, highlightId) {
        const centerX = (id) => {
            const p = positions.get(id);
            return p ? p.x + p.width / 2 : 0;
        };

        const marriageEdges = [];
        const crossEdges = [];
        (familyData.edges || []).forEach((e) => {
            const s = positions.get(e.source);
            const t = positions.get(e.target);
            if (!s || !t) return;
            if (s.y === t.y) marriageEdges.push(e);
            else crossEdges.push(e);
        });

        // Разводим шины детей разных семей по вертикали внутри одного зазора,
        // чтобы линии двух семей не сливались в одну
        const gapUsage = new Map();
        marriageEdges.forEach((m) => {
            const s = positions.get(m.source);
            const k = gapUsage.get(s.y) || 0;
            gapUsage.set(s.y, k + 1);
            m._busK = k;
        });

        const consumed = new Set();

        marriageEdges.forEach((m) => {
            const s = positions.get(m.source);
            const t = positions.get(m.target);
            const left = s.x < t.x ? s : t;
            const right = s.x < t.x ? t : s;
            const lineY = s.y + s.height / 2;
            const hiCouple = m.source === highlightId || m.target === highlightId;

            // Линия супружества: двойная
            this.addPath(`M ${left.x + left.width} ${lineY - 2} L ${right.x} ${lineY - 2}`, hiCouple, 'marriage');
            this.addPath(`M ${left.x + left.width} ${lineY + 2} L ${right.x} ${lineY + 2}`, hiCouple, 'marriage');

            const childIds = [];
            crossEdges.forEach((e) => {
                if (consumed.has(e)) return;
                const parentPos = positions.get(e.source);
                const childPos = positions.get(e.target);
                if (!parentPos || !childPos || parentPos.y >= childPos.y) return;
                if (e.source !== m.source && e.source !== m.target) return;
                consumed.add(e);
                if (!childIds.includes(e.target)) childIds.push(e.target);
            });
            if (childIds.length === 0) return;

            const midX = (centerX(m.source) + centerX(m.target)) / 2;
            const parentBottom = s.y + s.height;
            const childTop = positions.get(childIds[0]).y;
            const gap = childTop - parentBottom;
            const busY = parentBottom + gap * Math.min(0.35 + 0.3 * (m._busK || 0), 0.8);

            const xs = childIds.map((c) => centerX(c));
            xs.push(midX);
            const minX = Math.min.apply(null, xs);
            const maxX = Math.max.apply(null, xs);

            const hi = hiCouple || childIds.indexOf(highlightId) !== -1;

            // Узел супружества, ствол от него до шины детей, шина, спуски к детям
            this.addCircle(midX, lineY, hi);
            this.addPath(`M ${midX} ${lineY} L ${midX} ${busY}`, hi, 'trunk');
            this.addPath(`M ${minX} ${busY} L ${maxX} ${busY}`, hi, 'bus');
            childIds.forEach((c) => {
                this.addPath(`M ${centerX(c)} ${busY} L ${centerX(c)} ${positions.get(c).y}`, hi, 'drop');
            });
        });

        // Оставшиеся связи (одинокий родитель): колено
        crossEdges.forEach((e) => {
            if (consumed.has(e)) return;
            const a = positions.get(e.source);
            const b = positions.get(e.target);
            const down = a.y < b.y;
            const parentPos = down ? a : b;
            const childPos = down ? b : a;
            const px = centerX(down ? e.source : e.target);
            const py = parentPos.y + parentPos.height;
            const cx = centerX(down ? e.target : e.source);
            const cy = childPos.y;
            const midY = py + (cy - py) / 2;
            this.addPath(
                `M ${px} ${py} L ${px} ${midY} L ${cx} ${midY} L ${cx} ${cy}`,
                e.source === highlightId || e.target === highlightId,
                'trunk'
            );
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

            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', nodeWidth);
            rect.setAttribute('height', nodeHeight);
            rect.setAttribute('rx', 8);
            rect.style.fill = isHi ? '#f0fdf4' : '#ffffff';
            rect.style.stroke = isHi ? '#22c55e' : '#d1d5db';
            rect.style.strokeWidth = isHi ? '3px' : '2px';
            g.appendChild(rect);

            const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textName.setAttribute('x', nodeWidth / 2);
            textName.setAttribute('y', nodeHeight / 2 - 5);
            textName.setAttribute('text-anchor', 'middle');
            textName.setAttribute('class', 'node-name');
            textName.style.fill = '#1f2937';
            textName.style.fontSize = '15px';
            textName.style.fontWeight = '600';
            const fullName = `${person.lastName || ''} ${person.firstName || ''}`.trim() || 'Неизвестно';
            textName.textContent = fullName.length > 22 ? fullName.substring(0, 20) + '…' : fullName;
            g.appendChild(textName);

            const textDates = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textDates.setAttribute('x', nodeWidth / 2);
            textDates.setAttribute('y', nodeHeight / 2 + 15);
            textDates.setAttribute('text-anchor', 'middle');
            textDates.setAttribute('class', 'node-dates');
            textDates.style.fill = '#6b7280';
            textDates.style.fontSize = '12px';
            const dates = `${person.birthDate || '?'} – ${person.deathDate || 'н.в.'}`;
            textDates.textContent = dates.length > 22 ? dates.substring(0, 20) + '…' : dates;
            g.appendChild(textDates);

            const textId = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            textId.setAttribute('x', nodeWidth / 2);
            textId.setAttribute('y', nodeHeight - 8);
            textId.setAttribute('text-anchor', 'middle');
            textId.setAttribute('class', 'node-id');
            textId.style.fill = '#9ca3af';
            textId.style.fontSize = '10px';
            textId.textContent = id.replace(/@/g, '');
            g.appendChild(textId);

            g.addEventListener('click', () => {
                if (performance.now() < this.suppressClickUntil) return;
                if (typeof this.onNodeClick === 'function') {
                    this.onNodeClick(id);
                }
            });

            this.g.appendChild(g);
        });
    }

    centerGraph(positions, nodeWidth, nodeHeight) {
        if (positions.size === 0) return;

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;

        positions.forEach((pos) => {
            if (pos.x < minX) minX = pos.x;
            if (pos.x + nodeWidth > maxX) maxX = pos.x + nodeWidth;
            if (pos.y < minY) minY = pos.y;
            if (pos.y + nodeHeight > maxY) maxY = pos.y + nodeHeight;
        });

        const graphWidth = maxX - minX;
        const graphHeight = maxY - minY;

        const containerWidth = this.container.clientWidth || (window.innerWidth - 80);
        const containerHeight = this.container.clientHeight || 480;

        const padding = 16;
        const scaleX = (containerWidth - padding * 2) / graphWidth;
        const scaleY = (containerHeight - padding * 2) / graphHeight;

        // Растягиваем древо на всё доступное пространство
        this.scale = Math.min(scaleX, scaleY, 3.5);
        if (this.scale < 0.2) this.scale = 0.2;

        this.panX = (containerWidth - graphWidth * this.scale) / 2 - minX * this.scale;
        this.panY = (containerHeight - graphHeight * this.scale) / 2 - minY * this.scale;

        this.updateTransform();
    }

    zoomAt(factor, cx, cy) {
        const next = Math.max(0.1, Math.min(this.scale * factor, 5));
        const real = next / this.scale;
        this.panX = cx - (cx - this.panX) * real;
        this.panY = cy - (cy - this.panY) * real;
        this.scale = next;
        this.updateTransform();
    }

    zoom(factor) {
        const cw = this.container.clientWidth || 800;
        const ch = this.container.clientHeight || 480;
        this.zoomAt(factor, cw / 2, ch / 2);
    }

    resetZoom() {
        if (this.lastPositions) {
            this.centerGraph(this.lastPositions, this.nodeWidth || 240, this.nodeHeight || 80);
        } else {
            this.scale = 1;
            this.panX = 0;
            this.panY = 0;
            this.updateTransform();
        }
    }

    updateTransform() {
        if (this.g) {
            this.g.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.scale})`);
        }
    }

    initInteractions() {
        const localPoint = (e) => {
            const r = this.container.getBoundingClientRect();
            return { x: e.clientX - r.left, y: e.clientY - r.top };
        };

        this.svg.addEventListener('pointerdown', (e) => {
            if (e.target.closest && e.target.closest('.tree-node')) return;
            this.svg.setPointerCapture(e.pointerId);
            this.pointers.set(e.pointerId, localPoint(e));
            this.movedDist = 0;
            if (this.pointers.size === 2) {
                const [a, b] = Array.from(this.pointers.values());
                this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
            }
            this.svg.style.cursor = 'grabbing';
            e.preventDefault();
        });

        this.svg.addEventListener('pointermove', (e) => {
            if (!this.pointers.has(e.pointerId)) return;
            const prev = this.pointers.get(e.pointerId);
            const now = localPoint(e);
            this.pointers.set(e.pointerId, now);

            if (this.pointers.size === 1) {
                const dx = now.x - prev.x;
                const dy = now.y - prev.y;
                this.movedDist += Math.abs(dx) + Math.abs(dy);
                this.panX += dx;
                this.panY += dy;
                this.updateTransform();
            } else if (this.pointers.size === 2) {
                const [a, b] = Array.from(this.pointers.values());
                const dist = Math.hypot(a.x - b.x, a.y - b.y);
                if (this.pinchDist > 0 && dist > 0) {
                    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
                    this.zoomAt(dist / this.pinchDist, mid.x, mid.y);
                }
                this.pinchDist = dist;
                this.movedDist += 10;
            }
        });

        const endPointer = (e) => {
            if (!this.pointers.has(e.pointerId)) return;
            this.pointers.delete(e.pointerId);
            if (this.pointers.size < 2) this.pinchDist = 0;
            if (this.pointers.size === 0) {
                this.svg.style.cursor = 'grab';
                if (this.movedDist > 6) {
                    this.suppressClickUntil = performance.now() + 300;
                }
            }
        };
        this.svg.addEventListener('pointerup', endPointer);
        this.svg.addEventListener('pointercancel', endPointer);

        this.svg.addEventListener('wheel', (e) => {
            e.preventDefault();
            const p = localPoint(e);
            this.zoomAt(e.deltaY > 0 ? 0.9 : 1.1, p.x, p.y);
        }, { passive: false });
    }
}
