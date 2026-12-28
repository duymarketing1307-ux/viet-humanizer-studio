import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { AuditReport } from './analyzer';
import type { PlagiarismReport } from './plagiarism';

export interface ImportedDocResult {
  text: string;
  fileName: string;
  format: 'docx' | 'pdf' | 'txt';
  pages?: number;
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

function htmlToCleanMarkdown(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  const blocks: string[] = [];

  const inlineText = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent || '').replace(/\s+/g, ' ');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(inlineText).join('');
    if (tag === 'br') return '\n';
    if (tag === 'strong' || tag === 'b') {
      const trimmed = inner.trim();
      return trimmed ? `**${trimmed}**` : '';
    }
    return inner;
  };

  const walkBlock = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (/^h[1-6]$/.test(tag)) {
      const level = Math.min(3, parseInt(tag[1], 10));
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) blocks.push(`${'#'.repeat(level)} ${txt}`);
      return;
    }
    if (tag === 'p') {
      const txt = inlineText(el).replace(/[ \t]+/g, ' ').trim();
      if (txt) blocks.push(txt);
      return;
    }
    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === 'li')
        .map((li, idx) => {
          const txt = inlineText(li).replace(/\s+/g, ' ').trim();
          if (!txt) return '';
          return tag === 'ol' ? `${idx + 1}. ${txt}` : `- ${txt}`;
        })
        .filter(Boolean);
      if (items.length) blocks.push(items.join('\n'));
      return;
    }
    if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tr')).map((tr) =>
        Array.from(tr.querySelectorAll('th, td'))
          .map((cell) => {
            const paragraphs = Array.from(cell.children).filter(child => child.tagName === 'P');
            return (paragraphs.length ? paragraphs.map(inlineText).join('\n') : inlineText(cell))
              .replace(/[ \t]+/g, ' ').trim();
          })
          .join(' | ')
      );
      if (rows.length) blocks.push(rows.join('\n'));
      return;
    }
    Array.from(el.children).forEach(walkBlock);
  };

  Array.from(doc.body.children).forEach(walkBlock);
  return blocks
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Client-side Document Importer supporting .docx (preserving H1/H2/H3), .pdf (multi-page Unicode), and .txt/.md.
 * Heavy libraries (mammoth, pdfjs-dist) are dynamically imported on demand so initial page load stays tiny.
 */
export async function importDocumentFile(file: File): Promise<ImportedDocResult> {
  if (!file) throw new Error('Chưa chọn tệp nào.');
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Tệp vượt quá giới hạn 15 MB. Vui lòng chọn tệp nhỏ hơn.');
  }

  const name = file.name || 'document';
  const ext = name.split('.').pop()?.toLowerCase() || '';

  if (ext === 'txt' || ext === 'md' || ext === 'markdown' || file.type === 'text/plain') {
    const raw = (await file.text()).replace(/^\ufeff/, '').replace(/\r\n/g, '\n').trim();
    if (!raw) throw new Error('Tệp văn bản trống.');
    return { text: raw, fileName: name, format: 'txt' };
  }

  if (ext === 'docx' || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const arrayBuffer = await file.arrayBuffer();
    const mammothMod = await import('mammoth');
    const mammoth = mammothMod.default || mammothMod;
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer });
    let text = htmlToCleanMarkdown(htmlRes.value || '');
    if (!text) {
      const rawRes = await mammoth.extractRawText({ arrayBuffer });
      text = (rawRes.value || '').replace(/\r\n/g, '\n').trim();
    }
    if (!text) {
      throw new Error('Không trích xuất được văn bản từ tệp Word (.docx) này.');
    }
    return { text, fileName: name, format: 'docx' };
  }

  if (ext === 'pdf' || file.type === 'application/pdf') {
    const arrayBuffer = await file.arrayBuffer();
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;
    const maxPages = Math.min(pdf.numPages, 60);
    const pageTexts: string[] = [];

    for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
      const page = await pdf.getPage(pageNo);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;

      for (const item of content.items) {
        if (!('str' in item)) continue;
        const str = item.str;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          // Larger vertical gap suggests paragraph break
          if (Math.abs(y - lastY) > 18) lines.push('');
          currentLine = str;
        } else {
          currentLine += (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ') ? ' ' : '') + str;
        }
        if (y !== null) lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      const joined = lines
        .join('\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (joined) pageTexts.push(joined);
    }

    const fullText = pageTexts.join('\n\n').trim();
    if (!fullText) {
      throw new Error('Tệp PDF này có thể là ảnh scan (không chứa lớp chữ Unicode). Hãy chuyển OCR sang chữ trước khi tải lên.');
    }
    return { text: fullText, fileName: name, format: 'pdf', pages: pdf.numPages };
  }

  throw new Error(`Định dạng ".${ext || 'unknown'}" chưa được hỗ trợ. Vui lòng chọn tệp .docx, .pdf, .txt hoặc .md.`);
}

