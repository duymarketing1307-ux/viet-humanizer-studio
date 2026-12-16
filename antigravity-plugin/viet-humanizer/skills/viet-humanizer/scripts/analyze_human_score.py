#!/usr/bin/env python3
"""
Viet Humanizer Studio v3.0 — Self-Contained 4-Axis Anti-AI & Weak-Spot Engine
Eliminates dependence on 3rd-party detectors by running four deep local linguistic engines:
  Axis 1 — Quetext / Fact-Directness Engine (concrete actors, direct verbs, 0 advisor/aphorism/padding)
  Axis 2 — GPTZero / Burstiness & Paragraph-Rhythm Engine (sentence variance + paragraph sentence-count spread + sliding-window CV)
  Axis 3 — Turnitin & Originality / Anti-Echo & Entropy Engine (adjacent-sentence echo detection, bow-tie wrap-up detection,
           syntactic opener Shannon entropy, lexical diversity MATTR, structural independence from source)
  Axis 4 — Google SEO & E-E-A-T Hygiene Engine (0 zero-width, 0 homoglyphs, 100% facts & keywords, safe keyword density)

Plus: Sliding-Window Weak-Spot Heatmap & False-Flag Risk % Estimator (target <= 12%).
Zero external dependencies (Python 3 stdlib only).
"""

from __future__ import annotations

import argparse
import json
import math
import re
import statistics
import sys
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


# =============================================================================
# 1. Constants & Vietnamese Unicode Classes
# =============================================================================
ZERO_WIDTH_CHARS = {
    "\u200b": "ZERO WIDTH SPACE",
    "\u200c": "ZERO WIDTH NON-JOINER",
    "\u200d": "ZERO WIDTH JOINER",
    "\u2060": "WORD JOINER",
    "\ufeff": "BOM / ZERO WIDTH NO-BREAK SPACE",
    "\u00ad": "SOFT HYPHEN",
    "\u180e": "MONGOLIAN VOWEL SEPARATOR",
}

HOMOGLYPH_RANGES = [
    (0x0400, 0x04FF, "Cyrillic"),
    (0x0500, 0x052F, "Cyrillic Supplement"),
    (0x0370, 0x03FF, "Greek"),
]

VI_UPPER = "A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ"
VI_LOWER = "a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ"

TIER1_AI_TRANSITIONS_VI: List[str] = [
    "trong bối cảnh", "hơn nữa", "bên cạnh đó", "không chỉ vậy", "không chỉ thế",
    "đáng chú ý", "điều đáng chú ý", "điểm đáng chú ý", "có thể thấy",
    "nhìn chung", "tóm lại", "kết luận lại", "tựu trung lại",
    "một cách toàn diện", "một cách hiệu quả", "một cách tối ưu",
    "đóng vai trò quan trọng", "đóng vai trò then chốt",
    "điều này cho thấy", "điều này giúp", "điều này mang lại",
    "từ đó giúp", "qua đó góp phần", "góp phần nâng tầm", "góp phần nâng cao",
    "góp phần kiến tạo", "góp phần khẳng định", "đánh dấu bước ngoặt",
    "mở ra cơ hội", "không thể phủ nhận", "không thể không nhắc đến",
    "như một minh chứng", "minh chứng rõ nét", "là một trong những",
    "hãy cùng tìm hiểu", "hãy cùng khám phá", "trong bài viết dưới đây",
    "trong bài viết này", "vậy điều gì làm nên",
]

TIER2_REAL_ESTATE_SEO_SLOP_VI: List[str] = [
    "vị trí đắc địa", "vị trí vàng", "tọa lạc tại vị trí", "sở hữu vị trí",
    "hứa hẹn mang đến", "hứa hẹn sẽ trở thành", "hứa hẹn sẽ là",
    "kiến tạo không gian sống", "nâng tầm chuẩn sống", "nâng tầm trải nghiệm",
    "chuẩn mực sống mới", "biểu tượng mới", "tâm điểm kết nối",
    "kết nối hoàn hảo", "kết nối đồng bộ", "tiện ích đẳng cấp",
    "tiện ích vượt trội", "đa dạng tiện ích", "đáp ứng trọn vẹn",
    "đáp ứng tối đa nhu cầu", "mang đến trải nghiệm", "trải nghiệm sống đích thực",
    "giá trị bền vững", "tiềm năng tăng giá vượt trội", "tiềm năng sinh lời vượt trội",
    "kênh đầu tư sáng giá", "cơ hội đầu tư hấp dẫn", "lựa chọn lý tưởng",
    "điểm đến lý tưởng", "chốn an cư lý tưởng", "quỹ đất hiếm hoi",
    "quỹ đất vàng", "hội tụ đầy đủ", "tối ưu hóa công năng",
    "hài hòa với thiên nhiên", "không gian xanh mát", "không gian sống lý tưởng",
    "đẳng cấp quốc tế", "xứng tầm chủ nhân", "cộng đồng tinh hoa",
]

TIER4A_LLM_ADVISOR_COPYWRITER_VI: List[str] = [
    "khoan vội bàn", "bạn cần", "nhà đầu tư cần", "nhà đầu tư nên",
    "người mua cần", "người mua nên", "đừng tin lời đồn", "dân làm nghề",
    "giới phân tích để mắt", "cái đáng soi", "nghe qua thì", "tệp khách",
    "hội nhóm địa ốc", "câu chuyện hoàn toàn khác", "chuyện không tưởng",
    "tiền thật không thể", "đặt lên giấy nháp", "sợ lỡ nhịp", "tự nó giữ giá",
    "bánh vẽ", "đầu tiên là", "biến số thứ", "sau cùng,", "thứ nhất,",
    "thứ hai,", "thứ ba,", "thứ tư,", "bước ngoặt lớn", "nhắc chuyện cũ một chút",
    "ai sống ở sài gòn lâu năm đều rành", "đều quá rành",
    "cần tách bạch", "cần canh kỹ", "buộc phải theo sát",
]

ABSTRACT_PADDING_NOUNS_VI: List[str] = [
    "bài toán", "câu chuyện", "bước ngoặt", "biến số", "yếu tố", "khả năng",
    "vấn đề", "quá trình", "sức nặng", "sức bật", "nền giá", "chốt chặn",
    "ranh giới", "tâm lý", "bước chuyển lớn", "chuỗi động thái",
]

# Classic AI "bow-tie" paragraph wrap-up starters that echo the paragraph instead of adding new info
BOWTIE_WRAPUP_PATTERNS: List[str] = [
    r"^\s*đó là\b",
    r"^\s*diễn biến này\b",
    r"^\s*thương vụ năm\b",
    r"^\s*cách gọi đó\b",
    r"^\s*điều này\b",
    r"^\s*những yếu tố này\b",
    r"^\s*sự thay đổi này\b",
    r"^\s*chính vì vậy\b",
    r"^\s*mặt bằng\b.{1,30}\bđủ lớn để\b",
    r"^\s*hồ sơ dự án\b.{1,35}\bvẫn chờ\b",
    r"^\s*hạ tầng xã hội\b.{1,35}\bđã đầy đủ\b",
]

