import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { AuditReport } from './analyzer';
import type { PlagiarismReport } from './plagiarism';
import {
  escapeHtml,
  markdownToRichHtml,
  parseMarkdownBlocks,
  type DocBlock,
  type InlineToken,
} from './richFormat';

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
    if (tag === 'em' || tag === 'i') {
      const trimmed = inner.trim();
      return trimmed ? `*${trimmed}*` : '';
    }
    if (tag === 'a') {
      const href = el.getAttribute('href') || '';
      const trimmed = inner.trim();
      if (trimmed && /^https?:\/\//i.test(href)) return `[${trimmed}](${href})`;
      return trimmed;
    }
    return inner;
  };

  const walkBlock = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (/^h[1-6]$/.test(tag)) {
      const level = Math.min(4, parseInt(tag[1], 10));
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
    if (tag === 'blockquote') {
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) blocks.push(`> ${txt}`);
      return;
    }
    if (tag === 'table') {
      const trs = Array.from(el.querySelectorAll('tr'));
      const rows = trs.map((tr) =>
        Array.from(tr.querySelectorAll('th, td')).map((cell) => {
          const paragraphs = Array.from(cell.children).filter((child) => child.tagName === 'P');
          return (paragraphs.length ? paragraphs.map(inlineText).join(' ') : inlineText(cell))
            .replace(/[ \t]+/g, ' ')
            .replace(/\|/g, '/')
            .trim();
        })
      );
      if (rows.length >= 2 && rows[0].length >= 2) {
        const colCount = rows[0].length;
        const header = `| ${rows[0].join(' | ')} |`;
        const sep = `| ${Array(colCount).fill('---').join(' | ')} |`;
        const body = rows.slice(1).map((r) => `| ${r.slice(0, colCount).join(' | ')} |`);
        blocks.push([header, sep, ...body].join('\n'));
      } else if (rows.length) {
        blocks.push(rows.map((r) => r.join(' | ')).join('\n'));
      }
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
 * Client-side Document Importer supporting .docx (preserving H1/H2/H3/H4), .pdf (multi-page Unicode), and .txt/.md.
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

type DocxLib = typeof import('docx');

function createDocxStylesAndNumbering(docx: DocxLib) {
  const { AlignmentType, LevelFormat } = docx;
  const styles = {
    default: {
      document: {
        run: {
          font: 'Calibri',
          size: 22,
          color: '0F172A',
        },
        paragraph: {
          spacing: { after: 140, line: 300 },
        },
      },
      heading1: {
        run: {
          font: 'Calibri',
          size: 36,
          bold: true,
          color: '0F172A',
        },
        paragraph: {
          outlineLevel: 0,
          spacing: { before: 280, after: 140 },
          keepNext: true,
        },
      },
      heading2: {
        run: {
          font: 'Calibri',
          size: 28,
          bold: true,
          color: '1E3A8A',
        },
        paragraph: {
          outlineLevel: 1,
          spacing: { before: 260, after: 120 },
          keepNext: true,
        },
      },
      heading3: {
        run: {
          font: 'Calibri',
          size: 24,
          bold: true,
          color: '1E293B',
        },
        paragraph: {
          outlineLevel: 2,
          spacing: { before: 200, after: 100 },
          keepNext: true,
        },
      },
      heading4: {
        run: {
          font: 'Calibri',
          size: 22,
          bold: true,
          color: '334155',
        },
        paragraph: {
          outlineLevel: 3,
          spacing: { before: 160, after: 80 },
          keepNext: true,
        },
      },
      heading5: {
        run: {
          font: 'Calibri',
          size: 21,
          bold: true,
          color: '475569',
        },
        paragraph: {
          outlineLevel: 4,
          spacing: { before: 140, after: 60 },
          keepNext: true,
        },
      },
      heading6: {
        run: {
          font: 'Calibri',
          size: 20,
          bold: true,
          color: '64748B',
        },
        paragraph: {
          outlineLevel: 5,
          spacing: { before: 120, after: 60 },
          keepNext: true,
        },
      },
    },
  };

  const numbering = {
    config: [
      {
        reference: 'vh-ordered-list',
        levels: [0, 1, 2].map((lvl) => ({
          level: lvl,
          format: LevelFormat.DECIMAL,
          text: `%${lvl + 1}.`,
          alignment: AlignmentType.START,
          style: {
            paragraph: {
              indent: { left: 720 * (lvl + 1), hanging: 360 },
            },
          },
        })),
      },
    ],
  };

  return { styles, numbering };
}

function inlineTokensToDocxChildren(
  docx: DocxLib,
  tokens: InlineToken[],
  baseStyle?: { size?: number; bold?: boolean; color?: string; italics?: boolean }
) {
  const { ExternalHyperlink, TextRun } = docx;
  const size = baseStyle?.size ?? 22;
  const color = baseStyle?.color;
  const baseBold = Boolean(baseStyle?.bold);
  const baseItalics = Boolean(baseStyle?.italics);

  return tokens.map((tok) => {
    if (tok.type === 'link') {
      return new ExternalHyperlink({
        link: tok.url,
        children: [
          new TextRun({
            text: tok.text,
            font: 'Calibri',
            size,
            bold: baseBold,
            italics: baseItalics,
            color: '1D4ED8',
            style: 'Hyperlink',
            underline: {},
          }),
        ],
      });
    }
    if (tok.type === 'boldItalic') {
      return new TextRun({ text: tok.text, font: 'Calibri', size, bold: true, italics: true, color });
    }
    if (tok.type === 'bold') {
      return new TextRun({ text: tok.text, font: 'Calibri', size, bold: true, italics: baseItalics, color });
    }
    if (tok.type === 'italic') {
      return new TextRun({ text: tok.text, font: 'Calibri', size, bold: baseBold, italics: true, color });
    }
    if (tok.type === 'code') {
      return new TextRun({
        text: tok.text,
        font: 'Consolas',
        size: Math.max(18, size - 2),
        bold: baseBold,
        color: color || '334155',
      });
    }
    return new TextRun({ text: tok.text, font: 'Calibri', size, bold: baseBold, italics: baseItalics, color });
  });
}

function blocksToDocxElements(docx: DocxLib, blocks: DocBlock[]) {
  const { BorderStyle, HeadingLevel, Paragraph, ShadingType, Table, TableCell, TableRow, WidthType } = docx;
  const headingLevels = [
    HeadingLevel.HEADING_1,
    HeadingLevel.HEADING_2,
    HeadingLevel.HEADING_3,
    HeadingLevel.HEADING_4,
    HeadingLevel.HEADING_5,
    HeadingLevel.HEADING_6,
  ] as const;
  const headingStyles = [
    { size: 36, color: '0F172A', before: 280, after: 140 },
    { size: 28, color: '1E3A8A', before: 260, after: 120 },
    { size: 24, color: '1E293B', before: 200, after: 100 },
    { size: 22, color: '334155', before: 160, after: 80 },
    { size: 21, color: '475569', before: 140, after: 60 },
    { size: 20, color: '64748B', before: 120, after: 60 },
  ] as const;

  const elements: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [];
  let orderedListInstance = 0;

  for (const block of blocks) {
    if (block.type === 'heading') {
      const idx = Math.min(5, Math.max(0, block.level - 1));
      const st = headingStyles[idx];
      elements.push(
        new Paragraph({
          heading: headingLevels[idx],
          outlineLevel: idx,
          keepNext: true,
          spacing: { before: st.before, after: st.after },
          children: inlineTokensToDocxChildren(docx, block.tokens, {
            size: st.size,
            bold: true,
            color: st.color,
          }),
        })
      );
      continue;
    }

    if (block.type === 'paragraph') {
      elements.push(
        new Paragraph({
          spacing: { after: 140, line: 300 },
          children: inlineTokensToDocxChildren(docx, block.tokens),
        })
      );
      continue;
    }

    if (block.type === 'bulletList') {
      for (const item of block.items) {
        elements.push(
          new Paragraph({
            bullet: { level: item.level },
            spacing: { after: 80, line: 280 },
            children: inlineTokensToDocxChildren(docx, item.tokens),
          })
        );
      }
      continue;
    }

    if (block.type === 'orderedList') {
      orderedListInstance += 1;
      for (const item of block.items) {
        elements.push(
          new Paragraph({
            numbering: {
              reference: 'vh-ordered-list',
              level: item.level,
              instance: orderedListInstance,
            },
            spacing: { after: 80, line: 280 },
            children: inlineTokensToDocxChildren(docx, item.tokens),
          })
        );
      }
      continue;
    }

    if (block.type === 'table') {
      const headerRow = new TableRow({
        tableHeader: true,
        children: block.headers.map(
          (cell) =>
            new TableCell({
              shading: { type: ShadingType.SOLID, color: 'F1F5F9', fill: 'F1F5F9' },
              margins: { top: 80, bottom: 80, left: 120, right: 120 },
              children: [
                new Paragraph({
                  spacing: { after: 40 },
                  children: inlineTokensToDocxChildren(docx, cell, { size: 20, bold: true, color: '0F172A' }),
                }),
              ],
            })
        ),
      });
      const bodyRows = block.rows.map(
        (row) =>
          new TableRow({
            children: row.map(
              (cell) =>
                new TableCell({
                  margins: { top: 70, bottom: 70, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      spacing: { after: 40 },
                      children: inlineTokensToDocxChildren(docx, cell, { size: 20, color: '1E293B' }),
                    }),
                  ],
                })
            ),
          })
      );
      elements.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
            bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
            left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
            right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
            insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
            insideVertical: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
          },
          rows: [headerRow, ...bodyRows],
        })
      );
      elements.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
      continue;
    }

    if (block.type === 'blockquote') {
      for (const paraTokens of block.paragraphs) {
        elements.push(
          new Paragraph({
            indent: { left: 360 },
            shading: { type: ShadingType.SOLID, color: 'F8FAFC', fill: 'F8FAFC' },
            border: {
              left: { style: BorderStyle.SINGLE, size: 18, color: '6366F1', space: 10 },
            },
            spacing: { before: 80, after: 120, line: 280 },
            children: inlineTokensToDocxChildren(docx, paraTokens, { size: 21, italics: true, color: '334155' }),
          })
        );
      }
      continue;
    }

    if (block.type === 'hr') {
      elements.push(
        new Paragraph({
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 4 },
          },
          spacing: { before: 120, after: 160 },
          children: [],
        })
      );
    }
  }

  return elements;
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
  /** Inserts `title` as a native Heading 1 at the top of the article body when `articleText` lacks `# H1`. */
  includeTitleAsH1IfMissing?: boolean;
}

