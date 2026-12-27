$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'This smoke test requires Windows' }
$version = node -p "require('./xmcl-electron-app/package.json').version"
$installer = (Resolve-Path "xmcl-electron-app/build/output/yolo-$version-win32-x64.exe").Path
$root = Join-Path ([IO.Path]::GetTempPath()) ("YLauncher-smoke-" + [guid]::NewGuid().ToString('N'))
$installDir = Join-Path $root 'Лаунчер с пробелами'
New-Item -ItemType Directory -Path $root | Out-Null
try {
  # NSIS requires /D as the final argument, without embedded quotes.
  $proc = Start-Process -FilePath $installer -ArgumentList "/S /D=$installDir" -PassThru -Wait
  if ($proc.ExitCode -ne 0) { throw "Installer failed: $($proc.ExitCode)" }
  $exe = Join-Path $installDir 'Ylauncher.exe'
  if (!(Test-Path -LiteralPath $exe)) { throw 'Installed executable is missing' }
  $env:YLAUNCHER_E2E_EXECUTABLE = $exe
  # Existing fixture isolates user/game data and never logs into real accounts.
  pnpm test:e2e:release
  if ($LASTEXITCODE -ne 0) { throw "Installed-app tests failed: $LASTEXITCODE" }
} finally {
  Remove-Item Env:YLAUNCHER_E2E_EXECUTABLE -ErrorAction SilentlyContinue
  if (Test-Path -LiteralPath $installDir) {
    $uninstallers = @(Get-ChildItem -LiteralPath $installDir -Filter '*ninstall*.exe' -File)
    if ($uninstallers.Count -eq 1) {
      $uninstall = Start-Process -FilePath $uninstallers[0].FullName -ArgumentList '/S' -PassThru -Wait
      if ($uninstall.ExitCode -ne 0) { throw "Uninstaller failed: $($uninstall.ExitCode)" }
      for ($i = 0; $i -lt 100 -and (Test-Path (Join-Path $installDir 'Ylauncher.exe')); $i++) { Start-Sleep -Milliseconds 200 }
      if (Test-Path (Join-Path $installDir 'Ylauncher.exe')) { throw 'Uninstaller did not remove the executable' }
    } else { throw 'Could not identify the installed uninstaller' }
  }
  if (Test-Path -LiteralPath $root) { Remove-Item -LiteralPath $root -Recurse -Force }
}