TIER3_SYNTAX_REGEX_VI: List[Tuple[str, str, int]] = [
    ("Cặp đối xứng 'không chỉ ... mà còn ...'", r"\bkhông chỉ\b[^.!?]{2,90}\bmà còn\b", 8),
    ("Mở câu AI 'Với + danh từ trừu tượng'", r"^\s*với\s+(?:diện tích|quy mô|vị trí|lợi thế|hệ thống|thiết kế|những ưu điểm|tầm nhìn|mục tiêu|sự phát triển)\b", 6),
    ("Mở câu AI 'Nhờ sở hữu / Nhờ vị trí / Nhờ hệ thống'", r"^\s*nhờ\s+(?:sở hữu|vị trí|hệ thống|lợi thế|sự phát triển|những yếu tố)\b", 5),
    ("Câu tổng kết 'dù là ... hay ...'", r"\bdù là\b[^.!?]{2,55}\bhay\b", 5),
    ("Mẫu quét rộng AI 'từ ... đến ... tất cả/đều'", r"\btừ\b[^.!?]{2,45}\bđến\b[^.!?]{2,45}\b(?:tất cả|mọi|đều)\b", 5),
]

TIER5_AI_CLICHES_EN: List[str] = [
    "furthermore", "moreover", "in conclusion", "delve into", "rich tapestry",
    "testament to", "it is important to note", "it is worth noting",
    "in today's fast-paced", "in today's digital", "game-changer",
    "ever-evolving", "seamlessly", "elevate your", "unlock the potential",
    "paramount importance",
]

VI_STOPWORDS = {
    "và", "của", "là", "có", "các", "trong", "cho", "với", "được", "tại",
    "từ", "này", "đó", "những", "một", "như", "khi", "để", "về", "ở",
    "đến", "hay", "hoặc", "nhưng", "mà", "thì", "lại", "cũng", "đã", "đang",
    "sẽ", "không", "rất", "nhiều", "hơn", "nên", "vì", "do", "nếu", "theo",
    "qua", "vào", "ra", "lên", "xuống", "trên", "dưới", "giữa", "sau", "trước",
    "còn", "vẫn", "chỉ", "rồi", "bởi", "đây", "kia", "ấy", "nào", "tới",
    "sang", "cùng", "gồm", "nhằm", "theo", "tính", "riêng", "chưa", "phải",
    "mới", "cũ", "thêm", "vào", "làm", "đầu", "cuối", "khu", "đất", "dự", "án",
    "the", "and", "of", "to", "in", "is", "for", "with", "that", "on", "as",
}

ABBREV_PATTERN = re.compile(
    r"\b(TP|Tp|Q|P|TS|ThS|PGS|GS|KTS|KS|BS|Mr|Mrs|Ms|Dr|St|vs|v\.v)\.",
    flags=re.UNICODE,
)


# =============================================================================
# 2. Preprocessing & Tokenization
# =============================================================================
def check_seo_hygiene(raw_text: str) -> Dict[str, Any]:
    zw_found: List[Dict[str, Any]] = []
    homoglyphs_found: List[Dict[str, Any]] = []

    for idx, ch in enumerate(raw_text):
        if ch in ZERO_WIDTH_CHARS:
            zw_found.append({"index": idx, "codepoint": f"U+{ord(ch):04X}", "name": ZERO_WIDTH_CHARS[ch]})
        cp = ord(ch)
        for lo, hi, script in HOMOGLYPH_RANGES:
            if lo <= cp <= hi:
                homoglyphs_found.append({
                    "index": idx, "char": ch, "codepoint": f"U+{cp:04X}",
                    "script": script, "name": unicodedata.name(ch, "UNKNOWN"),
                })
                break

    nbsp_count = raw_text.count("\u00a0")
    passed = (len(zw_found) == 0) and (len(homoglyphs_found) == 0)
    return {
        "passed": passed,
        "zero_width_count": len(zw_found),
        "zero_width_samples": zw_found[:10],
        "homoglyph_count": len(homoglyphs_found),
        "homoglyph_samples": homoglyphs_found[:10],
        "nbsp_count": nbsp_count,
    }


def strip_markdown_inline(text: str) -> str:
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"[*_`~]+", "", text)
    text = re.sub(r"^\s*[-•+]\s+", "", text)
    text = re.sub(r"^\s*\d+[.)]\s+", "", text)
    return text.strip()


def extract_structure(raw_text: str) -> Tuple[List[str], List[str], int, int]:
    lines = raw_text.replace("\r\n", "\n").split("\n")
    headings: List[str] = []
    paragraphs: List[str] = []
    current_buf: List[str] = []
    bold_colon_bullets = 0
    bold_colon_re = re.compile(r"^\s*(?:[-*•+]|\d+\.)\s*\*\*[^*]{2,80}:\*\*")

    for line in lines:
        stripped = line.strip()
        if not stripped:
            if current_buf:
                paragraphs.append(" ".join(current_buf).strip())
                current_buf = []
            continue

        if bold_colon_re.match(line):
            bold_colon_bullets += 1

        if re.match(r"^#{1,6}\s+", stripped):
            if current_buf:
                paragraphs.append(" ".join(current_buf).strip())
                current_buf = []
            headings.append(re.sub(r"^#{1,6}\s+", "", stripped).strip())
            continue

        if re.match(r"^\s*[-*•+]\s+", line) or re.match(r"^\s*\d+[.)]\s+", line):
            if current_buf:
                paragraphs.append(" ".join(current_buf).strip())
                current_buf = []
            cleaned = strip_markdown_inline(stripped)
            if cleaned:
                paragraphs.append(cleaned)
            continue

        cleaned = strip_markdown_inline(stripped)
        if cleaned:
            current_buf.append(cleaned)

    if current_buf:
        paragraphs.append(" ".join(current_buf).strip())

    em_dash_count = raw_text.count("—") + len(re.findall(r"\s–\s", raw_text))
    return headings, paragraphs, bold_colon_bullets, em_dash_count


def split_sentences_vi(paragraph: str) -> List[str]:
    text = paragraph.strip()
    if not text:
        return []
    sentinel = "\uE000"
    protected = re.sub(r"(?<=\d)\.(?=\d)", sentinel, text)
    protected = re.sub(r"(?<=[A-Za-z0-9])\.(?=[A-Za-z]{2,})", sentinel, protected)
    protected = ABBREV_PATTERN.sub(lambda m: m.group(1) + sentinel, protected)
    protected = protected.replace("...", sentinel * 3)

    parts = re.split(r"(?<=[.!?…])\s+", protected)
    return [p.replace(sentinel * 3, "...").replace(sentinel, ".").strip() for p in parts if p.strip()]


