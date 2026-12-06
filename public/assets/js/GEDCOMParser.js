// js/GEDCOMParser.js
// Отвечает за парсинг текста GEDCOM в структурированные данные для отрисовки графа.

class GEDCOMParser {
    static MONTHS = {
        JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
        JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12
    };

    // GEDCOM-дата -> дд.мм.гггг (понятный формат для карточек древа)
    normalizeDate(raw) {
        let value = String(raw || '').replace(/@#D[^@]*@/g, '').trim();
        if (value === '') return '';
        const parts = value.split(/\s+/);
        let day = '', month = '', year = '';
        parts.forEach((part) => {
            const up = part.toUpperCase();
            if (GEDCOMParser.MONTHS[up]) {
                month = String(GEDCOMParser.MONTHS[up]).padStart(2, '0');
            } else if (/^\d{4}$/.test(part)) {
                year = part;
            } else if (/^\d{1,2}$/.test(part)) {
                day = part.padStart(2, '0');
            }
        });
        if (year === '') return value;
        if (month === '') return year;
        if (day === '') return month + '.' + year;
        return day + '.' + month + '.' + year;
    }
    constructor() {
        this.people = new Map();      // id -> объект человека
        this.families = new Map();    // id -> объект семьи
    }

    /**
     * Парсит содержимое GEDCOM файла
     * @param {string} content - Текст файла .ged (передается из PHP)
     */
    parse(content) {
        const lines = content.split('\n');
        let currentId = '';
        let currentType = ''; // 'person' или 'family'
        let currentPerson = null;
        let currentFamily = null;

        // Флаги состояния для обработки вложенных тегов (BIRT/DEAT)
        let expectingBirthDate = false;
        let expectingDeathDate = false;

        for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
            const rawLine = lines[lineIndex];
            const line = rawLine.replace(/\r$/, '').trim(); // Удаляем CR и пробелы по краям

            if (!line) continue;

            // Регулярное выражение для разбора строки GEDCOM: Уровень [ID] Тег [Значение]
            const match = line.match(/^(\d+)\s+(@[^@]+@)?\s*(\S+)(?:\s+(.*))?$/);
            if (!match) continue;

            const level = parseInt(match[1], 10);
            const id = match[2] || '';
            const tag = match[3];
            let value = match[4] ? match[4].trim() : '';

            // Начало новой записи (Уровень 0)
            if (level === 0) {
                if (id && tag === 'INDI') {
                    currentId = id;
                    currentType = 'person';
                    currentPerson = {
                        id,
                        name: '',            // Полное имя из тега NAME
                        givenName: '',       // Имя из тега GIVN
                        surname: '',         // Фамилия из тега SURN
                        sex: '',
                        birth: '',
                        death: '',
                        childInFamily: [],   // Список ID семей, где этот человек ребенок
                        spouseInFamily: []   // Список ID семей, где этот человек супруг
                    };
                    this.people.set(id, currentPerson);
                    expectingBirthDate = false;
                    expectingDeathDate = false;
                } else if (id && tag === 'FAM') {
                    currentId = id;
                    currentType = 'family';
                    currentFamily = {
                        id,
                        husband: '',
                        wife: '',
                        children: []
                    };
                    this.families.set(id, currentFamily);
                    expectingBirthDate = false;
                    expectingDeathDate = false;
                } else {
                    currentType = '';
                }
                continue;
            }

            // Обработка записей о персонах
            if (currentType === 'person' && currentPerson) {
                switch (tag) {
                    case 'NAME':
                        // Попытка разобрать формат "Фамилия /Имя/" или "/Фамилия/ Имя"
                        const slashMatch = value.match(/([^/]*)\/([^/]*)\/?/);
                        if (slashMatch) {
                            const part1 = slashMatch[1].trim();
                            const part2 = slashMatch[2].trim();

                            if (!part1 && part2) {
                                currentPerson.surname = part2;
                            } else if (part1 && part2) {
                                currentPerson.givenName = part1;
                                currentPerson.surname = part2;
                            }
                            currentPerson.name = value.replace(/\//g, '').trim();
                        } else {
                            currentPerson.name = value;
                        }
                        break;
                    case 'GIVN':
                        currentPerson.givenName = value;
                        break;
                    case 'SURN':
                        currentPerson.surname = value;
                        break;
                    case 'SEX':
                        currentPerson.sex = value;   // M или F
                        break;
                    case 'BIRT':
                        expectingBirthDate = true;
                        expectingDeathDate = false;
                        break;
                    case 'DEAT':
                        expectingDeathDate = true;
                        expectingBirthDate = false;
                        break;
                    case 'DATE':
                        // Очистка от маркеров календарей (например, @#DJULIAN@)
                        let cleanDate = this.normalizeDate(value);

                        if (expectingBirthDate) {
                            currentPerson.birth = cleanDate;
                            expectingBirthDate = false;
                        } else if (expectingDeathDate) {
                            currentPerson.death = cleanDate;
                            expectingDeathDate = false;
                        }
                        break;
                    case 'FAMC': // Family Child (семья, где он ребенок)
                        currentPerson.childInFamily.push(value);
                        break;
                    case 'FAMS': // Family Spouse (семья, где он супруг)
                        currentPerson.spouseInFamily.push(value);
                        break;
                }
            }
            // Обработка записей о семьях
            else if (currentType === 'family' && currentFamily) {
                switch (tag) {
                    case 'HUSB':
                        currentFamily.husband = value;
                        break;
                    case 'WIFE':
                        currentFamily.wife = value;
                        break;
                    case 'CHIL':
                        currentFamily.children.push(value);
                        break;
                }
            }
        }
    }

    /**
     * Форматирует имя персоны для отображения
     */
    _formatName(person) {
        if (person.givenName && person.surname) {
            return `${person.givenName} ${person.surname}`;
        } else if (person.name) {
            return person.name;
        } else if (person.givenName) {
            return person.givenName;
        } else if (person.surname) {
            return person.surname;
        } else {
            return `[${person.id}]`;
        }
    }

    /**
     * Собирает полный объект информации о персоне
     */
    _buildPersonInfo(person) {
        return {
            id: person.id,
            name: this._formatName(person),
            givenName: person.givenName,
            surname: person.surname,
            sex: person.sex || 'U', // U - unknown
            birth: person.birth || '',
            death: person.death || ''
        };
    }

    /**
     * Возвращает структурированные данные для отрисовки графа вокруг центральной персоны
     * Включает: родителей, супругов, детей, сиблингов
     */
    getFamilyGraph(personId) {
        const person = this.people.get(personId);
        if (!person) return null;

        const nodes = new Map(); // id -> personInfo
        const marriages = [];    // { spouse1, spouse2 }
        const parentChildLinks = []; // { parent, child }

        // 1. Добавляем центральную персону
        const centerInfo = this._buildPersonInfo(person);
        nodes.set(personId, centerInfo);

        // 2. Обрабатываем семью родителей (где персона - ребенок)
        if (person.childInFamily.length > 0) {
            // Берем первую семью (обычно она одна)
            const famId = person.childInFamily[0];
            const family = this.families.get(famId);

            if (family) {
                // Добавляем отца
                if (family.husband) {
                    const father = this.people.get(family.husband);
                    if (father) {
                        const fatherInfo = this._buildPersonInfo(father);
                        nodes.set(father.id, fatherInfo);
                        parentChildLinks.push({ parent: father.id, child: personId });
                    }
                }
                // Добавляем мать
                if (family.wife) {
                    const mother = this.people.get(family.wife);
                    if (mother) {
                        const motherInfo = this._buildPersonInfo(mother);
                        nodes.set(mother.id, motherInfo);
                        parentChildLinks.push({ parent: mother.id, child: personId });
                    }
                }

                // Добавляем связь между родителями
                if (family.husband && family.wife) {
                    marriages.push({ spouse1: family.husband, spouse2: family.wife });
                }

                // Добавляем сиблингов (другие дети в этой же семье)
                for (const childId of family.children) {
                    if (childId !== personId) {
                        const sibling = this.people.get(childId);
                        if (sibling) {
                            const siblingInfo = this._buildPersonInfo(sibling);
                            nodes.set(sibling.id, siblingInfo);
                            // Связи с родителями уже добавлены выше
                            if (family.husband) parentChildLinks.push({ parent: family.husband, child: childId });
                            if (family.wife) parentChildLinks.push({ parent: family.wife, child: childId });
                        }
                    }
                }
            }
        }

        // 3. Обрабатываем семьи, где персона является супругом
        for (const famId of person.spouseInFamily) {
            const family = this.families.get(famId);
            if (!family) continue;

            // Определяем второго супруга
            const spouseId = (family.husband === personId) ? family.wife : family.husband;

            if (spouseId) {
                const spouse = this.people.get(spouseId);
                if (spouse) {
                    const spouseInfo = this._buildPersonInfo(spouse);
                    nodes.set(spouse.id, spouseInfo);
                    marriages.push({ spouse1: personId, spouse2: spouseId });
                }
            }

            // Добавляем детей из этого брака
            for (const childId of family.children) {
                const child = this.people.get(childId);
                if (child) {
                    const childInfo = this._buildPersonInfo(child);
                    nodes.set(child.id, childInfo);

                    // Связь с центральной персоной
                    parentChildLinks.push({ parent: personId, child: childId });

                    // Связь со вторым супругом (если есть)
                    if (spouseId) {
                        parentChildLinks.push({ parent: spouseId, child: childId });
                    }
                }
            }
        }

        return {
            centerId: personId,
            nodes: Array.from(nodes.values()),
            marriages,
            parentChildLinks
        };
    }

    /**
     * Адаптер для GraphRenderer: {people: Map, edges: []}.
     * Уровни: родители -1, центр/супруги/сиблинги 0, дети +1.
     */
    extractFamily(personId) {
        const graph = this.getFamilyGraph(personId);
        if (!graph) return null;

        const levels = new Map([[graph.centerId, 0]]);
        for (const link of graph.parentChildLinks) {
            if (link.child === graph.centerId) levels.set(link.parent, -1);
            if (link.parent === graph.centerId) levels.set(link.child, 1);
        }
        for (const m of graph.marriages) {
            if (m.spouse1 === graph.centerId) levels.set(m.spouse2, 0);
            if (m.spouse2 === graph.centerId) levels.set(m.spouse1, 0);
        }

        const people = new Map();
        for (const n of graph.nodes) {
            people.set(n.id, {
                level: levels.get(n.id) ?? 0,
                lastName: n.surname || '',
                firstName: n.givenName || n.name || '',
                birthDate: n.birth || '',
                deathDate: n.death || ''
            });
        }

        const edges = graph.parentChildLinks.map(l => ({ source: l.parent, target: l.child }));
        for (const m of graph.marriages) {
            edges.push({ source: m.spouse1, target: m.spouse2 });
        }
        return { people, edges };
    }
}
