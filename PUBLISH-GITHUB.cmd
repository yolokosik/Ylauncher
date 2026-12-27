@echo off
setlocal
chcp 65001 >nul
title YLauncher - publish update to GitHub
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\publish-update.ps1" -Interactive %*
if errorlevel 1 (
  echo.
  echo Update failed. Read the message above.
) else (
  echo.
  echo Finished.
)
pause
