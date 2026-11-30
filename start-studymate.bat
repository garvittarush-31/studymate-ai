@echo off
title StudyMate launcher
echo Starting StudyMate AI...
echo.
echo Stopping any old StudyMate server/website still running...
for /f "tokens=5" %%a in (netstat -aon ^| findstr ":5000 " ^| findstr LISTENING) do taskkill /PID %%a /F >/dev/null 2>&1
for /f "tokens=5" %%a in (netstat -aon ^| findstr ":5173 " ^| findstr LISTENING) do taskkill /PID %%a /F >/dev/null 2>&1
timeout /t 2 /nobreak >nul
cd /d "%~dp0server"
start "StudyMate SERVER (keep open)" cmd /k npm run dev
cd /d "%~dp0client"
start "StudyMate WEBSITE (keep open)" cmd /k npm run dev
echo Waiting for both to start...
timeout /t 8 /nobreak >nul
start "" http://localhost:5173
exit
