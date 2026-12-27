@echo off
setlocal
chcp 65001 >nul
title 晴海湾 - 多人联机大厅
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo 未检测到 Node.js 20 或更新版本。单机模式可直接打开「晴海湾.html」。
 pause
 exit /b 1
)
if not exist "晴海湾.html" (
 echo 找不到游戏页面「晴海湾.html」，请从完整游戏包中启动大厅。
 pause
 exit /b 1
)
node "晴海湾-房间.cjs"
if errorlevel 1 pause
