# YLauncher — аудит и технические улучшения, итог

> Этот отчёт описывает предыдущий этап аудита. Дополнительные изменения скинов и актуальные проверки новой поставки: `SKINS-RU.md`. Результаты предыдущего этапа сохранены как история проверок, не подменяют новые.

## Результат и границы

Исправления внесены в существующие исходники из пользовательского ZIP. Это полный обновлённый исходный проект, а не демонстрационная замена. Дизайн, страницы, меню, темы, расположение элементов и набор возможностей сохранены. Сравнение всех Vue-компонентов с оригиналом допускает только две ранее исправленные ссылки на Releases YLauncher. LICENSE сохранён побайтно.

Никаких коммитов, push, тегов, релизов, изменений настроек GitHub или истории Git не выполнялось. Рабочий стол/Windows-ПК пользователя недоступен: работа выполнена с приложенным архивом в отдельной Linux-копии. Реальный запуск Minecraft, OAuth, установка Windows и живые внешние сервисы не выдаются за проверенные.

Полный построчный формальный аудит всего монорепозитория не заявляется. Проверены manifests, конфигурации, workflows, структура и приоритетные пути авторизации/запуска/сохранения/обновлений/диагностики. Детальная карта — `audit/ARCHITECTURE-RU.md`, сервисы — `audit/EXTERNAL-SERVICES-RU.md`; актуальные manifests — `audit/package-inventory.json`.

## 1. Что обнаружено и исправлено

### Репозиторий и сборка
- Подтверждена основная ветка main; workflows согласованы с ней, Node 24 не ниже engine ≥22.16.
- Метаданные собственных пакетов/Issues/релизов ведут на yolokosik/Ylauncher. Внешние API и авторство XMCL не подменены.
- README переписан для YLauncher с фактическими командами, структурами и ограничениями; сохранена MIT-атрибуция.
- Конфликтующие Electron Builder настройки сведены в canonical TS config. Сохранены NSIS x64 и ZIP x64/ia32; APPX только при явном BUILD_APPX/PUBLISHER. Форматы/дизайн установщика не расширялись.
- Release использует штатный build.ts, проверяет тег/версию, не публикует автоматически. Draft только ручным действием после build/smoke/security. Чужие Azure/npm/website/SignPath publishing jobs сохранены, но gated для upstream.
- Удалены ложный binding.gyp и неверное имя native rebuild target. Уведомления Chromium больше не удаляются.
- Electron обновлён 43.1.0 → 43.5.0 в том же major из-за security advisory; Vue runtime/compiler согласованы на 3.5.42; Vitest/coverage 4.1.11 и Tinypool 2.1.2.
- electron-builder/app-builder-lib переведены на 26.15.0 из-за packaging advisory. Проверены реальные новые типы: Windows signtoolOptions, Linux desktop.entry. Это обоснованная смена major инструмента упаковки, не массовый upgrade приложения.
- Overrides glob и AJV разделены по совместимым major: старый ASAR требует callback glob 7, новый сборщик — AJV 8. Глобальное навязывание неправильного API больше не используется. Lockfile изменён и проверен frozen-install.