def tokenize_words(text: str) -> List[str]:
    return re.findall(r"[0-9A-Za-zÀ-ỹĐđ]+(?:[.,/%-][0-9A-Za-zÀ-ỹĐđ]+)*", text, flags=re.UNICODE)


def compute_mattr(words: List[str], window: int = 40) -> float:
    lowered = [w.lower() for w in words]
    n = len(lowered)
    if n == 0:
        return 0.0
    if n <= window:
        return round(len(set(lowered)) / n, 4)
    return round(sum(len(set(lowered[i : i + window])) / window for i in range(n - window + 1)) / (n - window + 1), 4)


def shannon_entropy_normalized(items: List[str]) -> float:
    if not items:
        return 0.0
    counts = Counter(items)
    if len(counts) <= 1:
        return 0.0
    total = len(items)
    entropy = -sum((c / total) * math.log2(c / total) for c in counts.values())
    max_ent = math.log2(len(counts))
    return round(entropy / max_ent, 4) if max_ent > 0 else 0.0


def classify_opener_category(sent_text: str) -> str:
    s = sent_text.strip()
    s_low = s.lower()
    if re.match(r"^(?:năm|tháng|ngày|tính đến|đến ngày|sang năm|hiện|trước đây|nhiều năm|từ năm|gần|đầu năm|cuối năm|hồi)\b", s_low):
        return "TIME"
    if re.match(r"^(?:tại|phía|cách|giữa|quanh|trong|trên|mặt tiền|ở|ngoài|dọc|bên)\b", s_low):
        return "PLACE"
    if re.match(r"^(?:theo|nếu|khi|thay vì|dù|cùng với|qua|ngược lại|tuy nhiên|nhưng|so với|trái lại|bởi|do|nhờ|trải qua)\b", s_low):
        return "COND_SOURCE"
    if re.match(r"^(?:\d|hơn|riêng|khoảng|toàn bộ|tỷ lệ|quy mô|chiều cao|quỹ|diện tích|tổng|một|hai|ba|bốn)\b", s_low):
        return "METRIC_QTY"
    if re.match(rf"^[{VI_UPPER}][{VI_LOWER}0-9]+\s+[{VI_UPPER}][{VI_LOWER}0-9]+", s):
        return "ACTOR_PROPER"
    return "SUBJECT_CLAUSE"


def has_concrete_anchor(sent_text: str) -> bool:
    if re.search(r"\d", sent_text):
        return True
    if '"' in sent_text or "“" in sent_text:
        return True
    if re.search(r"\([A-Z]{2,}", sent_text):
        return True
    if re.search(rf"(?<!^)\b[{VI_UPPER}][{VI_LOWER}]+\s+[{VI_UPPER}][{VI_LOWER}0-9]+\b", sent_text):
        return True
    return False


def content_word_set(sent_text: str, ignore_tokens: set[str]) -> set[str]:
    words = [w.lower() for w in tokenize_words(sent_text)]
    return {w for w in words if len(w) >= 2 and w not in VI_STOPWORDS and w not in ignore_tokens and not re.match(r"^\d", w)}


# =============================================================================
# 3. Fact & Source Comparison
# =============================================================================
def extract_numbers_and_entities(text: str) -> Dict[str, List[str]]:
    raw_nums = re.findall(r"\b\d+(?:[.,]\d+)*%?\b", text)
    norm_nums: List[str] = []
    for rn in raw_nums:
        clean = rn.rstrip("%")
        if re.match(r"^\d{1,3}(\.\d{3})+$", clean):
            norm = clean.replace(".", "")
        else:
            norm = clean.replace(",", ".")
        if rn.endswith("%"):
            norm += "%"
        norm_nums.append(norm)

    body_only = "\n".join(line for line in text.splitlines() if not re.match(r"^\s*#{1,6}\s+", line))
    proper_re = re.compile(
        rf"(?<!^)(?<![.!?:\n]\s)\b([{VI_UPPER}][{VI_LOWER}]+(?:\s+[{VI_UPPER}][{VI_LOWER}0-9]+){{1,3}})\b",
        flags=re.MULTILINE,
    )
    proper_nouns = sorted(set(m.group(1).strip() for m in proper_re.finditer(body_only)))
    return {"numbers": sorted(set(norm_nums)), "proper_nouns": proper_nouns}


def extract_ngrams(words: List[str], n: int) -> Counter:
    lowered = [w.lower() for w in words]
    if len(lowered) < n:
        return Counter()
    return Counter(tuple(lowered[i : i + n]) for i in range(len(lowered) - n + 1))


def compare_with_source(candidate_text: str, source_text: str, keywords: List[str]) -> Dict[str, Any]:
    src_facts = extract_numbers_and_entities(source_text)
    cand_facts = extract_numbers_and_entities(candidate_text)
    cand_lower = candidate_text.lower()

    src_nums = src_facts["numbers"]
    cand_nums_set = set(cand_facts["numbers"])
    missing_nums = [num for num in src_nums if num not in cand_nums_set]

    src_entities = src_facts["proper_nouns"]
    missing_entities = [ent for ent in src_entities if ent.lower() not in cand_lower]

    total_facts = len(src_nums) + len(src_entities)
    retained_facts = (len(src_nums) - len(missing_nums)) + (len(src_entities) - len(missing_entities))
    fact_retention_pct = round((retained_facts / total_facts) * 100.0, 1) if total_facts > 0 else 100.0

    src_words = tokenize_words(strip_markdown_inline(source_text))
    cand_words = tokenize_words(strip_markdown_inline(candidate_text))

    src_3 = set(extract_ngrams(src_words, 3).keys())
    cand_3_counter = extract_ngrams(cand_words, 3)
    total_cand_3 = sum(cand_3_counter.values())
    trigram_overlap_pct = round((sum(c for g, c in cand_3_counter.items() if g in src_3) / total_cand_3) * 100.0, 1) if total_cand_3 else 0.0

    src_4 = set(extract_ngrams(src_words, 4).keys())
    cand_4_counter = extract_ngrams(cand_words, 4)
    total_cand_4 = sum(cand_4_counter.values())
    fourgram_overlap_pct = round((sum(c for g, c in cand_4_counter.items() if g in src_4) / total_cand_4) * 100.0, 1) if total_cand_4 else 0.0

    kw_results = []
    for kw in keywords:
        kw_clean = kw.strip()
        if not kw_clean:
            continue
        cnt = len(re.findall(re.escape(kw_clean.lower()), cand_lower))
        density_pct = round((cnt * len(tokenize_words(kw_clean)) / max(len(cand_words), 1)) * 100.0, 2)
        kw_results.append({"keyword": kw_clean, "count": cnt, "present": cnt > 0, "density_pct": density_pct})

    kw_present = sum(1 for k in kw_results if k["present"])
    kw_retention_pct = round((kw_present / len(kw_results)) * 100.0, 1) if kw_results else 100.0

    return {
        "source_word_count": len(src_words),
        "candidate_word_count": len(cand_words),
        "length_ratio_pct": round((len(cand_words) / len(src_words)) * 100.0, 1) if src_words else 100.0,
        "fact_retention_pct": fact_retention_pct,
        "missing_numbers": missing_nums,
        "missing_entities": missing_entities,
        "trigram_overlap_pct": trigram_overlap_pct,
        "fourgram_overlap_pct": fourgram_overlap_pct,
        "keywords": kw_results,
        "keyword_retention_pct": kw_retention_pct,
    }