function slugifyFilename(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'viet-humanizer-report';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export interface ExportScorecardPayload {
  title: string;
  articleText: string;
  voiceName: string;
  keywords: string[];
  beforeAudit?: AuditReport | null;
  afterAudit: AuditReport;
  factSheet?: string;
  criticVerdict?: string;
  plagiarismReport?: PlagiarismReport | null;
}

/**
 * Generates and downloads a real Microsoft Word (.docx) document containing:
 * 1. Executive 5-Axis + 4-Pillar E-E-A-T Scorecard Summary Table
 * 2. Full Polished Article (with native Word Heading 1/2/3, bold runs & bullet lists)
 * 3. Optional SEO Recommendations & Fact-Sheet Appendix
 */
export async function exportReportToDocx(payload: ExportScorecardPayload): Promise<string> {
  const docx = await import('docx');
  const {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docx;

  const today = new Date().toLocaleString('vi-VN', { hour12: false });
  const a = payload.afterAudit;
  const b = payload.beforeAudit;

  const makeHeaderCell = (label: string) =>
    new TableCell({
      shading: { type: ShadingType.SOLID, color: '1E293B', fill: '1E293B' },
      children: [
        new Paragraph({
          children: [new TextRun({ text: label, bold: true, color: 'FFFFFF', font: 'Calibri', size: 20 })],
        }),
      ],
    });

  const makeCell = (text: string, bold = false, color = '0F172A') =>
    new TableCell({
      children: [
        new Paragraph({
          children: [new TextRun({ text, bold, color, font: 'Calibri', size: 20 })],
        }),
      ],
    });

  const metricRows: Array<[string, string, string, string]> = [
    [
      'Điểm văn phong ước tính (5 trục, không phải kết quả GPTZero hay Turnitin)',
      b ? `${b.humanScore}/100` : '—',
      `${a.humanScore}/100`,
      a.humanScore >= 92 ? 'ĐẠT CHUẨN XANH' : 'CẦN RÀ THÊM',
    ],
    ...(b && a.comparison
      ? [
          [
            'Số liệu, tên riêng giữ được từ bản gốc',
            '—',
            `${a.comparison.factRetentionPct}%`,
            a.comparison.factRetentionPct >= 95 ? 'ĐẠT' : 'CẦN KIỂM TRA LẠI',
          ] as [string, string, string, string],
        ]
      : []),
    [
      'Trục 1 — Trực diện & Dữ kiện',
      b ? `${b.axes.quetextFactDirectness}/100` : '—',
      `${a.axes.quetextFactDirectness}/100`,
      a.axes.quetextFactDirectness >= 90 ? 'ĐẠT' : 'RÀ SOÁT',
    ],
    [
      'Trục 2 — Nhịp câu & Đoạn',
      b ? `${b.axes.gptzeroBurstinessRhythm}/100` : '—',
      `${a.axes.gptzeroBurstinessRhythm}/100`,
      a.axes.gptzeroBurstinessRhythm >= 90 ? 'ĐẠT' : 'RÀ SOÁT',
    ],
    [
      'Trục 3 — Chống lặp & Đa dạng từ',
      b ? `${b.axes.turnitinAntiEchoEntropy}/100` : '—',
      `${a.axes.turnitinAntiEchoEntropy}/100`,
      a.axes.turnitinAntiEchoEntropy >= 90 ? 'ĐẠT' : 'RÀ SOÁT',
    ],
    [
      'Trục 4 — Google E-E-A-T (4 trụ)',
      b ? `${b.axes.googleEeatTrust}/100` : '—',
      `${a.axes.googleEeatTrust}/100 (E:${a.eeatBreakdown.experience} · Ex:${a.eeatBreakdown.expertise} · A:${a.eeatBreakdown.authoritativeness} · T:${a.eeatBreakdown.trustworthiness})`,
      a.axes.googleEeatTrust >= 85 ? 'ĐẠT' : 'RÀ SOÁT',
    ],
    [
      'Trục 5 — SEO & AI Overviews',
      b ? `${b.axes.googleSeoAiSearch}/100` : '—',
      `${a.axes.googleSeoAiSearch}/100 (Answer-First: ${a.seoAiSearch.answerFirstPassed ? 'Đạt' : 'Chưa'})`,
      a.axes.googleSeoAiSearch >= 82 ? 'ĐẠT' : 'RÀ SOÁT',
    ],
  ];

  if (payload.plagiarismReport) {
    const p = payload.plagiarismReport;
    metricRows.push([
      'Check Đạo Văn DeepSearch™',
      '—',
      `Trùng lặp: ${p.overallPlagiarismPct}% · Độc bản: ${p.uniquePct}%`,
      p.overallPlagiarismPct <= 10 ? 'ĐỘC BẢN CAO' : 'CẦN CHỈNH CÂU TRÙNG',
    ]);
  }

  const scorecardTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
      left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
      right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
      insideVertical: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
    },
    rows: [
      new TableRow({
        children: [
          makeHeaderCell('Tiêu chí kiểm định'),
          makeHeaderCell('Bản gốc'),
          makeHeaderCell('Bản hoàn chỉnh'),
          makeHeaderCell('Đánh giá'),
        ],
      }),
      ...metricRows.map(
        ([k, vBefore, vAfter, verdict]) =>
          new TableRow({
            children: [
              makeCell(k, true),
              makeCell(vBefore),
              makeCell(vAfter, true, '1D4ED8'),
              makeCell(verdict, true, verdict.includes('ĐẠT') || verdict.includes('AN TOÀN') || verdict.includes('ĐỘC BẢN') ? '047857' : 'B45309'),
            ],
          })
      ),
    ],
  });

  const parseInlineRuns = (line: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts
      .filter(Boolean)
      .map((part) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return new TextRun({ text: part.slice(2, -2), bold: true, font: 'Calibri', size: 22 });
        }
        return new TextRun({ text: part, font: 'Calibri', size: 22 });
      });
  };

  const articleParagraphs = payload.articleText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((ln) => ln.trim())
    .filter(Boolean)
    .map((line) => {
      if (line.startsWith('### ')) {
        return new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 200, after: 100 },
          children: [new TextRun({ text: line.slice(4), bold: true, font: 'Calibri', size: 24, color: '1E293B' })],
        });
      }
      if (line.startsWith('## ')) {
        return new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 260, after: 120 },
          children: [new TextRun({ text: line.slice(3), bold: true, font: 'Calibri', size: 28, color: '1E3A8A' })],
        });
      }
      if (line.startsWith('# ')) {
        return new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 280, after: 140 },
          children: [new TextRun({ text: line.slice(2), bold: true, font: 'Calibri', size: 32, color: '0F172A' })],
        });
      }
      if (/^[-*•]\s+/.test(line)) {
        return new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 80 },
          children: parseInlineRuns(line.replace(/^[-*•]\s+/, '')),
        });
      }
      return new Paragraph({
        spacing: { after: 140, line: 300 },
        children: parseInlineRuns(line),
      });
    });

  const children = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: 'BÁO CÁO NGHIỆM THU CONTENT — VIET HUMANIZER STUDIO v6.0',
          bold: true,
          font: 'Calibri',
          size: 30,
          color: '4338CA',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Ngày xuất: ${today}  |  Giọng văn: ${payload.voiceName}  |  Từ khóa SEO: ${payload.keywords.join(', ') || '(Chưa đặt)'}  |  AI Critic: ${payload.criticVerdict || 'Đã kiểm định 5 trục'}`,
          font: 'Calibri',
          size: 19,
          color: '475569',
        }),
      ],
    }),
    scorecardTable,
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 340, after: 160 },
      children: [new TextRun({ text: 'TOÀN VĂN BÀI VIẾT HOÀN CHỈNH', bold: true, font: 'Calibri', size: 28, color: '0F172A' })],
    }),
    ...articleParagraphs,
  ];

  if (payload.afterAudit.seoRecommendations.length) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 320, after: 120 },
        children: [new TextRun({ text: 'CHECKLIST HẬU KIỂM GOOGLE E-E-A-T & SEO', bold: true, font: 'Calibri', size: 24, color: '0F766E' })],
      }),
      ...payload.afterAudit.seoRecommendations.map(
        (rec) =>
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 80 },
            children: [new TextRun({ text: rec, font: 'Calibri', size: 20, color: '334155' })],
          })
      )
    );
  }

  const docFile = new Document({
    creator: 'Viet Humanizer Studio v6.0 (viethumanizer.io.vn)',
    title: payload.title || 'Viet Humanizer Scorecard Report',
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(docFile);
  const fileName = `${slugifyFilename(payload.title || 'bai-viet-seo')}-v6.docx`;
  triggerDownload(blob, fileName);
  return fileName;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function markdownToSafeHtml(md: string): string {
  return md
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((ln) => ln.trim())
    .filter(Boolean)
    .map((line) => {
      const safe = escapeHtml(line).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      if (safe.startsWith('### ')) return `<h3>${safe.slice(4)}</h3>`;
      if (safe.startsWith('## ')) return `<h2>${safe.slice(3)}</h2>`;
      if (safe.startsWith('# ')) return `<h1>${safe.slice(2)}</h1>`;
      if (/^[-*•]\s+/.test(safe)) return `<p class="bullet">• ${safe.replace(/^[-*•]\s+/, '')}</p>`;
      return `<p>${safe}</p>`;
    })
    .join('\n');
}

/**
 * Generates a print-optimized Vector PDF Scorecard (opens Print -> Save as PDF, with instant HTML fallback download).
 * All dynamic fields are strictly HTML-escaped (zero XSS).
 */
export function exportScorecardPdf(payload: ExportScorecardPayload, downloadHtmlOnly = false): { openedPrint: boolean; fileName: string } {
  const a = payload.afterAudit;
  const b = payload.beforeAudit;
  const today = new Date().toLocaleString('vi-VN', { hour12: false });
  const scoreColor = a.humanScore >= 92 ? '#059669' : a.humanScore >= 78 ? '#d97706' : '#dc2626';
  const fileName = `${slugifyFilename(payload.title || 'scorecard')}-scorecard.html`;

  const axisBar = (label: string, val: number) => {
    const c = val >= 88 ? '#10b981' : val >= 75 ? '#f59e0b' : '#ef4444';
    return `<div class="axis-row"><div class="axis-top"><span>${escapeHtml(label)}</span><strong style="color:${c}">${val}/100</strong></div><div class="bar-bg"><div class="bar-fill" style="width:${val}%;background:${c}"></div></div></div>`;
  };

  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(payload.title || 'Báo cáo Scorecard')} — Viet Humanizer Studio v6.0</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #f8fafc; line-height: 1.65; }
  .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px 32px; }
  .hdr { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #4f46e5; padding-bottom: 14px; margin-bottom: 20px; }
  .brand { font-size: 19px; font-weight: 800; color: #4338ca; }
  .meta { font-size: 12px; color: #475569; margin-top: 4px; }
  .pill { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
  .kpi { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; text-align: center; }
  .kpi-val { font-size: 24px; font-weight: 800; }
  .kpi-lbl { font-size: 11px; color: #475569; font-weight: 600; margin-top: 3px; }
  .axes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; margin-bottom: 20px; }
  .axis-top { display: flex; justify-content: space-between; font-size: 12.5px; margin-bottom: 4px; }
  .bar-bg { height: 7px; border-radius: 99px; background: #e2e8f0; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 99px; }
  .eeat { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 20px; }
  .eeat-box { background: #f1f5f9; border-radius: 8px; padding: 8px 10px; font-size: 12px; }
  .article { border-top: 1px solid #e2e8f0; padding-top: 18px; margin-top: 18px; }
  .article h1 { font-size: 20px; margin: 0 0 12px; color: #0f172a; }
  .article h2 { font-size: 16px; margin: 18px 0 8px; color: #1e3a8a; }
  .article h3 { font-size: 14px; margin: 14px 0 6px; color: #334155; }
  .article p { margin: 0 0 10px; font-size: 13.5px; }
  .article p.bullet { padding-left: 14px; }
  .print-bar { max-width: 820px; margin: 0 auto 14px; display: flex; justify-content: flex-end; gap: 10px; }
  .print-btn { background: #4f46e5; color: #fff; border: none; border-radius: 8px; padding: 9px 16px; font-weight: 700; cursor: pointer; }
  @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 0; } .print-bar { display: none; } }
</style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">In / Lưu thành file PDF (Save as PDF)</button>
  </div>
  <div class="sheet">
    <div class="hdr">
      <div>
        <div class="brand">VIET HUMANIZER STUDIO v6.0 — SCORECARD NGHIỆM THU</div>
        <div class="meta">Ngày xuất: ${escapeHtml(today)} · Giọng văn: ${escapeHtml(payload.voiceName)} · Từ khóa: ${escapeHtml(payload.keywords.join(', ') || 'Chưa đặt')}</div>
      </div>
      <span class="pill">${a.overallStatus === 'PASS' ? 'Đạt' : 'Cần rà thêm'} · ${a.summary.totalWords} từ</span>
    </div>

    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-val" style="color:${scoreColor}">${a.humanScore}/100</div><div class="kpi-lbl">Điểm văn phong ước tính${b ? ` (Gốc ${b.humanScore})` : ''}</div></div>
      ${b && a.comparison ? `<div class="kpi"><div class="kpi-val" style="color:${a.comparison.factRetentionPct >= 95 ? '#059669' : '#b45309'}">${a.comparison.factRetentionPct}%</div><div class="kpi-lbl">Số liệu, tên riêng giữ được</div></div>` : ''}
      <div class="kpi"><div class="kpi-val" style="color:#4338ca">${a.axes.googleEeatTrust}/100</div><div class="kpi-lbl">Google E-E-A-T</div></div>
      <div class="kpi"><div class="kpi-val" style="color:#0f766e">${payload.plagiarismReport ? `${payload.plagiarismReport.uniquePct}%` : `${a.axes.googleSeoAiSearch}/100`}</div><div class="kpi-lbl">${payload.plagiarismReport ? 'Độc bản Đạo văn' : 'SEO & AI Overviews'}</div></div>
    </div>

    <div class="meta" style="margin-bottom:12px">Điểm văn phong do Viet Humanizer tự chấm theo tiêu chí riêng, không phải kết quả của GPTZero hay Turnitin.</div>

    <div class="axes">
      ${axisBar('Trục 1 — Trực diện & Dữ kiện', a.axes.quetextFactDirectness)}
      ${axisBar('Trục 2 — Nhịp câu & Đoạn', a.axes.gptzeroBurstinessRhythm)}
      ${axisBar('Trục 3 — Chống lặp & Đa dạng từ', a.axes.turnitinAntiEchoEntropy)}
      ${axisBar('Trục 4 — Google E-E-A-T (4 trụ)', a.axes.googleEeatTrust)}
      ${axisBar('Trục 5 — SEO & AI Overviews', a.axes.googleSeoAiSearch)}
      ${axisBar('Vệ sinh SEO & Chống thủ thuật bẩn', a.axes.googleSeoEeatHygiene)}
    </div>

    <div class="eeat">
      <div class="eeat-box"><strong>Experience:</strong> ${a.eeatBreakdown.experience}/100</div>
      <div class="eeat-box"><strong>Expertise:</strong> ${a.eeatBreakdown.expertise}/100</div>
      <div class="eeat-box"><strong>Authoritativeness:</strong> ${a.eeatBreakdown.authoritativeness}/100</div>
      <div class="eeat-box"><strong>Trustworthiness:</strong> ${a.eeatBreakdown.trustworthiness}/100</div>
    </div>

    <div class="article">
      ${markdownToSafeHtml(payload.articleText)}
    </div>
  </div>
</body>
</html>`;

  if (downloadHtmlOnly) {
    triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), fileName);
    return { openedPrint: false, fileName };
  }

  const win = window.open('', '_blank', 'width=940,height=800');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch {
        // user can click print button inside opened sheet
      }
    }, 350);
    return { openedPrint: true, fileName };
  }

  // Fallback if browser popup blocker intercepted window.open
  triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), fileName);
  return { openedPrint: false, fileName };
}