export interface ExportArticleOnlyPayload {
  title: string;
  articleText: string;
  includeTitleAsH1IfMissing?: boolean;
}

/**
 * Generates a pure Word (.docx) file containing ONLY the formatted article (H1–H6 with outline levels,
 * bold/italic, hyperlinks, bullet & numbered lists, tables, blockquotes) — zero Scorecard wrapper,
 * ready to open in Microsoft Word or upload/paste cleanly into Google Docs.
 */
export async function buildArticleOnlyDocxBlob(payload: ExportArticleOnlyPayload): Promise<Blob> {
  const docx = await import('docx');
  const { Document, Packer } = docx;
  const { styles, numbering } = createDocxStylesAndNumbering(docx);
  const blocks = parseMarkdownBlocks(payload.articleText, {
    fallbackH1: payload.includeTitleAsH1IfMissing ? payload.title : undefined,
  });
  const docFile = new Document({
    creator: 'Viet Humanizer Studio (viethumanizer.io.vn)',
    title: payload.title || 'Bài viết chuẩn SEO',
    styles,
    numbering,
    sections: [{ children: blocksToDocxElements(docx, blocks) }],
  });
  return Packer.toBlob(docFile);
}

export async function exportArticleOnlyToDocx(payload: ExportArticleOnlyPayload): Promise<string> {
  const blob = await buildArticleOnlyDocxBlob(payload);
  const fileName = `${slugifyFilename(payload.title || 'bai-viet-seo')}.docx`;
  triggerDownload(blob, fileName);
  return fileName;
}

