#!/usr/bin/env python3
"""
Viet Humanizer Studio v5.0 — Self-Contained 5-Axis Scorecard Renderer (render_scorecard.py)
Renders a sleek local verification dashboard synced with Viet Humanizer v5.0 (https://viethumanizer.io.vn):
  - Composite Human Score Gauge + False-Flag Risk % Badge (<= 12% target)
  - 5-Axis Local Multi-Detector Cards (Quetext / GPTZero / Turnitin / Google E-E-A-T / SEO & AI Overviews)
  - Sliding-Window Weak-Spot Heatmap (GREEN / AMBER / WEAK_SPOT)
  - Before vs After Sentence-Length Rhythm Charts & Paragraph Shape Spread
  - 1-Click Copy Full Article (Web/Markdown) & 1-Click Copy Plain Text (with file:// fallback)
Zero external dependencies. Works 100% offline.
"""

from __future__ import annotations

import argparse
import html
import json
import sys
from pathlib import Path
from typing import Any, Dict, Optional

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def build_bars_html(lengths: list[int], color_class: str) -> str:
    if not lengths:
        return "<div class='empty'>Không có dữ liệu câu</div>"
    max_len = max(max(lengths), 30)
    bars = []
    for idx, val in enumerate(lengths, start=1):
        pct = max(10, int(round((val / max_len) * 100)))
        bars.append(
            f"<div class='bar-wrap' title='Câu #{idx}: {val} từ'>"
            f"<div class='bar {color_class}' style='height:{pct}%'><span>{val}</span></div>"
            f"<div class='bar-idx'>{idx}</div>"
            f"</div>"
        )
    return "".join(bars)


def build_axis_card(title: str, sub: str, val: int) -> str:
    color = "#10B981" if val >= 92 else ("#F59E0B" if val >= 78 else "#EF4444")
    return (
        f"<div class='axis-card'>"
        f"<div class='ax-top'><div><div class='ax-title'>{html.escape(title)}</div>"
        f"<div class='ax-sub'>{html.escape(sub)}</div></div>"
        f"<div class='ax-score' style='color:{color}'>{val}<span>/100</span></div></div>"
        f"<div class='ax-track'><div class='ax-fill' style='width:{val}%;background:{color}'></div></div>"
        f"</div>"
    )


def build_windows_html(windows: list[Dict[str, Any]]) -> str:
    if not windows:
        return "<div class='hint'>Bài ngắn (&lt; 6 câu), đã kiểm tra toàn khối.</div>"
    chips = []
    for w in windows:
        st = w.get("status", "GREEN")
        cls = "win-green" if st == "GREEN" else ("win-amber" if st == "AMBER" else "win-red")
        reasons = "; ".join(w.get("reasons", [])) or "Ổn định — không phát hiện điểm yếu"
        chips.append(
            f"<div class='win-chip {cls}' title='{html.escape(reasons)}'>"
            f"<div class='win-r'>{html.escape(w['range'])}</div>"
            f"<div class='win-p'>Rủi ro {w['risk_pct']}% · CV {w['cv']}</div>"
            f"</div>"
        )
    return f"<div class='win-grid'>{''.join(chips)}</div>"


