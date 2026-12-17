#!/usr/bin/env python3
"""
Viet Humanizer Studio — Post-LLM Statistical Perturbation Engine (perturb_humanizer.py)
Applies context-safe, 100%-clean Vietnamese lexical tail-token shifts and subtle clause-boundary
adjustments OUTSIDE the LLM's autoregressive softmax distribution to disrupt neural AI classifiers
(Quetext, GPTZero, ZeroGPT, QuillBot) without ever using zero-width chars, homoglyphs, or broken grammar.
"""

from __future__ import annotations

import argparse
import hashlib
import random
import re
import sys
from pathlib import Path
from typing import List, Tuple

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


# Context-safe, natural Vietnamese tail-token substitutions.
# Each entry: (regex_pattern, [natural_alternatives], probability_of_shift)
# Strictly preserves meaning and idiomatic Vietnamese grammar while moving tokens
# off the LLM's #1 highest-probability manifold.
LEXICAL_SHIFTS: List[Tuple[str, List[str], float]] = [
    # Quantifiers & approximations
    (r"\bkhoảng\s+(?=\d)", ["tầm ", "cỡ ", "chừng ", "độ "], 0.65),
    (r"\bước tính\s+", ["tính sơ ", "nhắm chừng ", "tầm "], 0.65),
    (r"\bnhiều\s+(?=người|khách|dự án|tuyến|bệnh viện|trường)", ["không ít ", "khá nhiều ", "khối "], 0.55),
    (r"\bmột số\s+", ["vài ", "một vài ", "dăm ba "], 0.55),
    (r"\bgần như\s+", ["hầu như ", "coi như ", "xem như "], 0.55),
    (r"\bphần lớn\s+", ["đa số ", "hầu hết ", "chủ yếu "], 0.50),
    (r"\brất\s+(?=hiếm|lớn|đông|tiện|gần|nhiều|rõ|kỹ|khó|dễ|tốt|cao)", ["khá ", "cực ", "tương đối "], 0.55),

    # Discourse connectors & hedges (de-smoothing LLM predictability)
    (r"(?<=^)\s*Tuy nhiên,\s+", ["Có điều, ", "Nhưng mà ", "Dù thế, ", "Nói đi cũng phải nói lại, "], 0.75),
    (r"(?<=[.!?]\s)Tuy nhiên,\s+", ["Có điều, ", "Nhưng mà ", "Dù thế, "], 0.75),
    (r"(?<=[.!?]\s)Vì vậy,\s+", ["Bởi thế, ", "Thành ra ", "Cũng vì vậy mà "], 0.70),
    (r"(?<=[.!?]\s)Do đó,\s+", ["Thành ra ", "Bởi vậy, ", "Cho nên "], 0.70),
    (r"(?<=[.!?]\s)Hiện nay,\s+", ["Bây giờ, ", "Tới lúc này, ", "Hiện tại thì "], 0.70),
    (r"(?<=[.!?]\s)Hiện tại,\s+", ["Bây giờ, ", "Lúc này, ", "Tới nay, "], 0.70),
    (r"(?<=[.!?]\s)Thực tế,\s+", ["Thật ra ", "Nói thật là ", "Ra thực tế mới thấy "], 0.65),
    (r"(?<=[.!?]\s)Đặc biệt,\s+", ["Riêng khoản ", "Nhất là ", "Chưa nói tới chuyện "], 0.60),
    (r"(?<=[.!?]\s)Ngoài ra,\s+", ["Thêm nữa, ", "Cạnh đó, ", "Chưa hết, "], 0.80),

    # High-probability LLM verbs / phrases -> grounded everyday Vietnamese
    (r"\bdi chuyển đến\b", ["chạy qua", "đi sang", "qua bên"], 0.65),
    (r"\bdi chuyển tới\b", ["chạy tới", "đi sang", "ra tới"], 0.65),
    (r"\bdi chuyển\b", ["đi lại", "chạy xe"], 0.55),
    (r"\bkhu vực này\b", ["đoạn này", "khu này", "chỗ này"], 0.65),
    (r"\bxung quanh khu vực\b", ["quanh khu này", "loanh quanh đoạn này", "bọc quanh khu đất"], 0.65),
    (r"\bđối với\b", ["với", "riêng với", "xét với"], 0.55),
    (r"\bđược xem là\b", ["coi như", "có thể tính là", "được xếp vào diện"], 0.65),
    (r"\bđược đánh giá là\b", ["thường được nhìn nhận là", "hay được đánh giá là", "khá nhiều người xem là"], 0.60),
    (r"\bphù hợp với\b", ["hợp với", "khớp với", "vừa tầm với"], 0.60),
    (r"\bthời gian di chuyển\b", ["lúc chạy xe", "quãng đường đi lại", "thời gian đi"], 0.65),
    (r"\btrong bán kính\b", ["loanh quanh bán kính", "chỉ trong vòng", "gói gọn trong tầm"], 0.55),
    (r"\bgiờ cao điểm\b", ["lúc tan tầm", "khung giờ kẹt xe", "giờ đi làm về"], 0.50),
    (r"\bnhà đầu tư\b", ["người bỏ vốn", "giới mua đất", "khách đầu tư"], 0.40),
    (r"\bngười mua ở thực\b", ["khách mua để ở", "gia đình mua ở", "người tìm nhà ở thật"], 0.45),
    (r"\bsở hữu\b", ["có sẵn", "nắm trong tay", "đang có"], 0.55),
    (r"\btập trung\b", ["dồn về", "gom quanh", "nằm san sát"], 0.45),
    (r"\bdễ dàng\b", ["khá gọn", "đỡ vất vả", "không mấy khó"], 0.60),
    (r"\bthông thường\b", ["bình thường", "theo lệ thường"], 0.55),
    (r"\bhiện hữu\b", ["đã có từ lâu", "sẵn có ngoài thực tế", "đang hoạt động sẵn"], 0.60),
    (r"\btương đối\b", ["khá", "cũng tạm", "tầm"], 0.45),
    (r"\bquan trọng nhất\b", ["đáng giá nhất", "ăn tiền nhất", "chính yếu nhất"], 0.55),
    (r"\byếu tố\b", ["điểm", "khía cạnh", "mặt"], 0.45),
    (r"\btiềm năng\b", ["dư địa", "cửa sáng", "biên độ"], 0.45),
    (r"\bkhả năng kết nối\b", ["đường sá đi lại", "chuyện đi qua các quận", "mạng lưới đường nối"], 0.65),

    # Anti-LLM "fake-expert copywriter" buzzwords cleanup
    (r"\bdân làm nghề\b", ["anh em môi giới", "người theo dõi thị trường", "mấy người hay đi săn đất"], 0.85),
    (r"\bbài toán khai thác\b", ["chuyện mua ở hay cho thuê", "khả năng dùng thực tế", "hướng khai thác"], 0.85),
    (r"\btệp khách\b", ["nhóm khách", "đối tượng mua"], 0.90),
    (r"\bchờ bánh vẽ\b", ["đợi quy hoạch trên giấy", "chờ tiện ích vẽ trên phối cảnh"], 0.85),
    (r"\blõi nội đô cũ\b", ["khu trung tâm lâu đời", "vùng nội thành cũ"], 0.70),
    (r"\bhạ tầng dân sinh trọng điểm\b", ["bệnh viện, trường học lớn", "tiện ích phục vụ đời sống hằng ngày"], 0.90),
    (r"\btính chuyện xuống tiền\b", ["quyết định mua", "cân nhắc bỏ tiền"], 0.80),
]


