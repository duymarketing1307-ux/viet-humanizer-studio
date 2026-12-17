@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion

set "SILENT_MODE=0"
if /i "%~1"=="--silent" set "SILENT_MODE=1"

echo ========================================================================
echo   VIET HUMANIZER STUDIO v5.0.0 - TRINH CAI DAT 1 CHAM (WINDOWS)
echo   Plugin Antigravity 0%% AI + Google E-E-A-T + Check Dao Van (viethumanizer.io.vn)
echo ========================================================================
echo.

set "SCRIPT_DIR=%~dp0"
set "SRC_DIR=%SCRIPT_DIR%viet-humanizer"
set "DEST_ROOT=%USERPROFILE%\.gemini\config\plugins"
set "DEST_DIR=%DEST_ROOT%\viet-humanizer"

if not exist "%SRC_DIR%\plugin.json" (
    echo [LOI] Khong tim thay thu muc "viet-humanizer\plugin.json" canh file cai dat!
    echo.
    echo LUU Y: Hay GIAI NEN ^(Extract All^) toan bo file .zip ra thu muc rieng truoc,
    echo        sau do moi bam dup vao file CAI_DAT_WINDOWS.bat nay.
    echo.
    if "!SILENT_MODE!"=="0" pause
    exit /b 1
)

echo [1/3] Dang tao thu muc plugin tai:
echo       "%DEST_DIR%"
if not exist "%DEST_ROOT%" mkdir "%DEST_ROOT%"

if exist "%DEST_DIR%" (
    echo       Phat hien ban cu - dang cap nhat de sach se len v5.0.0...
    rmdir /s /q "%DEST_DIR%"
)

echo [2/3] Dang sao chep toan bo Plugin, Skill, Subagent va Script...
robocopy "%SRC_DIR%" "%DEST_DIR%" /E /XD __pycache__ /XF *.pyc /NFL /NDL /NJH /NJS /NC /NS >nul
if %ERRORLEVEL% GEQ 8 (
    echo [LOI] Khong the sao chep file vao "%DEST_DIR%". Hay kiem tra quyen ghi thu muc.
    if "!SILENT_MODE!"=="0" pause
    exit /b 1
)

echo       Sao chep thanh cong.
echo.
echo [3/3] Dang kiem tra Python 3 ^(dung cho bo do 5 truc E-E-A-T ^& Check Dao Van^)...
set "PY_CMD="
where python >nul 2>&1 && (
    python -c "import sys; assert sys.version_info >= (3, 9)" >nul 2>&1 && set "PY_CMD=python"
)
if not defined PY_CMD (
    where py >nul 2>&1 && (
        py -3 -c "import sys; assert sys.version_info >= (3, 9)" >nul 2>&1 && set "PY_CMD=py -3"
    )
)

if defined PY_CMD (
    for /f "delims=" %%V in ('%PY_CMD% --version 2^>^&1') do set "PY_VER=%%V"
    echo       Da phat hien: !PY_VER! ^(OK^)
    set "PY_ERR=0"
    %PY_CMD% -B -c "import ast, pathlib; [ast.parse(pathlib.Path(p).read_text(encoding='utf-8')) for p in [r'%DEST_DIR%\skills\viet-humanizer\scripts\analyze_human_score.py', r'%DEST_DIR%\skills\viet-humanizer\scripts\check_plagiarism.py', r'%DEST_DIR%\skills\viet-humanizer\scripts\render_scorecard.py', r'%DEST_DIR%\skills\viet-humanizer\scripts\perturb_humanizer.py']]" >nul 2>&1
    if !ERRORLEVEL! NEQ 0 set "PY_ERR=1"
    if !PY_ERR! EQU 0 (
        echo       Kiem tra 4 script Python ^(5 truc + Check Dao Van + Scorecard^): HOP LE 100%%.
    ) else (
        echo [CANH BAO] Mot so script kiem tra cu phap bi loi, hay bao lai truong nhom.
        if "!SILENT_MODE!"=="0" pause
        exit /b 1
    )
) else (
    echo [CANH BAO] May cua ban CHUA cai Python 3 ^(hoac chua them vao PATH^).
    echo       Plugin da cai xong, NHUNG de bo do 5 truc E-E-A-T va Scorecard hoat dong,
    echo       hay cai Python 3 mien phi tai: https://www.python.org/downloads/
    echo       ^(Luu y: Nho tich chon "Add python.exe to PATH" luc cai dat.^)
)

echo.
echo ========================================================================
echo   CAI DAT HOAN TAT - VIET HUMANIZER STUDIO v5.0.0 DA SAN SANG
echo ========================================================================
echo   Cach dung ngay trong Antigravity ^(hoac Web App: https://viethumanizer.io.vn^):
echo   1. Mo ^(hoac khoi dong lai^) ung dung Antigravity tren may cua ban.
echo   2. Vao muc Customizations / Plugins kiem tra "Viet Humanizer Studio" dang BAT.
echo   3. Dan bai viet tu ChatGPT/Gemini vao khung chat va nhan:
echo      "Humanize bai nay theo giong bds-thuc-dia v5.0, giu tu khoa chinh: [Tu khoa]"
echo      hoac: "Check dao van bai nay (DeepSearch Web / so sanh nguon)"
echo ========================================================================
echo.
if "!SILENT_MODE!"=="0" pause
exit /b 0