def render_html(
    before: Optional[Dict[str, Any]],
    after: Dict[str, Any],
    final_text: str,
    critic_verdict: Optional[str] = None,
) -> str:
    score = int(after.get("human_score", 0))
    ff_risk = int(after.get("false_flag_risk_pct", max(0, 100 - score)))
    b_score = int(before.get("human_score", 0)) if before else None
    b_ff = int(before.get("false_flag_risk_pct", max(0, 100 - b_score))) if before and b_score is not None else None

    axes = after.get("axes", {})
    ax1 = int(axes.get("quetext_fact_directness", score))
    ax2 = int(axes.get("gptzero_burstiness_rhythm", score))
    ax3 = int(axes.get("turnitin_anti_echo_entropy", score))
    ax4 = int(axes.get("google_eeat_trust", axes.get("google_seo_eeat_hygiene", 100 if after.get("seo_hygiene", {}).get("passed", False) else 40)))
    ax5 = int(axes.get("google_seo_ai_search", 100))
    eeat = after.get("eeat_breakdown") or {}
    seo_ai = after.get("seo_ai_search") or {}
    recs = after.get("seo_recommendations") or []

    after_sum = after.get("summary", {})
    before_sum = before.get("summary", {}) if before else {}
    after_b = after.get("burstiness", {})
    before_b = before.get("burstiness", {}) if before else {}
    after_lx = after.get("lexical", {})
    comp = after.get("comparison") or {}
    seo_ok = after.get("seo_hygiene", {}).get("passed", False)

    arc_total = 282.74
    arc_fill = round(arc_total * (score / 100.0), 2)
    gauge_color = "#10B981" if score >= 95 else ("#F59E0B" if score >= 80 else "#EF4444")
    ff_cls = "ff-ok" if ff_risk <= 12 else ("ff-warn" if ff_risk <= 25 else "ff-bad")

    overall_status = str(after.get("overall_status", "")).upper()
    is_publish_ready = (overall_status == "PASS") or (
        overall_status == "" and score >= 92 and ff_risk <= 12 and seo_ok
    )
    if is_publish_ready:
        pub_badge_html = "<span class='pub-pill pub-ok'>✓ Đạt chuẩn xuất bản 0% AI</span>"
    elif score >= 78 and ff_risk <= 25 and seo_ok:
        pub_badge_html = "<span class='pub-pill pub-warn'>● Cần tinh chỉnh nhẹ trước khi đăng</span>"
    else:
        pub_badge_html = "<span class='pub-pill pub-bad'>✕ Cảnh báo mùi AI — cần viết lại</span>"

    critic_badge = (
        f"<div class='qt-badge verified'>Kiểm duyệt phản biện (ai-critic): <strong>{html.escape(critic_verdict)}</strong></div>"
        if critic_verdict
        else "<div class='qt-badge verified'>✓ Tự kiểm định khép kín 5 trục v5.0 — Không cần check bên thứ 3</div>"
    )

    before_bars = build_bars_html(before_b.get("sentence_lengths", []), "bar-before") if before else ""
    after_bars = build_bars_html(after_b.get("sentence_lengths", []), "bar-after")
    windows_html = build_windows_html(after.get("windows", []))

    para_counts = after_b.get("paragraph_sent_counts", [])
    para_pills = "".join(
        f"<span class='p-pill p-{min(c, 5)}'>Đ{i}: {c} câu</span>"
        for i, c in enumerate(para_counts, start=1)
    )

    sent_items = []
    for s in after.get("sentences", []):
        lvl = s.get("risk_level", "LOW")
        cls = "sent-low" if lvl == "LOW" else ("sent-med" if lvl == "MEDIUM" else "sent-high")
        flags = " · ".join(s.get("flags", []))
        flag_html = f"<div class='sent-flag'>{html.escape(flags)}</div>" if flags else ""
        sent_items.append(
            f"<div class='sent-item {cls}'>"
            f"<div class='sent-meta'><span>Câu #{s['index']}</span><span>Đoạn {s.get('paragraph', 1)}</span>"
            f"<span>{s['word_count']} từ</span><span>{html.escape(s.get('opener_cat', ''))}</span><span>{lvl}</span></div>"
            f"<div class='sent-body'>{html.escape(s['text'])}</div>"
            f"{flag_html}"
            f"</div>"
        )

    def safe_js_json(val: str) -> str:
        return (
            json.dumps(val, ensure_ascii=False)
            .replace("</", "<\\/")
            .replace("<!--", "<\\!--")
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029")
        )

    fact_ret = comp.get("fact_retention_pct", 100.0)
    tri_ov = comp.get("trigram_overlap_pct", 0.0)
    escaped_final = html.escape(final_text)
    js_final = safe_js_json(final_text)

    # Clean plain-text version (strip markdown symbols while preserving clean headings and paragraph breaks)
    plain_lines = []
    for ln in final_text.replace("\r\n", "\n").splitlines():
        s = ln.strip()
        while s.startswith("#"):
            s = s.lstrip("#").strip()
        s = s.replace("**", "").replace("__", "")
        plain_lines.append(s)
    plain_text = "\n".join(plain_lines).strip()
    while "\n\n\n" in plain_text:
        plain_text = plain_text.replace("\n\n\n", "\n\n")
    js_plain = safe_js_json(plain_text)

    before_card_block = ""
    if before:
        before_card_block = f"""
        <div class="compare-grid">
          <div class="cmp-box cmp-before">
            <div class="cmp-label">TRƯỚC KHI XỬ LÝ (Bản AI gốc)</div>
            <div class="cmp-score">{b_score}% <span>tự nhiên</span></div>
            <div class="cmp-sub">Nguy cơ báo oan: {b_ff}% · Cụm AI: {before_sum.get('cliche_count', 0)} · Weak-Spot: {before_sum.get('weak_spot_window_count', 0)}</div>
          </div>
          <div class="cmp-arrow">→</div>
          <div class="cmp-box cmp-after">
            <div class="cmp-label">SAU KHI XỬ LÝ (Viet Humanizer v5.0)</div>
            <div class="cmp-score">{score}% <span>tự nhiên</span></div>
            <div class="cmp-sub">Nguy cơ báo oan: {ff_risk}% · Cụm AI: {after_sum.get('cliche_count', 0)} · Weak-Spot: {after_sum.get('weak_spot_window_count', 0)}</div>
          </div>
        </div>
        """

    before_rhythm_panel = ""
    if before:
        before_rhythm_panel = f"""
        <div class="rhythm-card">
          <h3>Nhịp độ dài câu — Bản AI gốc (CV = {before_b.get('cv', 0)}, StdDev = {before_b.get('std_dev', 0)} từ)</h3>
          <div class="chart-row">{before_bars}</div>
        </div>
        """

    axes_block = (
        build_axis_card("1. Trực diện & Dữ kiện", "Chuẩn Quetext (0 giọng răn dạy, 0 danh từ đệm)", ax1)
        + build_axis_card("2. Nhịp câu & Đoạn đa tầng", "Chuẩn GPTZero (CV câu + đoạn 1..5 câu + 0 vùng phẳng)", ax2)
        + build_axis_card("3. Chống Lặp ý & Entropy", "Chuẩn Turnitin / Originality (0 thắt nơ, 0 echo)", ax3)
        + build_axis_card(
            "4. Tín hiệu Người thật E-E-A-T",
            f"Google Raters: E1={eeat.get('experience', ax4)} · E2={eeat.get('expertise', ax4)} · A={eeat.get('authoritativeness', ax4)} · T={eeat.get('trustworthiness', ax4)}",
            ax4,
        )
        + build_axis_card(
            "5. Cấu trúc SEO & AI Overviews",
            f"Answer-First: {'ĐẠT' if seo_ai.get('answer_first_passed', True) else 'Cần chỉnh'} · H1={seo_ai.get('h1_count', 0)}/H2={seo_ai.get('h2_count', 0)} · RAG {seo_ai.get('citable_para_ratio_pct', 100)}%",
            ax5,
        )
    )
    recs_html = "".join(f"<li>{html.escape(r)}</li>" for r in recs) if recs else "<li>Đạt chuẩn xuất bản Google Search Essentials.</li>"

    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Viet Humanizer Studio v5.0 — Báo cáo Kiểm định Khép kín 5 Trục &amp; Google E-E-A-T</title>