# =============================================================================
# 4. Core v3.0 4-Axis & Sliding-Window Weak-Spot Engine
# =============================================================================
def analyze_text(
    raw_text: str,
    source_text: Optional[str] = None,
    keywords: Optional[List[str]] = None,
) -> Dict[str, Any]:
    keywords = keywords or []
    seo_hygiene = check_seo_hygiene(raw_text)
    headings, paragraphs, bold_colon_bullets, em_dash_count = extract_structure(raw_text)

    # Ignore required keyword tokens when checking adjacent semantic echo
    kw_ignore_tokens = {w.lower() for kw in keywords for w in tokenize_words(kw)}

    sentences: List[Dict[str, Any]] = []
    para_word_counts: List[int] = []
    para_sent_counts: List[int] = []

    sent_idx = 0
    for p_idx, para in enumerate(paragraphs):
        p_sents = split_sentences_vi(para)
        p_words = tokenize_words(para)
        if not p_words:
            continue
        para_word_counts.append(len(p_words))
        para_sent_counts.append(len(p_sents))
        for local_i, s in enumerate(p_sents):
            s_words = tokenize_words(s)
            if not s_words:
                continue
            sent_idx += 1
            sentences.append({
                "index": sent_idx,
                "paragraph": p_idx + 1,
                "pos_in_para": local_i + 1,
                "para_len_sents": len(p_sents),
                "is_para_last": (local_i == len(p_sents) - 1),
                "text": s,
                "word_count": len(s_words),
                "opener_1": s_words[0].lower(),
                "opener_cat": classify_opener_category(s),
                "has_concrete_anchor": has_concrete_anchor(s),
                "content_words": content_word_set(s, kw_ignore_tokens),
                "flags": [],
                "risk_points": 0,
                "risk_level": "LOW",
                "fix_tips": [],
            })

    all_prose = " ".join(s["text"] for s in sentences)
    all_words = tokenize_words(all_prose)
    total_words = len(all_words)
    sent_lengths = [s["word_count"] for s in sentences]
    n_sents = max(len(sent_lengths), 1)

    # --- Global Burstiness & Paragraph Diversity ---
    if len(sent_lengths) >= 2:
        mean_len = statistics.mean(sent_lengths)
        std_dev = statistics.stdev(sent_lengths)
        cv = std_dev / mean_len if mean_len > 0 else 0.0
    elif len(sent_lengths) == 1:
        mean_len, std_dev, cv = float(sent_lengths[0]), 0.0, 0.0
    else:
        mean_len = std_dev = cv = 0.0

    short_ratio = sum(1 for l in sent_lengths if l <= 13) / n_sents
    mid_cluster_ratio = sum(1 for l in sent_lengths if 15 <= l <= 24) / n_sents
    long_ratio = sum(1 for l in sent_lengths if l >= 25) / n_sents

    monotone_runs: List[Dict[str, Any]] = []
    monotone_indices = set()
    i = 0
    while i < len(sent_lengths):
        j = i + 1
        while j < len(sent_lengths) and max(sent_lengths[i : j + 1]) - min(sent_lengths[i : j + 1]) <= 3:
            j += 1
        if j - i >= 3:
            monotone_runs.append({"sentences": list(range(i + 1, j + 1)), "lengths": sent_lengths[i:j]})
            monotone_indices.update(range(i, j))
            i = j
        else:
            i += 1

    para_cv = (statistics.stdev(para_word_counts) / statistics.mean(para_word_counts)) if len(para_word_counts) >= 2 and statistics.mean(para_word_counts) > 0 else 0.0
    para_sent_min = min(para_sent_counts) if para_sent_counts else 0
    para_sent_max = max(para_sent_counts) if para_sent_counts else 0
    para_sent_range = para_sent_max - para_sent_min
    para_sent_uniform_trapped = (len(para_sent_counts) >= 8 and para_sent_range <= 1)

    # --- Sentence-Level Forensic Scan ---
    cliche_hits: List[Dict[str, Any]] = []
    abstract_padding_hits: List[Dict[str, Any]] = []
    bowtie_wrapups: List[Dict[str, Any]] = []
    echo_pairs: List[Dict[str, Any]] = []
    repeated_opener_pairs = 0
    rhetorical_question_count = 0
    empty_slogan_fragments = 0

    for idx, s in enumerate(sentences):
        s_lower = s["text"].lower()

        for phrase in TIER1_AI_TRANSITIONS_VI:
            if re.search(r"(?<![A-Za-zÀ-ỹĐđ])" + re.escape(phrase) + r"(?![A-Za-zÀ-ỹĐđ])", s_lower):
                cliche_hits.append({"tier": "tier1_transition", "phrase": phrase, "sentence": s["index"], "penalty": 7})
                s["flags"].append(f"Cụm chuyển ý AI: '{phrase}'")
                s["risk_points"] += 7
                s["fix_tips"].append(f"Xóa '{phrase}', mở câu bằng chủ thể hành động hoặc mốc thời gian.")

        for phrase in TIER2_REAL_ESTATE_SEO_SLOP_VI:
            if re.search(r"(?<![A-Za-zÀ-ỹĐđ])" + re.escape(phrase) + r"(?![A-Za-zÀ-ỹĐđ])", s_lower):
                cliche_hits.append({"tier": "tier2_seo_bds_slop", "phrase": phrase, "sentence": s["index"], "penalty": 6})
                s["flags"].append(f"Từ sáo rỗng BĐS/SEO AI: '{phrase}'")
                s["risk_points"] += 6
                s["fix_tips"].append(f"Thay '{phrase}' bằng thông số hoặc hiện trạng cụ thể.")

        for phrase in TIER4A_LLM_ADVISOR_COPYWRITER_VI:
            if re.search(r"(?<![A-Za-zÀ-ỹĐđ])" + re.escape(phrase) + r"(?![A-Za-zÀ-ỹĐđ])", s_lower):
                cliche_hits.append({"tier": "tier4a_advisor_copywriter", "phrase": phrase, "sentence": s["index"], "penalty": 7})
                s["flags"].append(f"Giọng 'AI răn dạy / copywriter': '{phrase}'")
                s["risk_points"] += 7
                s["fix_tips"].append(f"Bỏ '{phrase}', chuyển sang tường thuật dữ kiện khách quan.")

        for label, pattern, pen in TIER3_SYNTAX_REGEX_VI:
            if re.search(pattern, s_lower):
                cliche_hits.append({"tier": "tier3_syntax", "phrase": label, "sentence": s["index"], "penalty": pen})
                s["flags"].append(label)
                s["risk_points"] += pen
                s["fix_tips"].append("Phá cấu trúc đối xứng — viết lại trực diện.")

        for phrase in TIER5_AI_CLICHES_EN:
            if re.search(r"\b" + re.escape(phrase) + r"\b", s_lower):
                cliche_hits.append({"tier": "tier5_english_ai", "phrase": phrase, "sentence": s["index"], "penalty": 6})
                s["flags"].append(f"English AI cliché: '{phrase}'")
                s["risk_points"] += 6
                s["fix_tips"].append(f"Replace '{phrase}' with direct factual phrasing.")

        for noun in ABSTRACT_PADDING_NOUNS_VI:
            if re.search(r"(?<![A-Za-zÀ-ỹĐđ])" + re.escape(noun) + r"(?![A-Za-zÀ-ỹĐđ])", s_lower):
                abstract_padding_hits.append({"noun": noun, "sentence": s["index"]})

        if s["text"].rstrip().endswith("?"):
            rhetorical_question_count += 1
            s["flags"].append("Câu hỏi tu từ chuyển đoạn (tín hiệu AI)")
            s["risk_points"] += 5
            s["fix_tips"].append("Bỏ câu hỏi tu từ; đi thẳng vào dữ kiện hoặc chủ thể hành động.")

        if s["word_count"] <= 10 and not s["has_concrete_anchor"]:
            empty_slogan_fragments += 1
            s["flags"].append(f"Câu ngắn kiểu châm ngôn rỗng ({s['word_count']} từ, không có dữ kiện)")
            s["risk_points"] += 5
            s["fix_tips"].append("Đưa dữ kiện/chủ thể thật vào hoặc gộp vào câu kế bên.")

        # Bow-tie wrap-up detector (last sentence of a >=2 sentence paragraph that echoes/wraps up)
        if s["is_para_last"] and s["para_len_sents"] >= 2 and s["word_count"] <= 18:
            for pat in BOWTIE_WRAPUP_PATTERNS:
                if re.search(pat, s_lower):
                    bowtie_wrapups.append({"sentence": s["index"], "text": s["text"]})
                    s["flags"].append("Câu chốt 'thắt nơ' kiểu AI cuối đoạn (bow-tie wrap-up)")
                    s["risk_points"] += 5
                    s["fix_tips"].append("Xóa câu tóm đuôi lặp ý này hoặc thay bằng dữ kiện mới cụ thể.")
                    break

        # Adjacent-sentence semantic echo inside the same paragraph
        if idx > 0 and s["paragraph"] == sentences[idx - 1]["paragraph"]:
            prev_cw = sentences[idx - 1]["content_words"]
            cur_cw = s["content_words"]
            if len(prev_cw) >= 4 and len(cur_cw) >= 4:
                inter = prev_cw & cur_cw
                union = prev_cw | cur_cw
                jacc = len(inter) / len(union) if union else 0.0
                if jacc >= 0.32:
                    echo_pairs.append({
                        "pair": [sentences[idx - 1]["index"], s["index"]],
                        "jaccard": round(jacc, 3),
                        "shared": sorted(inter)[:6],
                    })
                    s["flags"].append(f"Lặp ý/từ khóa liền kề câu #{sentences[idx - 1]['index']} (Jaccard={jacc:.2f}: {', '.join(sorted(inter)[:4])})")
                    s["risk_points"] += 5
                    s["fix_tips"].append("Gộp 2 câu hoặc xóa ý lặp lại để mạch văn sắc gọn như phóng viên viết.")

        if "—" in s["text"] or re.search(r"\s–\s", s["text"]):
            s["flags"].append("Dấu gạch ngang dài (—/–) kiểu AI")
            s["risk_points"] += 5
            s["fix_tips"].append("Dùng dấu phẩy, ngoặc đơn (...) hoặc gạch nối ngắn '-'.")

        if idx in monotone_indices:
            s["flags"].append(f"Chuỗi câu dài đều nhau ({s['word_count']} từ)")
            s["risk_points"] += 4
            s["fix_tips"].append("Đổi độ dài câu để phá nhịp đều.")

        if idx > 0 and s["opener_1"] == sentences[idx - 1]["opener_1"] and len(s["opener_1"]) >= 2:
            repeated_opener_pairs += 1
            s["flags"].append(f"Trùng từ mở câu liên tiếp ('{s['opener_1']}')")
            s["risk_points"] += 4
            s["fix_tips"].append("Đổi loại mở câu (thời gian / địa điểm / chủ thể / điều kiện).")

        s["risk_level"] = "HIGH" if s["risk_points"] >= 9 else ("MEDIUM" if s["risk_points"] >= 4 else "LOW")

    for h_idx, h in enumerate(headings, start=1):
        h_lower = h.lower()
        for phrase in TIER1_AI_TRANSITIONS_VI + TIER2_REAL_ESTATE_SEO_SLOP_VI + TIER4A_LLM_ADVISOR_COPYWRITER_VI:
            if phrase in h_lower:
                cliche_hits.append({"tier": "heading_cliche", "phrase": f"[Tiêu đề #{h_idx}] {phrase}", "sentence": 0, "penalty": 4})

    # --- Sliding-Window Weak-Spot Heatmap (Window = 6 sentences, Step = 2) ---
    weak_spot_windows: List[Dict[str, Any]] = []
    all_windows: List[Dict[str, Any]] = []
    win_size = 6
    if len(sentences) >= win_size:
        for start in range(0, len(sentences) - win_size + 1, 2):
            chunk = sentences[start : start + win_size]
            c_lens = [x["word_count"] for x in chunk]
            c_mean = statistics.mean(c_lens)
            c_std = statistics.stdev(c_lens)
            c_cv = round(c_std / c_mean, 3) if c_mean > 0 else 0.0
            c_concrete = round((sum(1 for x in chunk if x["has_concrete_anchor"]) / win_size) * 100.0, 1)
            c_op_ent = shannon_entropy_normalized([x["opener_cat"] for x in chunk])
            c_flags = sum(len(x["flags"]) for x in chunk)

            w_risk = 0
            reasons = []
            if c_cv < 0.24:
                w_risk += 30
                reasons.append(f"CV cục bộ thấp ({c_cv})")
            elif c_cv < 0.29:
                w_risk += 12
                reasons.append(f"CV cục bộ hơi phẳng ({c_cv})")
            if c_concrete < 55.0:
                w_risk += 25
                reasons.append(f"Mật độ dữ kiện cục bộ thấp ({c_concrete}%)")
            if c_op_ent < 0.55:
                w_risk += 18
                reasons.append(f"Đa dạng mở câu cục bộ thấp ({c_op_ent})")
            if c_flags >= 3:
                w_risk += min(35, c_flags * 10)
                reasons.append(f"{c_flags} cảnh báo câu trong vùng")
            elif c_flags >= 1:
                w_risk += c_flags * 7
                reasons.append(f"{c_flags} cảnh báo nhẹ")

            w_risk = min(100, w_risk)
            status = "WEAK_SPOT" if w_risk >= 35 else ("AMBER" if w_risk >= 18 else "GREEN")
            win_obj = {
                "range": f"Câu #{chunk[0]['index']}–#{chunk[-1]['index']}",
                "start_sent": chunk[0]["index"],
                "end_sent": chunk[-1]["index"],
                "cv": c_cv,
                "concrete_pct": c_concrete,
                "opener_entropy": c_op_ent,
                "flag_count": c_flags,
                "risk_pct": w_risk,
                "status": status,
                "reasons": reasons,
            }
            all_windows.append(win_obj)
            if status == "WEAK_SPOT":
                weak_spot_windows.append(win_obj)

    # --- Global Entropy & Lexical Signals ---
    opener_counts = Counter(s["opener_1"] for s in sentences)
    top_opener, top_opener_count = opener_counts.most_common(1)[0] if opener_counts else ("", 0)
    top_opener_ratio = round(top_opener_count / n_sents, 3)
    opener_cat_entropy = shannon_entropy_normalized([s["opener_cat"] for s in sentences])

    mattr = compute_mattr(all_words, window=40)
    bigrams = [" ".join(g) for g in extract_ngrams(all_words, 2).elements()]
    bigram_entropy = shannon_entropy_normalized(bigrams)
    trigrams = extract_ngrams(all_words, 3)
    repeated_trigrams = [
        {"phrase": " ".join(g), "count": c}
        for g, c in trigrams.most_common(15)
        if c >= 3 and sum(1 for w in g if w not in VI_STOPWORDS) >= 2
    ]

    concrete_sent_ratio = sum(1 for s in sentences if s["has_concrete_anchor"]) / n_sents
    quoted_phrase_count = len(re.findall(r'["“][^"”]{2,60}["”]', all_prose))
    paren_count = len(re.findall(r"\([^()]{2,60}\)", all_prose))
    abstract_density_per_100 = round((len(abstract_padding_hits) / max(total_words, 1)) * 100.0, 2)

    comparison = compare_with_source(raw_text, source_text, keywords) if source_text else None
    if comparison is None and keywords:
        cand_lower = raw_text.lower()
        kw_results = []
        for kw in keywords:
            kw_c = kw.strip()
            if kw_c:
                cnt = len(re.findall(re.escape(kw_c.lower()), cand_lower))
                density_pct = round((cnt * len(tokenize_words(kw_c)) / max(total_words, 1)) * 100.0, 2)
                kw_results.append({"keyword": kw_c, "count": cnt, "present": cnt > 0, "density_pct": density_pct})
        kw_present = sum(1 for k in kw_results if k["present"])
        comparison = {
            "keywords": kw_results,
            "keyword_retention_pct": round((kw_present / len(kw_results)) * 100.0, 1) if kw_results else 100.0,
        }

    # =========================================================================
    # 5. FOUR INDEPENDENT AXIS SCORES (0 - 100 EACH)
    # =========================================================================
    # Axis 1: Quetext / Fact-Directness Engine
    ax1 = 100.0
    ax1 -= min(sum(c["penalty"] for c in cliche_hits), 50.0)
    if abstract_density_per_100 > 0.45 and len(abstract_padding_hits) >= 2:
        ax1 -= min(18.0, len(abstract_padding_hits) * 3.0)
    ax1 -= min(rhetorical_question_count * 6.0, 18.0)
    if empty_slogan_fragments >= 1:
        ax1 -= min(empty_slogan_fragments * 5.0, 18.0)
    if len(sent_lengths) >= 5 and concrete_sent_ratio < 0.65:
        ax1 -= min(20.0, (0.65 - concrete_sent_ratio) * 50.0)
    ax1 -= min(em_dash_count * 5.0, 15.0)
    ax1 -= min(bold_colon_bullets * 6.0, 20.0)
    if len(cliche_hits) == 0 and concrete_sent_ratio >= 0.72 and quoted_phrase_count >= 1 and paren_count >= 2:
        ax1 = min(100.0, ax1 + 3.0)
    axis_quetext = int(round(max(0.0, min(100.0, ax1))))

    # Axis 2: GPTZero / Burstiness & Paragraph-Rhythm Engine
    ax2 = 100.0
    if len(sent_lengths) >= 4:
        if cv < 0.22:
            ax2 -= 28.0
        elif cv < 0.30:
            ax2 -= 14.0
        elif cv < 0.34:
            ax2 -= 5.0
        if std_dev < 4.5:
            ax2 -= 14.0
        elif std_dev < 6.0:
            ax2 -= 6.0
        if mid_cluster_ratio > 0.65:
            ax2 -= 10.0
        if sent_lengths and max(sent_lengths) >= 45:
            ax2 -= 6.0
        ax2 -= min(len(monotone_runs) * 8.0, 24.0)
    if len(para_word_counts) >= 3 and para_cv < 0.22:
        ax2 -= 10.0
    if para_sent_uniform_trapped:
        ax2 -= 16.0  # Catches exact v2.0 bug: 25/25 paragraphs all 2-3 sentences!
    elif len(para_sent_counts) >= 8 and para_sent_range < 3:
        ax2 -= 7.0
    ax2 -= min(len(weak_spot_windows) * 7.0, 28.0)
    axis_gptzero = int(round(max(0.0, min(100.0, ax2))))

    # Axis 3: Turnitin & Originality / Anti-Echo & Entropy Engine
    ax3 = 100.0
    ax3 -= min(len(bowtie_wrapups) * 7.0, 25.0)
    ax3 -= min(len(echo_pairs) * 8.0, 28.0)
    ax3 -= min(repeated_opener_pairs * 5.0, 15.0)
    if len(sent_lengths) >= 6 and opener_cat_entropy < 0.65:
        ax3 -= 12.0
    elif len(sent_lengths) >= 6 and opener_cat_entropy < 0.72:
        ax3 -= 5.0
    if len(sent_lengths) >= 6 and top_opener_ratio > 0.25:
        ax3 -= 7.0
    if total_words >= 80 and mattr < 0.65:
        ax3 -= 8.0
    ax3 -= min(len(repeated_trigrams) * 3.0, 12.0)
    if source_text and comparison:
        if comparison["trigram_overlap_pct"] > 28.0:
            ax3 -= 20.0
        elif comparison["trigram_overlap_pct"] > 20.0:
            ax3 -= 8.0
    axis_turnitin = int(round(max(0.0, min(100.0, ax3))))

    # Axis 4: Google SEO & E-E-A-T Hygiene Engine
    ax4 = 100.0
    if not seo_hygiene["passed"]:
        ax4 -= 60.0
    if source_text and comparison:
        if comparison["fact_retention_pct"] < 95.0:
            ax4 -= min(30.0, (95.0 - comparison["fact_retention_pct"]) * 1.5)
        if comparison.get("keyword_retention_pct", 100.0) < 100.0:
            ax4 -= 15.0
    if comparison and comparison.get("keywords"):
        for kw in comparison["keywords"]:
            if kw.get("density_pct", 0.0) > 3.5:
                ax4 -= 8.0  # Keyword stuffing warning
    axis_google_seo = int(round(max(0.0, min(100.0, ax4))))

    # Composite Human Score & False-Flag Risk %
    human_score = int(round(0.32 * axis_quetext + 0.26 * axis_gptzero + 0.27 * axis_turnitin + 0.15 * axis_google_seo))
    if not seo_hygiene["passed"]:
        human_score = min(human_score, 40)

    worst_win_risk = max((w["risk_pct"] for w in all_windows), default=0)
    avg_win_risk = (sum(w["risk_pct"] for w in all_windows) / len(all_windows)) if all_windows else 0.0
    false_flag_raw = (
        (100 - axis_quetext) * 0.35
        + (100 - axis_gptzero) * 0.30
        + (100 - axis_turnitin) * 0.35
        + (0.20 * worst_win_risk)
        + (0.15 * avg_win_risk)
    )
    false_flag_risk_pct = int(round(max(0.0, min(99.0, false_flag_raw))))
    estimated_ai_risk = 100 - human_score

    high_risk_count = sum(1 for s in sentences if s["risk_level"] == "HIGH")
    medium_risk_count = sum(1 for s in sentences if s["risk_level"] == "MEDIUM")

    # Strict v3.0 Self-Contained PASS Gate
    gate_failures: List[str] = []
    if not seo_hygiene["passed"]:
        gate_failures.append("Google SEO Hygiene FAIL (ký tự ẩn hoặc homoglyph)")
    if human_score < 95:
        gate_failures.append(f"Human Score={human_score} < 95")
    if false_flag_risk_pct > 12:
        gate_failures.append(f"Nguy cơ báo oan AI (False-Flag Risk)={false_flag_risk_pct}% > 12%")
    if len(cliche_hits) > 0:
        gate_failures.append(f"Còn {len(cliche_hits)} cụm AI / giọng răn dạy")
    if rhetorical_question_count > 0:
        gate_failures.append(f"Còn {rhetorical_question_count} câu hỏi tu từ")
    if empty_slogan_fragments > 0:
        gate_failures.append(f"Còn {empty_slogan_fragments} câu châm ngôn ngắn rỗng")
    if len(bowtie_wrapups) > 0:
        gate_failures.append(f"Còn {len(bowtie_wrapups)} câu chốt thắt nơ (bow-tie wrap-up)")
    if len(echo_pairs) > 0:
        gate_failures.append(f"Còn {len(echo_pairs)} cặp câu lặp ý liền kề (echo)")
    if para_sent_uniform_trapped:
        gate_failures.append(f"Độ dài đoạn quá đều (tất cả {len(para_sent_counts)} đoạn chỉ {para_sent_min}–{para_sent_max} câu; cần xen kẽ đoạn 1 câu & đoạn >=4 câu)")
    if len(weak_spot_windows) > 0:
        gate_failures.append(f"Còn {len(weak_spot_windows)} vùng điểm yếu trượt (Weak-Spot Windows)")
    if len(monotone_runs) > 0:
        gate_failures.append(f"Còn {len(monotone_runs)} chuỗi câu đều nhịp")
    if high_risk_count > 0:
        gate_failures.append(f"Còn {high_risk_count} câu rủi ro HIGH")
    if source_text and comparison:
        if comparison["fact_retention_pct"] < 95.0:
            gate_failures.append(f"Giữ số liệu/thực thể={comparison['fact_retention_pct']}% < 95%")
        if comparison["trigram_overlap_pct"] > 20.0:
            gate_failures.append(f"Trùng 3-gram bản gốc={comparison['trigram_overlap_pct']}% > 20%")
        if comparison.get("keyword_retention_pct", 100.0) < 100.0:
            gate_failures.append(f"Thiếu từ khóa SEO ({comparison['keyword_retention_pct']}%)")

    # Remove non-JSON-serializable set before returning
    clean_sentences = []
    for s in sentences:
        sc = dict(s)
        sc.pop("content_words", None)
        clean_sentences.append(sc)

    return {
        "version": "3.0-self-contained-4axis",
        "overall_status": "PASS" if not gate_failures else "FAIL",
        "human_score": human_score,
        "estimated_ai_risk_pct": estimated_ai_risk,
        "false_flag_risk_pct": false_flag_risk_pct,
        "axes": {
            "quetext_fact_directness": axis_quetext,
            "gptzero_burstiness_rhythm": axis_gptzero,
            "turnitin_anti_echo_entropy": axis_turnitin,
            "google_seo_eeat_hygiene": axis_google_seo,
        },
        "gate_failures": gate_failures,
        "summary": {
            "total_words": total_words,
            "heading_count": len(headings),
            "paragraph_count": len(para_word_counts),
            "sentence_count": len(clean_sentences),
            "cliche_count": len(cliche_hits),
            "abstract_padding_count": len(abstract_padding_hits),
            "abstract_density_per_100": abstract_density_per_100,
            "rhetorical_question_count": rhetorical_question_count,
            "empty_slogan_fragments": empty_slogan_fragments,
            "bowtie_wrapup_count": len(bowtie_wrapups),
            "echo_pair_count": len(echo_pairs),
            "weak_spot_window_count": len(weak_spot_windows),
            "concrete_sentence_ratio_pct": round(concrete_sent_ratio * 100.0, 1),
            "quoted_phrase_count": quoted_phrase_count,
            "paren_aside_count": paren_count,
            "high_risk_sentences": high_risk_count,
            "medium_risk_sentences": medium_risk_count,
            "em_dash_count": em_dash_count,
            "bold_colon_bullets": bold_colon_bullets,
        },
        "seo_hygiene": seo_hygiene,
        "burstiness": {
            "mean_len": round(mean_len, 2),
            "std_dev": round(std_dev, 2),
            "cv": round(cv, 3),
            "min_len": min(sent_lengths) if sent_lengths else 0,
            "max_len": max(sent_lengths) if sent_lengths else 0,
            "short_ratio_pct": round(short_ratio * 100.0, 1),
            "mid_cluster_ratio_pct": round(mid_cluster_ratio * 100.0, 1),
            "long_ratio_pct": round(long_ratio * 100.0, 1),
            "monotone_runs": monotone_runs,
            "sentence_lengths": sent_lengths,
            "paragraph_word_counts": para_word_counts,
            "paragraph_sent_counts": para_sent_counts,
            "paragraph_sent_min": para_sent_min,
            "paragraph_sent_max": para_sent_max,
            "paragraph_cv": round(para_cv, 3),
        },
        "lexical": {
            "mattr_40": mattr,
            "bigram_entropy": bigram_entropy,
            "opener_category_entropy": opener_cat_entropy,
            "top_opener": top_opener,
            "top_opener_ratio_pct": round(top_opener_ratio * 100.0, 1),
            "repeated_opener_pairs": repeated_opener_pairs,
            "repeated_trigrams": repeated_trigrams,
            "abstract_padding_hits": abstract_padding_hits,
            "bowtie_wrapups": bowtie_wrapups,
            "echo_pairs": echo_pairs,
        },
        "windows": all_windows,
        "weak_spot_windows": weak_spot_windows,
        "cliche_hits": cliche_hits,
        "comparison": comparison,
        "sentences": clean_sentences,
    }


