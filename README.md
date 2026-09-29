# archive

Семейный онлайн-архив: карточки персон, галереи фотографий и документов с метаданными, визуализация родословного древа по GEDCOM, админ-панель для ведения данных. Проект рассчитан на работу в домашней сети (LAN).

## Возможности

- **Поиск по персонам**: живой поиск от 2 символов по ФИО, месту рождения и биографии.
- **Карточка персоны**: биография, главное фото, связанные фото и документы, бейдж источника (JSON / GEDCOM / связка), переход в древо.
- **Галерея** (`Project/gallery.php`): просмотр одного фото (`?photo=`) и галерея персоны (`?id=`) — сортировки, фильтры, сетка/список, пагинация, быстрый просмотр, скачивание.
- **Документы** (`Project/document.php`): метаданные (название, тип, дата, описание), список связанных персон, скачивание и открытие.
- **Древо** (`Project/tree.php`): парсинг GEDCOM и SVG-визуализация графа (родители, супруги, дети, сиблинги), зум и панорама, клик по узлу — переход к карточке.
- **Админ-панель** (`Project/admin.php`): управление персонами/фото/документами, фильтры и пагинация, формы добавления и редактирования, связывание GEDCOM↔JSON, импорт/экспорт CSV, бэкап/восстановление JSON, сохранение данных на сервер.

## Структура проекта

```text
archive/
├── index.php                 # Точка входа: проксирует в Project/index.php
├── Project/                  # Исполняемые файлы программы (legacy docroot, временно)
│   ├── index.php, person.php, gallery.php, document.php, tree.php, admin.php
│   ├── includes/             # Ядро PHP: config, functions, header, footer, auth, save_data
│   ├── css/                  # Стили страниц (kebab-case)
│   └── js/                   # Клиентские скрипты (vanilla JS, kebab-case)
├── Data/                     # persons.json — персональные данные (игнорируется git)
├── Doc/                      # Пользовательские файлы (игнорируется git)
│   ├── photos/               # Фотографии
│   ├── documents/            # Документы
│   └── GEDCOM/               # family.ged (родословное древо)
└── data/                     # Служебное: логи, бэкапы (в git только .gitkeep)
```

## Установка и запуск

**Требования**: PHP 8.1+ (на хосте 8.3.6), расширения `ext-json`, `ext-mbstring`.

1. Клонируйте репозиторий:
   ```bash
   git clone https://gitflic.ru/project/sokol491/archive.git
   cd archive
   ```

2. Разместите приватные данные вне git (физические копии хранятся у владельца):
   - `Data/persons.json`
   - `Doc/photos/*`, `Doc/documents/*`, `Doc/GEDCOM/family.ged`

3. Настройте секреты админ-панели (целевая схема по STANDARD.md):  
   Создайте файл `.env` в корне проекта (он **не** попадает в репозиторий):
   ```env
   ADMIN_LOGIN=admin
   ADMIN_PASSWORD_HASH=$2y$10$ваш_сгенерированный_хэш
   ```
   *Хэш пароля можно сгенерировать безопасной командой (ввод через stdin):*
   ```bash
   php -r 'echo password_hash(trim(fgets(STDIN)), PASSWORD_DEFAULT), PHP_EOL;'
   ```

4. Запуск для разработки (docroot — корень клона, пути `/Project` и `/Doc` абсолютные):
   ```bash
   php -S 127.0.0.1:8000
   ```
   - Главная: `http://127.0.0.1:8000/`
   - Админка: `http://127.0.0.1:8000/Project/admin.php`
   - В хабе workspace: `http://192.168.31.119:8000/archive/`

## Данные и приватность

- Персональные данные (`Data/persons.json`) и медиа (`Doc/`) исключены из репозитория через `.gitignore`: в git только код и `.gitkeep`-маркеры.
- Запись данных на сервер — только через авторизованный `Project/includes/save_data.php`.
- HTTP в LAN: риск зафиксирован STANDARD.md; использование TLS рекомендуется при первой возможности.

## Статус проекта

Активная миграция к STANDARD.md v1.3 и guide v1.8.

- **Готово**: код и структура запушены в GitFlic; `.gitignore` для `Data/`, медиа `Doc/`, `.env`, логов и SQLite; `.gitkeep`-маркеры; серверный рендеринг страниц с передачей данных без лишних `fetch` на клиенте.
- **В работе**: миграция секретов в `.env` + `password_verify`; замена шаблонного README на проектный (данный коммит).
- **Запланировано**: `public/` как единственный docroot; `composer.json` + PSR-4 (`App\` → `src/`); SQLite вместо `persons.json` (WAL, миграции, бэкапы `VACUUM INTO`); серверный парсер GEDCOM; API по контракту `{"ok":true,"data":…}` / `{"ok":false,"error":…,"error_code":…}`; логи `data/logs/`; тесты; отказ от `innerHTML` и `window.*`-глобалов в JS; удаление дубля `Project/js/gallery.js`; унификация пути GEDCOM.

## Контакты

Владелец: Александр (@sokol491) — https://gitflic.ru/user/sokol491  
Репозиторий: https://gitflic.ru/project/sokol491/archive
```

### Команды для применения (для владельца):
```bash
cd ~/gitflicProject/archive
# Вставьте содержимое выше в README.md (через редактор или heredoc)
git add README.md
git commit -m "docs: замена шаблонного README на проектный (архитектура, установка, статус)"
git push origin master
git log --oneline -1 && git ls-remote origin master   # сверка хэшей