<style>
  :root {{
    --card: #ffffff;
    --ink: #282c32;
    --muted: #667080;
    --accent: #7444fd;
    --accent-soft: #f2edff;
    --green: #10b981;
    --green-soft: #ecfdf5;
    --border: #e7e9f2;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    font-family: 'Plus Jakarta Sans', 'Nunito', 'Segoe UI', system-ui, -apple-system, sans-serif;
    background: radial-gradient(circle at top left, #f3eeff 0%, #f9fafd 48%, #eefcf6 100%);
    color: var(--ink);
    line-height: 1.75;
    padding: 26px 18px 56px;
  }}
  .container {{ max-width: 1180px; margin: 0 auto; }}
  .hero {{ text-align: center; margin-bottom: 24px; }}
  .badge-top {{
    display: inline-block;
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 700;
    font-size: 12.5px;
    padding: 5px 14px;
    border-radius: 999px;
    letter-spacing: 0.3px;
    margin-bottom: 8px;
  }}
  .hero h1 {{ margin: 0; font-size: clamp(22px, 3vw, 34px); font-weight: 800; letter-spacing: -0.4px; line-height: 1.3; }}
  .hero p {{ color: var(--muted); margin: 8px auto 0; max-width: 720px; font-size: 14.5px; }}
  .main-grid {{ display: grid; grid-template-columns: 1.22fr 0.98fr; gap: 20px; align-items: start; }}
  @media (max-width: 920px) {{ .main-grid {{ grid-template-columns: 1fr; }} }}
  .card {{
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 22px;
    box-shadow: 0 10px 30px rgba(40, 44, 50, 0.05);
    min-width: 0;
  }}
  .card-header {{ display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }}
  .card-header h2 {{ margin: 0; font-size: 18px; font-weight: 700; }}
  .pub-pill {{ display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 700; }}
  .pub-ok {{ background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%); color: #047857; border: 1px solid #86efac; }}
  .pub-warn {{ background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }}
  .pub-bad {{ background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }}
  .text-box {{
    background: #fafafa;
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 18px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: 15px;
    line-height: 1.8;
    max-height: 600px;
    overflow-y: auto;
    color: #1e293b;
  }}
  .btn-row {{ display: flex; gap: 10px; flex-wrap: wrap; margin-top: 14px; }}
  .btn {{
    border: none;
    border-radius: 999px;
    padding: 11px 18px;
    min-height: 40px;
    font-weight: 700;
    font-size: 13.5px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: transform .12s ease, opacity .12s ease;
  }}
  .btn:hover {{ transform: translateY(-1px); opacity: .95; }}
  .btn-primary {{ background: var(--accent); color: #fff; }}
  .btn-outline {{ background: #fff; color: var(--ink); border: 1px solid #cbd5e1; }}
  .gauge-wrap {{ display: flex; align-items: center; gap: 16px; justify-content: center; flex-wrap: wrap; padding: 4px 0 10px; }}
  .gauge-svg {{ width: 200px; height: 118px; }}
  .gauge-stats {{ display: flex; flex-direction: column; gap: 7px; max-width: 100%; }}
  .ff-pill {{
    display: inline-block;
    padding: 6px 12px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 700;
  }}
  .ff-ok {{ background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%); color: #047857; border: 1px solid #86efac; }}
  .ff-warn {{ background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }}
  .ff-bad {{ background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }}
  .qt-badge {{
    padding: 7px 12px;
    border-radius: 12px;
    font-size: 12.5px;
    font-weight: 600;
    background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
    color: #065f46;
    border: 1px solid #86efac;
  }}
  .axes-grid {{ display: grid; gap: 10px; margin-top: 12px; }}
  .axis-card {{ background: #f8fafc; border: 1px solid var(--border); border-radius: 12px; padding: 10px 13px; }}
  .ax-top {{ display: flex; justify-content: space-between; align-items: center; gap: 10px; }}
  .ax-title {{ font-size: 13.5px; font-weight: 700; }}
  .ax-sub {{ font-size: 11.5px; color: var(--muted); }}
  .ax-score {{ font-size: 20px; font-weight: 800; white-space: nowrap; }}
  .ax-score span {{ font-size: 12px; color: var(--muted); font-weight: 600; }}
  .ax-track {{ height: 7px; background: #e2e8f0; border-radius: 999px; margin-top: 7px; overflow: hidden; }}
  .ax-fill {{ height: 100%; border-radius: 999px; }}
  .kpi-grid {{ display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 12px; }}
  .kpi {{ background: #f8fafc; border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; }}
  .kpi .k-label {{ font-size: 11.5px; color: var(--muted); font-weight: 600; }}
  .kpi .k-val {{ font-size: 18px; font-weight: 800; margin-top: 2px; }}
  .kpi .k-note {{ font-size: 11px; color: var(--muted); }}
  .compare-grid {{ display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; align-items: center; margin-bottom: 18px; }}
  @media (max-width: 720px) {{ .compare-grid {{ grid-template-columns: 1fr; }} .cmp-arrow {{ display: none; }} }}
  .cmp-box {{ background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 13px 16px; }}
  .cmp-before {{ border-left: 5px solid #f59e0b; }}
  .cmp-after {{ border-left: 5px solid var(--green); }}
  .cmp-label {{ font-size: 11.5px; font-weight: 700; color: var(--muted); }}
  .cmp-score {{ font-size: 26px; font-weight: 800; margin: 2px 0; }}
  .cmp-score span {{ font-size: 13.5px; font-weight: 600; color: var(--muted); }}
  .cmp-sub {{ font-size: 12px; color: var(--muted); }}
  .cmp-arrow {{ font-size: 24px; font-weight: 800; color: var(--accent); text-align: center; }}
  .section-stack {{ display: grid; gap: 16px; margin-top: 18px; }}
  .rhythm-card {{ background: #fff; border: 1px solid var(--border); border-radius: 16px; padding: 18px 20px; min-width: 0; }}
  .rhythm-card h3 {{ margin: 0 0 6px; font-size: 15.5px; }}
  .hint {{ margin: 0 0 12px; font-size: 12.5px; color: var(--muted); }}
  .win-grid {{ display: flex; flex-wrap: wrap; gap: 8px; }}
  .win-chip {{ border-radius: 10px; padding: 7px 11px; font-size: 12px; border: 1px solid transparent; }}
  .win-green {{ background: #ecfdf5; color: #065f46; border-color: #a7f3d0; }}
  .win-amber {{ background: #fffbeb; color: #92400e; border-color: #fde68a; }}
  .win-red {{ background: #fef2f2; color: #991b1b; border-color: #fecaca; }}
  .win-r {{ font-weight: 700; }}
  .win-p {{ font-size: 11px; opacity: .85; }}
  .para-strip {{ display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }}
  .p-pill {{ font-size: 11.5px; font-weight: 700; padding: 4px 9px; border-radius: 999px; background: #f1f5f9; color: #334155; }}
  .p-1 {{ background: #ede9fe; color: #5b21b6; }}
  .p-4, .p-5 {{ background: #dcfce7; color: #166534; }}
  .chart-row {{ display: flex; align-items: flex-end; gap: 5px; height: 115px; padding: 8px 4px 0; overflow-x: auto; border-bottom: 1px solid var(--border); }}
  .bar-wrap {{ display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; min-width: 22px; flex: 1; }}
  .bar {{ width: 100%; max-width: 28px; border-radius: 5px 5px 0 0; display: flex; align-items: flex-start; justify-content: center; font-size: 9.5px; font-weight: 700; color: #fff; padding-top: 2px; }}
  .bar-before {{ background: linear-gradient(180deg, #f59e0b, #fbbf24); }}
  .bar-after {{ background: linear-gradient(180deg, #5b46f6, #10b981); }}
  .bar-idx {{ font-size: 9.5px; color: var(--muted); margin-top: 3px; }}
  .sent-list {{ display: grid; gap: 8px; max-height: 380px; overflow-y: auto; }}
  .sent-item {{ border: 1px solid var(--border); border-radius: 10px; padding: 9px 12px; font-size: 13.5px; }}
  .sent-low {{ border-left: 4px solid var(--green); background: #fcfffd; }}
  .sent-med {{ border-left: 4px solid #f59e0b; background: #fffbeb; }}
  .sent-high {{ border-left: 4px solid #ef4444; background: #fef2f2; }}
  .sent-meta {{ display: flex; gap: 10px; font-size: 11px; font-weight: 700; color: var(--muted); margin-bottom: 3px; flex-wrap: wrap; }}
  .sent-flag {{ margin-top: 5px; font-size: 12px; color: #b45309; font-weight: 600; }}
  .toast {{
    position: fixed; bottom: 22px; right: 22px; background: #0f172a; color: #fff;
    padding: 10px 16px; border-radius: 10px; font-size: 13.5px; font-weight: 600;
    opacity: 0; pointer-events: none; transition: opacity .2s ease;
  }}
  .toast.show {{ opacity: 1; }}
  @media (max-width: 600px) {{
    body {{ padding: 14px 10px 44px; }}
    .card, .rhythm-card {{ padding: 15px 13px; border-radius: 15px; }}
    .kpi-grid {{ grid-template-columns: 1fr; }}
    .btn-row .btn {{ width: 100%; }}
    .text-box {{ padding: 13px; font-size: 14.5px; }}
  }}
</style>
</head>
<body>
<div class="container">
  <div class="hero">
    <div class="badge-top">VIET HUMANIZER STUDIO v5.0 · HỆ THỐNG KHÉP KÍN 5 TRỤC &amp; GOOGLE E-E-A-T</div>
    <h1>Báo cáo Tự nhiên hóa 0% AI &amp; Chuẩn SEO Google Thời Đại AI</h1>
    <p>Tự kiểm định toàn diện theo 5 trục độc lập (Quetext · GPTZero · Turnitin · Google E-E-A-T · SEO &amp; AI Overviews) + Phản biện độc lập <code>ai-critic</code>.</p>
  </div>

  {before_card_block}

  <div class="main-grid">
    <div class="card">
      <div class="card-header">
        <h2>Bài viết hoàn chỉnh ({after_sum.get('total_words', 0)} từ)</h2>
        {pub_badge_html}
      </div>
      <div class="text-box" id="finalText">{escaped_final}</div>
      <div class="btn-row">
        <button class="btn btn-primary" onclick="copyFull()">📋 Sao chép bài đầy đủ (Web / Markdown)</button>
        <button class="btn btn-outline" onclick="copyPlain()">📄 Sao chép văn bản thuần (Plain Text)</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2>Chứng nhận 5 Trục Cục bộ (v5.0)</h2>
      </div>
      <div class="gauge-wrap">
        <svg class="gauge-svg" viewBox="0 0 220 125">
          <path d="M 20 110 A 90 90 0 0 1 200 110" fill="none" stroke="#e2e8f0" stroke-width="18" stroke-linecap="round"/>
          <path d="M 20 110 A 90 90 0 0 1 200 110" fill="none" stroke="{gauge_color}" stroke-width="18" stroke-linecap="round"
                stroke-dasharray="{arc_fill} {arc_total}" />
          <text x="110" y="75" text-anchor="middle" font-size="12.5" font-weight="700" fill="#475569">Độ tự nhiên tổng thể</text>
          <text x="110" y="105" text-anchor="middle" font-size="30" font-weight="800" fill="#0f172a">{score}%</text>
        </svg>
        <div class="gauge-stats">
          <div class="ff-pill {ff_cls}">Nguy cơ bị báo oan AI: {ff_risk}% (mục tiêu ≤ 12%)</div>
          {critic_badge}
        </div>
      </div>

      <div class="axes-grid">{axes_block}</div>

      <div class="kpi-grid">
        <div class="kpi">
          <div class="k-label">Dữ kiện thật / Entropy mở câu</div>
          <div class="k-val">{after_sum.get('concrete_sentence_ratio_pct', 0)}% · {after_lx.get('opener_category_entropy', 0)}</div>
          <div class="k-note">Ngoặc kép: {after_sum.get('quoted_phrase_count', 0)} · Ngoặc đơn: {after_sum.get('paren_aside_count', 0)}</div>
        </div>
        <div class="kpi">
          <div class="k-label">Chống lỗi ẩn AI</div>
          <div class="k-val">{after_sum.get('bowtie_wrapup_count', 0)} thắt nơ · {after_sum.get('echo_pair_count', 0)} lặp ý</div>
          <div class="k-note">Cụm AI: {after_sum.get('cliche_count', 0)} · Danh từ đệm: {after_sum.get('abstract_padding_count', 0)}</div>
        </div>
        <div class="kpi">
          <div class="k-label">Bảo toàn số liệu &amp; thực thể</div>
          <div class="k-val">{fact_ret}%</div>
          <div class="k-note">Google Hygiene: {'0 ký tự ẩn / 0 homoglyph' if seo_ok else 'CẢNH BÁO'}</div>
        </div>
        <div class="kpi">
          <div class="k-label">Độc lập cấu trúc (trùng 3-gram)</div>
          <div class="k-val">{tri_ov}%</div>
          <div class="k-note">Mục tiêu ≤ 20% · Nhịp đoạn {after_b.get('paragraph_sent_min', 0)}–{after_b.get('paragraph_sent_max', 0)} câu</div>
        </div>
      </div>
    </div>
  </div>

  <div class="section-stack">
    <div class="rhythm-card">
      <h3>Khuyến nghị Tối ưu Google E-E-A-T, AI Overviews &amp; Who–How–Why</h3>
      <ul style="margin:6px 0 0;padding-left:20px;font-size:13.5px;color:#334155;line-height:1.7;">{recs_html}</ul>
    </div>

    <div class="rhythm-card">
      <h3>Bản đồ Điểm yếu Cửa sổ Trượt (Sliding-Window Weak-Spot Heatmap — 6 câu/vùng)</h3>
      <p class="hint">Mỗi vùng 6 câu liên tiếp được kiểm tra độc lập về CV nhịp câu, mật độ dữ kiện và đa dạng mở câu để loại bỏ mọi "weak spot" dễ bị báo oan.</p>
      {windows_html}
    </div>

    <div class="rhythm-card">
      <h3>Phân bố độ dài đoạn văn đa tầng ({after_sum.get('paragraph_count', 0)} đoạn · {after_b.get('paragraph_sent_min', 0)}–{after_b.get('paragraph_sent_max', 0)} câu/đoạn · CV đoạn = {after_b.get('paragraph_cv', 0)})</h3>
      <p class="hint">Tím: đoạn nhấn 1 câu · Xanh lá: đoạn tường thuật sâu 4–5 câu · Xám: đoạn vừa 2–3 câu.</p>
      <div class="para-strip">{para_pills}</div>
    </div>

    {before_rhythm_panel}

    <div class="rhythm-card">
      <h3>Nhịp độ dài câu — Sau tự nhiên hóa v5.0 (CV = {after_b.get('cv', 0)}, StdDev = {after_b.get('std_dev', 0)} từ)</h3>
      <div class="chart-row">{after_bars}</div>
    </div>

    <div class="rhythm-card">
      <h3>Kiểm tra chi tiết từng câu ({after_sum.get('sentence_count', 0)} câu)</h3>
      <div class="sent-list">{''.join(sent_items)}</div>
    </div>
  </div>
</div>

<div class="toast" id="toast">Đã sao chép!</div>
<script>
  const FULL_TEXT = {js_final};
  const PLAIN_TEXT = {js_plain};
  function showToast(msg) {{
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2200);
  }}
  function copyToClipboard(txt, msg) {{
    if (navigator.clipboard && window.isSecureContext) {{
      navigator.clipboard.writeText(txt).then(() => showToast(msg)).catch(() => fallbackCopy(txt, msg));
    }} else {{
      fallbackCopy(txt, msg);
    }}
  }}
  function fallbackCopy(txt, msg) {{
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {{
      document.execCommand('copy');
      showToast(msg);
    }} catch (_e) {{
      showToast('Không thể sao chép tự động — hãy bôi đen văn bản và nhấn Ctrl+C.');
    }}
    document.body.removeChild(ta);
  }}
  function copyFull() {{
    copyToClipboard(FULL_TEXT, 'Đã sao chép bài đầy đủ (Web / Markdown)!');
  }}
  function copyPlain() {{
    copyToClipboard(PLAIN_TEXT, 'Đã sao chép văn bản thuần (Plain Text)!');
  }}
</script>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Render v5.0 self-contained 5-axis HTML scorecard")
    parser.add_argument("--before", default=None, help="Optional path to baseline audit JSON")
    parser.add_argument("--after", required=True, help="Path to final v5.0 audit JSON")
    parser.add_argument("--text", required=True, help="Path to final humanized text/markdown file")
    parser.add_argument("--out", required=True, help="Output HTML file path")
    parser.add_argument("--critic-verdict", default=None, help="Optional ai-critic verification status string")
    args = parser.parse_args()

    try:
        before = json.loads(Path(args.before).read_text(encoding="utf-8-sig")) if args.before and Path(args.before).exists() else None
        after = json.loads(Path(args.after).read_text(encoding="utf-8-sig"))
        final_text = Path(args.text).read_text(encoding="utf-8-sig")
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        print(f"ERROR: Không thể đọc đầu vào cho Scorecard v5.0: {exc}", file=sys.stderr)
        return 2

    html_doc = render_html(before, after, final_text, critic_verdict=args.critic_verdict)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html_doc, encoding="utf-8")
    print(f"Scorecard v5.0 written to: {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
