@echo off
setlocal
REM FloraVision AI - Reproducible Windows Environment Setup

set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"
set "VENV_DIR=%PROJECT_DIR%\.venv"
set "VENV_PYTHON=%VENV_DIR%\Scripts\python.exe"

if not exist "%VENV_PYTHON%" (
    echo Creating virtual environment in "%VENV_DIR%" ...
    python -m venv "%VENV_DIR%"
    if errorlevel 1 (
        echo [ERROR] Failed to create virtual environment. Ensure Python 3.10+ is on PATH.
        pause
        exit /b 1
    )
)

echo Upgrading pip and installing FloraVision AI dependencies...
"%VENV_PYTHON%" -m pip install --upgrade pip
"%VENV_PYTHON%" -m pip install -r "%PROJECT_DIR%\requirements.txt"
if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
)

echo Verifying package integrity...
"%VENV_PYTHON%" -m pip check
"%VENV_PYTHON%" -c "import PySide6, cv2, mediapipe, numpy, PIL, pyautogui; print('All imports verified successfully.')"
if errorlevel 1 (
    echo [ERROR] Import verification failed.
    pause
    exit /b 1
)

echo.
echo [OK] FloraVision AI environment is ready. Run launch_flora.bat to start.
pause
exit /b 0