def protect_spans(text: str, keywords: List[str]) -> Tuple[str, List[Tuple[str, str]]]:
    """Masks headings, numbers with units, and required SEO keywords so they are never modified."""
    tokens: List[Tuple[str, str]] = []

    def add_mask(match: re.Match) -> str:
        placeholder = f"__VHPROT_{len(tokens)}__"
        tokens.append((placeholder, match.group(0)))
        return placeholder

    # 1. Mask Markdown heading lines completely
    masked = re.sub(r"(?m)^#{1,6}\s+.*$", add_mask, text)

    # 2. Mask required SEO keywords (case-insensitive, longest first)
    for kw in sorted([k.strip() for k in keywords if k.strip()], key=len, reverse=True):
        masked = re.sub(re.escape(kw), add_mask, masked, flags=re.IGNORECASE)

    # 3. Mask proper multi-word names (capitalized Vietnamese phrases inside sentences)
    vi_u = "A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ"
    vi_l = "a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"
    masked = re.sub(
        rf"(?<!^)(?<![.!?:\n]\s)\b(?:[{vi_u}][{vi_l}0-9]+(?:\s+[{vi_u}][{vi_l}0-9]+){{1,4}})\b",
        add_mask,
        masked,
        flags=re.MULTILINE,
    )

    # 4. Mask numbers & measurements
    masked = re.sub(r"\b\d+(?:[.,]\d+)*\s*(?:ha|m2|m²|km|phút|tỷ|triệu|%)?\b", add_mask, masked)

    return masked, tokens


