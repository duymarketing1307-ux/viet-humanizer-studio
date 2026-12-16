@echo off
chcp 65001 >nul
setlocal

set "DEST_DIR=%USERPROFILE%\.gemini\config\plugins\viet-humanizer"

echo ========================================================================
echo   GO CAI DAT PLUGIN VIET HUMANIZER STUDIO (WINDOWS)
echo ========================================================================
echo.
if not exist "%DEST_DIR%" (
    echo Khong tim thay plugin viet-humanizer tai "%DEST_DIR%".
    pause
    exit /b 0
)

set /p "CONFIRM=Ban co chac chan muon go bo Viet Humanizer Studio? (Y/N): "
if /i not "%CONFIRM%"=="Y" (
    echo Da huy thao tac.
    pause
    exit /b 0
)

rmdir /s /q "%DEST_DIR%"
echo.
echo Da go cai dat thanh cong "%DEST_DIR%".
echo Hay mo lai Antigravity de cap nhat danh sach plugin.
echo.
pause
exit /b 0
