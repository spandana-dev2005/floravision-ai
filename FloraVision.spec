# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller --onedir specification for FloraVision AI (Python 3.15 compatible >= 6.21.0).

Build command:
    .venv\\Scripts\\python.exe -m PyInstaller --noconfirm --clean FloraVision.spec
"""

from pathlib import Path
from PyInstaller.utils.hooks import collect_data_files, collect_submodules

project_root = Path(SPECPATH)

datas = [
    (str(project_root / "assets" / "models"), "assets/models"),
    (str(project_root / "assets" / "ui"), "assets/ui"),
    (str(project_root / "assets" / "flowers"), "assets/flowers"),
    (str(project_root / "config"), "config"),
]
datas += collect_data_files("mediapipe", include_py_files=False)

hiddenimports = collect_submodules("mediapipe") + [
    "PySide6.QtSvg",
    "PySide6.QtSvgWidgets",
    "PIL.Image",
    "pyautogui",
]

a = Analysis(
    [str(project_root / "main.py")],
    pathex=[str(project_root)],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=["pytest", "tkinter.test"],
    noarchive=False,
)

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
