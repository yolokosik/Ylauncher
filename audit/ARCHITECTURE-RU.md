# Карта проекта и границы аудита

## Исходная база

Аудит выполнен по пользовательскому `x-minecraft-launcher-master.zip`, а не по неподтверждённому upstream HEAD. Архив не содержит `.git`. GitHub read-only API и `git ls-remote --symref` подтвердили default branch `main` у `yolokosik/Ylauncher`. Read-only clone показал один initial commit и пустое дерево. Поэтому нельзя утверждать, что файлы архива уже отслеживаются удалённым Git, и нельзя проверить локальную историю пользователя на удалённые секреты. Удалённый репозиторий не изменялся.

## Приложения и пакеты

`pnpm-workspace.yaml` задаёт `packages/**`, Electron, runtime, API, Vue renderer и `.github/actions/*`. Запись `xmcl-client-vue` есть в workspace-масках, но отдельного каталога нет; не удалена вслепую. `xmcl-asar` присутствует как самостоятельная папка/пакет вне текущих workspace-масок; это не автоматически основной путь сборки. `e2e` — отдельный opt-in Playwright проект. Полные scripts/dependencies/engines из всех найденных package.json: `package-inventory.json`.

Внутренние имена `@xmcl/*`, пространства типов, протокол `xmcl`, appId `yolo`, имена пользовательских каталогов не переименованы: массовое переименование создало бы риск несовместимости и миграции данных.

## Electron и Vue

- `xmcl-electron-app/main/index.ts` → `ElectronLauncherApp`, `definedServices.ts`, контроллеры окон и runtime plugins.
- Preload в `xmcl-electron-app/preload`; API/состояния передаются по существующему IPC.
- `xmcl-keystone-ui/vite.config.ts` собирает все HTML-окна из `src`, Vue 3, Vuetify 4, UnoCSS, auto-import и i18n. `scripts/verify-bundle.mjs` проверяет результат.
- `xmcl-electron-app/esbuild.config.ts` и plugins готовят main/preload/workers/нативные файлы. `buildMain` копирует **существующий renderer dist**; поэтому renderer должен быть собран первым.
- `build.ts` с `BUILD_TARGET=none` только компилирует; обычный build без RELEASE/BUILD_TARGET — unpacked, `build:all` — полные форматы. Упаковка всегда `publish: never`.
- Канонический Electron Builder config — `build/electron-builder.config.ts`. Удалён конфликтующий package.json `build`, который использовался обходным release workflow.

## Запуск, установки, экземпляры

- `xmcl-runtime/launch/LaunchService.ts`: собирает аргументы/версию/Java и применяет middleware; вызывает `@xmcl/core` generateArguments/launch/launchServer; отслеживает процессы и историю.
- `launch/pluginLaunchPrecheck.ts`, `VersionService.ts`, install/instanceIO готовят отсутствующие файлы, библиотеки и загрузчики; `packages/core` и `packages/installer` реализуют низкоуровневые операции.
- `instance/InstanceService.ts` управляет instances.json, путями/группами/данными; `InstanceInstallService` staged/concurrent download, блокировки, resume и commit файлов.
- Ни структура миров/экземпляров, ни основные аргументы JVM, ни форматы пользовательских данных в аудите не менялись. Исправления запуска касаются только существующего Ely.by authlib-пути.

## Авторизация и настройки

- `user/UserService.ts`, `UserPersistence`, userTokenStore, accountSystems: учётные записи, persistence/refresh/запуск; ExternalCredentialService для внешних учётных данных.
- Microsoft OAuth/MSAL и Xbox/Minecraft API — существующая реализация; реальные токены и логины не использовались.
- `settings/pluginSettings.ts` + `xmcl-runtime-api/src/entities/setting.*`: Zod defaults/валидация и AggregateExecutor сохранения. Формат/значения существующих настроек не изменены. Добавлен SettingsPersistence: очередь атомарных записей, предыдущий валидный JSON в setting.json.backup и fallback чтения. Схема данных сохранена. Два исходных теста ожидаемого JSON не включали уже существующее `backgroundEffects: 'none'`; ожидания дополнены, проверки не ослаблены.
- `elyby/ElyByService.ts`: исправлены fallback import JSON, чтение `record.exact` при первом install и граница major.minor для выбора Minecraft-версии.

## Тесты

Vitest охватывает `packages`, runtime, API, Electron utility-код и renderer composables. `e2e` отдельно исключён в исходном Vitest config. Ряд live-network/game-install тестов намеренно skipped самим исходным проектом. Добавлены регрессии Ely.by (реальный маленький ZIP fixture, mock network), update policy и APPX XML. Существующие тесты не удалялись.

## Генерируемые файлы

- Все package `dist`, Electron `dist`, renderer `dist` — output команд, не исходники.
- `xmcl-electron-app/meta.json` — esbuild dependency graph, записывается `build.ts`.
- `build/output` — готовые бинарники/архивы/manifest/checksum, а не исходный код.
- `build/appx` — builder-копии ресурсов (источник иконок сохранён в `icons`; пользовательские существующие appx-ресурсы также не удалялись из рабочей копии).
- `node_modules`, cache, `.env`, E2E artifacts/logs — локальное окружение.
- `.tmp-fix.js` — одноразовый невызываемый скрипт правки YAML, `desktop.ini` — Windows Explorer metadata: убраны из выдаваемых исходников.
- `locales-fixed.zip`: 29 YAML, ни один не идентичен соответствующему активному файлу. Не удалён без выяснения ценности отличий; игнорируется Git. `discords.py` оставлен: авторский вспомогательный файл, не основание для слепого удаления.

## Ограничения обзора

Прочитаны значимые manifests/configs, все 11 workflows, архитектурные входные точки и приоритетные runtime/сервисные пути. Сотни модулей не получили индивидуальную формальную верификацию каждой строки. Unit/type/lint/build evidence дополняет, а не заменяет ручную проверку. Реальная установка Windows, OAuth и Minecraft не выполнялись; полное security assurance не заявляется.

## Дополнения второго этапа

Обновлён electron-builder до 26.15.0 из-за advisory: Windows signing теперь signtoolOptions, Linux desktop.entry; сборка x64/arm64 проверена заново. Electron 43.5.0, Vue 3.5.42, Vitest 4.1.11. ASAR supervisor поставляется отдельным resources/update-supervisor.cjs, не внутри заменяемого ASAR. Health acknowledgement выполняется после did-finish-load и пяти секунд без падения renderer. Offline texture-server использует per-install RSA key вместо общей встроенной private identity. Скрипты проверки секретов и release-артефактов работают без сетевых заглушек; новые тесты используют временные файлы и процессы Node, а не реальные игровые данные.
