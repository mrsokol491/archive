# PROJECT PASSPORT: archive

**Версия:** 2.0 (актуализирована после полной миграции на public/ и создания kit-модулей)  
**Дата актуализации:** 2026-12-02  
**Владелец:** Александр (@sokol491)  
**Источник:** https://gitflic.ru/project/sokol491/archive  
**Текущий коммит (HEAD):** `2a6671ed7ada113a7ec90af1e4aab0a758c3db04`

---

## 1. Назначение
Семейный онлайн-архив для локальной сети (LAN). Предоставляет функционал управления карточками персон, галереями фотографий и документов с метаданными, визуализации родословного древа по формату GEDCOM и административной панели для ведения данных.

## 2. Стек технологий
- **Backend:** PHP 8.3.6 (CLI и встроенный сервер)
- **Database:** SQLite 3.x (режим WAL, `busy_timeout=30000`, `synchronous=NORMAL`)
- **Frontend:** Vanilla JavaScript (миграция с инлайн-скриптов на ES-модули в процессе), CSS (kebab-case)
- **Управление зависимостями:** Composer (конфигурация готова, установка отложена из-за сетевых ограничений)

## 3. Структура проекта
```text
archive/
├── bin/                    # CLI-скрипты (snake_case)
│   ├── backup.php          # kit/backup: создание бэкапов с SHA256-метаданными
│   ├── import_gedcom.php   # kit/gedcom: импорт связей INDI↔FAM из .ged
│   ├── import_legacy_data.php  # миграция данных из JSON в SQLite
│   ├── init_db.php         # инициализация БД
│   ├── rotate_logs.php     # kit/log: ротация логов при > 5 МБ
│   ├── test_api.php        # стенд API (22 теста)
│   └── test_save.php       # стенд авторизованного save (9 тестов)
├── config/                 # Конфигурация (.gitkeep)
├── data/                   # Приватные данные (игнорируется git)
│   ├── archive.sqlite      # Основная БД
│   ├── backups/            # Бэкапы .sqlite + .meta.json (sha256)
│   └── logs/               # app.log, error.log, security.log
├── Doc/                    # Пользовательские файлы (игнорируется git)
│   ├── documents/
│   ├── GEDCOM/             # family.ged (не публикуется)
│   └── photos/
├── docs/                   # Документация
│   └── PROJECT_PASSPORT.md # Этот файл
├── migrations/             # Миграции БД
│   └── 20260930_140000_init_archive_schema.php
├── public/                 # ЕДИНСТВЕННЫЙ публичный docroot (STANDARD.md §3)
│   ├── index.php           # Главная точка входа
│   ├── router.php          # Защитный роутер для php -S
│   ├── admin.php           # Админ-панель (требует авторизации)
│   ├── person.php          # Карточка персоны
│   ├── document.php        # Просмотр документа
│   ├── gallery.php         # Галерея фото
│   ├── tree.php            # Визуализация родословного древа
│   ├── api/                # JSON-эндпоинты (категория API)
│   │   ├── persons.php     # Список персон с пагинацией
│   │   ├── search.php      # Живой поиск по ФИО
│   │   └── save_data.php   # Сохранение данных (POST, CSRF, auth)
│   ├── assets/             # CSS и JS (kebab-case)
│   │   ├── css/
│   │   └── js/
│   └── media/              # Публичные медиафайлы
│       ├── photos/
│       └── documents/
├── src/                    # Исходный код (PSR-4: App\)
│   ├── bootstrap.php       # Инициализация BASE_PATH и автозагрузки
│   ├── autoload.php        # Собственный PSR-4 автозагрузчик
│   ├── Config.php          # Типизированное чтение .env
│   ├── Database.php        # PDO SQLite с PRAGMA
│   ├── Logger.php          # Файловый логгер с уровнями
│   ├── auth.php            # Проверка авторизации
│   ├── config.php          # Глобальная конфигурация
│   ├── Kit/                # Модули
│   │   ├── BackupManager.php  # kit/backup
│   │   ├── GedcomParser.php   # kit/gedcom
│   │   └── LogRotator.php     # kit/log
│   ├── Repository/         # Слои данных
│   │   ├── PersonRepository.php
│   │   ├── PhotoRepository.php
│   │   └── DocumentRepository.php
│   └── Support/            # Вспомогательные классы
│       ├── Url.php         # Построение URL с BASE_PATH
│       ├── header.php      # Общий header для всех страниц
│       ├── footer.php      # Общий footer
│       └── functions.php   # Вспомогательные функции
├── tests/                  # Тесты
│   ├── Unit/
│   └── Integration/
├── .env                    # Секреты (права 600, игнорируется git)
├── .env.example            # Шаблон переменных окружения
├── .gitignore              # Правила исключения приватных данных
├── composer.json           # Конфигурация зависимостей и autoload
└── README.md
```

