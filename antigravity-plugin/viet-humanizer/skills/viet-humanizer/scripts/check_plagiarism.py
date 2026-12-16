#!/usr/bin/env python3
"""
Viet Humanizer Studio v4.2 — Deterministic Plagiarism & DeepSearch CLI (check_plagiarism.py)
Zero external dependencies (Python 3 stdlib only).

Supports:
  1. Direct Source Comparison (--compare <local_file_or_url>, repeatable): 100% deterministic
  2. Live Web DeepSearch (--web): Wikipedia VI/EN REST API (free, zero key) +
     optional Serper.dev Google Search (--serper-key / SERPER_API_KEY) +
     optional Gemini Google Search Grounding (--gemini-key / GEMINI_API_KEY) +
     real full-page HTML fetching with header/nav/footer boilerplate stripping.
  3. 2-Layer Alignment (parity with Web App src/engine/plagiarism.ts):
     - Layer 1: Exact Match (inverted 4-gram index + consecutive word run with content-token guard)
     - Layer 2: Fuzzy Paraphrase (stopword-filtered content containment + Dice + trigram overlap)
"""

import argparse
import html as html_lib
import ipaddress
import json
import os
import re
import socket
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Set, Tuple

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

VI_STOPWORDS: Set[str] = {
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

ABBREV_RE = re.compile(r"\b(TP|Tp|Q|P|TS|ThS|PGS|GS|KTS|KS|BS|Mr|Mrs|Ms|Dr|St|vs|v\.v)\.")
TOKEN_RE = re.compile(r"[0-9a-zà-ỹđ]+(?:[.,/%-][0-9a-zà-ỹđ]+)*", re.IGNORECASE)
VI_CHAR_RE = re.compile(r"[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]", re.IGNORECASE)
ZERO_WIDTH_STRIP_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u180e]")

USER_AGENT = "VietHumanizerBot/4.2 (+https://viet-humanizer-studio.pages.dev)"


def read_text_file_safe(path: str) -> Tuple[Optional[str], Optional[str]]:
    """Safely reads a UTF-8 / UTF-8 BOM plain-text file, rejecting binary files cleanly."""
    try:
        with open(path, "rb") as bf:
            sample = bf.read(8192)
            if b"\x00" in sample:
                return None, f"Tệp '{path}' là tệp nhị phân (không phải văn bản UTF-8 thuần .txt/.md)."
        with open(path, "r", encoding="utf-8-sig") as tf:
            return tf.read(), None
    except UnicodeDecodeError:
        return None, f"Tệp '{path}' không đúng mã hóa UTF-8 (có thể là tệp nhị phân .docx/.pdf/.zip)."
    except OSError as exc:
        return None, f"Không thể đọc tệp '{path}': {exc}"


def strip_markdown_for_scan(raw: str) -> str:
    s = ZERO_WIDTH_STRIP_RE.sub("", raw).replace("\r\n", "\n")
    s = re.sub(r"```[\s\S]*?```", " ", s)
    s = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", s)
    s = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"^#{1,6}\s+", "", s, flags=re.MULTILINE)
    s = re.sub(r"[*_`~>|]+", " ", s)
    s = re.sub(r"\n{2,}", "\n\n", s)
    return s.strip()


def split_paragraphs_and_sentences(raw: str) -> List[Dict[str, Any]]:
    cleaned = strip_markdown_for_scan(raw)
    paras = [p.strip() for p in re.split(r"\n+", cleaned) if p.strip()]
    out: List[Dict[str, Any]] = []
    sentinel = "\uE000"

    for p_idx, para in enumerate(paras, start=1):
        protected = re.sub(r"(?<=\d)\.(?=\d)", sentinel, para)
        protected = re.sub(r"(?<=[A-Za-z0-9])\.(?=[A-Za-z]{2,})", sentinel, protected)
        protected = ABBREV_RE.sub(r"\1" + sentinel, protected)
        protected = protected.replace("...", sentinel * 3)

        parts = re.split(r"(?<=[.!?…])\s+", protected)
        for part in parts:
            restored = part.replace(sentinel * 3, "...").replace(sentinel, ".").strip()
            if restored:
                out.append({"paragraph": p_idx, "text": restored})
    return out


def norm_tokens(text: str) -> List[str]:
    norm = unicodedata.normalize("NFC", ZERO_WIDTH_STRIP_RE.sub("", text)).lower()
    return [m.group(0).lower() for m in TOKEN_RE.finditer(norm)]


def content_tokens(tokens: List[str]) -> List[str]:
    return [w for w in tokens if len(w) >= 2 and w not in VI_STOPWORDS]


def build_trigram_set(tokens: List[str]) -> Set[str]:
    return {f"{tokens[i]} {tokens[i + 1]} {tokens[i + 2]}" for i in range(max(0, len(tokens) - 2))}


def build_fourgram_index(tokens: List[str]) -> Dict[str, List[int]]:
    idx: Dict[str, List[int]] = {}
    for i in range(max(0, len(tokens) - 3)):
        key = f"{tokens[i]} {tokens[i + 1]} {tokens[i + 2]} {tokens[i + 3]}"
        arr = idx.get(key)
        if arr is None:
            idx[key] = [i]
        elif len(arr) < 12:
            arr.append(i)
    return idx


