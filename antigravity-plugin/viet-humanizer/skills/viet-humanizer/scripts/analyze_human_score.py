#!/usr/bin/env python3
"""
Viet Humanizer Studio v5.0 — Self-Contained 5-Axis Anti-AI + Google E-E-A-T, AI Search & Brand Voice Engine
Combines rigorous 0% AI human-writing verification with official Google Search Central standards:
  Axis 1 — Quetext / Fact-Directness Engine (concrete actors, direct verbs, 0 advisor/aphorism/padding)
  Axis 2 — GPTZero / Burstiness & Paragraph-Rhythm Engine (sentence CV, multi-tier paragraphs 1..5 sents, 0 Weak-Spots)
  Axis 3 — Turnitin & Originality / Anti-Echo & Entropy Engine (0 bow-tie wrap-up, 0 adjacent echo, opener entropy, MATTR)
  Axis 4 — Google E-E-A-T & Anti-Spam Engine (E1 Experience, E2 Expertise/Info Gain, A Authoritativeness, T Trustworthiness/YMYL + 0 hidden chars)
  Axis 5 — Google SEO Starter Guide & AI Overviews Engine (Answer-First opening, H1->H2->H3 Query Fan-Out, Anti-Keyword-Stuffing, RAG Citability)

Plus: Sliding-Window Weak-Spot Heatmap, False-Flag Risk % Estimator (target <= 12%),
and actionable Who-How-Why & Provenance Publishing Checklist.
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
# 1. Constants, Lexicons & Google E-E-A-T Signal Patterns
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

# --- v5.0: Official Google Search Central E-E-A-T & SEO/AI Search Signals ---
VAGUE_ATTRIBUTION_VI: List[str] = [
    "theo các chuyên gia", "theo nhiều chuyên gia", "theo giới chuyên gia",
    "theo nhiều nguồn tin", "theo một số nguồn tin", "nhiều người cho rằng",
    "một số người tin rằng", "được biết là", "theo đánh giá chung",
    "các nghiên cứu chỉ ra rằng", "theo thống kê chung", "người ta thường nói",
    "theo giới thạo tin", "nhiều ý kiến cho rằng",
]

YMYL_HYPE_CLICKBAIT_VI: List[str] = [
    "chắc chắn sinh lời", "cam kết tăng giá", "đảm bảo sinh lời", "sinh lời chắc chắn",
    "không có rủi ro", "0% rủi ro", "lợi nhuận khủng", "cơ hội ngàn năm có một",
    "cơ hội có một không hai", "mua ngay kẻo lỡ", "sốt đất", "cháy hàng",
    "đột phá ngoạn mục", "bí mật gây sốc", "sự thật ít ai biết", "độc quyền siêu hiếm",
    "tăng giá phi mã", "đảm bảo 100%", "chắc chắn thành công", "bạn sẽ không tin",
    "siêu lợi nhuận", "nhân đôi tài sản", "bùng nổ lợi nhuận",
]

FLUFF_OPENING_PATTERNS_VI: List[str] = [
    r"^\s*trong bối cảnh\b",
    r"^\s*trong thời đại\b",
    r"^\s*hiện nay,\s",
    r"^\s*ngày nay,\s",
    r"^\s*thị trường\b.{0,45}\bđang (?:ngày càng|dành sự quan tâm|thu hút)",
    r"^\s*bạn đang tìm hiểu\b",
    r"^\s*bạn có biết\b",
    r"^\s*có bao giờ bạn\b",
    r"^\s*như chúng ta đã biết\b",
    r"^\s*không thể phủ nhận\b",
    r"^\s*khi nhắc đến\b",
]

EXPERIENCE_OBSERVATION_REGEXES_VI: List[str] = [
    r"\bsố\s+\d+\s+đường\b",
    r"\b(?:phường|quận|huyện|xã|thị trấn)\s+[" + VI_UPPER + r"]",
    r"\b(?:mặt tiền|hẻm|ngã tư|vòng xoay|nút giao|trục đường)\b",
    r"\bcách\b.{1,25}\b\d+(?:[.,]\d+)?\s*(?:m|km|phút)\b",
    r"\b(?:giờ cao điểm|giờ tan tầm|thực địa|hiện trường|hiện trạng|khảo sát|quan sát|kiểm tra trực tiếp|đo thực tế|thử nghiệm|sử dụng thực tế|trải nghiệm thực tế|trên thực tế|đi thực tế)\b",
    r"\b(?:mật độ dân cư|mật độ xây dựng|hạ tầng xung quanh|lối thoát xe|nhà phố|khu dân cư hiện hữu)\b",
]

TRUST_NUANCE_REGEXES_VI: List[str] = [
    r"\b(?:chưa có văn bản|chưa được phê duyệt|chưa chính thức|chưa xác nhận|mới dừng ở|mới là đề xuất|đề xuất|đang lấy ý kiến|đang chờ|dự kiến)\b",
    r"\b(?:rủi ro|hạn chế|nhược điểm|lưu ý|điều kiện|phụ thuộc vào|áp lực|ùn tắc|chậm tiến độ|chi phí phát sinh|cần kiểm chứng)\b",
    r"\b(?:tách bạch|phân biệt rõ|khác với|trái lại|ngược lại|tuy nhiên|mặt khác|song cần)\b",
]

AUTHORITY_SOURCE_REGEXES_VI: List[str] = [
    r"\b(?:UBND|Sở\s+[" + VI_UPPER + r"]|Bộ\s+[" + VI_UPPER + r"]|Chính phủ|Quốc hội|Nghị định|Thông tư|Quyết định|Luật\s+[" + VI_UPPER + r"])",
    r"\b(?:quy hoạch\s+1/\d+|1/500|1/2000|giấy phép|chấp thuận chủ trương|hồ sơ pháp lý|hồ sơ|niêm yết|công bố|phê duyệt)\b",
    r"\b(?:Tập đoàn|Công ty\s+(?:TNHH|Cổ phần|CP)|Cổ phần|TNHH)\b",
    r"\b(?:báo chí đưa tin|theo hồ sơ|theo tài liệu|theo dữ liệu|theo báo cáo|theo VOV|theo VnExpress|theo Tuổi Trẻ|theo CafeF)\b",
    r"\b(?:năm\s+(?:19|20)\d{2}|tháng\s+\d{1,2}/(?:19|20)\d{2}|quý\s+[1-4]/(?:19|20)\d{2})\b",
]

VI_STOPWORDS = {
    "và", "của", "là", "có", "các", "trong", "cho", "với", "được", "tại",
    "từ", "này", "đó", "những", "một", "như", "khi", "để", "về", "ở",
    "đến", "hay", "hoặc", "nhưng", "mà", "thì", "lại", "cũng", "đã", "đang",
    "sẽ", "không", "rất", "nhiều", "hơn", "nên", "vì", "do", "nếu", "theo",
    "qua", "vào", "ra", "lên", "xuống", "trên", "dưới", "giữa", "sau", "trước",
    "còn", "vẫn", "chỉ", "rồi", "bởi", "đây", "kia", "ấy", "nào", "tới",
    "sang", "cùng", "gồm", "nhằm", "tính", "riêng", "chưa", "phải",
    "mới", "cũ", "thêm", "làm", "đầu", "cuối", "khu", "đất", "dự", "án",
    "the", "and", "of", "to", "in", "is", "for", "with", "that", "on", "as",
}

ABBREV_PATTERN = re.compile(
    r"\b(TP|Tp|Q|P|TS|ThS|PGS|GS|KTS|KS|BS|Mr|Mrs|Ms|Dr|St|vs|v\.v)\.",
    flags=re.UNICODE,
)


# =============================================================================
# 2. Preprocessing & Structural Extraction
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


def extract_structure(raw_text: str) -> Tuple[List[Dict[str, Any]], List[str], int, int]:
    lines = raw_text.replace("\r\n", "\n").split("\n")
    headings: List[Dict[str, Any]] = []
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

        h_match = re.match(r"^(#{1,6})\s+(.+)$", stripped)
        if h_match:
            if current_buf:
                paragraphs.append(" ".join(current_buf).strip())
                current_buf = []
            headings.append({"level": len(h_match.group(1)), "text": strip_markdown_inline(h_match.group(2))})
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
# 3. Fact & Source Comparison (Entity-Fair 3-Gram Overlap)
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

    # Build protected entity / keyword 3-gram exemption so mandatory legal entity names aren't falsely flagged
    protected_phrases = [e.lower() for e in src_entities] + [k.strip().lower() for k in keywords if k.strip()]
    protected_3grams = set()
    for ph in protected_phrases:
        ph_toks = [w.lower() for w in tokenize_words(ph)]
        for i in range(max(0, len(ph_toks) - 2)):
            protected_3grams.add(tuple(ph_toks[i : i + 3]))

    src_3 = set(extract_ngrams(src_words, 3).keys())
    cand_3_counter = extract_ngrams(cand_words, 3)
    total_cand_3 = sum(c for g, c in cand_3_counter.items() if g not in protected_3grams)
    overlap_3 = sum(c for g, c in cand_3_counter.items() if g in src_3 and g not in protected_3grams)
    trigram_overlap_pct = round((overlap_3 / total_cand_3) * 100.0, 1) if total_cand_3 else 0.0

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
# 4. Core v5.0 5-Axis + E-E-A-T + AI Overviews + Brand Voice Analyzer
# =============================================================================
def parse_brand_voice_banned(
    brand_voice_path: Optional[str] = None,
    banned_words_csv: Optional[str] = None,
) -> Tuple[Optional[str], List[str]]:
    """Loads company banned words from Web App Brand Voice JSON (v1 bundle, array, or object) and/or CSV."""
    brand_name: Optional[str] = None
    words: List[str] = []

    if brand_voice_path:
        bv_path = Path(brand_voice_path)
        sample = bv_path.read_bytes()[:8192]
        if b"\x00" in sample:
            raise ValueError("Tệp Brand Voice là tệp nhị phân không hợp lệ (chứa byte NULL).")
        raw_obj = json.loads(bv_path.read_text(encoding="utf-8-sig"))
        if isinstance(raw_obj, dict) and isinstance(raw_obj.get("profiles"), list):
            profiles = raw_obj["profiles"]
        elif isinstance(raw_obj, list):
            profiles = raw_obj
        else:
            profiles = [raw_obj]
        names: List[str] = []
        for item in profiles:
            if not isinstance(item, dict):
                continue
            nm = str(item.get("name", "")).strip()
            if nm:
                names.append(nm)
            for key in ("bannedPhrases", "banned_phrases", "bannedWords", "banned_words"):
                bw = item.get(key)
                if isinstance(bw, str):
                    words.extend(x.strip() for x in re.split(r"[,;\n]+", bw) if x.strip())
                elif isinstance(bw, list):
                    words.extend(str(x).strip() for x in bw if str(x).strip())
        if names:
            brand_name = ", ".join(names[:3])

    if banned_words_csv:
        words.extend(x.strip() for x in re.split(r"[,;\n]+", banned_words_csv) if x.strip())

    seen: set[str] = set()
    deduped: List[str] = []
    for w in words:
        norm_w = unicodedata.normalize("NFC", w).lower()
        if norm_w and norm_w not in seen:
            seen.add(norm_w)
            deduped.append(unicodedata.normalize("NFC", w))
    return brand_name, deduped


def analyze_text(
    raw_text: str,
    source_text: Optional[str] = None,
    keywords: Optional[List[str]] = None,
    banned_words: Optional[List[str]] = None,
    brand_voice_name: Optional[str] = None,
) -> Dict[str, Any]:
    keywords = [k.strip() for k in (keywords or []) if k.strip()]
    seo_hygiene = check_seo_hygiene(raw_text)
    headings, paragraphs, bold_colon_bullets, em_dash_count = extract_structure(raw_text)

    kw_ignore_tokens = {w.lower() for kw in keywords for w in tokenize_words(kw)}

    sentences: List[Dict[str, Any]] = []
    para_word_counts: List[int] = []
    para_sent_counts: List[int] = []
    para_has_anchor: List[bool] = []

    sent_idx = 0
    for p_idx, para in enumerate(paragraphs):
        p_sents = split_sentences_vi(para)
        p_words = tokenize_words(para)
        if not p_words:
            continue
        para_word_counts.append(len(p_words))
        para_sent_counts.append(len(p_sents))
        p_anchor = False
        for local_i, s in enumerate(p_sents):
            s_words = tokenize_words(s)
            if not s_words:
                continue
            sent_idx += 1
            anc = has_concrete_anchor(s)
            if anc:
                p_anchor = True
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
                "has_concrete_anchor": anc,
                "content_words": content_word_set(s, kw_ignore_tokens),
                "flags": [],
                "risk_points": 0,
                "risk_level": "LOW",
                "fix_tips": [],
            })
        para_has_anchor.append(p_anchor)

    all_prose = " ".join(s["text"] for s in sentences)
    all_prose_lower = all_prose.lower()
    all_words = tokenize_words(all_prose)
    total_words = len(all_words)
    sent_lengths = [s["word_count"] for s in sentences]
    n_sents = max(len(sent_lengths), 1)

    # --- Burstiness & Paragraph Spread ---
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

    # --- Sentence-Level Forensic Scan (Zero-AI + E-E-A-T Red Flags) ---
    cliche_hits: List[Dict[str, Any]] = []
    abstract_padding_hits: List[Dict[str, Any]] = []
    bowtie_wrapups: List[Dict[str, Any]] = []
    echo_pairs: List[Dict[str, Any]] = []
    vague_attribution_hits: List[Dict[str, Any]] = []
    ymyl_hype_hits: List[Dict[str, Any]] = []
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

        for phrase in VAGUE_ATTRIBUTION_VI:
            if re.search(r"(?<![A-Za-zÀ-ỹĐđ])" + re.escape(phrase) + r"(?![A-Za-zÀ-ỹĐđ])", s_lower):
                vague_attribution_hits.append({"phrase": phrase, "sentence": s["index"]})
                s["flags"].append(f"[E-E-A-T] Dẫn nguồn mơ hồ: '{phrase}'")
                s["risk_points"] += 5
                s["fix_tips"].append(f"Thay '{phrase}' bằng tên cơ quan, pháp nhân, văn bản hoặc dữ liệu kiểm chứng cụ thể.")

        for phrase in YMYL_HYPE_CLICKBAIT_VI:
            if re.search(r"(?<![A-Za-zÀ-ỹĐđ])" + re.escape(phrase) + r"(?![A-Za-zÀ-ỹĐđ])", s_lower):
                ymyl_hype_hits.append({"phrase": phrase, "sentence": s["index"]})
                s["flags"].append(f"[E-E-A-T Trust] Cam kết phóng đại / Clickbait YMYL: '{phrase}'")
                s["risk_points"] += 7
                s["fix_tips"].append(f"Loại bỏ '{phrase}'; trình bày dữ kiện trung thực kèm điều kiện/rủi ro thực tế.")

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

        if s["is_para_last"] and s["para_len_sents"] >= 2 and s["word_count"] <= 18:
            for pat in BOWTIE_WRAPUP_PATTERNS:
                if re.search(pat, s_lower):
                    bowtie_wrapups.append({"sentence": s["index"], "text": s["text"]})
                    s["flags"].append("Câu chốt 'thắt nơ' kiểu AI cuối đoạn (bow-tie wrap-up)")
                    s["risk_points"] += 5
                    s["fix_tips"].append("Xóa câu tóm đuôi lặp ý này hoặc thay bằng dữ kiện mới cụ thể.")
                    break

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
                    s["flags"].append(f"Lặp ý liền kề câu #{sentences[idx - 1]['index']} ({', '.join(sorted(inter)[:4])})")
                    s["risk_points"] += 5
                    s["fix_tips"].append("Gộp 2 câu hoặc xóa ý lặp lại để mạch văn sắc gọn.")

        if "—" in s["text"] or re.search(r"\s–\s", s["text"]):
            s["flags"].append("Dấu gạch ngang dài (—/–) kiểu AI")
            s["risk_points"] += 5
            s["fix_tips"].append("Dùng dấu phẩy, ngoặc đơn (...) hoặc gạch nối ngắn '-'.")

        if idx in monotone_indices:
            s["flags"].append(f"Chuỗi câu dài đều nhau ({s['word_count']} từ)")
            s["risk_points"] += 4

        if idx > 0 and s["opener_1"] == sentences[idx - 1]["opener_1"] and len(s["opener_1"]) >= 2:
            repeated_opener_pairs += 1
            s["flags"].append(f"Trùng từ mở câu liên tiếp ('{s['opener_1']}')")
            s["risk_points"] += 4

        s["risk_level"] = "HIGH" if s["risk_points"] >= 9 else ("MEDIUM" if s["risk_points"] >= 4 else "LOW")

    for h_idx, h in enumerate(headings, start=1):
        h_lower = h["text"].lower()
        for phrase in TIER1_AI_TRANSITIONS_VI + TIER2_REAL_ESTATE_SEO_SLOP_VI + TIER4A_LLM_ADVISOR_COPYWRITER_VI:
            if phrase in h_lower:
                cliche_hits.append({"tier": "heading_cliche", "phrase": f"[Tiêu đề #{h_idx}] {phrase}", "sentence": 0, "penalty": 4})
        for phrase in YMYL_HYPE_CLICKBAIT_VI:
            if phrase in h_lower:
                ymyl_hype_hits.append({"phrase": f"[Tiêu đề #{h_idx}] {phrase}", "sentence": 0})

    # --- Sliding-Window Weak-Spot Heatmap (Window = 6, Step = 2) ---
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
            cnt = len(re.findall(re.escape(kw.lower()), cand_lower))
            density_pct = round((cnt * len(tokenize_words(kw)) / max(total_words, 1)) * 100.0, 2)
            kw_results.append({"keyword": kw, "count": cnt, "present": cnt > 0, "density_pct": density_pct})
        kw_present = sum(1 for k in kw_results if k["present"])
        comparison = {
            "source_word_count": total_words,
            "candidate_word_count": total_words,
            "length_ratio_pct": 100.0,
            "fact_retention_pct": 100.0,
            "missing_numbers": [],
            "missing_entities": [],
            "trigram_overlap_pct": 0.0,
            "fourgram_overlap_pct": 0.0,
            "keywords": kw_results,
            "keyword_retention_pct": round((kw_present / len(kw_results)) * 100.0, 1) if kw_results else 100.0,
        }

    # =========================================================================
    # 5. FIVE INDEPENDENT AXIS SCORES (0 - 100 EACH)
    # =========================================================================
    # Axis 1: Quetext / Fact-Directness Engine (Core Zero-AI)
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
    if len(cliche_hits) == 0 and concrete_sent_ratio >= 0.72 and (quoted_phrase_count >= 1 or paren_count >= 2):
        ax1 = min(100.0, ax1 + 3.0)
    axis_quetext = int(round(max(0.0, min(100.0, ax1))))

    # Axis 2: GPTZero / Burstiness & Paragraph-Rhythm Engine (Core Zero-AI)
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
        ax2 -= 16.0
    elif len(para_sent_counts) >= 8 and para_sent_range < 3:
        ax2 -= 7.0
    ax2 -= min(len(weak_spot_windows) * 7.0, 28.0)
    axis_gptzero = int(round(max(0.0, min(100.0, ax2))))

    # Axis 3: Turnitin & Originality / Anti-Echo & Entropy Engine (Core Zero-AI)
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

    # Axis 4: Google E-E-A-T & Anti-Spam Engine (E1 Experience, E2 Expertise, A Authority, T Trust)
    exp_matches = sum(len(re.findall(pat, all_prose, flags=re.IGNORECASE)) for pat in EXPERIENCE_OBSERVATION_REGEXES_VI)
    trust_nuance_matches = sum(len(re.findall(pat, all_prose_lower)) for pat in TRUST_NUANCE_REGEXES_VI)
    auth_matches = sum(len(re.findall(pat, all_prose, flags=re.IGNORECASE)) for pat in AUTHORITY_SOURCE_REGEXES_VI)

    e1_experience = 55.0 + min(30.0, exp_matches * 6.0) + (15.0 if concrete_sent_ratio >= 0.70 else concrete_sent_ratio * 20.0)
    e1_experience -= min(28.0, len(cliche_hits) * 5.0)
    if abstract_density_per_100 > 0.60:
        e1_experience -= 10.0
    e1_experience = int(round(max(0.0, min(100.0, e1_experience))))

    e2_expertise = 55.0 + min(25.0, concrete_sent_ratio * 32.0) + (12.0 if mattr >= 0.65 else mattr * 15.0)
    if abstract_density_per_100 <= 0.45 and empty_slogan_fragments == 0:
        e2_expertise += 8.0
    e2_expertise -= min(20.0, empty_slogan_fragments * 5.0 + len(cliche_hits) * 3.0)
    if source_text and comparison and comparison["trigram_overlap_pct"] > 28.0:
        e2_expertise -= 12.0
    e2_expertise = int(round(max(0.0, min(100.0, e2_expertise))))

    a_authority = 58.0 + min(36.0, auth_matches * 6.0)
    if quoted_phrase_count >= 1 or paren_count >= 1:
        a_authority += 6.0
    a_authority -= min(36.0, len(vague_attribution_hits) * 12.0)
    a_authority = int(round(max(0.0, min(100.0, a_authority))))

    t_trust = 75.0 + (25.0 if trust_nuance_matches >= 2 else (15.0 if trust_nuance_matches == 1 else 0.0))
    t_trust -= min(45.0, len(ymyl_hype_hits) * 15.0)
    if source_text and comparison and comparison["fact_retention_pct"] < 95.0:
        t_trust -= min(30.0, (95.0 - comparison["fact_retention_pct"]) * 1.5)
    if not seo_hygiene["passed"]:
        t_trust -= 60.0
    t_trust = int(round(max(0.0, min(100.0, t_trust))))

    axis_google_eeat = int(round(0.22 * e1_experience + 0.23 * e2_expertise + 0.20 * a_authority + 0.35 * t_trust))
    if not seo_hygiene["passed"]:
        axis_google_eeat = min(axis_google_eeat, 40)

    # Axis 5: Google SEO Starter Guide & AI Overviews Readiness (Answer-First, Heading Tree, Keyword Health, RAG Citability)
    # 5a. Answer-First Opening (25 pts)
    first_two = " ".join(s["text"] for s in sentences[:2])
    first_two_lower = first_two.lower()
    has_fluff_opening = any(re.search(pat, first_two_lower) for pat in FLUFF_OPENING_PATTERNS_VI)
    first_has_anchor = any(s["has_concrete_anchor"] for s in sentences[:2])
    first_has_kw = any(kw.lower() in first_two_lower for kw in keywords) if keywords else first_has_anchor
    if not has_fluff_opening and (first_has_anchor or first_has_kw):
        answer_first_score = 25
        answer_first_passed = True
    elif not has_fluff_opening:
        answer_first_score = 15
        answer_first_passed = False
    else:
        answer_first_score = 6
        answer_first_passed = False

    # 5b. Heading Structure / Query Fan-Out (25 pts)
    h1_list = [h for h in headings if h["level"] == 1]
    h2_list = [h for h in headings if h["level"] == 2]
    heading_levels = [h["level"] for h in headings]
    skipped_heading_level = any(heading_levels[k] - heading_levels[k - 1] > 1 for k in range(1, len(heading_levels)))
    h1_text = h1_list[0]["text"] if h1_list else ""
    h1_len = len(h1_text)
    if total_words < 160:
        heading_score = 25 if not skipped_heading_level else 18
    else:
        heading_score = 0
        if len(h1_list) == 1:
            heading_score += 9
            if 20 <= h1_len <= 95:
                heading_score += 4
        elif len(h1_list) > 1:
            heading_score += 4
        needed_h2 = 3 if total_words >= 550 else (2 if total_words >= 260 else 1)
        if len(h2_list) >= needed_h2:
            heading_score += 10
        elif len(h2_list) >= 1:
            heading_score += 6
        if not skipped_heading_level:
            heading_score += 2
    heading_score = min(25, heading_score)

    # 5c. Keyword Naturalness & Anti-Keyword-Stuffing (25 pts)
    stuffed_keywords: List[str] = []
    missing_keywords: List[str] = []
    primary_kw_in_h1 = False
    primary_kw_in_intro = False
    if keywords and comparison and comparison.get("keywords"):
        primary_kw = keywords[0].lower()
        primary_kw_in_h1 = primary_kw in h1_text.lower() if h1_text else False
        primary_kw_in_intro = primary_kw in first_two_lower
        kw_score = 25
        for kw_item in comparison["keywords"]:
            if not kw_item["present"]:
                missing_keywords.append(kw_item["keyword"])
                kw_score -= 12
            elif kw_item["density_pct"] > 3.2:
                stuffed_keywords.append(kw_item["keyword"])
                kw_score -= 12
        if not primary_kw_in_h1 and len(h1_list) >= 1:
            kw_score -= 4
        if not primary_kw_in_intro:
            kw_score -= 4
        kw_score = max(0, min(25, kw_score))
    else:
        kw_score = 25 if len(repeated_trigrams) <= 2 else max(14, 25 - len(repeated_trigrams) * 2)

    # 5d. AI Overviews / RAG Citability (25 pts)
    wall_of_text_count = sum(1 for wc in para_word_counts if wc > 170)
    citable_para_count = sum(1 for idx_p, wc in enumerate(para_word_counts) if wc <= 170 and para_has_anchor[idx_p])
    citable_ratio_pct = round((citable_para_count / max(len(para_word_counts), 1)) * 100.0, 1)
    rag_score = 25.0 * (citable_ratio_pct / 100.0)
    rag_score -= min(12.0, wall_of_text_count * 6.0)
    rag_score = int(round(max(0.0, min(25.0, rag_score))))

    axis_seo_ai_search = int(round(max(0.0, min(100.0, answer_first_score + heading_score + kw_score + rag_score))))

    insufficient_prose = (len(sentences) == 0) or (total_words < 10)

    # Brand Voice company banned words scan (parity with Web App Brand Voice)
    norm_banned = [unicodedata.normalize("NFC", w.strip()) for w in (banned_words or []) if w and w.strip()]
    brand_voice_violations: List[Dict[str, Any]] = []
    if norm_banned:
        norm_raw_lower = unicodedata.normalize("NFC", raw_text).lower()
        for bw in norm_banned:
            pat = r"(?<![A-Za-zÀ-ỹĐđ0-9])" + re.escape(bw.lower()) + r"(?![A-Za-zÀ-ỹĐđ0-9])"
            hits_bw = re.findall(pat, norm_raw_lower)
            if hits_bw:
                brand_voice_violations.append({"word": bw, "count": len(hits_bw)})
                for s in sentences:
                    if re.search(pat, unicodedata.normalize("NFC", s["text"]).lower()):
                        s["flags"].append(f"Vi phạm từ cấm Brand Voice: '{bw}'")
                        s["risk_points"] += 8
                        if s["risk_points"] >= 12:
                            s["risk_level"] = "HIGH"
                        elif s["risk_points"] >= 6 and s["risk_level"] == "LOW":
                            s["risk_level"] = "MEDIUM"

    if brand_voice_violations:
        t_trust = max(0, t_trust - min(30, len(brand_voice_violations) * 10))
        axis_google_eeat = int(round(0.22 * e1_experience + 0.23 * e2_expertise + 0.20 * a_authority + 0.35 * t_trust))
        if not seo_hygiene["passed"]:
            axis_google_eeat = min(axis_google_eeat, 40)

    # --- Composite Human Score & Independent Zero-AI False-Flag Risk % ---
    human_score = int(round(
        0.25 * axis_quetext
        + 0.22 * axis_gptzero
        + 0.22 * axis_turnitin
        + 0.18 * axis_google_eeat
        + 0.13 * axis_seo_ai_search
    ))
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
        + len(vague_attribution_hits) * 10.0
        + len(ymyl_hype_hits) * 12.0
        + (14.0 if stuffed_keywords else 0.0)
        + len(brand_voice_violations) * 10.0
    )
    if brand_voice_violations:
        false_flag_raw = max(false_flag_raw, 18.0)
    if not seo_hygiene["passed"]:
        false_flag_raw = max(false_flag_raw, 78.0)
    false_flag_risk_pct = int(round(max(0.0, min(99.0, false_flag_raw))))

    if insufficient_prose:
        axis_quetext = axis_gptzero = axis_turnitin = axis_google_eeat = axis_seo_ai_search = 0
        e1_experience = e2_expertise = a_authority = t_trust = 0
        answer_first_passed = False
        citable_ratio_pct = 0.0
        human_score = 0
        false_flag_risk_pct = 78 if not seo_hygiene["passed"] else 50
    estimated_ai_risk = 100 - human_score

    high_risk_count = sum(1 for s in sentences if s["risk_level"] == "HIGH")
    medium_risk_count = sum(1 for s in sentences if s["risk_level"] == "MEDIUM")

    # --- Actionable SEO / E-E-A-T Recommendations (Who-How-Why & Provenance) ---
    seo_recommendations: List[str] = []
    if has_fluff_opening or not answer_first_passed:
        seo_recommendations.append("Mở bài Answer-First: bỏ câu dẫn vòng vo, gọi thẳng tên thực thể/từ khóa và trả lời câu hỏi chính ngay 2 câu đầu (40–70 từ).")
    if total_words >= 160 and len(h1_list) != 1:
        seo_recommendations.append("Cấu trúc Heading: đảm bảo có đúng 1 thẻ H1 (35–75 ký tự) chứa từ khóa chính tự nhiên.")
    if total_words >= 260 and len(h2_list) < (3 if total_words >= 550 else 2):
        seo_recommendations.append("Query Fan-Out (AI Overviews): bổ sung thêm các thẻ H2 rõ nghĩa trả lời từng câu hỏi con (vị trí, pháp lý, hạ tầng, rủi ro...).")
    if skipped_heading_level:
        seo_recommendations.append("Thứ tự Heading bị nhảy cấp (H1 → H3): chỉnh lại theo cây H1 → H2 → H3.")
    if vague_attribution_hits:
        seo_recommendations.append(f"Tăng Authoritativeness: thay {len(vague_attribution_hits)} cụm dẫn nguồn mơ hồ bằng tên cơ quan, pháp nhân hoặc văn bản cụ thể.")
    if ymyl_hype_hits:
        seo_recommendations.append(f"Bảo vệ Trustworthiness YMYL: xóa {len(ymyl_hype_hits)} cụm cam kết phóng đại/clickbait.")
    if trust_nuance_matches == 0:
        seo_recommendations.append("Tăng độ tin cậy 2 chiều (Trustworthiness): nêu rõ ranh giới kiểm chứng (đã duyệt vs đề xuất) hoặc rủi ro/lưu ý thực tế.")
    if stuffed_keywords:
        seo_recommendations.append(f"Chống Keyword Stuffing: giảm mật độ từ khóa ({', '.join(stuffed_keywords)}) xuống dưới 2.8%.")
    if wall_of_text_count > 0:
        seo_recommendations.append(f"Tách {wall_of_text_count} đoạn tường chữ (> 170 từ) thành các khối 55–115 từ để dễ đọc trên mobile và dễ trích dẫn trên AI Overviews.")
    if brand_voice_violations:
        bv_list = ", ".join(f"'{v['word']}' (x{v['count']})" for v in brand_voice_violations)
        seo_recommendations.append(f"Tuân thủ Brand Voice: xóa/thay thế các từ cấm công ty đã phát hiện ({bv_list}).")
    seo_recommendations.append("Hậu kiểm xuất bản (Who–How–Why & Provenance): gắn Author Bio người thật + ảnh hiện trường thật (tránh ảnh AI tạo giả) + Schema Article/FAQPage và kiểm tra trên Google Search Console.")

    # --- Strict v5.0 5-Axis PASS Gate ---
    gate_failures: List[str] = []
    if insufficient_prose:
        gate_failures.append("Nội dung văn xuôi quá ngắn (< 10 từ hoặc 0 câu hoàn chỉnh) — chưa đủ dữ liệu chấm 5 trục")
    if not seo_hygiene["passed"]:
        gate_failures.append("Google SEO Hygiene FAIL (ký tự ẩn hoặc homoglyph)")
    if human_score < 92:
        gate_failures.append(f"Tổng điểm 5 trục={human_score} < 92")
    if false_flag_risk_pct > 12:
        gate_failures.append(f"Nguy cơ báo oan AI (False-Flag Risk)={false_flag_risk_pct}% > 12%")
    if len(cliche_hits) > 0:
        gate_failures.append(f"Còn {len(cliche_hits)} cụm AI / giọng răn dạy")
    if rhetorical_question_count > 0:
        gate_failures.append(f"Còn {rhetorical_question_count} câu hỏi tu từ")
    if empty_slogan_fragments > 0:
        gate_failures.append(f"Còn {empty_slogan_fragments} câu châm ngôn ngắn rỗng")
    if len(bowtie_wrapups) > 0:
        gate_failures.append(f"Còn {len(bowtie_wrapups)} câu chốt thắt nơ (bow-tie)")
    if len(echo_pairs) > 0:
        gate_failures.append(f"Còn {len(echo_pairs)} cặp câu lặp ý liền kề (echo)")
    if para_sent_uniform_trapped:
        gate_failures.append(f"Độ dài đoạn quá đều ({para_sent_min}–{para_sent_max} câu/đoạn)")
    if len(weak_spot_windows) > 0:
        gate_failures.append(f"Còn {len(weak_spot_windows)} vùng điểm yếu trượt (Weak-Spot)")
    if len(monotone_runs) > 0:
        gate_failures.append(f"Còn {len(monotone_runs)} chuỗi câu đều nhịp")
    if high_risk_count > 0:
        gate_failures.append(f"Còn {high_risk_count} câu rủi ro HIGH")
    if vague_attribution_hits:
        gate_failures.append(f"[E-E-A-T] Còn {len(vague_attribution_hits)} cụm dẫn nguồn mơ hồ")
    if ymyl_hype_hits:
        gate_failures.append(f"[E-E-A-T Trust] Còn {len(ymyl_hype_hits)} cụm cam kết phóng đại / clickbait YMYL")
    if stuffed_keywords:
        gate_failures.append(f"[Google Spam] Nhồi nhét từ khóa (> 3.2%): {', '.join(stuffed_keywords)}")
    if missing_keywords:
        gate_failures.append(f"[SEO] Thiếu từ khóa bắt buộc: {', '.join(missing_keywords)}")
    if brand_voice_violations:
        bv_words = ", ".join(v["word"] for v in brand_voice_violations)
        gate_failures.append(f"[Brand Voice] Vi phạm {len(brand_voice_violations)} từ cấm công ty: {bv_words}")
    if axis_google_eeat < 82:
        gate_failures.append(f"Trục 4 Google E-E-A-T={axis_google_eeat}/100 < 82")
    if axis_seo_ai_search < 80:
        gate_failures.append(f"Trục 5 SEO & AI Overviews={axis_seo_ai_search}/100 < 80")
    if source_text and comparison:
        if comparison["fact_retention_pct"] < 95.0:
            gate_failures.append(f"Giữ số liệu/thực thể={comparison['fact_retention_pct']}% < 95%")
        if comparison["trigram_overlap_pct"] > 22.0:
            gate_failures.append(f"Trùng 3-gram bản gốc={comparison['trigram_overlap_pct']}% > 22%")
        if comparison.get("keyword_retention_pct", 100.0) < 100.0:
            gate_failures.append(f"Thiếu từ khóa SEO ({comparison['keyword_retention_pct']}%)")

    clean_sentences = []
    for s in sentences:
        sc = dict(s)
        sc.pop("content_words", None)
        clean_sentences.append(sc)

    return {
        "version": "5.0-5axis-eeat-ai-seo",
        "overall_status": "PASS" if not gate_failures else "FAIL",
        "human_score": human_score,
        "estimated_ai_risk_pct": estimated_ai_risk,
        "false_flag_risk_pct": false_flag_risk_pct,
        "brand_voice": {
            "profile_name": brand_voice_name,
            "checked_banned_words": len(norm_banned),
            "violation_count": len(brand_voice_violations),
            "violations": brand_voice_violations,
        },
        "axes": {
            "quetext_fact_directness": axis_quetext,
            "gptzero_burstiness_rhythm": axis_gptzero,
            "turnitin_anti_echo_entropy": axis_turnitin,
            "google_eeat_trust": axis_google_eeat,
            "google_seo_ai_search": axis_seo_ai_search,
            "google_seo_eeat_hygiene": axis_google_eeat,  # backward-compatible alias
        },
        "eeat_breakdown": {
            "experience": e1_experience,
            "expertise": e2_expertise,
            "authoritativeness": a_authority,
            "trustworthiness": t_trust,
            "experience_signals": exp_matches,
            "authority_signals": auth_matches,
            "trust_nuance_signals": trust_nuance_matches,
            "vague_attribution_count": len(vague_attribution_hits),
            "ymyl_hype_count": len(ymyl_hype_hits),
        },
        "seo_ai_search": {
            "answer_first_passed": answer_first_passed,
            "has_fluff_opening": has_fluff_opening,
            "h1_count": len(h1_list),
            "h2_count": len(h2_list),
            "h3_count": sum(1 for h in headings if h["level"] == 3),
            "h1_length": h1_len,
            "skipped_heading_level": skipped_heading_level,
            "primary_kw_in_h1": primary_kw_in_h1,
            "primary_kw_in_intro": primary_kw_in_intro,
            "keyword_stuffing": len(stuffed_keywords) > 0,
            "stuffed_keywords": stuffed_keywords,
            "missing_keywords": missing_keywords,
            "wall_of_text_count": wall_of_text_count,
            "citable_para_ratio_pct": citable_ratio_pct,
        },
        "seo_recommendations": seo_recommendations,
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
            "vague_attribution_count": len(vague_attribution_hits),
            "ymyl_hype_count": len(ymyl_hype_hits),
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
    eeat = res["eeat_breakdown"]
    seo = res["seo_ai_search"]
    status_icon = "PASS [0% AI + CHUAN GOOGLE E-E-A-T]" if res["overall_status"] == "PASS" else "FAIL [CAN TOI UU]"

    print("=" * 78)
    print(f"VIET HUMANIZER STUDIO v5.0 (HE THONG KHEP KIN 5 TRUC) | {status_icon}")
    print("=" * 78)
    print(f"  Diem tong the 5 truc       : {res['human_score']}/100 | Nguy co bao oan AI: {res['false_flag_risk_pct']}% (<=12%)")
    print("  5 TRUC KIEM DINH CUC BO:")
    print(f"    1. Truc dien & Du kien (Quetext)               : {ax['quetext_fact_directness']}/100")
    print(f"    2. Nhip cau & Doan da tang (GPTZero)           : {ax['gptzero_burstiness_rhythm']}/100")
    print(f"    3. Chong Lap y & Entropy (Turnitin)            : {ax['turnitin_anti_echo_entropy']}/100")
    print(f"    4. Tin hieu Nguoi that E-E-A-T (Google)        : {ax['google_eeat_trust']}/100")
    print(f"    5. Cau truc SEO & AI Overviews (Google Search) : {ax['google_seo_ai_search']}/100")
    print("-" * 78)
    print(
        f"  E-E-A-T 4 tru              : E1(Trai nghiem)={eeat['experience']} | E2(Chuyen mon)={eeat['expertise']} | "
        f"A(Tham quyen)={eeat['authoritativeness']} | T(Tin cay)={eeat['trustworthiness']}"
    )
    print(
        f"  SEO & AI Overviews         : Answer-First={'DAT' if seo['answer_first_passed'] else 'CHUA DAT'} | "
        f"Heading H1={seo['h1_count']} H2={seo['h2_count']} H3={seo['h3_count']} | "
        f"Trich dan RAG={seo['citable_para_ratio_pct']}% | Tuong chu={seo['wall_of_text_count']}"
    )
    print(f"  Quy mo & Nhip              : {s['total_words']} tu | {s['sentence_count']} cau | {s['paragraph_count']} doan (CV cau={b['cv']}, CV doan={b['paragraph_cv']})")
    print(f"  Loi AI & E-E-A-T           : Cliche={s['cliche_count']} | That no={s['bowtie_wrapup_count']} | Echo={s['echo_pair_count']} | Nguon mo ho={s['vague_attribution_count']} | Hype YMYL={s['ymyl_hype_count']}")

    comp = res.get("comparison")
    if comp and "fact_retention_pct" in comp:
        print(f"  Doi chieu nguon            : Giu so lieu={comp['fact_retention_pct']}% | Trung 3-gram={comp['trigram_overlap_pct']}%")
    if comp and comp.get("keywords"):
        kw_str = ", ".join(f"{k['keyword']} (x{k['count']}, {k['density_pct']}%)" for k in comp["keywords"])
        print(f"  Tu khoa SEO                : {comp['keyword_retention_pct']}% -> {kw_str}")

    if res["gate_failures"]:
        print("-" * 78)
        print("  LY DO CHUA DAT CHUAN v5.0:")
        for gf in res["gate_failures"]:
            print(f"    - {gf}")

    if res["seo_recommendations"]:
        print("-" * 78)
        print("  DE XUAT TOI UU GOOGLE E-E-A-T & AI OVERVIEWS:")
        for rec in res["seo_recommendations"]:
            print(f"    * {rec}")
    print("=" * 78)


def main() -> int:
    parser = argparse.ArgumentParser(description="Viet Humanizer Studio v5.0 — Self-Contained 5-Axis Anti-AI, Google E-E-A-T & Brand Voice Analyzer")
    parser.add_argument("--input", required=True, help="Path to text/markdown file to analyze")
    parser.add_argument("--source", default=None, help="Optional path to original AI draft for fact & overlap comparison")
    parser.add_argument("--keywords", default="", help="Optional comma-separated SEO keywords to verify")
    parser.add_argument("--brand-voice", default=None, help="Optional path to Brand Voice JSON exported from viethumanizer.io.vn")
    parser.add_argument("--banned-words", default="", help="Optional comma-separated company banned words to enforce")
    parser.add_argument("--json-out", default=None, help="Optional path to save full JSON audit result")
    parser.add_argument("--quiet", action="store_true", help="Suppress stdout report")
    args = parser.parse_args()

    input_path = Path(args.input)
    if not input_path.exists():
        print(f"ERROR: Input file not found: {input_path}", file=sys.stderr)
        return 2

    try:
        if b"\x00" in input_path.read_bytes()[:8192]:
            print(
                f"ERROR: Tệp đầu vào '{input_path}' là tệp nhị phân (.docx/.pdf/...). Vui lòng truyền tệp văn bản UTF-8 (.txt/.md).",
                file=sys.stderr,
            )
            return 2
        raw_text = input_path.read_text(encoding="utf-8-sig")
        source_text = None
        if args.source:
            src_path = Path(args.source)
            if b"\x00" in src_path.read_bytes()[:8192]:
                print(
                    f"ERROR: Tệp nguồn '{src_path}' là tệp nhị phân. Vui lòng truyền tệp văn bản UTF-8 (.txt/.md).",
                    file=sys.stderr,
                )
                return 2
            source_text = src_path.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeDecodeError) as exc:
        print(f"ERROR: Could not read text file: {exc}", file=sys.stderr)
        return 2

    try:
        brand_name, banned_words = parse_brand_voice_banned(args.brand_voice, args.banned_words)
    except (OSError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
        print(f"ERROR: Invalid Brand Voice JSON file '{args.brand_voice}': {exc}", file=sys.stderr)
        return 2

    keywords = [k.strip() for k in args.keywords.split(",") if k.strip()] if args.keywords else []
    result = analyze_text(
        raw_text,
        source_text=source_text,
        keywords=keywords,
        banned_words=banned_words,
        brand_voice_name=brand_name,
    )

    if args.json_out:
        out_path = Path(args.json_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")

    if not args.quiet:
        print_report(result)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
