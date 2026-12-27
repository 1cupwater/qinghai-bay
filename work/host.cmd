@echo off
setlocal
chcp 65001 >nul
title 晴海湾 - 双人房间
cd /d "%~dp0"
set "RUNTIME=node"
"%RUNTIME%" "晴海湾-房间.cjs"
if errorlevel 1 pause