def extract_domain(url: str) -> str:
    try:
        parsed = urllib.parse.urlparse(url)
        host = (parsed.hostname or "").lower()
        return re.sub(r"^www\.", "", host) or url[:48] or "local-source"
    except Exception:
        return url[:48] or "local-source"


def is_url_excluded(url: str, excluded_patterns: List[str]) -> bool:
    if not excluded_patterns:
        return False
    low_url = url.lower().strip()
    host = extract_domain(low_url)
    for pat in excluded_patterns:
        clean = re.sub(r"^https?://", "", pat.strip().lower())
        clean = re.sub(r"^www\.", "", clean).rstrip("/")
        if not clean:
            continue
        if host == clean or host.endswith("." + clean) or clean in low_url:
            return True
    return False


def is_safe_public_url(raw_url: str) -> bool:
    try:
        parsed = urllib.parse.urlparse(raw_url)
        if parsed.scheme not in ("http", "https"):
            return False
        host = (parsed.hostname or "").lower()
        if not host or host in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
            return False
        if host.endswith((".local", ".internal", ".localhost")):
            return False
        try:
            ip = ipaddress.ip_address(host)
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
                return False
        except ValueError:
            # Domain name: verify resolved IP is public (best-effort SSRF guard)
            try:
                infos = socket.getaddrinfo(host, None)
                for info in infos:
                    ip_str = info[4][0]
                    ip_obj = ipaddress.ip_address(ip_str)
                    if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
                        return False
            except Exception:
                pass
        return True
    except Exception:
        return False


def extract_article_from_html(raw_html: str, skip_boilerplate: bool = True) -> Tuple[str, str]:
    title_m = re.search(r"<title[^>]*>([\s\S]*?)</title>", raw_html, flags=re.IGNORECASE)
    title = html_lib.unescape(re.sub(r"\s+", " ", title_m.group(1))).strip() if title_m else ""

    body_m = re.search(r"<body[^>]*>([\s\S]*?)</body>", raw_html, flags=re.IGNORECASE)
    chunk = body_m.group(1) if body_m else raw_html

    # Always remove scripts, styles, noscript, svg, template, iframe
    for tag in ("script", "style", "noscript", "svg", "template", "iframe", "canvas"):
        chunk = re.sub(rf"<{tag}\b[^>]*>[\s\S]*?</{tag}>", " ", chunk, flags=re.IGNORECASE)
    chunk = re.sub(r"<!--[\s\S]*?-->", " ", chunk)

    if skip_boilerplate:
        # Prefer <article> or <main> when sufficiently rich
        for container in ("article", "main"):
            m = re.search(rf"<{container}\b[^>]*>([\s\S]*?)</{container}>", chunk, flags=re.IGNORECASE)
            if m and len(re.sub(r"<[^>]+>", " ", m.group(1)).strip()) >= 280:
                chunk = m.group(1)
                break
        for tag in ("header", "footer", "nav", "aside", "form", "menu", "button", "select"):
            chunk = re.sub(rf"<{tag}\b[^>]*>[\s\S]*?</{tag}>", " ", chunk, flags=re.IGNORECASE)
        chunk = re.sub(
            r"<(?:table|div)\b[^>]*class\s*=\s*['\"][^'\"]*(?:ambox|infobox|navbox|hatnote|mw-editsection|toc)[^'\"]*['\"][^>]*>[\s\S]*?</(?:table|div)>",
            " ",
            chunk,
            flags=re.IGNORECASE,
        )
        chunk = re.sub(
            r"<(?:div|section|ul)\b[^>]*(?:class|id)\s*=\s*['\"][^'\"]*(?:header|footer|navbar|nav-|menu|sidebar|breadcrumb|comment|related|cookie|popup|modal|share|social)[^'\"]*['\"][^>]*>[\s\S]*?</(?:div|section|ul)>",
            " ",
            chunk,
            flags=re.IGNORECASE,
        )

    # Preserve block breaks before stripping tags
    chunk = re.sub(r"</?(?:p|div|h[1-6]|li|br|tr|blockquote|section|article)\b[^>]*>", "\n", chunk, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", chunk)
    text = html_lib.unescape(text)
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in text.split("\n")]
    lines = [ln for ln in lines if len(ln) >= 20 or len(ln.split()) >= 4]
    clean_text = "\n\n".join(lines)[:34000]
    return title, clean_text


class SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Validates every redirect hop against SSRF policy BEFORE sending the request."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not is_safe_public_url(newurl):
            raise urllib.error.URLError("Chuyển hướng tới địa chỉ không thuộc mạng công khai (chặn SSRF)")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch_clean_page(url: str, skip_boilerplate: bool = True, timeout: float = 8.0) -> Dict[str, Any]:
    if not is_safe_public_url(url):
        return {"ok": False, "error": "URL bị chặn bởi chính sách an toàn SSRF"}
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
            "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
        },
    )
    opener = urllib.request.build_opener(SafeRedirectHandler())
    try:
        with opener.open(req, timeout=timeout) as resp:
            final_url = resp.geturl()
            if not is_safe_public_url(final_url):
                return {"ok": False, "error": "URL chuyển hướng không hợp lệ (chặn SSRF)"}
            ctype = (resp.headers.get("Content-Type") or "").lower()
            is_allowed_mime = (
                "text/html" in ctype
                or "application/xhtml+xml" in ctype
                or "text/plain" in ctype
            )
            if not is_allowed_mime:
                return {"ok": False, "error": f"Không hỗ trợ định dạng nội dung ({ctype or 'binary'})"}
            raw_bytes = resp.read(1_800_000)
            text_raw = raw_bytes.decode("utf-8", errors="replace")
            if "text/plain" in ctype:
                clean_text = text_raw.strip()[:34000]
                title = extract_domain(final_url)
            else:
                title, clean_text = extract_article_from_html(text_raw, skip_boilerplate=skip_boilerplate)
            return {"ok": True, "finalUrl": final_url, "title": title or extract_domain(final_url), "text": clean_text}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def select_search_fingerprint_sentences(raw_text: str, max_queries: int = 8) -> List[Dict[str, Any]]:
    sents = split_paragraphs_and_sentences(raw_text)
    scored: List[Dict[str, Any]] = []
    for idx, s in enumerate(sents, start=1):
        toks = norm_tokens(s["text"])
        c_toks = content_tokens(toks)
        if len(toks) < 7 or len(c_toks) < 4:
            continue
        uniq_ratio = len(set(c_toks)) / max(len(c_toks), 1)
        len_score = 1.25 if 11 <= len(toks) <= 36 else 0.9
        num_bonus = 0.15 if re.search(r"\d", s["text"]) else 0.0
        score = len(c_toks) * uniq_ratio * len_score + num_bonus
        raw_words = s["text"].strip().split()
        query = " ".join(raw_words[:16]) if len(raw_words) > 18 else s["text"].strip()
        scored.append({"index": idx, "text": s["text"], "query": query, "score": score})

    if len(scored) <= max_queries:
        return [{"index": x["index"], "text": x["text"], "query": x["query"]} for x in scored]

    picked: List[Dict[str, Any]] = []
    bucket_size = len(scored) / max_queries
    for b in range(max_queries):
        start = int(b * bucket_size)
        end = max(start + 1, int((b + 1) * bucket_size))
        chunk = sorted(scored[start:end], key=lambda item: item["score"], reverse=True)
        if chunk:
            picked.append({"index": chunk[0]["index"], "text": chunk[0]["text"], "query": chunk[0]["query"]})
    return picked


def get_thresholds(sensitivity: str) -> Dict[str, Any]:
    if sensitivity == "strict":
        return {
            "exactMinRun": 8,
            "exactMidRun": 6,
            "exactMidRatio": 0.30,
            "exactShortRun": 5,
            "exactShortRatio": 0.50,
            "exactFourgramRatio": 0.38,
            "exactFourgramMinRun": 5,
            "paraContainment": 0.45,
            "paraDice": 0.42,
            "paraMinSharedContent": 4,
            "paraMinContentInExact": 4,
        }
    if sensitivity == "relaxed":
        return {
            "exactMinRun": 12,
            "exactMidRun": 9,
            "exactMidRatio": 0.38,
            "exactShortRun": 7,
            "exactShortRatio": 0.60,
            "exactFourgramRatio": 0.55,
            "exactFourgramMinRun": 7,
            "paraContainment": 0.60,
            "paraDice": 0.54,
            "paraMinSharedContent": 6,
            "paraMinContentInExact": 5,
        }
    return {
        "exactMinRun": 10,
        "exactMidRun": 8,
        "exactMidRatio": 0.32,
        "exactShortRun": 6,
        "exactShortRatio": 0.55,
        "exactFourgramRatio": 0.45,
        "exactFourgramMinRun": 6,
        "paraContainment": 0.52,
        "paraDice": 0.46,
        "paraMinSharedContent": 5,
        "paraMinContentInExact": 4,
    }


def prepare_source_doc(doc: Dict[str, Any]) -> Dict[str, Any]:
    clean = strip_markdown_for_scan(doc["text"])
    tokens = norm_tokens(clean)
    fourgram_index = build_fourgram_index(tokens)
    sents = []
    for s in split_paragraphs_and_sentences(clean)[:450]:
        st = norm_tokens(s["text"])
        if len(st) >= 4:
            sents.append({
                "text": s["text"],
                "tokens": st,
                "contentSet": set(content_tokens(st)),
                "trigramSet": build_trigram_set(st),
            })
    return {"doc": doc, "tokens": tokens, "fourgramIndex": fourgram_index, "sentences": sents}


