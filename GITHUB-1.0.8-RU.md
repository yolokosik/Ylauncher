# YLauncher 1.0.8: как выложить на GitHub

Репозиторий проекта: **https://github.com/yolokosik/Ylauncher**. Архив — это исходники, а не готовый `.exe`. Готовый установщик собирает GitHub Actions после отправки тега.

## 0. Что нужно один раз

1. Установить [Git для Windows](https://git-scm.com/download/win) (все галочки по умолчанию).
2. Установить [Node.js 24](https://nodejs.org) и включить pnpm: `corepack enable` (в PowerShell).
3. Войти в свой аккаунт GitHub. При первом `git push` откроется окно браузера для входа — пароль в консоль вводить не нужно.

## 1. Скачать свой репозиторий в новую папку

Открой PowerShell в папке, где будешь работать (например, `D:\Projects`):

```powershell
git clone https://github.com/yolokosik/Ylauncher.git YLauncher-upload
cd YLauncher-upload
git branch --show-current
```

Последняя команда покажет имя основной ветки (обычно `main` или `master`) — запомни его.

## 2. Скопировать новые файлы

1. Распакуй архив `YLauncher-1.0.8-source.zip` в отдельную папку.
2. Открой распакованную папку `YLauncherTEST` и скопируй **всё её содержимое** (включая скрытые `.github`, `.gitignore`) в папку `YLauncher-upload`, соглашаясь на замену.
3. Не трогай папку `.git` внутри `YLauncher-upload`.
4. Не копируй `node_modules`, `dist`, `build/output`, `.env` и личные файлы, если они у тебя появились.

## 3. Проверить, что всё собирается (рекомендуется)

```powershell
pnpm install --frozen-lockfile
pnpm check
pnpm lint
pnpm exec vitest run --maxWorkers=2
```

Если какая-то команда завершилась ошибкой — не отправляй изменения, сначала разберись с ошибкой.

## 4. Отправить исходники на GitHub

```powershell
git status
git add .
git commit -m "YLauncher 1.0.8: новый интерфейс по умолчанию, ребрендинг YOLO"
git push origin HEAD
```

- `git status` покажет изменённые файлы — пробеги глазами, чтобы не было паролей, токенов и `.env`.
- Если `push` отклонён (на GitHub есть изменения, которых нет у тебя), выполни `git pull --rebase origin ИМЯ_ВЕТКИ`, затем снова `git push origin HEAD`. **Не используй `--force`.**

Альтернатива без консоли: [GitHub Desktop](https://desktop.github.com) → *File → Clone repository* → скопировать файлы как в шаге 2 → написать сообщение коммита → **Commit** → **Push origin**. Загружать проект через сайт («Add file → Upload files») не стоит: там лимит 100 файлов за раз, а в проекте их больше 2000.

## 5. Собрать и выпустить релиз 1.0.8

Версия в `xmcl-electron-app/package.json` уже **1.0.8**, поэтому тег должен быть ровно `v1.0.8`:

```powershell
git tag v1.0.8
git push origin v1.0.8
```

После этого на GitHub:

1. **Actions → Release** — дождись зелёной галочки (сборка Windows занимает время).
2. Чтобы создать черновик релиза: **Actions → Release → Run workflow**, в списке выбери тег **`v1.0.8`**, включи **create_draft** → **Run workflow**.
3. **Releases** — открой черновик `v1.0.8`, проверь файлы (`yolo-1.0.8-win32-x64.exe`, ZIP, `latest.yml` и т. д.), допиши описание из `CHANGELOG.md`.
4. Скачай `.exe`, проверь установку на своём компьютере и только потом нажми **Publish release**.

Важно:
- Файлы `latest.yml`, `.blockmap`, `manifest.json` и контрольные суммы не удаляй и не переименовывай — по ним работает автообновление.
- Если тег `v1.0.8` уже опубликован, не перезаписывай его. Для новых правок поднимай версию (1.0.9) и создавай новый тег.
- Если сборка в Actions упала — открой упавший шаг, там будет текст ошибки.

## Что можно настроить в репозитории (необязательно)

**Settings → Secrets and variables → Actions**:
- `CURSEFORGE_API_TOKEN` — ключ CurseForge для поиска модов CurseForge;
- `WINDOWS_CSC_LINK`, `WINDOWS_CSC_KEY_PASSWORD` и переменная `WINDOWS_PUBLISHER` — только если у тебя есть свой сертификат подписи. Без подписи Windows SmartScreen может показывать предупреждение — это нормально для неподписанных программ.

Никогда не публикуй токены и пароли в коде, в описании релиза или в чатах.
