@echo off
chcp 65001 >nul
title Remuz
cd /d "%~dp0"
set "PATH=%USERPROFILE%\.local\bin;%PATH%"
where uv >nul 2>nul
if errorlevel 1 (
  echo Installing the setup helper ^(uv^). This happens only once...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://astral.sh/uv/install.ps1 | iex"
)
where uv >nul 2>nul
if errorlevel 1 (
  echo.
  echo Could not install uv. Check your internet connection and try again.
  pause
  exit /b 1
)
echo Starting Remuz. The first start downloads about 1 GB and can take several minutes...
uv run app.py
if errorlevel 1 pause
