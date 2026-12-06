@echo off
chcp 65001 >nul
title Meme-mall
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js saknas. Installera LTS-versionen fran https://nodejs.org
  echo  och dubbelklicka sedan pa start.bat igen.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo  Installerar ^(forsta gangen tar det en minut^)...

  call npm install
  if errorlevel 1 (
    echo  Installationen misslyckades.
    pause
    exit /b 1
  )
)

echo.
echo  Startar sidan... webblasaren oppnas automatiskt.
echo  Stang det har fonstret for att stoppa.
echo.
call npm run dev
pause