def run_plagiarism_comparison(
    input_text: str,
    candidate_docs: List[Dict[str, Any]],
    mode: str,
    sensitivity: str = "standard",
    excluded_urls: Optional[List[str]] = None,
    web_search_provider: str = "Đối chiếu nguồn cục bộ",
    warning_note: Optional[str] = None,
) -> Dict[str, Any]:
    excluded = excluded_urls or []
    th = get_thresholds(sensitivity)
    filtered_docs = [
        d for d in candidate_docs
        if len(d.get("text", "").strip()) >= 25 and not is_url_excluded(d.get("url", ""), excluded)
    ]
    prepared_sources = [prepare_source_doc(d) for d in filtered_docs]
    raw_sentences = split_paragraphs_and_sentences(input_text)

    sentence_results: List[Dict[str, Any]] = []
    total_words = 0
    checked_sentences = 0

    for idx, s_obj in enumerate(raw_sentences, start=1):
        s_tokens = norm_tokens(s_obj["text"])
        word_count = len(s_tokens)
        total_words += word_count

        if word_count < 5 or not prepared_sources:
            sentence_results.append({
                "sentenceIndex": idx,
                "paragraph": s_obj["paragraph"],
                "text": s_obj["text"],
                "wordCount": word_count,
                "kind": "UNIQUE",
                "similarityPct": 0,
                "exactRunWords": 0,
                "matchedPhrase": "",
                "sharedKeywords": [],
                "sourceId": None,
                "sourceUrl": None,
                "sourceDomain": None,
                "sourceTitle": None,
                "sourceExcerpt": None,
                "verification": None,
            })
            continue

        checked_sentences += 1
        s_content_set = set(content_tokens(s_tokens))
        s_trigrams = build_trigram_set(s_tokens)

        best_kind = "UNIQUE"
        best_sim = 0
        best_exact_run = 0
        best_phrase = ""
        best_shared: List[str] = []
        best_source: Optional[Dict[str, Any]] = None
        best_excerpt: Optional[str] = None

        for src in prepared_sources:
            max_run = 0
            best_run_start_sent = 0
            best_run_start_src = 0
            matched_fourgrams = 0
            total_fourgrams = max(0, len(s_tokens) - 3)

            for i in range(max(0, len(s_tokens) - 3)):
                key = f"{s_tokens[i]} {s_tokens[i + 1]} {s_tokens[i + 2]} {s_tokens[i + 3]}"
                hits = src["fourgramIndex"].get(key)
                if not hits:
                    continue
                matched_fourgrams += 1
                for pos in hits:
                    run = 4
                    while (
                        i + run < len(s_tokens)
                        and pos + run < len(src["tokens"])
                        and s_tokens[i + run] == src["tokens"][pos + run]
                    ):
                        run += 1
                    if run > max_run:
                        max_run = run
                        best_run_start_sent = i
                        best_run_start_src = pos

            exact_slice = s_tokens[best_run_start_sent: best_run_start_sent + max_run] if max_run > 0 else []
            exact_content_count = len(content_tokens(exact_slice))
            fourgram_ratio = (matched_fourgrams / total_fourgrams) if total_fourgrams > 0 else 0.0
            exact_ratio = max_run / max(word_count, 1)

            is_exact = (
                exact_content_count >= th["paraMinContentInExact"]
                and (
                    max_run >= th["exactMinRun"]
                    or (max_run >= th["exactMidRun"] and exact_ratio >= th["exactMidRatio"])
                    or (word_count <= 12 and max_run >= th["exactShortRun"] and exact_ratio >= th["exactShortRatio"])
                    or (fourgram_ratio >= th["exactFourgramRatio"] and max_run >= th["exactFourgramMinRun"])
                )
            )

            if is_exact:
                sim_pct = min(100, round(max(exact_ratio * 100, fourgram_ratio * 100, 55)))
                if best_kind != "EXACT" or sim_pct > best_sim or (sim_pct == best_sim and max_run > best_exact_run):
                    best_kind = "EXACT"
                    best_sim = sim_pct
                    best_exact_run = max_run
                    best_phrase = " ".join(exact_slice)
                    best_shared = content_tokens(exact_slice)[:8]
                    best_source = src["doc"]
                    ex_start = max(0, best_run_start_src - 8)
                    ex_end = min(len(src["tokens"]), best_run_start_src + max_run + 12)
                    prefix = "..." if ex_start > 0 else ""
                    suffix = "..." if ex_end < len(src["tokens"]) else ""
                    best_excerpt = f"{prefix}{' '.join(src['tokens'][ex_start:ex_end])}{suffix}"
                continue

            if len(s_content_set) >= 4:
                for src_sent in src["sentences"]:
                    if len(src_sent["contentSet"]) < 4:
                        continue
                    shared = [w for w in s_content_set if w in src_sent["contentSet"]]
                    if len(shared) < th["paraMinSharedContent"]:
                        continue
                    containment = len(shared) / len(s_content_set)
                    dice = (2 * len(shared)) / (len(s_content_set) + len(src_sent["contentSet"]))
                    tri_shared = len(s_trigrams & src_sent["trigramSet"]) if s_trigrams else 0
                    tri_ratio = (tri_shared / len(s_trigrams)) if s_trigrams else 0.0

                    is_para = (
                        (containment >= th["paraContainment"] and dice >= th["paraDice"] - 0.08)
                        or dice >= th["paraDice"]
                        or (tri_ratio >= 0.30 and len(shared) >= th["paraMinSharedContent"])
                    )
                    if is_para:
                        sim_pct = min(92, max(45, round(max(containment, dice, tri_ratio + 0.25) * 100)))
                        if best_kind == "UNIQUE" or (best_kind == "PARAPHRASE" and sim_pct > best_sim):
                            best_kind = "PARAPHRASE"
                            best_sim = sim_pct
                            best_exact_run = max_run
                            best_phrase = ", ".join(shared[:6])
                            best_shared = shared[:8]
                            best_source = src["doc"]
                            stxt = src_sent["text"]
                            best_excerpt = (stxt[:257] + "...") if len(stxt) > 260 else stxt

        sentence_results.append({
            "sentenceIndex": idx,
            "paragraph": s_obj["paragraph"],
            "text": s_obj["text"],
            "wordCount": word_count,
            "kind": best_kind,
            "similarityPct": best_sim,
            "exactRunWords": best_exact_run,
            "matchedPhrase": best_phrase,
            "sharedKeywords": best_shared,
            "sourceId": best_source["id"] if best_source else None,
            "sourceUrl": best_source["url"] if best_source else None,
            "sourceDomain": best_source["domain"] if best_source else None,
            "sourceTitle": best_source["title"] if best_source else None,
            "sourceExcerpt": best_excerpt,
            "verification": best_source["verification"] if best_source else None,
        })

    exact_words = 0
    para_words = 0
    exact_sents = 0
    para_sents = 0
    uniq_sents = 0
    doc_lookup = {d["id"]: d for d in filtered_docs}
    source_agg: Dict[str, Dict[str, Any]] = {}

    for sr in sentence_results:
        exact_credit = (
            min(sr["wordCount"], max(sr["exactRunWords"], round((sr["wordCount"] * sr["similarityPct"]) / 100)))
            if sr["kind"] == "EXACT"
            else 0
        )
        para_credit = (
            round(sr["wordCount"] * min(0.85, max(0.45, sr["similarityPct"] / 100)))
            if sr["kind"] == "PARAPHRASE"
            else 0
        )
        if sr["kind"] == "EXACT":
            exact_sents += 1
            exact_words += exact_credit
        elif sr["kind"] == "PARAPHRASE":
            para_sents += 1
            para_words += para_credit
        else:
            uniq_sents += 1

        sid = sr["sourceId"]
        if sid and sr["kind"] != "UNIQUE" and sid in doc_lookup:
            doc = doc_lookup[sid]
            cur = source_agg.setdefault(sid, {
                "doc": doc,
                "exactSents": 0,
                "paraSents": 0,
                "weightedWords": 0.0,
                "simSum": 0,
                "indices": [],
                "topExcerpt": sr["sourceExcerpt"] or doc.get("snippet", ""),
            })
            if sr["kind"] == "EXACT":
                cur["exactSents"] += 1
                cur["weightedWords"] += exact_credit
            else:
                cur["paraSents"] += 1
                cur["weightedWords"] += para_credit * 0.75
            cur["simSum"] += sr["similarityPct"]
            cur["indices"].append(sr["sentenceIndex"])

    denom = max(total_words, 1)
    no_prose = total_words == 0 or checked_sentences == 0
    weighted_para_words = para_words * 0.75
    exact_pct = 0.0 if no_prose else round((exact_words / denom) * 100, 1)
    para_pct = 0.0 if no_prose else round((weighted_para_words / denom) * 100, 1)
    overall_pct = 0 if no_prose else min(100, round(exact_pct + para_pct))
    unique_pct = 0 if no_prose else max(0, 100 - overall_pct)
    final_warning = warning_note or ("Không tìm thấy câu văn xuôi đủ dài (>= 5 từ) để đối chiếu đạo văn." if no_prose else None)

    sources_out = []
    for entry in source_agg.values():
        matched_n = entry["exactSents"] + entry["paraSents"]
        doc = entry["doc"]
        sources_out.append({
            "id": doc["id"],
            "url": doc["url"],
            "domain": doc["domain"],
            "title": doc["title"],
            "verification": doc["verification"],
            "matchedSentences": matched_n,
            "exactSentences": entry["exactSents"],
            "paraphraseSentences": entry["paraSents"],
            "contributionPct": min(100, max(1, round((entry["weightedWords"] / denom) * 100))),
            "avgSimilarityPct": round(entry["simSum"] / max(matched_n, 1)),
            "sentenceIndices": entry["indices"],
            "topExcerpt": entry["topExcerpt"],
        })
    sources_out.sort(key=lambda x: (x["contributionPct"], x["matchedSentences"]), reverse=True)

    return {
        "mode": mode,
        "sensitivity": sensitivity,
        "overallPlagiarismPct": overall_pct,
        "exactMatchPct": exact_pct,
        "paraphraseMatchPct": para_pct,
        "uniquePct": unique_pct,
        "totalWords": total_words,
        "totalSentences": len(sentence_results),
        "checkedSentences": checked_sentences,
        "exactSentenceCount": exact_sents,
        "paraphraseSentenceCount": para_sents,
        "uniqueSentenceCount": uniq_sents,
        "sourcesScannedCount": len(filtered_docs),
        "webSearchProvider": web_search_provider,
        "excludedUrls": excluded,
        "warningNote": final_warning,
        "sources": sources_out,
        "sentences": sentence_results,
    }


