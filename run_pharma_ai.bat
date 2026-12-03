@echo off
echo ========================================================
echo        Starting PharmaAI Platform (All Services)
echo ========================================================

REM 1. Start Ollama if not running
echo [1/3] Checking Ollama Service...
powershell -Command if (!(Get-Process -Name '*ollama*' -ErrorAction SilentlyContinue)) { exit 1 } else { exit 0 }
if %ERRORLEVEL% NEQ 0 (
    echo Starting Ollama server in background...
    set OLLAMA_MODELS=E:\Ollama\models
    set OLLAMA_ORIGINS=*
    start "Ollama Service" /min E:\Ollama\ollama.exe serve
    ping 127.0.0.1 -n 4 >nul
) else (
    echo Ollama service is already running.
)

REM 2. Start Backend
echo [2/3] Starting FastAPI Backend on port 8000...
start "PharmaAI Backend" /min powershell -NoExit -Command "& '%~dp0backend\.venv\Scripts\python.exe' -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload"

REM 3. Start Frontend
echo [3/3] Starting Vite Frontend on port 5173...
start "PharmaAI Frontend" /min powershell -NoExit -Command "Set-Location '%~dp0frontend'; npm run dev -- --host 127.0.0.1"

echo.
echo All services launched!
echo - Frontend: http://localhost:5173
echo - Backend:  http://localhost:8000/docs
echo - Ollama:   http://127.0.0.1:11434
echo ========================================================