/**
 * Generates a real Microsoft Word (.docx) document containing:
 * 1. Executive 5-Axis + 4-Pillar E-E-A-T Scorecard Summary Table (styled visually without polluting H1/H2 outline)
 * 2. Full Polished Article (with true native Word Heading 1/2/3/4 + outlineLevel, bold/italic, links, lists, tables)
 * 3. Optional SEO Recommendations Appendix
 */
export async function buildReportDocxBlob(payload: ExportScorecardPayload): Promise<Blob> {
  const docx = await import('docx');
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docx;

  const { styles, numbering } = createDocxStylesAndNumbering(docx);
  const today = new Date().toLocaleString('vi-VN', { hour12: false });
  const a = payload.afterAudit;
  const b = payload.beforeAudit;

  const makeHeaderCell = (label: string) =>
    new TableCell({
      shading: { type: ShadingType.SOLID, color: '1E293B', fill: '1E293B' },
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      children: [
        new Paragraph({
          spacing: { after: 0 },
          children: [new TextRun({ text: label, bold: true, color: 'FFFFFF', font: 'Calibri', size: 20 })],
        }),
      ],
    });

  const makeCell = (text: string, bold = false, color = '0F172A') =>
    new TableCell({
      margins: { top: 70, bottom: 70, left: 100, right: 100 },
      children: [
        new Paragraph({
          spacing: { after: 0 },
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
        tableHeader: true,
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
              makeCell(
                verdict,
                true,
                verdict.includes('ĐẠT') || verdict.includes('AN TOÀN') || verdict.includes('ĐỘC BẢN')
                  ? '047857'
                  : 'B45309'
              ),
            ],
          })
      ),
    ],
  });

  const articleBlocks = parseMarkdownBlocks(payload.articleText, {
    fallbackH1: payload.includeTitleAsH1IfMissing ? payload.title : undefined,
  });
  const articleElements = blocksToDocxElements(docx, articleBlocks);

  // Use non-heading styled banners for report sections so Heading 1..4 outline belongs strictly to the article
  const sectionDivider = (label: string, color = '4338CA') =>
    new Paragraph({
      spacing: { before: 320, after: 140 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 8, color: 'E2E8F0', space: 4 },
      },
      children: [
        new TextRun({
          text: label,
          bold: true,
          font: 'Calibri',
          size: 22,
          color,
        }),
      ],
    });

  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: 'BÁO CÁO NGHIỆM THU CONTENT — VIET HUMANIZER STUDIO',
          bold: true,
          font: 'Calibri',
          size: 28,
          color: '4338CA',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: `Ngày xuất: ${today}  |  Giọng văn: ${payload.voiceName}  |  Từ khóa SEO: ${payload.keywords.filter(Boolean).join(', ') || '(Chưa đặt)'}  |  Kiểm định: ${payload.criticVerdict || 'Đã kiểm định 5 trục'}`,
          font: 'Calibri',
          size: 19,
          color: '475569',
        }),
      ],
    }),
    scorecardTable,
    sectionDivider('TOÀN VĂN BÀI VIẾT HOÀN CHỈNH (GIỮ NGUYÊN CẤU TRÚC H1 / H2 / H3)', '0F172A'),
    ...articleElements,
  ];

  if (payload.afterAudit.seoRecommendations.length) {
    children.push(
      sectionDivider('CHECKLIST HẬU KIỂM GOOGLE E-E-A-T & SEO', '0F766E'),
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
    creator: 'Viet Humanizer Studio (viethumanizer.io.vn)',
    title: payload.title || 'Viet Humanizer Scorecard Report',
    styles,
    numbering,
    sections: [{ children }],
  });

  return Packer.toBlob(docFile);
}