### Программные исправления и надёжность
- Ely.by: JSON fallback берёт .default; первый install не читает отсутствующий record.exact; версия 1.2 не путается с 1.20.
- Updater: semver newer-only, корректная архитектура ASAR, обязательный SHA-256 из GitHub, pipeline и правильный Abort. Повреждённый файл не объявляется успешным обновлением.
- ASAR update дополнительно требует manifest с совпадающей версией и точным Electron runtime. При смене Electron или недоступной для записи установке — существующий ручной путь полного установщика, а не UAC/батник.
- Новый supervisor запускается вне заменяемого ASAR: эксклюзивный lock, проверенный staging, ожидание завершения родителя по PID, backup, атомарная замена, запуск, health timeout и откат. Нет taskkill по имени приложения/массового завершения процессов. Backup остаётся после успеха.
- Health подтверждается только после did-finish-load главного renderer и 5 секунд без его падения, не по преждевременному app-booted. Это контроль старта, не полноценный тест игры. Откат не является миграцией/backup пользовательских данных или гарантией при выключении питания.
- SettingsPersistence: очередь атомарных сохранений и предыдущий корректный JSON в setting.json.backup; чтение fallback не перезаписывает повреждённый оригинал. Существующая схема/поля и обработка ошибок сохранены.
- Удалены отдельное безусловное Discord RPC в main и legacy root discord-rpc dependency; единственный PresenceService использует YLauncher ID и существующий выключатель. Убрана причина exotic-subdependency блокировки обновления, защитная policy pnpm не отключалась.
- Встроенный общий RSA private key offline texture-server заменён ключом отдельной установки. Проверены persistence, конкурентное создание, RSA-подпись/проверка и интеграционный ответ discovery/profile. Microsoft OAuth/токены не менялись. Повреждённый существующий ключ не затирается.
- Экспорт диагностики очищает типовые токены, пароли, cookies, email, PEM и известные home/appData пути; ограничен объём логов, убраны persistent session identifiers. Исходные логи не изменяются. Это эвристика, архив нужно проверить перед передачей.

### Автоматические проверки
- Локальный scanner текстовых исходников и staged Git index не выводит значения секретов; опциональный pre-commit и read-only Security workflow. PR-код не получает write permission.
- Проверка релизных ASAR/SHA/gzip/manifest/native module/HTML entries/supervisor/Chromium license и Windows asset names.
- Подготовлен Windows smoke: unpacked E2E плюс настоящая NSIS install/test/uninstall во временном пути с кириллицей/пробелами. Исправлен cleanup undefined variable в existing fixture; тестовые игровые данные изолированы.
- Dependabot weekly PR без auto-merge/major-upgrades; CHANGELOG Unreleased, технический документ приватности и release checklist.
- Core Build библиотеки собирает последовательно: неограниченный parallel TypeScript исчерпал память этой среды. Ошибки/проверки не отключались.

## 2. Какие файлы изменены и зачем

Полные имена и статусы относительно исходного пользовательского архива — `audit/CHANGES.json` / `audit/CHANGES-RU.md`; delta относительно первой выданной версии — `audit/PHASE2-CHANGES.json`.

