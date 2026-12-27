# Strata Control (strata-gui)

Визуальная панель управления для [Strata](https://github.com/Niko1221/Strata) — локального LLM-движка.
Нативное Windows-приложение: запуск и остановка моделей, конструктор всех параметров `strata launch`, живой мониторинг (tok/s, VRAM, контекст), модели, пресеты, компоненты движка, логи — без терминала.

**English version below.**

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Dashboard" width="48%">
  <img src="docs/screenshots/launch.png" alt="Launch" width="48%">
</p>

## Возможности

| Вкладка | Что делает |
|---|---|
| **Дашборд** | Статус сервера, VRAM/RAM, скорость декода (tok/s), покрытие экспертов, использование контекста — живые графики |
| **Запуск** | Полный визуальный конструктор `strata launch`: семейство/модель, путь к GGUF, контекст (32k–512k), формат KV, параллельность, MTP, предугадывание, GPU и роли, VRAM-reserve, доступ (local/lan/cloudflare/tailscale), порт, API-ключ, сохранение пресета. У каждого поля — пояснение |
| **Монитор** | Поллинг `/metrics` каждые 2 с: графики скорости, VRAM, контекста, сырые Prometheus-метрики, экспорт JSON |
| **Модели** | Список/скан/импорт GGUF-моделей |
| **Пресеты** | CRUD: создать, посмотреть, переименовать, удалить, экспортировать, запустить |
| **Компоненты** | Список/переключение/обновление/откат движков, GPU-топология, системный doctor |
| **Журнал** | Логи в реальном времени с режимом follow |
| **Настройки** | Путь к strata.exe, API-ключ, порт, язык (RU/EN) |

### Покрытие CLI

Все флаги `strata launch` из [документации](https://github.com/Niko1221/Strata/blob/main/docs/TERMINAL_LAUNCH.md) (CLI v0.2.44):
`preset, family, model, model-path, custom-label, data-dir, context, kv, vision, parallel, mtp, drafting, gpu, gpu-roles, tune, retune, tune-allow-small, vram-reserve-mib, pool-cores, access, port, api-key, new-key, no-api-key, save-preset, no-tui, yes, open, plan, restart, --set KEY=VALUE`.

Сервисные флаги (`move-data`, `api-key-env`, `output`, `feed`, `show-key`) — намеренно вне GUI.

### Автопоиск strata.exe

Приложение ищет `strata.exe` без ручной настройки:

1. путь, сохранённый в Настройках (`%APPDATA%\com.strata.control\config.json`);
2. `%LOCALAPPDATA%\Programs\strata\bin`, `%LOCALAPPDATA%\Strata`, `%ProgramFiles%\Strata`;
3. **версионные установки движка** `%LOCALAPPDATA%\Strata\components\engine\<version>\strata.exe` (берётся свежая);
4. `PATH`.

Если файл не найден — понятная ошибка внутри приложения (без системных тостов Windows). Кнопка «Установить Strata» запускает официальный инсталлятор.

## Архитектура

```
strata-gui/
├── src/                    # React 19 + TypeScript (фронтенд)
│   ├── App.tsx             # оболочка: сайдбар, тайтлбар, статус-футер
│   ├── i18n.tsx            # локализация RU/EN (localStorage)
│   ├── metrics.ts          # парсинг/нормализация метрик
│   ├── api.ts              # обёртки invoke() на команды Tauri
│   ├── ui.tsx              # общие UI-компоненты
│   ├── styles/global.css   # неоновая дизайн-система
│   └── components/         # Dashboard, Launch, Monitor, Models,
│                           # Presets, Components, Logs, SettingsPage
└── src-tauri/              # Rust (бэкенд, Tauri 2)
    └── src/lib.rs          # команды: запуск/стоп, статус, мониторинг
                            # (поллинг /metrics, emit на фронт),
                            # автопоиск strata.exe, конфиг (JSON)
```

- **Tauri 2** — нативное окно (WebView2), ~5 МБ установщик вместо ~150 МБ Electron.
- **Коммуникация** — `invoke()` (команды) + события (`monitor-update`).
- **Графики** — recharts (AreaChart с градиентной заливкой).
- **И18N** — RU/EN, переключатель в тайтлбаре и в настройках, выбор сохраняется.

## Сборка (Windows)

Требования:

1. **Node.js 22+** — <https://nodejs.org>
2. **Rust** — <https://rustup.rs>
3. **Visual Studio Build Tools 2022** — workload «Desktop development with C++»
   (нужен MSVC-линкер; при установке VS Enterprise/Professional он уже есть)

```powershell
git clone https://github.com/DostoynovIvan/strata-gui
cd strata-gui
npm install
npx tauri build
```

Результат:

```
src-tauri\target\release\bundle\msi\Strata Control_0.1.0_x64_en-US.msi
src-tauri\target\release\bundle\nsis\Strata Control_0.1.0_x64-setup.exe
src-tauri\target\release\strata-gui.exe          # переносимый бинарник
```

### Режим разработки

```powershell
npx tauri dev     # HMR: правки фронтенда подхватываются на лету
```

> Первый `npx tauri build` качает WIX + NSIS (~30–60 с), дальше кэшируются.
> Полная сборка с нуля ≈ 5–10 мин (≈400 Rust-зависимостей).

## Конфигурация

`%APPDATA%\com.strata.control\config.json`:

```json
{
  "strata_path": "C:\\Users\\you\\AppData\\Local\\Strata\\components\\engine\\0.1.94-...\\strata.exe",
  "api_key": null,
  "port": 8080
}
```

Изменяется через вкладку «Настройки»; применяется сразу (без рестарта).
Язык интерфейса хранится в localStorage WebView2.

## Мониторинг

Приложение поллит `http://127.0.0.1:<port>/metrics` (Prometheus text format)
каждые 2 секунды, парсит и отдаёт на фронт событием `monitor-update`.
Имена метрик нормализуются в `src/metrics.ts` (таблица `KEYS` с кандидатами —
если ваша версия Strata отдаёт новые имена, добавьте их туда).

## Лицензия

[MIT](LICENSE) — © 2026 Ivan Dostoynov.
Проект не аффилирован с автором Strata.

---

# English

**Strata Control** is a native Windows GUI for [Strata](https://github.com/Niko1221/Strata), the local LLM inference engine. Built with **Tauri 2 + React 19 + TypeScript + Tailwind** (neon dark theme), it wraps the entire `strata` CLI so you never need a terminal:

- **Dashboard** — server status, VRAM/RAM, decode speed (tok/s), expert coverage, context usage with live charts
- **Launch** — visual constructor for every `strata launch` flag (CLI v0.2.44) with per-field help text
- **Monitor** — polls `/metrics` every 2 s, live recharts graphs, raw Prometheus metrics, JSON export
- **Models / Presets / Components / Logs** — GGUF management, preset CRUD, engine versions & GPU doctor, live logs
- **Settings** — strata.exe path, API key, port, language (RU/EN)

`strata.exe` is auto-detected (saved path → standard locations → versioned engine installs under `%LOCALAPPDATA%\Strata\components\engine\<version>\` → PATH); an "Install Strata" button runs the official installer if nothing is found.

### Build (Windows)

Requires Node.js 22+, Rust, and VS Build Tools 2022 (C++ workload).

```powershell
git clone https://github.com/DostoynovIvan/strata-gui
cd strata-gui
npm install
npx tauri build
```

Instalers land in `src-tauri\target\release\bundle\` (MSI + NSIS). Dev mode: `npx tauri dev`.

### Configuration

`%APPDATA%\com.strata.control\config.json` — `strata_path`, `api_key`, `port`.
Edited via the Settings tab; applied immediately.

MIT © 2026 Ivan Dostoynov. Not affiliated with the Strata author.
