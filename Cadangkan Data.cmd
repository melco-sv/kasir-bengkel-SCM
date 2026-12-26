@echo off
title Cadangan data kasir
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0cadangkan-data.ps1" %*
pause