| Группа | Основные файлы и цель |
| --- | --- |
| Конфигурации | root/Electron/UI package.json, pnpm-workspace.yaml, pnpm-lock.yaml: metadata, согласованные security updates и install policy |
| CI | .github/workflows/*, security.yml, dependabot.yml: main/Node/build/release/secret/audit/smoke и контроль PR |
| Сборка | build.ts, build/electron-builder.config.ts, build/appinstaller-builder.ts: canonical targets, checksum, native files, resources/supervisor, XML |
| Обновление | main/utils/updater.ts, updatePolicy.ts, updateTransaction.ts, main/update-supervisor.cjs, ElectronController.ts: целостность/ABI/staging/health/rollback без UI redesign |
| Данные | settings/SettingsPersistence.ts, pluginSettings.ts: атомарное сохранение и предыдущая корректная копия |
| Приватность | app/BaseService.ts, util/redactDiagnostics.ts, telemetry конфигурации: локальный redacted export и отсутствие чужого default collector |
| Offline/Discord | yggdrasilServer/localSigningKeys.ts, pluginYggdrasilHandler.ts, presence/PresenceService.ts, main/index.ts: отдельная signing identity и единственный управляемый RPC |
| Тесты/инструменты | новые regression tests, scripts/check-secrets*, verify-release*, lib/asar.mjs, windows-installer-smoke.ps1, .githooks/pre-commit, e2e/fixtures/packaged.ts |
| Документация | README, CHANGELOG, PRIVACY-TECHNICAL-RU, RELEASE-CHECKLIST-RU, AUDIT-RU, audit/* |

Старый private key не копируется в новые отчёты/diff. Поставка — полный source ZIP, не patch с раскрывающими удалёнными строками.

## 3. Что удалено и что сохранено

Из исходной копии удалены только одноразовый .tmp-fix.js без вызовов и desktop.ini. Legacy Discord блок удалён как доказанный дубликат, функциональность присутствия сохранена в PresenceService. Общий встроенный private key заменён, не перенесён в другой публичный файл. Промежуточный новый health-plugin заменён точным обработчиком did-finish-load в контроллере и не входит в поставку.

Из source ZIP исключены node_modules, dist, build/output, локальные .env, cache, generated meta.json. Рабочее окружение/результаты сборки в sandbox не уничтожены; исходный пользовательский ZIP и ПК не изменялись. Установка и сборка восстанавливают generated-файлы.

Сохранены icons, build/appx resources, локализации, лицензии, рабочие scripts, IDE settings, standalone installer. locales-fixed.zip сохранён: 29 YAML отличаются от активных локализаций, поэтому необоснованное удаление запрещено. Архив игнорируется Git; не добавляйте его принудительно без решения о ценности. .gitignore не удаляет уже отслеживаемые файлы: проверьте свой реальный index отдельно.

## 4. Проверки

Linux, Node 24.14.1, pnpm 11.10.0. Последние коды команд — `audit/validation-results.json`; подробные stdout/stderr, в том числе промежуточные ошибки, приложены отдельным ZIP.

| Выполненная команда | Результат |
| --- | --- |
| pnpm install --frozen-lockfile | Успешно после security fixes, manifest и lock согласованы |
| pnpm check | Успешно: runtime API, runtime, Electron/preload, Vue |
| pnpm lint | Успешно, 0 warnings/errors |
| pnpm exec vitest run --maxWorkers=2 | 1963 passed, 23 skipped; 257 files passed, 7 skipped, exit 0 |
| pnpm lint:i18n -- --no-daemon | Успешно; parse/compile и no missing keys; предупреждения 368 unused + 247 extra в основном словаре и 4 unused во втором проходе сохранены, переводы не удалялись |
| pnpm build:renderer | Успешно; verify-bundle OK, 4 HTML entries |
| pnpm --prefix=xmcl-electron-app compile | Успешно после корректировки совместимости AJV |
| pnpm build (Linux) | Успешная реальная unpacked упаковка x64 и ARM64 на Electron 43.5.0, native rebuild и ASAR/gzip/hash/manifest |
| pnpm verify:release | Успешно на реальных Linux assets: 2 ASAR, 4 renderer entries; это НЕ Windows certification |
| package build:type/cjs/esm/browser | Успешно: pnpm -r --workspace-concurrency=1 --if-present run build:<type/cjs/esm/browser>, все exit 0 |
| actionlint .github/workflows/*.yml | Успешно; проверяет YAML/выражения, не заменяет remote Actions run |
| pnpm security:secrets | Успешно для текущих текстов; не полноценный history/binary scan |
| pnpm audit --json | Неуспешно по оставшимся advisory, не скрывается |
| Electron --version / GUI | Не запускается: libgtk-3.so.0 отсутствует; Windows/GUI/Minecraft/OAuth не проверены |

Промежуточные сбои сохранены: mock Discord сперва возвращал undefined вместо Promise; после исправления mock тесты прошли. Existing signed-profile test не задавал appData для нового ключа — добавлена реальная временная папка и криптографическая проверка подписи. Новые Vitest tests ошибочно запускались однажды через node --test: ожидаемая ошибка runner; затем весь набор успешно выполнен штатным Vitest. Builder 26 сперва выявил старые поля config и неправильный AJV major от union override — исправлены по типам и фактической упаковке. actionlint без явного пути не обнаруживал Git-проект в ZIP; вызов с файлами успешен. Parallel package type build exit 137 — лимит памяти, повтор sequential успешно завершён для всех четырёх форматов. Никаких удалений тестов, игнорирования audit, ослабления policy или фиктивных успешных результатов.

Renderer предупреждает о chunks >500 kB, ineffective dynamic imports и затратах plugin; лимиты не повышены для маскировки. Deprecated transitive tools (glob/inflight/q и др.) требуют дальнейшего планового разбора. Советы builder удалить @electron/rebuild не применены автоматически: build.ts реально импортирует rebuild.

## 5. Что осталось нерешённым

- Оставшиеся advisories перечислены в `audit/DEPENDENCIES-RU.md`. Указанные исправленные версии не опубликованы/недоступны в npm при проверке; не добавлены несуществующие версии и не написаны неподтверждённые vendor patches. Security job/draft gate намеренно красные при high.
- Настоящая Windows full build, install/uninstall, подпись, обновление/откат под Windows, работа нативных DLL и ZIP ia32 — требуют Windows CI/ручной проверки. Сценарий подготовлен, но не запускался здесь.
- Реальные Microsoft/Ely.by login/refresh, vanilla/modded Minecraft, Java, multiplayer/AI/Discord, взаимодействие с live API не проверены. Unit и Node subprocess tests не равны реальной GUI-регрессии.
- Исходные исключения sandbox в OptiFine browser и AppImage не изменены без совместимого GUI-теста; это остающийся security review, а не признание безопасности этих путей.
- Функциональные XMCL endpoints, flights clientToken, новости и AI обработка остались. Необходима проверенная владельцем политика приватности/условия использования сервисов; технический документ не заменяет юридическое согласие.
- Региональный npm mirror @yolo не является подтверждённо принадлежащим владельцу; сохранён только как существующий путь с обязательным checksum из GitHub. Нужна проверка контроля namespace.
- Секреты в истории/локальном индексе пользователя проверить невозможно: ZIP без .git. Старый общий offline key больше не секретен; если его использовали за пределами локальной функции, такую идентичность нужно заменить вручную.
- Не проведена независимая сертификация безопасности. Публичный безопасный релиз нельзя считать готовым только по этому архиву.

## 6. Ручная настройка GitHub и следующая версия

См. пошаговый `RELEASE-CHECKLIST-RU.md`. Владелец сам размещает проверенные исходники в main, включает Actions/status protection/доступные secret scanning и push protection. Никаких фиктивных Azure/SignPath/npm secrets заводить не нужно. Опциональная Windows подпись через WINDOWS_CSC_LINK / WINDOWS_CSC_KEY_PASSWORD и WINDOWS_PUBLISHER, соответствующий сертификату; без сертификата сборка неподписанная. APPX отдельно требует собственного publisher/регистрации, чужой Store ID права не даёт. GITHUB_TOKEN с write только в draft job достаточно; PAT не требуется.

Проверить на Windows из новой папки и копии игровых данных. Сравнить git diff/check/status, не переносить .env/keys/output. Версия приложения пока оставлена 1.0.6: выбор следующей версии и даты выпуска принадлежит владельцу. После устранения security blockers и Windows smoke изменить Electron package.json version, собрать artifacts, самостоятельно сделать коммит/тег v<version>, запустить Release; push тега ничего не публикует. Create_draft — лишь черновик. Проверить checksums/manifest/подписи/notes и опубликовать вручную.

## 7. Изменения с влиянием на поведение

- Minecraft/авторизация: Ely.by first-install/fallback/version matching; local offline texture signatures используют отдельный ключ. Microsoft flow, JVM args, profiles/world schema не переписаны. Возможен re-fetch локального offline public key клиентом — обязательно проверить на используемых модах/клиентах.
- Данные: setting.json.backup, локальный RSA PEM и update-state/backup — новые служебные файлы. Аккаунты/миры не мигрируют и не удаляются; backup настроек не является backup всего лаунчера. POSIX mode 0600 не равен шифрованию/Windows ACL.
- Обновление: exact Electron + manifest/checksum; неподходящий runtime и protected directory отправляют в manual full installer. Health timeout может откатить очень медленный/падающий старт; нужен Windows regression. Backup не меняет пользовательские данные.
- Сеть/приватность: единственный Discord под выключателем, default Azure exporters пустые, redaction только экспорта. Функциональные запросы XMCL не выключены.
- CI: main/Node24, Builder26, согласованный lock, gated upstream deploy, security/audit, install/uninstall smoke и ручной draft; оставшиеся high блокируют draft, предупреждения не подавлены.

Это максимально проверенные доступные изменения в данной среде, а не обещание отсутствия любых ошибок во всём проекте.