## 4. Точки входа
- **Главная страница:** `http://127.0.0.1:8000/archive/` (через `public/index.php`)
- **Админ-панель:** `http://127.0.0.1:8000/archive/admin.php` (требует авторизации)
- **Карточка персоны:** `http://127.0.0.1:8000/archive/person.php?id=9`
- **API:**
  - `http://127.0.0.1:8000/archive/api/persons.php?limit=10&offset=0`
  - `http://127.0.0.1:8000/archive/api/search.php?q=Соколюк`
  - `http://127.0.0.1:8000/archive/api/save_data.php` (POST, CSRF, auth)
- **CLI-интерфейс:**
  - `php bin/init_db.php` — инициализация БД
  - `php bin/import_legacy_data.php` — импорт из JSON
  - `php bin/import_gedcom.php Doc/GEDCOM/family.ged` — импорт связей
  - `php bin/backup.php` — создание бэкапа
  - `php bin/rotate_logs.php` — ротация логов
  - `php bin/test_api.php` — прогон стенда API
  - `php bin/test_save.php` — прогон стенда save

## 5. Модули (kit)
- **kit/backup** (`src/Kit/BackupManager.php`): атомарные бэкапы через `VACUUM INTO` с генерацией SHA256-метаданных в `.meta.json`.
- **kit/gedcom** (`src/Kit/GedcomParser.php`): серверный парсер GEDCOM для импорта связей INDI↔FAM в таблицы `families` и `person_family`. Файлы `.ged` не публикуются.
- **kit/log** (`src/Kit/LogRotator.php`): предотвращение переполнения диска (ротация при > 5 МБ, хранение 5 последних копий).

## 6. Хранилище
- **Основное:** SQLite (`data/archive.sqlite`) — 51 персона, 31 фото, 3 документа, 179 семей, 35 связей.
- **Legacy:** JSON-файл `data/persons.json` (используется для первоначального импорта и резервного дампа при сохранении).
- **Медиа:** Директории `Doc/photos/`, `Doc/documents/`, `Doc/GEDCOM/` (физические файлы, не отслеживаются git).

## 7. Безопасность
- **Аутентификация:** Пароль хранится только в `.env` как bcrypt-хэш (`ADMIN_PASSWORD_HASH`). Проверка через `password_verify()`.
- **Защита API/Сохранения:** Обязательный CSRF-токен, валидация структуры JSON, строгий лимит тела запроса (2 МБ).
- **Целостность данных:** Атомарная запись в SQLite через транзакции + резервное копирование предыдущей версии.
- **Аудит:** Все попытки входа, ошибки и операции сохранения логируются в `data/logs/security.log`.
- **Секреты:** Файл `.env` имеет права `600` и исключён из репозитория. Роутер `public/router.php` блокирует прямой доступ к `.env`, `.sqlite`, `.log`, `.ged`.

## 8. Соглашения
- PHP 8.1+, обязательный `declare(strict_types=1);` в каждом файле.
- PSR-12 (стилистика), PSR-4 (автозагрузка `App\` → `src/`).
- JSON-контракт API: `{"ok": true, "data": {...}}` или `{"ok": false, "error": "...", "error_code": "..."}`.
- Имена файлов: классы — `PascalCase`, CLI/API — `snake_case`, ассеты — `kebab-case`.

## 9. Архитектурные решения
1. **Собственный PSR-4 автозагрузчик:** Реализован в `src/autoload.php` как временное решение из-за недоступности Packagist (сетевые ограничения).
2. **Интеграция с хабом:** Используется `src/bootstrap.php` и `App\Support\Url` для корректной обработки `APP_BASE_PATH` (`/archive`), что позволяет строить абсолютные URL без хардкода.
3. **Единый docroot:** Полная миграция с legacy `Project/` на `public/` в соответствии со STANDARD.md §3.
4. **Категория API:** Все JSON-эндпоинты в `public/api/`, логика в `src/Repository/`, тонкие контроллеры.

## 10. Что требует стандартизации (TODO)
- [x] Полная миграция всех страниц, CSS, JS и API-эндпоинтов из `Project/` в `public/`.
- [x] Создание kit-модулей: backup, gedcom, log.
- [x] Стенды: `test_api.php` (22/0), `test_save.php` (9/0).
- [ ] **P6: Перевод фронтенда на ES-модули** (отказ от инлайн-скриптов с `window.*` глобалами, использование `fetch` к API).
- [ ] **P7: kit/security** — RateLimiter для формы входа (5 попыток / 15 минут).
- [ ] Установка зависимостей Composer (`vlucas/phpdotenv`, `monolog/monolog`) при восстановлении доступа к сети.

## 11. Открытые вопросы
- Интеграция `monolog/monolog` после установки Composer для замены кастомного `Logger.php`.

## 12. Требуемые действия от пользователя
1. Подтвердить переход к **Этапу P6**: перевод фронтенда на ES-модули (admin.php, person.php, tree.php, gallery.php, document.php).
2. При возможности, обеспечить доступ к сети для выполнения `composer install`.
