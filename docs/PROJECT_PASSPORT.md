# PROJECT PASSPORT: archive

**Версия:** 1.0  
**Дата актуализации:** 2026-09-30  
**Владелец:** Александр (@sokol491)  
**Источник:** https://gitflic.ru/project/sokol491/archive  
**Текущий коммит (HEAD):** `d3e6e5afccb52b6468a36f18cae48fe18bdd1b51`

---

## 1. Назначение
Семейный онлайн-архив для локальной сети (LAN). Предоставляет функционал управления карточками персон, галереями фотографий и документов с метаданными, визуализации родословного древа по формату GEDCOM и административной панели для ведения данных.

## 2. Стек технологий
- **Backend:** PHP 8.3.6 (CLI и встроенный сервер)
- **Database:** SQLite 3.x (режим WAL, `busy_timeout=30000`, `synchronous=NORMAL`)
- **Frontend:** Vanilla JavaScript (ES-мodules), CSS (kebab-case)
- **Управление зависимостями:** Composer (конфигурация готова, установка отложена из-за сетевых ограничений)

## 3. Структура проекта
```text
archive/
├── bin/                    # CLI-скрипты (snake_case): backup.php, import_gedcom.php, import_legacy_data.php, init_db.php, rotate_logs.php
├── config/                 # Конфигурация (пока пусто, .gitkeep)
├── data/                   # Приватные данные (игнорируется git)
│   ├── archive.sqlite      # Основная БД
│   ├── backups/            # Бэкапы .sqlite + .meta.json (sha256)
│   └── logs/               # app.log, error.log, security.log
├── Data/                   # Legacy-хранилище JSON (игнорируется git)
│   └── persons.json
├── Doc/                    # Пользовательские файлы (игнорируется git)
│   ├── documents/
│   ├── GEDCOM/             # family.ged (не публикуется)
│   └── photos/
├── docs/                   # Документация (.gitkeep)
├── migrations/             # Миграции БД (20260930_140000_init_archive_schema.php)
├── Project/                # Legacy docroot (временный, допускается с логированием)
│   ├── admin.php, document.php, gallery.php, index.php, person.php, tree.php
│   ├── api/                # Временное размещение API до миграции на public/
│   ├── css/                # Стили (kebab-case)
│   ├── includes/           # Ядро: auth.php, config.php, save_data.php и др.
│   └── js/                 # Скрипты (kebab-case)
├── public/                 # Целевой docroot (пока содержит только api/)
├── src/                    # Исходный код (PSR-4: App\)
│   ├── autoload.php        # Собственный PSR-4 автозагрузчик
│   ├── Config.php, Database.php, Logger.php
│   ├── Kit/                # Модули: BackupManager.php, GedcomParser.php, LogRotator.php
│   └── Repository/         # Слои данных: PersonRepository, PhotoRepository, DocumentRepository
├── tests/                  # Тесты (.gitkeep)
├── .env                    # Секреты (права 600, игнорируется git)
├── .env.example            # Шаблон переменных окружения
├── .gitignore              # Правила исключения приватных данных
├── composer.json           # Конфигурация зависимостей и autoload
└── index.php               # Точка входа (прокси в Project/index.php)