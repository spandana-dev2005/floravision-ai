@echo off
setlocal
REM FloraVision AI - Windows Launcher
REM Resolves project directory safely (supports spaces in path).

set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"
set "VENV_PYTHON=%PROJECT_DIR%\.venv\Scripts\python.exe"

if not exist "%VENV_PYTHON%" (
    echo [ERROR] Project virtual environment not found at:
    echo         "%VENV_PYTHON%"
    echo Run setup_windows.bat first to create .venv and install dependencies.
    pause
    exit /b 1
)

"%VENV_PYTHON%" -c "import PySide6, cv2, mediapipe, numpy, PIL, pyautogui" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Missing required Python packages inside .venv.
    echo Run setup_windows.bat or:
    echo   "%VENV_PYTHON%" -m pip install -r "%PROJECT_DIR%\requirements.txt"
    pause
    exit /b 1
)

pushd "%PROJECT_DIR%"
"%VENV_PYTHON%" "%PROJECT_DIR%\main.py"
set "EXIT_CODE=%ERRORLEVEL%"
popd

if not "%EXIT_CODE%"=="0" (
    echo.
    echo [!] FloraVision AI exited with code %EXIT_CODE%. Check logs\floravision.log for details.
    pause
)
exit /b %EXIT_CODE%
