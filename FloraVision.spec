# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller --onedir specification for FloraVision AI v5.2.0-rc.2 (Windows x64).

Compatible with Python 3.15 and PyInstaller >= 6.21.0.

Build command:
    .venv\\Scripts\\python.exe -m PyInstaller --noconfirm --workpath "$env:TEMP\\fv_pyi_build" FloraVision.spec
"""

from pathlib import Path
from PyInstaller.utils.hooks import (
    collect_data_files,
    collect_dynamic_libs,
    collect_submodules,
)

project_root = Path(SPECPATH)

datas = [
    (str(project_root / "assets" / "models"), "assets/models"),
    (str(project_root / "assets" / "ui"), "assets/ui"),
    (str(project_root / "assets" / "flowers"), "assets/flowers"),
    (str(project_root / "config"), "config"),
]
datas += collect_data_files("mediapipe", include_py_files=False)

# Explicitly bundle mediapipe native DLLs (e.g., tasks/c/libmediapipe.dll)
binaries = collect_dynamic_libs("mediapipe")

hiddenimports = collect_submodules("mediapipe") + [
    "PySide6.QtSvg",
    "PySide6.QtSvgWidgets",
    "PIL.Image",
    "pyautogui",
]

excludes = [
    "pytest",
    "mouseinfo",
    "tkinter",
    "tkinter.test",
    "PySide6.QtWebEngineCore",
    "PySide6.QtWebEngineWidgets",
    "PySide6.QtWebEngineQuick",
    "PySide6.QtPdf",
    "PySide6.QtPdfWidgets",
    "PySide6.Qt3DCore",
    "PySide6.Qt3DRender",
    "PySide6.Qt3DExtras",
    "PySide6.Qt3DInput",
    "PySide6.Qt3DLogic",
    "PySide6.Qt3DAnimation",
    "PySide6.QtQml",
    "PySide6.QtQuick",
    "PySide6.QtQuickWidgets",
    "PySide6.QtSql",
    "PySide6.QtMultimedia",
    "PySide6.QtMultimediaWidgets",
    "PySide6.QtCharts",
    "PySide6.QtDataVisualization",
    "PySide6.QtWebSockets",
    "PySide6.QtBluetooth",
    "PySide6.QtNfc",
    "PySide6.QtPositioning",
    "PySide6.QtLocation",
    "PySide6.QtSensors",
    "PySide6.QtSerialPort",
    "PySide6.QtTest",
    "PySide6.QtDesigner",
    "PySide6.QtHelp",
    "PySide6.QtOpenGLWidgets",
    "PySide6.QtScxml",
    "PySide6.QtStateMachine",
    "PySide6.QtSpatialAudio",
    "PySide6.QtTextToSpeech",
    "PySide6.QtVirtualKeyboard",
    "PySide6.QtRemoteObjects",
    "PySide6.QtHttpServer",
]

# Compliance & architecture filter: drop unused GPL-3.0-only QtVirtualKeyboard
# (pulled indirectly via platforminputcontexts plugin), unused QML/Quick/PDF Qt DLLs,
# and non-x64 / proprietary Steinberg ASIO PortAudio binaries (*-asio.dll).
_EXCLUDED_ENTRY_SUBSTRINGS = (
    "qtvirtualkeyboardplugin.dll",
    "qt6virtualkeyboard",
    "qt6qml",
    "qt6quick",
    "qt6pdf",
    "imageformats/qpdf.dll",
    "libportaudio32bit",
    "libportaudioarm64",
    "-asio.dll",
)


def _keep_entry(entry) -> bool:
    dest = str(entry[0]).replace("\\", "/").lower()
    src = str(entry[1]).replace("\\", "/").lower()
    return not any(tok in dest or tok in src for tok in _EXCLUDED_ENTRY_SUBSTRINGS)


a = Analysis(
    [str(project_root / "main.py")],
    pathex=[str(project_root)],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=excludes,
    noarchive=False,
)

a.binaries = [b for b in a.binaries if _keep_entry(b)]
a.datas = [d for d in a.datas if _keep_entry(d)]

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="FloraVisionAI",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    icon=str(project_root / "assets" / "ui" / "app_icon.ico"),
    version=str(project_root / "version_info.txt"),
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=False,
    upx_exclude=[],
    name="FloraVisionAI",
)