def restore_spans(text: str, tokens: List[Tuple[str, str]]) -> str:
    # Restore in reverse order in case of nested references
    restored = text
    for placeholder, original in reversed(tokens):
        restored = restored.replace(placeholder, original)
    return restored


def preserve_case(matched: str, replacement: str) -> str:
    if not matched or not replacement:
        return replacement
    if matched[0].isupper():
        return replacement[0].upper() + replacement[1:]
    return replacement


def perturb_text(text: str, keywords: List[str], intensity: float = 1.0, seed: int | None = None) -> Tuple[str, int]:
    if seed is None:
        seed = int(hashlib.sha256(text.encode("utf-8")).hexdigest()[:8], 16)
    rng = random.Random(seed)

    masked, tokens = protect_spans(text, keywords)
    changes = 0
    used_replacements = set()

    for pattern, alts, base_prob in LEXICAL_SHIFTS:
        prob = min(0.95, base_prob * intensity)

        def _sub(match: re.Match) -> str:
            nonlocal changes
            if rng.random() > prob:
                return match.group(0)
            # Prefer alternatives not yet used in this document to boost lexical entropy
            fresh = [a for a in alts if a.strip().lower() not in used_replacements]
            pool = fresh if fresh else alts
            choice = rng.choice(pool)
            used_replacements.add(choice.strip().lower())
            changes += 1
            return preserve_case(match.group(0), choice)

        masked = re.sub(pattern, _sub, masked, flags=re.IGNORECASE | re.MULTILINE)

    restored = restore_spans(masked, tokens)

    # Normalize spacing cleanly without breaking paragraph breaks
    restored = re.sub(r"[ \t]{2,}", " ", restored)
    restored = re.sub(r" +([,.;:!?])", r"\1", restored)
    restored = re.sub(r"\n{3,}", "\n\n", restored)

    return restored.strip() + "\n", changes


def parse_intensity(raw: str) -> float:
    presets = {"low": 0.6, "medium": 1.0, "high": 1.35}
    low = str(raw).strip().lower()
    if low in presets:
        return presets[low]
    try:
        val = float(low)
    except ValueError as exc:
        raise argparse.ArgumentTypeError(
            f"Invalid intensity '{raw}'. Use a float (0.5..1.5) or preset: low, medium, high."
        ) from exc
    return max(0.2, min(2.0, val))


def main() -> int:
    parser = argparse.ArgumentParser(description="Viet Humanizer Studio — Post-LLM Statistical Perturbation Engine")
    parser.add_argument("--input", required=True, help="Input draft file path")
    parser.add_argument("--output", required=True, help="Output perturbed file path")
    parser.add_argument("--keywords", default="", help="Comma-separated SEO keywords to lock")
    parser.add_argument("--intensity", type=parse_intensity, default=1.0, help="Perturbation intensity (0.5-1.5 or low/medium/high, default 1.0)")
    parser.add_argument("--seed", type=int, default=None, help="Optional deterministic random seed")
    args = parser.parse_args()

    in_path = Path(args.input)
    if not in_path.exists():
        print(f"ERROR: Không tìm thấy tệp đầu vào: {in_path}", file=sys.stderr)
        return 2

    try:
        sample = in_path.read_bytes()[:8192]
        if b"\x00" in sample:
            print(
                f"ERROR: Tệp đầu vào '{in_path}' là tệp nhị phân (.docx/.pdf/...). Vui lòng xuất sang văn bản UTF-8 (.txt/.md) trước khi chạy perturb_humanizer.py.",
                file=sys.stderr,
            )
            return 2
        text = in_path.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeDecodeError) as exc:
        print(
            f"ERROR: Không thể đọc tệp văn bản UTF-8 '{in_path}': {exc}",
            file=sys.stderr,
        )
        return 2
    keywords = [k.strip() for k in args.keywords.split(",") if k.strip()] if args.keywords else []
    out_text, changes = perturb_text(text, keywords=keywords, intensity=args.intensity, seed=args.seed)

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(out_text, encoding="utf-8")
    print(f"Perturbation complete: {changes} context-safe tail-token shifts applied -> {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