export interface SerpBriefDocxPayload {
  keyword: string;
  searchIntent: string;
  targetWordCount: number;
  competitors: Array<{ title: string; domain: string; url: string; wordCount: number; h2List: string[] }>;
  contentGaps: string[];
  queryFanOut: string[];
  outlineMarkdown: string;
}

export async function exportSerpBriefToDocx(brief: SerpBriefDocxPayload): Promise<string> {
  const docx = await import('docx');
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = docx;

  const lines: InstanceType<typeof Paragraph>[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 140 },
      children: [
        new TextRun({
          text: `CONTENT BRIEF & DÀN Ý QUERY FAN-OUT: ${brief.keyword.toUpperCase()}`,
          bold: true,
          font: 'Calibri',
          size: 30,
          color: '4338CA',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: `Ý định tìm kiếm: ${brief.searchIntent}  |  Độ dài mục tiêu: ~${brief.targetWordCount} từ  |  Đối thủ đã phân tích: ${brief.competitors.length}`,
          font: 'Calibri',
          size: 20,
          color: '475569',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 100 },
      children: [new TextRun({ text: '1. KHOẢNG TRỐNG NỘI DUNG (CONTENT GAPS)', bold: true, font: 'Calibri', size: 24 })],
    }),
    ...brief.contentGaps.map(
      (g) =>
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: [new TextRun({ text: g, font: 'Calibri', size: 21 })],
        })
    ),
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 220, after: 100 },
      children: [new TextRun({ text: '2. BẢN ĐỒ QUERY FAN-OUT (GOOGLE AI OVERVIEWS)', bold: true, font: 'Calibri', size: 24 })],
    }),
    ...brief.queryFanOut.map(
      (q) =>
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: [new TextRun({ text: q, font: 'Calibri', size: 21 })],
        })
    ),
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 240, after: 120 },
      children: [new TextRun({ text: '3. DÀN Ý CHI TIẾT CHUẨN SEO & E-E-A-T', bold: true, font: 'Calibri', size: 24 })],
    }),
    ...brief.outlineMarkdown
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        if (line.startsWith('### ')) {
          return new Paragraph({
            heading: HeadingLevel.HEADING_3,
            spacing: { before: 160, after: 60 },
            children: [new TextRun({ text: line.slice(4), bold: true, font: 'Calibri', size: 22 })],
          });
        }
        if (line.startsWith('## ')) {
          return new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 80 },
            children: [new TextRun({ text: line.slice(3), bold: true, font: 'Calibri', size: 24, color: '1E3A8A' })],
          });
        }
        if (line.startsWith('# ')) {
          return new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 220, after: 100 },
            children: [new TextRun({ text: line.slice(2), bold: true, font: 'Calibri', size: 28 })],
          });
        }
        return new Paragraph({
          spacing: { after: 90 },
          children: [new TextRun({ text: line.replace(/^[-*]\s+/, '• '), font: 'Calibri', size: 21 })],
        });
      }),
  ];

  const doc = new Document({
    creator: 'Viet Humanizer Studio v6.0 (viethumanizer.io.vn)',
    title: `Brief SEO - ${brief.keyword}`,
    sections: [{ children: lines }],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = `brief-seo-${slugifyFilename(brief.keyword)}.docx`;
  triggerDownload(blob, fileName);
  return fileName;
}