def search_wikipedia(fingerprints: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    docs: List[Dict[str, Any]] = []
    seen_ids: Set[str] = set()
    for fp in fingerprints[:5]:
        clean_q = " ".join(re.sub(r"[\"'“”()\[\]{}?!.,;:]", " ", fp["query"]).split()[:10]).strip()
        if len(clean_q) < 8:
            continue
        wiki_host = "vi.wikipedia.org" if VI_CHAR_RE.search(clean_q) else "en.wikipedia.org"
        try:
            s_url = f"https://{wiki_host}/w/api.php?action=query&list=search&srsearch={urllib.parse.quote(clean_q)}&srlimit=3&format=json"
            req = urllib.request.Request(s_url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=6.0) as resp:
                s_data = json.loads(resp.read().decode("utf-8", errors="replace"))
            for hit in s_data.get("query", {}).get("search", []):
                pid = hit.get("pageid")
                key = f"{wiki_host}:{pid}"
                if not pid or key in seen_ids:
                    continue
                seen_ids.add(key)
                e_url = f"https://{wiki_host}/w/api.php?action=query&prop=extracts|info&inprop=url&explaintext=1&exchars=12000&pageids={pid}&format=json"
                e_req = urllib.request.Request(e_url, headers={"User-Agent": USER_AGENT})
                with urllib.request.urlopen(e_req, timeout=6.0) as e_resp:
                    e_data = json.loads(e_resp.read().decode("utf-8", errors="replace"))
                page = e_data.get("query", {}).get("pages", {}).get(str(pid), {})
                extract = page.get("extract", "")
                if len(extract) >= 80:
                    full_url = page.get("fullurl") or f"https://{wiki_host}/wiki/{urllib.parse.quote(hit.get('title', ''))}"
                    docs.append({
                        "id": f"wiki-{pid}",
                        "url": full_url,
                        "domain": wiki_host,
                        "title": f"{page.get('title') or hit.get('title')} — Wikipedia",
                        "text": extract,
                        "verification": "FULL_PAGE",
                        "snippet": extract[:240],
                    })
        except Exception:
            continue
    return docs


def search_serper(fingerprints: List[Dict[str, Any]], serper_key: str) -> List[Dict[str, Any]]:
    candidates: List[Dict[str, Any]] = []
    for fp in fingerprints[:6]:
        words = fp["query"].split()
        q_exact = f'"{" ".join(words[:8])}"' if len(words) >= 8 else fp["query"]
        for query_str in (q_exact, fp["query"]):
            try:
                body = json.dumps({"q": query_str, "gl": "vn", "hl": "vi", "num": 4}).encode("utf-8")
                req = urllib.request.Request(
                    "https://google.serper.dev/search",
                    data=body,
                    headers={"X-API-KEY": serper_key, "Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=8.0) as resp:
                    data = json.loads(resp.read().decode("utf-8", errors="replace"))
                organic = data.get("organic", [])
                for item in organic:
                    link = item.get("link", "")
                    if link and is_safe_public_url(link):
                        candidates.append({
                            "url": link,
                            "title": item.get("title") or extract_domain(link),
                            "snippet": item.get("snippet", ""),
                        })
                if organic:
                    break
            except Exception:
                break
    return candidates


def search_gemini_grounding(fingerprints: List[Dict[str, Any]], gemini_key: str) -> Tuple[List[Dict[str, Any]], Optional[str], Optional[str]]:
    candidates: List[Dict[str, Any]] = []
    numbered = "\n".join(f'{i + 1}. "{fp["query"]}"' for i, fp in enumerate(fingerprints[:6]))
    prompt = (
        "Hãy dùng Google Search để tìm các trang web công khai có chứa nội dung trùng khớp nguyên văn "
        "hoặc diễn đạt gần giống với từng câu dưới đây và trích lại ngắn gọn câu gốc trên trang web tìm được:\n\n"
        + numbered
    )
    last_error: Optional[str] = None
    for model in (
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-3.5-flash",
        "gemini-flash-latest",
        "gemini-4-hydrogen",
        "gemini-3-flash-preview",
    ):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model)}:generateContent?key={urllib.parse.quote(gemini_key)}"
        payload = json.dumps({
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "tools": [{"google_search": {}}],
            "generationConfig": {"temperature": 0.1, "maxOutputTokens": 2048},
        }).encode("utf-8")
        req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=22.0) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="replace"))
            gm = data.get("candidates", [{}])[0].get("groundingMetadata", {})
            chunks = gm.get("groundingChunks", [])
            supports = gm.get("groundingSupports", [])
            snip_map: Dict[int, List[str]] = {}
            for sup in supports:
                seg = (sup.get("segment") or {}).get("text", "").strip()
                if not seg:
                    continue
                for cidx in sup.get("groundingChunkIndices", []):
                    snip_map.setdefault(cidx, []).append(seg)
            for cidx, ch in enumerate(chunks):
                web = ch.get("web") or {}
                uri = web.get("uri")
                if not uri:
                    continue
                candidates.append({
                    "url": uri,
                    "title": web.get("title") or extract_domain(uri),
                    "snippet": " ".join(snip_map.get(cidx, [])),
                })
            return candidates, model, None
        except urllib.error.HTTPError as he:
            try:
                err_body = json.loads(he.read().decode("utf-8", errors="replace"))
                last_error = (err_body.get("error") or {}).get("message") or f"HTTP {he.code}"
            except Exception:
                last_error = f"HTTP {he.code}"
        except Exception as exc:
            last_error = str(exc)
    return candidates, None, last_error


