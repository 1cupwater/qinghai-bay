@echo off
setlocal
chcp 65001 >nul
title 晴海湾 - 多人联机房间（1V1 / 混战 / 4V4 小队）
cd /d "%~dp0"
set "RUNTIME=node"
"%RUNTIME%" "晴海湾-房间.cjs"
if errorlevel 1 pause
