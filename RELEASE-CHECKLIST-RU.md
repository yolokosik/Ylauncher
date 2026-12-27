# Проверка перед выпуском YLauncher

## Перед коммитом
- Работайте в отдельной распакованной копии; сохраните свои незакоммиченные изменения и реальные игровые данные. Не заменяйте рабочую папку вслепую.
- Node ≥22.16, в CI 24; pnpm 11.10.0. `pnpm install --frozen-lockfile`.
- `pnpm check`, `pnpm lint`, `pnpm lint:i18n -- --no-daemon`, `pnpm exec vitest run`, `pnpm security:secrets`.
- `pnpm audit --audit-level=high`: провал нельзя обходить audit-ignore/ослаблением policy. Проверить advisory и реальную доступность исправленной версии; сейчас остаются известные проблемы, см. AUDIT-RU.md.
- Просмотрите `git status --short`, `git diff --check`, `git diff`, затем отдельно staged diff. Не добавляйте `.env`, ключи, `node_modules`, output/dist или случайные архивы.
- Подключите по желанию `.githooks`; включите GitHub secret scanning/push protection, если функция доступна для репозитория. Проверка текущих текстов не заменяет аудит истории.

## Сборка и Windows-проверки
- Измените версию `xmcl-electron-app/package.json`; сохраните согласованный lock-файл, если изменились зависимости. Обновите Unreleased в CHANGELOG после реального выбора версии/даты.
- `pnpm build:renderer`, `pnpm build:all`, `pnpm verify:release` на Windows.
- `pnpm e2e:install --frozen-lockfile`; `pnpm --prefix=e2e exec playwright install ffmpeg`; `pnpm test:e2e:release`; `./scripts/windows-installer-smoke.ps1` в PowerShell. Скрипт устанавливает/удаляет только собственную временную тестовую копию.
- Вручную: чистая установка/переустановка, путь с пробелами и кириллицей, первый запуск, существующая библиотека, официальный вход/выход, offline-профиль, Vanilla и используемые модлоадеры, Java, download cancel/retry/offline, сохранения и настройки, Discord выключен/включён.
- На тестовых копиях проверьте ASAR same-Electron: успешный старт, повреждённый checksum, падение/зависание, откат. При смене Electron используйте полный установщик. Откат ASAR не восстанавливает пользовательские данные и не является защитой от выключения питания в любой точке.
- В Linux-аудите реальная Windows-установка и GUI не выполнялись; CI-файл сам по себе не доказательство прохождения smoke-тестов.

## GitHub и подпись (настраивает владелец)
- Основная ветка main. Тег должен быть точно `v<version>` из Electron package.json. Создайте коммит и тег сами после проверки; автоматического push нет.
- Стандартный GITHUB_TOKEN достаточно для upload artifacts/draft; write предоставляется только draft job. Собственный PAT не нужен.
- Необязательная NSIS-подпись: Secrets `WINDOWS_CSC_LINK` (сертификат/ссылка в формате electron-builder) и `WINDOWS_CSC_KEY_PASSWORD`; Variable `WINDOWS_PUBLISHER` должна точно совпадать с subject/издателем вашего сертификата. Без них сборка неподписанная; предупреждения SmartScreen не устранены. Не копируйте сертификат и пароль в Git.
- APPX отдельно opt-in `BUILD_APPX=true` и PUBLISHER вашего сертификата; чужой Store ID/SignPath не является вашей регистрацией. Регистрацию/сертификат не создаёт этот аудит.
- CURSEFORGE_API_TOKEN требуется только соответствующей интеграции, ключ встраивается в клиент. Azure collectors оставьте пустыми, если своих нет.
- Включите Actions и необходимые branch protection/status checks в UI GitHub самостоятельно. Dependabot не выполняет автоматическое слияние. Никакие настройки удалённого репозитория этим архивом не изменяются.

## Публикация
Push v-тега запускает сборку без публикации. Ручной Release на теге с create_draft=true создаёт только draft после успешных build/smoke/security jobs. Известные high сейчас блокируют draft намеренно. Просмотрите artifacts, SHA-256, manifest.json, NSIS/ZIP/latest.yml и release notes. Публичную публикацию выполняйте вручную. При обновлении Electron не предлагайте старому runtime ASAR вместо полного установщика.