def main() -> int:
    parser = argparse.ArgumentParser(description="Viet Humanizer Studio v4.2 — Check Đạo Văn (Exact + Fuzzy Paraphrase)")
    parser.add_argument("--version", action="version", version="Viet Humanizer Studio check_plagiarism 4.2.0")
    parser.add_argument("--input", required=True, help="Đường dẫn file văn bản cần kiểm tra (UTF-8 / UTF-8 BOM)")
    parser.add_argument("--compare", action="append", default=[], help="File cục bộ hoặc URL nguồn đối chiếu (có thể lặp nhiều lần)")
    parser.add_argument("--web", action="store_true", help="Bật chế độ Quét Web Trực Tuyến (Wikipedia VI/EN + Serper/Gemini nếu có khóa)")
    parser.add_argument("--serper-key", default=os.environ.get("SERPER_API_KEY", ""), help="Serper.dev Google Search API Key (tùy chọn)")
    parser.add_argument("--gemini-key", default=os.environ.get("GEMINI_API_KEY", ""), help="Gemini API Key dùng Google Search Grounding (tùy chọn)")
    parser.add_argument("--exclude-urls", default="", help="Danh sách domain/URL loại trừ, phân tách bằng dấu phẩy")
    parser.add_argument("--sensitivity", choices=("strict", "standard", "relaxed"), default="standard", help="Độ nhạy đối chiếu")
    parser.add_argument("--max-queries", type=int, default=8, help="Số câu dấu vân tay tối đa khi quét web")
    parser.add_argument("--no-skip-boilerplate", action="store_true", help="Không bỏ header/nav/footer khi lấy nội dung từ URL")
    parser.add_argument("--json-out", default="", help="Lưu báo cáo chi tiết ra file JSON")
    args = parser.parse_args()

    if not os.path.isfile(args.input):
        print(f"LỖI: Không tìm thấy file đầu vào: {args.input}", file=sys.stderr)
        return 2

    raw_input, read_err = read_text_file_safe(args.input)
    if read_err is not None or raw_input is None:
        print(f"LỖI: {read_err}", file=sys.stderr)
        return 2
    input_text = raw_input.strip()

    if not input_text:
        print("LỖI: File đầu vào trống.", file=sys.stderr)
        return 2

    prose_tokens = norm_tokens(strip_markdown_for_scan(input_text))
    if len(prose_tokens) < 5:
        print(
            f"LỖI: Văn bản đầu vào không đủ từ văn xuôi để đối chiếu đạo văn (chỉ có {len(prose_tokens)} từ, cần tối thiểu 5 từ).",
            file=sys.stderr,
        )
        return 2

    excluded_urls = [u.strip() for u in re.split(r"[\n,]+", args.exclude_urls) if u.strip()]
    skip_bp = not args.no_skip_boilerplate
    candidate_docs: List[Dict[str, Any]] = []
    active_engines: List[str] = []
    warnings: List[str] = []

    # 1. Direct --compare sources (local files or public URLs)
    for idx, src_ref in enumerate(args.compare, start=1):
        src_ref = src_ref.strip()
        if not src_ref:
            continue
        if src_ref.startswith(("http://", "https://")):
            page = fetch_clean_page(src_ref, skip_boilerplate=skip_bp)
            if page.get("ok") and len(page.get("text", "")) >= 25:
                final_url = page["finalUrl"]
                candidate_docs.append({
                    "id": f"cmp-url-{idx}",
                    "url": final_url,
                    "domain": extract_domain(final_url),
                    "title": page["title"],
                    "text": page["text"],
                    "verification": "FULL_PAGE",
                    "snippet": page["text"][:240],
                })
            else:
                warnings.append(f"Không tải được URL đối chiếu {src_ref}: {page.get('error')}")
        elif os.path.isfile(src_ref):
            s_raw, s_err = read_text_file_safe(src_ref)
            if s_err is not None or s_raw is None:
                warnings.append(s_err or f"Không thể đọc tệp nguồn đối chiếu: {src_ref}")
                continue
            s_text = s_raw.strip()
            candidate_docs.append({
                "id": f"cmp-file-{idx}",
                "url": f"file://{os.path.abspath(src_ref)}",
                "domain": os.path.basename(src_ref),
                "title": os.path.basename(src_ref),
                "text": s_text,
                "verification": "LOCAL_SOURCE",
                "snippet": s_text[:240],
            })
        else:
            warnings.append(f"Không tìm thấy nguồn đối chiếu: {src_ref}")

    if candidate_docs:
        active_engines.append(f"Đối chiếu trực tiếp ({len(candidate_docs)} nguồn)")

    # 2. Live Web DeepSearch (--web)
    mode = "web" if args.web else "compare"
    if args.web:
        fps = select_search_fingerprint_sentences(input_text, max_queries=max(3, min(12, args.max_queries)))
        discovered: List[Dict[str, Any]] = []

        if args.serper_key.strip():
            discovered.extend(search_serper(fps, args.serper_key.strip()))
            active_engines.append("Google Search (Serper)")
        elif args.gemini_key.strip():
            g_cands, g_model, g_err = search_gemini_grounding(fps, args.gemini_key.strip())
            if g_model:
                discovered.extend(g_cands)
                active_engines.append(f"Google Search Grounding ({g_model})")
            elif g_err:
                warnings.append(f"Gemini Grounding không khả dụng ({g_err[:120]}). Đã tự động quét qua Wikipedia VI/EN.")

        wiki_docs = search_wikipedia(fps)
        if wiki_docs:
            candidate_docs.extend(wiki_docs)
            active_engines.append("Wikipedia VI/EN")

        # Fetch full pages for top 8 unique discovered web URLs
        seen_urls: Set[str] = {d["url"] for d in candidate_docs}
        fetched_count = 0
        for cand in discovered:
            if fetched_count >= 8:
                break
            u = cand["url"]
            if u in seen_urls or is_url_excluded(u, excluded_urls):
                continue
            seen_urls.add(u)
            fetched_count += 1
            page = fetch_clean_page(u, skip_boilerplate=skip_bp, timeout=6.0)
            if page.get("ok") and len(page.get("text", "")) >= 120:
                f_url = page["finalUrl"]
                candidate_docs.append({
                    "id": f"web-{fetched_count}",
                    "url": f_url,
                    "domain": extract_domain(f_url),
                    "title": page["title"] or cand["title"],
                    "text": f"{page['text']}\n\n{cand.get('snippet', '')}".strip(),
                    "verification": "FULL_PAGE",
                    "snippet": cand.get("snippet") or page["text"][:240],
                })
            elif len(cand.get("snippet", "")) >= 35:
                candidate_docs.append({
                    "id": f"web-{fetched_count}",
                    "url": u,
                    "domain": extract_domain(u),
                    "title": cand["title"],
                    "text": cand["snippet"],
                    "verification": "SEARCH_SNIPPET",
                    "snippet": cand["snippet"],
                })

    if not candidate_docs and not args.web:
        if warnings:
            print("LỖI: Không có nguồn đối chiếu hợp lệ nào tải thành công:", file=sys.stderr)
            for w in warnings:
                print(f"  - {w}", file=sys.stderr)
        else:
            print("LỖI: Cần truyền ít nhất 1 nguồn qua --compare <file_hoac_url> HOẶC bật --web để quét trực tuyến.", file=sys.stderr)
        return 2

    report = run_plagiarism_comparison(
        input_text=input_text,
        candidate_docs=candidate_docs,
        mode=mode,
        sensitivity=args.sensitivity,
        excluded_urls=excluded_urls,
        web_search_provider=" + ".join(active_engines) if active_engines else "Không có nguồn quét hợp lệ",
        warning_note=" | ".join(warnings) if warnings else None,
    )

    if args.json_out:
        out_dir = os.path.dirname(os.path.abspath(args.json_out))
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)
        with open(args.json_out, "w", encoding="utf-8") as jf:
            json.dump(report, jf, ensure_ascii=False, indent=2)

    # Human-readable terminal summary
    print("=" * 68)
    print(f"VIET HUMANIZER STUDIO v4.2 — BÁO CÁO CHECK ĐẠO VĂN ({args.sensitivity.upper()})")
    print("=" * 68)
    print(f"Động cơ quét   : {report['webSearchProvider']}")
    print(f"Nguồn đã quét  : {report['sourcesScannedCount']} tài liệu")
    print(f"Tổng quy mô    : {report['totalWords']} từ ({report['totalSentences']} câu)")
    print("-" * 68)
    print(f"TỶ LỆ TRÙNG LẶP : {report['overallPlagiarismPct']}%   |   ĐỘC BẢN (UNIQUE): {report['uniquePct']}%")
    print(f"  - Copy nguyên văn (Exact)  : {report['exactMatchPct']}% ({report['exactSentenceCount']} câu)")
    print(f"  - Diễn đạt lại (Paraphrase): {report['paraphraseMatchPct']}% ({report['paraphraseSentenceCount']} câu)")
    if report.get("warningNote"):
        print(f"CẢNH BÁO       : {report['warningNote']}")

    if report["sources"]:
        print("\nNGUỒN PHÁT HIỆN TRÙNG LẶP:")
        for i, src in enumerate(report["sources"], start=1):
            badge = "ĐỐI CHIẾU TOÀN TRANG" if src["verification"] == "FULL_PAGE" else (
                "NGUỒN CỤC BỘ" if src["verification"] == "LOCAL_SOURCE" else "SNIPPET"
            )
            print(f"  [{i}] {src['contributionPct']}% — {src['title']} ({src['domain']}) [{badge}]")
            print(f"      URL: {src['url']}")
            print(f"      Câu khớp: {src['sentenceIndices']} (Exact: {src['exactSentences']}, Paraphrase: {src['paraphraseSentences']})")

    flagged = [s for s in report["sentences"] if s["kind"] != "UNIQUE"]
    if flagged:
        print("\nCHI TIẾT CÁC CÂU CẦN XỬ LÝ (ColorGrade):")
        for s in flagged:
            tag = "EXACT" if s["kind"] == "EXACT" else "PARAPHRASE"
            print(f"  • Câu #{s['sentenceIndex']} [{tag} {s['similarityPct']}%] ← {s['sourceDomain']}")
            print(f"    Bài của bạn: {s['text']}")
            if s["sourceExcerpt"]:
                print(f"    Đoạn nguồn : {s['sourceExcerpt']}")
    else:
        print("\n[OK] Không phát hiện câu trùng lặp nào trên các nguồn đã quét.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