def print_report(res: Dict[str, Any]) -> None:
    s = res["summary"]
    b = res["burstiness"]
    lx = res["lexical"]
    ax = res["axes"]
    status_icon = "PASS [CHUAN 0% AI]" if res["overall_status"] == "PASS" else "FAIL [CON DIEM YEU]"

    print("=" * 76)
    print(f"VIET HUMANIZER STUDIO v3.0 (HE THONG KHEP KIN 4 TRUC)  |  {status_icon}")
    print("=" * 76)
    print(f"  Human Score tong the       : {res['human_score']}/100  |  Nguy co bao oan AI (False-Flag): {res['false_flag_risk_pct']}% (<=12%)")
    print(f"  4 TRUC KIEM DINH CUC BO:")
    print(f"    1. Truc dien & Du kien (Quetext)       : {ax['quetext_fact_directness']}/100")
    print(f"    2. Nhip cau & Doan van (GPTZero)       : {ax['gptzero_burstiness_rhythm']}/100")
    print(f"    3. Chong Lap y & Entropy (Turnitin)    : {ax['turnitin_anti_echo_entropy']}/100")
    print(f"    4. An toan SEO & E-E-A-T (Google)      : {ax['google_seo_eeat_hygiene']}/100")
    print("-" * 76)
    print(f"  Quy mo                     : {s['total_words']} tu | {s['sentence_count']} cau | {s['paragraph_count']} doan ({b['paragraph_sent_min']}–{b['paragraph_sent_max']} cau/doan, CV doan={b['paragraph_cv']})")
    print(f"  Burstiness cau             : CV={b['cv']} | StdDev={b['std_dev']}t | Min-Max={b['min_len']}-{b['max_len']}t | Chuoi deu={len(b['monotone_runs'])}")
    print(f"  Entropy & Da dang          : MATTR={lx['mattr_40']} | OpenerEntropy={lx['opener_category_entropy']} | BigramEntropy={lx['bigram_entropy']}")
    print(f"  Mat do du kien that        : {s['concrete_sentence_ratio_pct']}% cau | Ngoac kep={s['quoted_phrase_count']} | Ngoac don={s['paren_aside_count']}")
    print(f"  Loi AI & Diem yeu an       : Cliche={s['cliche_count']} | Danh tu dem={s['abstract_padding_count']} | Hoi tu tu={s['rhetorical_question_count']} | Cham ngon={s['empty_slogan_fragments']}")
    print(f"  Chong lap & chot doan      : Cau chot that no (Bow-tie)={s['bowtie_wrapup_count']} | Cap cau lap y (Echo)={s['echo_pair_count']} | Weak-Spot Windows={s['weak_spot_window_count']}")

    comp = res.get("comparison")
    if comp and "fact_retention_pct" in comp:
        print("-" * 76)
        print("  DOI CHIEU BAN GOC & SEO:")
        print(f"    Giu so lieu & thuc the   : {comp['fact_retention_pct']}% (Thieu so: {comp['missing_numbers']} | Thieu ten: {comp['missing_entities']})")
        print(f"    Trung 3-gram / 4-gram    : {comp['trigram_overlap_pct']}% / {comp['fourgram_overlap_pct']}% (muc tieu <=20%)")
        print(f"    Ty le do dai             : {comp['length_ratio_pct']}% ({comp['candidate_word_count']}/{comp['source_word_count']} tu)")
    if comp and comp.get("keywords"):
        kw_str = ", ".join(f"{k['keyword']} (x{k['count']}, {k['density_pct']}%)" for k in comp["keywords"])
        print(f"    Tu khoa SEO              : {comp['keyword_retention_pct']}% -> {kw_str}")

    if res["gate_failures"]:
        print("-" * 76)
        print("  LY DO CHUA DAT CHUAN v3.0:")
        for gf in res["gate_failures"]:
            print(f"    - {gf}")

    if res["weak_spot_windows"]:
        print("-" * 76)
        print(f"  VUNG DIEM YEU TRUOT CAN PHAU THUAT ({len(res['weak_spot_windows'])} vung):")
        for w in res["weak_spot_windows"]:
            print(f"    [WEAK_SPOT {w['risk_pct']}%] {w['range']}: {' ; '.join(w['reasons'])}")

    flagged = [x for x in res["sentences"] if x["risk_level"] in ("HIGH", "MEDIUM")]
    if flagged:
        print("-" * 76)
        print(f"  CAC CAU CAN SUA ({len(flagged)} cau):")
        for x in flagged:
            snippet = x["text"] if len(x["text"]) <= 115 else x["text"][:112] + "..."
            print(f"    [{x['risk_level']}] Cau #{x['index']} (Doan {x['paragraph']}, {x['word_count']}t): {snippet}")
            for fl in x["flags"]:
                print(f"        * Loi : {fl}")
            for tip in dict.fromkeys(x["fix_tips"]):
                print(f"        > Sua : {tip}")
    else:
        print("-" * 76)
        print("  0 CAU BI GAN CO MEDIUM/HIGH — SACH 100%!")
    print("=" * 76)


def main() -> int:
    parser = argparse.ArgumentParser(description="Viet Humanizer Studio v3.0 — Self-Contained 4-Axis Analyzer")
    parser.add_argument("--input", required=True, help="Path to text/markdown file to analyze")
    parser.add_argument("--source", default=None, help="Optional path to original AI draft for fact & overlap comparison")
    parser.add_argument("--keywords", default="", help="Optional comma-separated SEO keywords to verify")
    parser.add_argument("--json-out", default=None, help="Optional path to save full JSON audit result")
    parser.add_argument("--quiet", action="store_true", help="Suppress stdout report")
    args = parser.parse_args()

    input_path = Path(args.input)
    if not input_path.exists():
        print(f"ERROR: Input file not found: {input_path}", file=sys.stderr)
        return 2

    raw_text = input_path.read_text(encoding="utf-8")
    source_text = Path(args.source).read_text(encoding="utf-8") if args.source else None
    keywords = [k.strip() for k in args.keywords.split(",") if k.strip()] if args.keywords else []
    result = analyze_text(raw_text, source_text=source_text, keywords=keywords)

    if args.json_out:
        out_path = Path(args.json_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")

    if not args.quiet:
        print_report(result)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
