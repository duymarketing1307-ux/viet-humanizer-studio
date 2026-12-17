#!/usr/bin/env bash
set -euo pipefail

echo "========================================================================"
echo "  VIET HUMANIZER STUDIO v5.0.0 - CAI DAT 1 CHAM (macOS / Linux)"
echo "  Plugin Antigravity 0% AI + Google E-E-A-T + Check Dao Van (viethumanizer.io.vn)"
echo "========================================================================"
echo ""

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="${SCRIPT_DIR}/viet-humanizer"
DEST_ROOT="${HOME}/.gemini/config/plugins"
DEST_DIR="${DEST_ROOT}/viet-humanizer"

if [ ! -f "${SRC_DIR}/plugin.json" ]; then
  echo "[LOI] Khong tim thay thu muc 'viet-humanizer/plugin.json' canh file cai dat!"
  echo "Hay giai nen toan bo file .zip truoc khi chay script nay."
  exit 1
fi

echo "[1/3] Tao thu muc plugin tai: ${DEST_DIR}"
mkdir -p "${DEST_ROOT}"
rm -rf "${DEST_DIR}"

echo "[2/3] Sao chep Plugin, Skill, Subagent va Script..."
cp -R "${SRC_DIR}" "${DEST_DIR}"
find "${DEST_DIR}" -name "__pycache__" -type d -exec rm -rf {} + 2>/dev/null || true
find "${DEST_DIR}" -name "*.pyc" -type f -delete 2>/dev/null || true
echo "      Sao chep thanh cong!"
echo ""

echo "[3/3] Kiem tra Python 3 (bo do 5 truc E-E-A-T & Scorecard)..."
if command -v python3 >/dev/null 2>&1; then
  PY_VER="$(python3 --version 2>&1)"
  echo "      Da phat hien: ${PY_VER} (OK)"
  python3 -B -c "import ast, pathlib; [ast.parse(pathlib.Path(p).read_text(encoding='utf-8')) for p in ['${DEST_DIR}/skills/viet-humanizer/scripts/analyze_human_score.py', '${DEST_DIR}/skills/viet-humanizer/scripts/check_plagiarism.py', '${DEST_DIR}/skills/viet-humanizer/scripts/render_scorecard.py', '${DEST_DIR}/skills/viet-humanizer/scripts/perturb_humanizer.py']]"
  echo "      Kiem tra 4 script Python (5 truc + Check Dao Van + Scorecard): HOP LE 100%!"
else
  echo "[CANH BAO] Chua tim thay python3 tren may."
  echo "      Hay cai Python 3 (macOS: 'brew install python3' hoac https://www.python.org/downloads/)"
fi

echo ""
echo "========================================================================"
echo "  CAI DAT HOAN TAT! VIET HUMANIZER STUDIO v5.0.0 DA SAN SANG"
echo "  Web App chinh thuc: https://viethumanizer.io.vn"
echo "  Hay khoi dong lai Antigravity va bat dau dung ngay trong khung chat."
echo "========================================================================"
