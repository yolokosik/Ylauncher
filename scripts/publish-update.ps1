#Requires -Version 5.1
<#
.SYNOPSIS
  YLauncher: синхронизирует исходники в YLauncher-upload, коммитит и отправляет на GitHub.

.DESCRIPTION
  Копирует текущую папку проекта (без node_modules, dist, temp и артефактов сборки)
  в git-клон YLauncher-upload, делает коммит и выполняет git push.
  С ключом -Tag (или при ответе "y" в интерактивном режиме) создаёт и отправляет
  тег v<версия> — GitHub Actions сам соберёт установщик и черновик релиза.

.EXAMPLE
  .\scripts\publish-update.ps1
  .\scripts\publish-update.ps1 -Tag
  .\scripts\publish-update.ps1 -Message "Fix mods scroll" -NoPush
#>
[CmdletBinding()]
param(
  [string]$Message = '',
  [switch]$Tag,
  [switch]$Interactive,
  [switch]$NoPush
)

# Native git/robocopy write progress to stderr; keep ErrorActionPreference at
# Continue and check $LASTEXITCODE explicitly so PowerShell 5.1 never aborts on
# an informational stderr line when output is redirected.
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$upload = Join-Path $root 'YLauncher-upload'
$remote = 'https://github.com/yolokosik/Ylauncher.git'

$pkg = Get-Content (Join-Path $root 'xmcl-electron-app\package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$version = [string]$pkg.version
if (-not $version) { throw 'Не удалось прочитать версию из xmcl-electron-app\package.json.' }
if (-not $Message) { $Message = "YLauncher $version" }
$tagName = "v$version"

function Invoke-Git {
  param([Parameter(ValueFromRemainingArguments = $true)][string[]]$GitArgs)
  & git -C $upload @GitArgs
  if ($LASTEXITCODE -ne 0) {
    throw "git $($GitArgs -join ' ') завершился с ошибкой (код $LASTEXITCODE)."
  }
}

Write-Host "YLauncher $version -> $upload" -ForegroundColor Cyan

# 1. Клон репозитория (один раз)
if (-not (Test-Path (Join-Path $upload '.git'))) {
  Write-Host 'Клонирую репозиторий GitHub...' -ForegroundColor Yellow
  & git clone $remote $upload
  if ($LASTEXITCODE -ne 0) { throw 'Не удалось клонировать репозиторий. Проверьте интернет и Git.' }
}
$origin = & git -C $upload remote get-url origin 2>$null
if (-not $origin) {
  Invoke-Git remote add origin $remote
}

# 2. Копируем исходники (без служебных и сборочных папок)
$excludeDirNames = @(
  'node_modules', 'dist', 'temp', 'YLauncher-upload', '.git', 'coverage',
  'artifacts', 'test-results', 'playwright-report', '.cache', 'bench-out', '.showcase-data',
  '.workbuddy-ai'
)
$excludePaths = @(
  (Join-Path $root 'xmcl-electron-app\build\output'),
  (Join-Path $root 'xmcl-electron-app\meta.json'),
  (Join-Path $root 'e2e\artifacts'),
  (Join-Path $root 'e2e\test-results'),
  (Join-Path $root 'e2e\.showcase-data')
)
# Temp dirs leaked by some runtime tests; never publish them.
$junkPatterns = @('.test-*', '.progressive-install-test-*', '.tmp-*')
Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
  $name = $_.Name
  @($junkPatterns | Where-Object { $name -like $_ }).Count -gt 0
} | ForEach-Object {
  $excludePaths += $_.FullName
}
# Also remove any junk that an earlier run may have copied into the clone.
Get-ChildItem -LiteralPath $upload -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
  $name = $_.Name
  @($junkPatterns | Where-Object { $name -like $_ }).Count -gt 0
} | ForEach-Object {
  if (Test-Path -LiteralPath $_.FullName) {
    [System.IO.Directory]::Delete($_.FullName, $true)
  }
}
$excludeFiles = @(
  'meta.json', '*.log', '*.tsbuildinfo', '*.bak', '*.orig', '*.tmp-*',
  '.env', '.env.*', '*.local.json', 'locales-fixed.zip', 'Thumbs.db', 'desktop.ini'
)

Write-Host 'Копирую файлы проекта...' -ForegroundColor Yellow
$robocopyArgs = @($root, $upload, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/R:1', '/W:1', '/XD')
$robocopyArgs += $excludeDirNames
$robocopyArgs += $excludePaths
$robocopyArgs += '/XF'
$robocopyArgs += $excludeFiles
& robocopy @robocopyArgs | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Не удалось скопировать файлы (robocopy, код $LASTEXITCODE)." }
$global:LASTEXITCODE = 0

# 3. Коммит
Invoke-Git add -A
$status = & git -C $upload status --porcelain
if ($status) {
  Invoke-Git commit -m $Message
  Write-Host "Коммит создан: $Message" -ForegroundColor Green
} else {
  Write-Host 'Новых изменений нет — коммит не нужен.' -ForegroundColor DarkGray
}

# 4. Отправка на GitHub
if (-not $NoPush) {
  Write-Host 'Отправляю на GitHub (при первом запуске откроется окно входа GitHub)...' -ForegroundColor Yellow
  & git -C $upload push origin HEAD
  if ($LASTEXITCODE -ne 0) {
    throw 'git push не выполнен. Войдите в GitHub в открывшемся окне и запустите скрипт ещё раз — коммит уже готов.'
  }
  Write-Host 'Исходники отправлены на GitHub.' -ForegroundColor Green
}

# 5. Тег релиза (необязательно)
if ($Interactive -and -not $Tag -and -not $NoPush) {
  $answer = Read-Host "Создать тег $tagName и запустить сборку релиза на GitHub? [y/N]"
  if ($answer -match '^[yYдД]') { $Tag = $true }
}
if ($Tag) {
  $existingTag = & git -C $upload tag --list $tagName
  if (-not $existingTag) {
    Invoke-Git tag $tagName
    Write-Host "Создан тег $tagName." -ForegroundColor Green
  } else {
    Write-Host "Тег $tagName уже существует." -ForegroundColor DarkGray
  }
  if (-not $NoPush) {
    & git -C $upload push origin "refs/tags/$tagName"
    if ($LASTEXITCODE -ne 0) { throw "Не удалось отправить тег $tagName на GitHub." }
    Write-Host "Тег $tagName отправлен. Откройте GitHub -> Actions -> Release и дождитесь сборки." -ForegroundColor Green
  }
}

Write-Host 'Готово.' -ForegroundColor Cyan