export async function exportReportToDocx(payload: ExportScorecardPayload): Promise<string> {
  const blob = await buildReportDocxBlob(payload);
  const fileName = `${slugifyFilename(payload.title || 'bai-viet-seo')}-scorecard.docx`;
  triggerDownload(blob, fileName);
  return fileName;
}

/**
 * Generates a print-optimized Vector PDF Scorecard (opens Print -> Save as PDF, with instant HTML fallback download).
 * All dynamic fields are strictly HTML-escaped (zero XSS).
 */
export function exportScorecardPdf(
  payload: ExportScorecardPayload,
  downloadHtmlOnly = false
): { openedPrint: boolean; fileName: string } {
  const a = payload.afterAudit;
  const b = payload.beforeAudit;
  const today = new Date().toLocaleString('vi-VN', { hour12: false });
  const scoreColor = a.humanScore >= 92 ? '#059669' : a.humanScore >= 78 ? '#d97706' : '#dc2626';
  const fileName = `${slugifyFilename(payload.title || 'scorecard')}-scorecard.html`;

  const axisBar = (label: string, val: number) => {
    const c = val >= 88 ? '#10b981' : val >= 75 ? '#f59e0b' : '#ef4444';
    return `<div class="axis-row"><div class="axis-top"><span>${escapeHtml(label)}</span><strong style="color:${c}">${val}/100</strong></div><div class="bar-bg"><div class="bar-fill" style="width:${val}%;background:${c}"></div></div></div>`;
  };

  const articleHtml = markdownToRichHtml(payload.articleText, {
    mode: 'document',
    fallbackH1: payload.includeTitleAsH1IfMissing ? payload.title : undefined,
  });

  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(payload.title || 'Báo cáo Scorecard')} — Viet Humanizer Studio</title>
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
  .article h1 { font-size: 21px; margin: 0 0 12px; color: #0f172a; line-height: 1.35; }
  .article h2 { font-size: 16.5px; margin: 18px 0 8px; color: #1e3a8a; line-height: 1.4; }
  .article h3 { font-size: 14.5px; margin: 14px 0 6px; color: #1e293b; }
  .article h4 { font-size: 13.5px; margin: 12px 0 5px; color: #334155; }
  .article p { margin: 0 0 10px; font-size: 13.5px; }
  .article ul, .article ol { margin: 6px 0 12px; padding-left: 22px; font-size: 13.5px; }
  .article li { margin-bottom: 5px; }
  .article table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12.5px; }
  .article th, .article td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; }
  .article th { background: #f1f5f9; font-weight: 700; }
  .article blockquote { border-left: 3px solid #6366f1; background: #f8fafc; margin: 12px 0; padding: 8px 14px; color: #334155; font-style: italic; }
  .article a { color: #1d4ed8; text-decoration: underline; }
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
        <div class="brand">VIET HUMANIZER STUDIO — SCORECARD NGHIỆM THU</div>
        <div class="meta">Ngày xuất: ${escapeHtml(today)} · Giọng văn: ${escapeHtml(payload.voiceName)} · Từ khóa: ${escapeHtml(payload.keywords.filter(Boolean).join(', ') || 'Chưa đặt')}</div>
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
      ${articleHtml}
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
  const { BorderStyle, Document, Packer, Paragraph, TextRun } = docx;
  const { styles, numbering } = createDocxStylesAndNumbering(docx);

  const sectionLabel = (text: string) =>
    new Paragraph({
      spacing: { before: 240, after: 100 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'E2E8F0', space: 4 } },
      children: [new TextRun({ text, bold: true, font: 'Calibri', size: 22, color: '4338CA' })],
    });

  const outlineElements = blocksToDocxElements(docx, parseMarkdownBlocks(brief.outlineMarkdown));

  const children = [
    new Paragraph({
      spacing: { after: 120 },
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
    sectionLabel('1. KHOẢNG TRỐNG NỘI DUNG (CONTENT GAPS)'),
    ...brief.contentGaps.map(
      (g) =>
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: [new TextRun({ text: g, font: 'Calibri', size: 21 })],
        })
    ),
    sectionLabel('2. BẢN ĐỒ QUERY FAN-OUT (GOOGLE AI OVERVIEWS)'),
    ...brief.queryFanOut.map(
      (q) =>
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: [new TextRun({ text: q, font: 'Calibri', size: 21 })],
        })
    ),
    sectionLabel('3. DÀN Ý CHI TIẾT CHUẨN SEO & E-E-A-T (GIỮ NGUYÊN H1 / H2 / H3)'),
    ...outlineElements,
  ];

  const doc = new Document({
    creator: 'Viet Humanizer Studio (viethumanizer.io.vn)',
    title: `Brief SEO - ${brief.keyword}`,
    styles,
    numbering,
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = `brief-seo-${slugifyFilename(brief.keyword)}.docx`;
  triggerDownload(blob, fileName);
  return fileName;
}
