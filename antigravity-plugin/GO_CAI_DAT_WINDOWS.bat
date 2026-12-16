@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion

set "AUTO_YES=0"
set "SILENT_MODE=0"
for %%A in (%*) do (
    if /i "%%~A"=="--yes" set "AUTO_YES=1"
    if /i "%%~A"=="--silent" set "SILENT_MODE=1"
)

set "DEST_DIR=%USERPROFILE%\.gemini\config\plugins\viet-humanizer"

echo ========================================================================
echo   GO CAI DAT PLUGIN VIET HUMANIZER STUDIO v4.0.0 (WINDOWS)
echo ========================================================================
echo.
if not exist "%DEST_DIR%" (
    echo Khong tim thay plugin viet-humanizer tai "%DEST_DIR%".
    if "!SILENT_MODE!"=="0" pause
    exit /b 0
)

if "!AUTO_YES!"=="0" (
    set "CONFIRM="
    set /p "CONFIRM=Ban co chac chan muon go bo Viet Humanizer Studio v4.0.0? (Y/N): "
    set "CONFIRM=!CONFIRM: =!"
    if /i not "!CONFIRM!"=="Y" (
        echo Da huy thao tac.
        if "!SILENT_MODE!"=="0" pause
        exit /b 0
    )
)

rmdir /s /q "%DEST_DIR%"
if exist "%DEST_DIR%" (
    echo [LOI] Khong the xoa "%DEST_DIR%". Hay dong Antigravity truoc khi go cai dat.
    if "!SILENT_MODE!"=="0" pause
    exit /b 1
)

echo.
echo Da go cai dat thanh cong "%DEST_DIR%".
echo Hay mo lai Antigravity de cap nhat danh sach plugin.
echo.
if "!SILENT_MODE!"=="0" pause
exit /b 0
