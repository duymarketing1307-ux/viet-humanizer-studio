export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'boldItalic'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; url: string };

export interface ListItem {
  level: number;
  tokens: InlineToken[];
  plainText: string;
}

export type DocBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; tokens: InlineToken[]; plainText: string }
  | { type: 'paragraph'; tokens: InlineToken[]; plainText: string }
  | { type: 'bulletList'; items: ListItem[] }
  | { type: 'orderedList'; items: ListItem[] }
  | { type: 'table'; headers: InlineToken[][]; rows: InlineToken[][][] }
  | { type: 'blockquote'; paragraphs: InlineToken[][] }
  | { type: 'hr' };

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https?:\/\/[^\s<>"]+$/i.test(trimmed) || /^mailto:[^\s<>"]+$/i.test(trimmed);
}

/**
 * Strips redundant wrapping emphasis markers from headings (e.g. `## **Tiêu đề**` -> `Tiêu đề`).
 */
function cleanHeadingRaw(raw: string): string {
  let text = raw.replace(/\s+#+\s*$/, '').trim();
  if (
    (text.startsWith('**') && text.endsWith('**') && text.length > 4 && !text.slice(2, -2).includes('**')) ||
    (text.startsWith('__') && text.endsWith('__') && text.length > 4 && !text.slice(2, -2).includes('__'))
  ) {
    text = text.slice(2, -2).trim();
  }
  return text;
}

/**
 * Parses a line of Markdown inline syntax into safe, typed tokens (links, bold-italic, bold, italic, inline code).
 */
export function parseInlineTokens(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern =
    /\[([^\]]+)\]\(([^)\s]+)\)|\*\*\*([^*]+?)\*\*\*|\*\*([^*]+?)\*\*|__([^_]+?)__|`([^`]+?)`|\*([^*\n]+?)\*|(?<![\p{L}\p{N}_])_([^_\n]+?)_(?![\p{L}\p{N}_])/gu;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', text: input.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined && match[2] !== undefined) {
      const label = match[1].trim();
      const url = match[2].trim();
      if (isSafeUrl(url)) {
        tokens.push({ type: 'link', text: label, url });
      } else {
        tokens.push({ type: 'text', text: label || match[0] });
      }
    } else if (match[3] !== undefined) {
      tokens.push({ type: 'boldItalic', text: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ type: 'bold', text: match[4] });
    } else if (match[5] !== undefined) {
      tokens.push({ type: 'bold', text: match[5] });
    } else if (match[6] !== undefined) {
      tokens.push({ type: 'code', text: match[6] });
    } else if (match[7] !== undefined) {
      tokens.push({ type: 'italic', text: match[7] });
    } else if (match[8] !== undefined) {
      tokens.push({ type: 'italic', text: match[8] });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: 'text', text: input.slice(lastIndex) });
  }

  return tokens.length ? tokens : [{ type: 'text', text: input }];
}

export function tokensToPlainText(tokens: InlineToken[]): string {
  return tokens.map((t) => t.text).join('');
}

export function matchHeadingLine(trimmed: string): { level: 1 | 2 | 3 | 4 | 5 | 6; content: string } | null {
  // Standard ATX headings: # H1 .. ###### H6
  const atx = trimmed.match(/^(#{1,6})\s+(.+)$/);
  if (atx) {
    return {
      level: atx[1].length as 1 | 2 | 3 | 4 | 5 | 6,
      content: cleanHeadingRaw(atx[2]),
    };
  }
  // Explicit Vietnamese SEO outline labels: H1: ..., H2 - ..., [H2] ..., **H2: ...**
  const unwrapped =
    trimmed.startsWith('**') && trimmed.endsWith('**') && trimmed.length > 4
      ? trimmed.slice(2, -2).trim()
      : trimmed;
  const labeled = unwrapped.match(/^(?:\[)?H([1-6])(?:\])?\s*[:\-–—]\s*(.+)$/i);
  if (labeled) {
    const content = cleanHeadingRaw(labeled[2]);
    if (content) {
      return {
        level: Number(labeled[1]) as 1 | 2 | 3 | 4 | 5 | 6,
        content,
      };
    }
  }
  const bracketed = unwrapped.match(/^\[H([1-6])\]\s+(.+)$/i);
  if (bracketed) {
    const content = cleanHeadingRaw(bracketed[2]);
    if (content) {
      return {
        level: Number(bracketed[1]) as 1 | 2 | 3 | 4 | 5 | 6,
        content,
      };
    }
  }
  return null;
}

function isPipeTableRow(line: string): boolean {
  const t = line.trim();
  return t.includes('|') && (t.startsWith('|') || t.endsWith('|') || t.split('|').length >= 3);
}

function isPipeTableSeparator(line: string): boolean {
  const t = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = t.split('|').map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitTableCells(line: string): string[] {
  const t = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return t.split('|').map((c) => c.trim());
}

/**
 * Parses Markdown / SEO draft text into structured blocks preserving H1–H6, lists, tables, blockquotes, and inline styles.
 */
export function parseMarkdownBlocks(md: string, options?: { fallbackH1?: string }): DocBlock[] {
  const rawLines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks: DocBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const rawLine = rawLines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Heading (#..###### or H1:..H6:)
    const heading = matchHeadingLine(trimmed);
    if (heading) {
      const tokens = parseInlineTokens(heading.content);
      blocks.push({
        type: 'heading',
        level: heading.level,
        tokens,
        plainText: tokensToPlainText(tokens),
      });
      i++;
      continue;
    }

    // Markdown pipe table (header + separator + 1..N rows)
    if (i + 1 < rawLines.length && isPipeTableRow(rawLine) && isPipeTableSeparator(rawLines[i + 1])) {
      const headerCells = splitTableCells(rawLine).map((c) => parseInlineTokens(c));
      i += 2;
      const rows: InlineToken[][][] = [];
      while (i < rawLines.length && rawLines[i].trim() && isPipeTableRow(rawLines[i])) {
        const rowCells = splitTableCells(rawLines[i]);
        while (rowCells.length < headerCells.length) rowCells.push('');
        rows.push(rowCells.slice(0, headerCells.length).map((c) => parseInlineTokens(c)));
        i++;
      }
      blocks.push({ type: 'table', headers: headerCells, rows });
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const qLines: string[] = [];
      while (i < rawLines.length && /^>\s?/.test(rawLines[i].trim())) {
        qLines.push(rawLines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const paragraphs = qLines
        .join('\n')
        .split(/\n{2,}/)
        .map((p) => p.replace(/\n/g, ' ').trim())
        .filter(Boolean)
        .map((p) => parseInlineTokens(p));
      if (paragraphs.length) {
        blocks.push({ type: 'blockquote', paragraphs });
      }
      continue;
    }

    // Bullet list (-, *, •, +)
    if (/^\s*[-*•+]\s+/.test(rawLine)) {
      const items: ListItem[] = [];
      while (i < rawLines.length && /^\s*[-*•+]\s+/.test(rawLines[i])) {
        const m = rawLines[i].match(/^(\s*)[-*•+]\s+(.+)$/);
        if (m) {
          const indent = m[1].replace(/\t/g, '  ').length;
          const level = Math.min(2, Math.floor(indent / 2));
          const tokens = parseInlineTokens(m[2].trim());
          items.push({ level, tokens, plainText: tokensToPlainText(tokens) });
        }
        i++;
      }
      if (items.length) blocks.push({ type: 'bulletList', items });
      continue;
    }

    // Ordered list (1. ..., 2) ...)
    if (/^\s*\d+[.)]\s+/.test(rawLine)) {
      const items: ListItem[] = [];
      while (i < rawLines.length && /^\s*\d+[.)]\s+/.test(rawLines[i])) {
        const m = rawLines[i].match(/^(\s*)\d+[.)]\s+(.+)$/);
        if (m) {
          const indent = m[1].replace(/\t/g, '  ').length;
          const level = Math.min(2, Math.floor(indent / 2));
          const tokens = parseInlineTokens(m[2].trim());
          items.push({ level, tokens, plainText: tokensToPlainText(tokens) });
        }
        i++;
      }
      if (items.length) blocks.push({ type: 'orderedList', items });
      continue;
    }

    // Regular paragraph (consume consecutive prose lines)
    const paraLines: string[] = [];
    while (i < rawLines.length) {
      const l = rawLines[i];
      const t = l.trim();
      if (
        !t ||
        matchHeadingLine(t) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(t) ||
        /^>\s?/.test(t) ||
        /^\s*[-*•+]\s+/.test(l) ||
        /^\s*\d+[.)]\s+/.test(l) ||
        (i + 1 < rawLines.length && isPipeTableRow(l) && isPipeTableSeparator(rawLines[i + 1]))
      ) {
        break;
      }
      paraLines.push(t);
      i++;
    }
    const joined = paraLines.join(' ').trim();
    if (joined) {
      const tokens = parseInlineTokens(joined);
      blocks.push({ type: 'paragraph', tokens, plainText: tokensToPlainText(tokens) });
    }
  }

  const fallbackH1 = options?.fallbackH1?.trim();
  const hasH1 = blocks.some((b) => b.type === 'heading' && b.level === 1);
  if (fallbackH1 && !hasH1) {
    const clean = cleanHeadingRaw(fallbackH1.replace(/^#+\s+/, ''));
    if (clean) {
      const tokens = parseInlineTokens(clean);
      blocks.unshift({
        type: 'heading',
        level: 1,
        tokens,
        plainText: tokensToPlainText(tokens),
      });
    }
  }

  return blocks;
}

export function renderInlineTokensHtml(tokens: InlineToken[]): string {
  return tokens
    .map((tok) => {
      switch (tok.type) {
        case 'boldItalic':
          return `<strong><em>${escapeHtml(tok.text)}</em></strong>`;
        case 'bold':
          return `<strong>${escapeHtml(tok.text)}</strong>`;
        case 'italic':
          return `<em>${escapeHtml(tok.text)}</em>`;
        case 'code':
          return `<code>${escapeHtml(tok.text)}</code>`;
        case 'link':
          return `<a href="${escapeHtml(tok.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(tok.text)}</a>`;
        default:
          return escapeHtml(tok.text);
      }
    })
    .join('');
}

/**
 * Converts Markdown into clean semantic HTML.
 * - `mode: 'document'` (default): preserves full H1–H6, lists, tables, blockquotes for Word / Google Docs / preview.
 * - `mode: 'wordpress'`: omits duplicate H1 (since WP post title is H1) while preserving H2–H6, lists, tables, blockquotes.
 */
export function markdownToRichHtml(
  md: string,
  options?: { mode?: 'document' | 'wordpress'; fallbackH1?: string; inlineStyles?: boolean }
): string {
  const mode = options?.mode ?? 'document';
  const styled = Boolean(options?.inlineStyles);
  const blocks = parseMarkdownBlocks(md, {
    fallbackH1: mode === 'document' ? options?.fallbackH1 : undefined,
  });

  const parts: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        if (mode === 'wordpress' && block.level === 1) break;
        const tag = `h${block.level}`;
        const styleAttr = styled
          ? block.level === 1
            ? ' style="font-size:20pt;font-weight:700;color:#0f172a;margin:16pt 0 8pt;line-height:1.3;"'
            : block.level === 2
              ? ' style="font-size:15pt;font-weight:700;color:#1e3a8a;margin:14pt 0 6pt;line-height:1.35;"'
              : block.level === 3
                ? ' style="font-size:13pt;font-weight:700;color:#1e293b;margin:11pt 0 5pt;line-height:1.4;"'
                : ' style="font-size:11.5pt;font-weight:700;color:#334155;margin:9pt 0 4pt;line-height:1.4;"'
          : '';
        parts.push(`<${tag}${styleAttr}>${renderInlineTokensHtml(block.tokens)}</${tag}>`);
        break;
      }
      case 'paragraph': {
        const styleAttr = styled ? ' style="font-size:11pt;margin:0 0 8pt;line-height:1.65;color:#0f172a;"' : '';
        parts.push(`<p${styleAttr}>${renderInlineTokensHtml(block.tokens)}</p>`);
        break;
      }
      case 'bulletList': {
        const ulStyle = styled ? ' style="margin:4pt 0 10pt 18pt;padding:0;"' : '';
        const liStyle = styled ? ' style="font-size:11pt;margin:0 0 4pt;line-height:1.6;"' : '';
        const lis = block.items
          .map((item) => `  <li${liStyle}>${renderInlineTokensHtml(item.tokens)}</li>`)
          .join('\n');
        parts.push(`<ul${ulStyle}>\n${lis}\n</ul>`);
        break;
      }
      case 'orderedList': {
        const olStyle = styled ? ' style="margin:4pt 0 10pt 18pt;padding:0;"' : '';
        const liStyle = styled ? ' style="font-size:11pt;margin:0 0 4pt;line-height:1.6;"' : '';
        const lis = block.items
          .map((item) => `  <li${liStyle}>${renderInlineTokensHtml(item.tokens)}</li>`)
          .join('\n');
        parts.push(`<ol${olStyle}>\n${lis}\n</ol>`);
        break;
      }
      case 'table': {
        const tblStyle = styled
          ? ' style="border-collapse:collapse;width:100%;margin:10pt 0;font-size:10.5pt;"'
          : '';
        const thStyle = styled
          ? ' style="border:1px solid #cbd5e1;background:#f1f5f9;padding:6pt 8pt;text-align:left;font-weight:700;"'
          : '';
        const tdStyle = styled ? ' style="border:1px solid #cbd5e1;padding:6pt 8pt;vertical-align:top;"' : '';
        const headHtml = block.headers
          .map((cell) => `<th${thStyle}>${renderInlineTokensHtml(cell)}</th>`)
          .join('');
        const bodyHtml = block.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td${tdStyle}>${renderInlineTokensHtml(cell)}</td>`).join('')}</tr>`
          )
          .join('\n');
        parts.push(`<table${tblStyle}><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`);
        break;
      }
      case 'blockquote': {
        const bqStyle = styled
          ? ' style="border-left:3pt solid #6366f1;background:#f8fafc;padding:8pt 12pt;margin:10pt 0;color:#334155;"'
          : '';
        const inner = block.paragraphs.map((p) => `<p>${renderInlineTokensHtml(p)}</p>`).join('');
        parts.push(`<blockquote${bqStyle}>${inner}</blockquote>`);
        break;
      }
      case 'hr': {
        parts.push('<hr />');
        break;
      }
    }
  }

  return parts.join('\n');
}

/**
 * Generates a clean full HTML fragment optimized for Microsoft Word & Google Docs clipboard paste.
 * Word and Google Docs map semantic `<h1>`..`<h4>` tags directly to native Heading 1..Heading 4 styles.
 */
export function markdownToClipboardHtmlDocument(md: string, options?: { fallbackH1?: string }): string {
  const body = markdownToRichHtml(md, {
    mode: 'document',
    fallbackH1: options?.fallbackH1,
    inlineStyles: true,
  });
  return `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body style="font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#0f172a;">${body}</body></html>`;
}

/**
 * Produces clean plain text (without raw `#` / `**`) for plain-text clipboard fallback.
 */
export function markdownToCleanPlainText(md: string, options?: { fallbackH1?: string }): string {
  const blocks = parseMarkdownBlocks(md, options);
  const lines: string[] = [];
  for (const b of blocks) {
    if (b.type === 'heading' || b.type === 'paragraph') {
      lines.push(b.plainText);
    } else if (b.type === 'bulletList') {
      lines.push(b.items.map((it) => `${'  '.repeat(it.level)}• ${it.plainText}`).join('\n'));
    } else if (b.type === 'orderedList') {
      lines.push(b.items.map((it, idx) => `${'  '.repeat(it.level)}${idx + 1}. ${it.plainText}`).join('\n'));
    } else if (b.type === 'table') {
      const h = b.headers.map(tokensToPlainText).join('\t');
      const r = b.rows.map((row) => row.map(tokensToPlainText).join('\t'));
      lines.push([h, ...r].join('\n'));
    } else if (b.type === 'blockquote') {
      lines.push(b.paragraphs.map(tokensToPlainText).join('\n'));
    }
  }
  return lines.join('\n\n').trim();
}

/**
 * Copies article content to the clipboard with both Rich HTML (keeping H1–H6, bold, italic, lists, links, tables)
 * and plain text fallback so pasting into Microsoft Word or Google Docs preserves exact heading hierarchy.
 */
export async function copyArticleRichFormat(
  md: string,
  options?: { fallbackH1?: string; plainAsMarkdown?: boolean }
): Promise<{ rich: boolean }> {
  const htmlDoc = markdownToClipboardHtmlDocument(md, { fallbackH1: options?.fallbackH1 });
  const plainText = options?.plainAsMarkdown
    ? md
    : markdownToCleanPlainText(md, { fallbackH1: options?.fallbackH1 });

  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([htmlDoc], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        }),
      ]);
      return { rich: true };
    }
  } catch {
    // Fallback to plain text below
  }

  await navigator.clipboard.writeText(plainText);
  return { rich: false };
}

export interface StructureSummary {
  h1: number;
  h2: number;
  h3: number;
  h4Plus: number;
  totalHeadings: number;
  lists: number;
  tables: number;
  blockquotes: number;
}

export interface RichPasteResult {
  text: string;
  preservedRich: boolean;
  summary: StructureSummary;
  hasInlineStyles: boolean;
}

export function summarizeMarkdownStructure(md: string): StructureSummary {
  const blocks = parseMarkdownBlocks(md);
  let h1 = 0;
  let h2 = 0;
  let h3 = 0;
  let h4Plus = 0;
  let lists = 0;
  let tables = 0;
  let blockquotes = 0;

  for (const b of blocks) {
    if (b.type === 'heading') {
      if (b.level === 1) h1++;
      else if (b.level === 2) h2++;
      else if (b.level === 3) h3++;
      else h4Plus++;
    } else if (b.type === 'bulletList' || b.type === 'orderedList') {
      lists++;
    } else if (b.type === 'table') {
      tables++;
    } else if (b.type === 'blockquote') {
      blockquotes++;
    }
  }

  return {
    h1,
    h2,
    h3,
    h4Plus,
    totalHeadings: h1 + h2 + h3 + h4Plus,
    lists,
    tables,
    blockquotes,
  };
}

const ZERO_WIDTH_PASTE_RE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u180e]/g;

export function sanitizePastedPlainText(raw: string): string {
  return raw
    .replace(ZERO_WIDTH_PASTE_RE, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n?/g, '\n');
}

function unwrapSafeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.hostname === 'www.google.com' || parsed.hostname === 'google.com') &&
      parsed.pathname === '/url'
    ) {
      const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
      if (target && isSafeUrl(target)) return target.trim();
    }
  } catch {
    // fall through to direct validation
  }
  return isSafeUrl(trimmed) ? trimmed : null;
}

function parseCssFontSizePt(rawSize: string | undefined | null): number | null {
  if (!rawSize) return null;
  const s = rawSize.trim().toLowerCase().replace(/\s*!important\s*$/, '');
  if (!s) return null;
  const m = s.match(/^([0-9]+(?:\.[0-9]+)?)\s*(pt|px|em|rem|%)$/);
  if (m) {
    const val = parseFloat(m[1]);
    if (!Number.isFinite(val) || val <= 0) return null;
    switch (m[2]) {
      case 'pt':
        return val;
      case 'px':
        return val * 0.75;
      case 'em':
      case 'rem':
        return val * 12;
      case '%':
        return (val / 100) * 11;
    }
  }
  if (s === 'xx-large' || s === 'xxx-large') return 24;
  if (s === 'x-large') return 18;
  if (s === 'large') return 14;
  return null;
}

function parseInlineCssMap(styleAttr: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!styleAttr) return map;
  for (const part of styleAttr.split(';')) {
    const colon = part.indexOf(':');
    if (colon <= 0) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    const val = part.slice(colon + 1).trim();
    if (key && val) map.set(key, val);
  }
  return map;
}

function parseBoldOverride(tag: string, css: Map<string, string>): boolean | null {
  const fw = css.get('font-weight')?.toLowerCase().replace(/\s*!important\s*$/, '');
  if (fw) {
    if (fw === 'normal' || fw === 'lighter') return false;
    if (fw === 'bold' || fw === 'bolder') return true;
    const num = parseInt(fw, 10);
    if (Number.isFinite(num)) return num >= 600;
  }
  if (tag === 'strong' || tag === 'b') return true;
  return null;
}

function parseItalicOverride(tag: string, css: Map<string, string>): boolean | null {
  const fs = css.get('font-style')?.toLowerCase().replace(/\s*!important\s*$/, '');
  if (fs) {
    if (fs === 'normal') return false;
    if (fs === 'italic' || fs === 'oblique') return true;
  }
  if (tag === 'em' || tag === 'i') return true;
  return null;
}

function detectExplicitHeadingLevel(el: Element): 1 | 2 | 3 | 4 | 5 | 6 | null {
  const tag = el.tagName.toLowerCase();
  if (/^h([1-6])$/.test(tag)) {
    return parseInt(tag[1], 10) as 1 | 2 | 3 | 4 | 5 | 6;
  }

  const role = el.getAttribute('role')?.trim().toLowerCase();
  if (role === 'heading') {
    const ariaLevel = parseInt(el.getAttribute('aria-level') || '2', 10);
    const clamped = Math.max(1, Math.min(6, Number.isFinite(ariaLevel) ? ariaLevel : 2));
    return clamped as 1 | 2 | 3 | 4 | 5 | 6;
  }

  const cls = el.getAttribute('class') || '';
  if (/\b(?:MsoTitle|doc-title)\b/i.test(cls) || (tag === 'p' && /\btitle\b/i.test(cls))) {
    return 1;
  }
  if (/\b(?:MsoSubtitle|doc-subtitle)\b/i.test(cls) || (tag === 'p' && /\bsubtitle\b/i.test(cls))) {
    return 2;
  }
  const clsHeading = cls.match(/\b(?:MsoHeading|Heading|heading-|Title)([1-6])\b/i);
  if (clsHeading) {
    return parseInt(clsHeading[1], 10) as 1 | 2 | 3 | 4 | 5 | 6;
  }

  const css = parseInlineCssMap(el.getAttribute('style'));
  const outline = css.get('mso-outline-level');
  if (outline) {
    const n = parseInt(outline, 10);
    if (n >= 1 && n <= 6) return n as 1 | 2 | 3 | 4 | 5 | 6;
  }
  const styleName = css.get('mso-style-name')?.replace(/^["']|["']$/g, '') || '';
  if (styleName) {
    const m = styleName.match(/^(?:Heading|Tiêu đề|Header)\s*([1-6])$/i);
    if (m) return parseInt(m[1], 10) as 1 | 2 | 3 | 4 | 5 | 6;
    if (/^Title$/i.test(styleName)) return 1;
    if (/^Subtitle$/i.test(styleName)) return 2;
  }

  return null;
}

interface TextRunStyle {
  text: string;
  bold: boolean;
  italic: boolean;
  code: boolean;
  href: string | null;
  fontSizePt: number | null;
}

const SKIP_HTML_TAGS = new Set([
  'style',
  'script',
  'meta',
  'link',
  'title',
  'xml',
  'noscript',
  'template',
  'iframe',
  'svg',
  'object',
  'head',
]);

const BLOCK_HTML_TAGS = new Set([
  'p',
  'div',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'aside',
  'nav',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'table',
  'blockquote',
  'pre',
  'hr',
  'figure',
  'figcaption',
]);

function collectInlineRuns(
  node: Node,
  state: { bold: boolean; italic: boolean; code: boolean; href: string | null; fontSizePt: number | null },
  out: TextRunStyle[]
) {
  if (node.nodeType === 3 /* TEXT_NODE */) {
    const raw = sanitizePastedPlainText(node.textContent || '');
    if (!raw) return;
    const normalized = raw.replace(/[ \t\n]+/g, ' ');
    out.push({
      text: normalized,
      bold: state.bold,
      italic: state.italic,
      code: state.code,
      href: state.href,
      fontSizePt: state.fontSizePt,
    });
    return;
  }
  if (node.nodeType !== 1 /* ELEMENT_NODE */) return;
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (SKIP_HTML_TAGS.has(tag)) return;
  if (tag === 'br') {
    out.push({
      text: '\n',
      bold: false,
      italic: false,
      code: false,
      href: null,
      fontSizePt: state.fontSizePt,
    });
    return;
  }

  const css = parseInlineCssMap(el.getAttribute('style'));
  const boldOverride = parseBoldOverride(tag, css);
  const italicOverride = parseItalicOverride(tag, css);
  const sizeOverride = parseCssFontSizePt(css.get('font-size'));
  const nextHref =
    tag === 'a' ? unwrapSafeUrl(el.getAttribute('href') || '') ?? state.href : state.href;

  const nextState = {
    bold: boldOverride !== null ? boldOverride : state.bold,
    italic: italicOverride !== null ? italicOverride : state.italic,
    code: state.code || tag === 'code' || tag === 'kbd',
    href: nextHref,
    fontSizePt: sizeOverride ?? state.fontSizePt,
  };

  for (const child of Array.from(el.childNodes)) {
    collectInlineRuns(child, nextState, out);
  }
}

function renderRunsToMarkdown(runs: TextRunStyle[], options?: { stripWrappingEmphasis?: boolean }): string {
  // Merge adjacent runs with identical formatting so split Word/Google Docs spans stay intact.
  const merged: TextRunStyle[] = [];
  for (const r of runs) {
    if (!r.text) continue;
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.text !== '\n' &&
      r.text !== '\n' &&
      prev.bold === r.bold &&
      prev.italic === r.italic &&
      prev.code === r.code &&
      prev.href === r.href
    ) {
      prev.text += r.text;
    } else {
      merged.push({ ...r });
    }
  }

  const formatSegment = (run: TextRunStyle): string => {
    if (run.text === '\n') return '\n';
    const lead = run.text.match(/^\s*/)?.[0] || '';
    const trail = run.text.match(/\s*$/)?.[0] || '';
    const core = run.text.trim();
    if (!core) return run.text;

    let inner = core;
    if (run.code) {
      inner = `\`${core.replace(/`/g, "'")}\``;
    } else if (!options?.stripWrappingEmphasis) {
      if (run.bold && run.italic) inner = `***${core}***`;
      else if (run.bold) inner = `**${core}**`;
      else if (run.italic) inner = `*${core}*`;
    }

    if (run.href) {
      inner = `[${inner}](${run.href})`;
    }
    return `${lead}${inner}${trail}`;
  };

  return merged
    .map(formatSegment)
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function isWordListParagraph(el: Element): { level: number } | null {
  const cls = el.getAttribute('class') || '';
  const style = el.getAttribute('style') || '';
  if (!/\bMsoListParagraph/i.test(cls) && !/mso-list\s*:/i.test(style)) return null;
  const lvlMatch = style.match(/level(\d+)/i);
  const level = lvlMatch ? Math.max(0, Math.min(2, parseInt(lvlMatch[1], 10) - 1)) : 0;
  return { level };
}

function stripWordListMarker(rawLine: string): { ordered: boolean; num?: string; content: string } {
  const trimmed = rawLine.trim();
  const numMatch = trimmed.match(/^(?:\*\*)?(\d+)[.)](?:\*\*)?\s+(.+)$/);
  if (numMatch) {
    return { ordered: true, num: numMatch[1], content: numMatch[2].trim() };
  }
  const bulletMatch = trimmed.match(
    /^(?:\*\*)?[·•●○▪▫■□◆◇➢➣➤‣⁃\-–—o§\uf0b7\uf0a7\uf0d8\uf0fc\u25cf\u25cb\u25aa](?:\*\*)?\s+(.+)$/
  );
  if (bulletMatch) {
    return { ordered: false, content: bulletMatch[1].trim() };
  }
  return { ordered: false, content: trimmed };
}

interface VisualBlockMetrics {
  el: Element;
  plainText: string;
  minFontPt: number | null;
  maxFontPt: number | null;
  allBold: boolean;
}

function analyzeElementVisualMetrics(
  el: Element,
  inherited: { bold: boolean; italic: boolean; fontSizePt: number | null }
): VisualBlockMetrics {
  const runs: TextRunStyle[] = [];
  collectInlineRuns(
    el,
    { bold: inherited.bold, italic: inherited.italic, code: false, href: null, fontSizePt: inherited.fontSizePt },
    runs
  );
  const nonEmpty = runs.filter((r) => r.text.trim().length > 0);
  const plainText = nonEmpty
    .map((r) => r.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  const sized = nonEmpty.filter((r) => r.fontSizePt !== null);
  const minFontPt = sized.length === nonEmpty.length && sized.length > 0
    ? Math.min(...sized.map((r) => r.fontSizePt!))
    : null;
  const maxFontPt = sized.length > 0 ? Math.max(...sized.map((r) => r.fontSizePt!)) : null;
  const allBold = nonEmpty.length > 0 && nonEmpty.every((r) => r.bold);
  return { el, plainText, minFontPt, maxFontPt, allBold };
}

function looksLikeHeadingCandidateText(text: string): boolean {
  if (text.length < 2 || text.length > 185) return false;
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > 32) return false;
  // Multi-sentence prose is a paragraph, not a heading.
  if (/[.!?…]\s+[\p{L}\d]/u.test(text)) return false;
  // Bullet lines are list items, not headings.
  if (/^[•·▪\-*+]\s+/.test(text)) return false;
  return true;
}

function buildVisualHeadingMap(doc: Document): Map<Element, 1 | 2 | 3 | 4> {
  const map = new Map<Element, 1 | 2 | 3 | 4>();
  const explicitLevels = new Set<number>();
  const candidates: VisualBlockMetrics[] = [];
  const sizeWeights = new Map<number, number>();

  const scan = (
    el: Element,
    inherited: { bold: boolean; italic: boolean; fontSizePt: number | null },
    insideRestricted: boolean
  ) => {
    const tag = el.tagName.toLowerCase();
    if (SKIP_HTML_TAGS.has(tag)) return;
    const css = parseInlineCssMap(el.getAttribute('style'));
    const nextBold = parseBoldOverride(tag, css) ?? inherited.bold;
    const nextItalic = parseItalicOverride(tag, css) ?? inherited.italic;
    const nextSize = parseCssFontSizePt(css.get('font-size')) ?? inherited.fontSizePt;
    const nextState = { bold: nextBold, italic: nextItalic, fontSizePt: nextSize };

    const explicit = detectExplicitHeadingLevel(el);
    if (explicit) {
      explicitLevels.add(explicit);
      return;
    }

    const restricted =
      insideRestricted || tag === 'li' || tag === 'table' || tag === 'blockquote' || tag === 'pre';

    if (tag === 'p' && !restricted && !isWordListParagraph(el)) {
      const m = analyzeElementVisualMetrics(el, nextState);
      if (m.plainText) {
        if (m.minFontPt !== null) {
          const rounded = Math.round(m.minFontPt * 2) / 2;
          sizeWeights.set(rounded, (sizeWeights.get(rounded) || 0) + m.plainText.length);
        }
        candidates.push(m);
      }
      return;
    }

    // Leaf <div> with direct text and no nested block elements (e.g., Notion/Word Online/web copy)
    if (tag === 'div' && !restricted) {
      const hasBlockChild = Array.from(el.children).some((c) => BLOCK_HTML_TAGS.has(c.tagName.toLowerCase()));
      if (!hasBlockChild) {
        const m = analyzeElementVisualMetrics(el, nextState);
        if (m.plainText) {
          if (m.minFontPt !== null) {
            const rounded = Math.round(m.minFontPt * 2) / 2;
            sizeWeights.set(rounded, (sizeWeights.get(rounded) || 0) + m.plainText.length);
          }
          candidates.push(m);
        }
        return;
      }
    }

    for (const child of Array.from(el.children)) {
      scan(child, nextState, restricted);
    }
  };

  for (const child of Array.from(doc.body.children)) {
    scan(child, { bold: false, italic: false, fontSizePt: null }, false);
  }

  if (!candidates.length) return map;

  // Estimate body font size from weighted character counts (prefer sizes <= 13.5pt if prose exists)
  let bodyPt = 11;
  let bestWeight = 0;
  for (const [sz, w] of sizeWeights.entries()) {
    if (sz <= 13.5 && w > bestWeight) {
      bestWeight = w;
      bodyPt = sz;
    }
  }
  if (bestWeight === 0) {
    // Document might only contain large headings (e.g. user copied a heading snippet alone)
    bodyPt = 11;
  }

  const matched: Array<{ el: Element; bucketPt: number; isFirstTop: boolean }> = [];
  candidates.forEach((c, idx) => {
    if (c.minFontPt === null) return;
    if (!looksLikeHeadingCandidateText(c.plainText)) return;
    const isLarger = c.minFontPt >= bodyPt * 1.24;
    const isModeratelyLargerBold = c.allBold && c.minFontPt >= bodyPt * 1.12 && c.minFontPt >= 12.2;
    if (isLarger || isModeratelyLargerBold) {
      matched.push({
        el: c.el,
        bucketPt: Math.round(c.minFontPt * 2) / 2,
        isFirstTop: idx === 0,
      });
    }
  });

  if (!matched.length) return map;

  const distinctSizes = [...new Set(matched.map((m) => m.bucketPt))].sort((a, b) => b - a);
  const hasExplicitH1 = explicitLevels.has(1);
  const baseLevel = hasExplicitH1 ? 2 : 1;

  if (distinctSizes.length === 1 && !hasExplicitH1) {
    const onlyPt = distinctSizes[0];
    const singleBigTitle = matched.length === 1 && (onlyPt >= Math.max(17, bodyPt * 1.55) || matched[0].isFirstTop && onlyPt >= 16);
    const level: 1 | 2 | 3 = singleBigTitle ? 1 : onlyPt >= 14 ? 2 : 3;
    for (const item of matched) map.set(item.el, level);
    return map;
  }

  const sizeToLevel = new Map<number, 1 | 2 | 3 | 4>();
  distinctSizes.forEach((sz, rank) => {
    const lvl = Math.min(4, baseLevel + rank) as 1 | 2 | 3 | 4;
    sizeToLevel.set(sz, lvl);
  });

  for (const item of matched) {
    const lvl = sizeToLevel.get(item.bucketPt);
    if (lvl) map.set(item.el, lvl);
  }
  return map;
}

function preprocessClipboardHtml(rawHtml: string): string {
  return rawHtml
    // Remove hidden Word Office conditional comment blocks (<!--[if gte mso 9]>...<![endif]-->)
    .replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')
    .replace(/<!--StartFragment-->|<!--EndFragment-->/gi, '')
    .replace(/<o:p[^>]*>\s*<\/o:p>/gi, '');
}

/**
 * Converts rich HTML (from Microsoft Word, Google Docs, Notion, WordPress, ChatGPT, web pages, or `.docx` mammoth)
 * into clean Markdown preserving H1–H6, bold, italic, links, nested lists, Word MsoListParagraph lists,
 * blockquotes, and pipe tables, while cleaning NBSP / zero-width chars and Google Docs wrappers.
 */
export function htmlToCleanMarkdown(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim()) return '';
  if (typeof DOMParser === 'undefined') {
    return sanitizePastedPlainText(rawHtml.replace(/<[^>]+>/g, ' ')).trim();
  }

  const cleanedHtml = preprocessClipboardHtml(rawHtml);
  const parser = new DOMParser();
  const doc = parser.parseFromString(cleanedHtml, 'text/html');
  const visualHeadingMap = buildVisualHeadingMap(doc);

  interface EmittedBlock {
    kind: 'heading' | 'paragraph' | 'listItem' | 'listBlock' | 'table' | 'blockquote' | 'hr';
    text: string;
  }

  const blocks: EmittedBlock[] = [];

  const renderElementInline = (
    el: Element,
    inherited: { bold: boolean; italic: boolean; fontSizePt: number | null },
    stripWrappingEmphasis = false
  ): string => {
    const runs: TextRunStyle[] = [];
    collectInlineRuns(
      el,
      { bold: inherited.bold, italic: inherited.italic, code: false, href: null, fontSizePt: inherited.fontSizePt },
      runs
    );
    return renderRunsToMarkdown(runs, { stripWrappingEmphasis });
  };

  const renderListElement = (
    listEl: Element,
    inherited: { bold: boolean; italic: boolean; fontSizePt: number | null },
    depth: number
  ): string[] => {
    const listTag = listEl.tagName.toLowerCase();
    const isOrdered = listTag === 'ol';
    const lines: string[] = [];
    let counter = parseInt(listEl.getAttribute('start') || '1', 10);
    if (!Number.isFinite(counter) || counter < 1) counter = 1;

    for (const child of Array.from(listEl.children)) {
      const cTag = child.tagName.toLowerCase();
      if (cTag === 'ul' || cTag === 'ol') {
        // Google Docs sometimes places nested <ul>/<ol> directly inside <ul>/<ol>
        lines.push(...renderListElement(child, inherited, depth + 1));
        continue;
      }
      if (cTag !== 'li') continue;

      const ariaLevel = parseInt(child.getAttribute('aria-level') || '', 10);
      const effectiveDepth = Number.isFinite(ariaLevel) && ariaLevel >= 1 ? Math.min(3, ariaLevel - 1) : Math.min(3, depth);
      const indent = '  '.repeat(effectiveDepth);

      const nestedLists: Element[] = [];
      const itemRuns: TextRunStyle[] = [];
      for (const liChild of Array.from(child.childNodes)) {
        if (liChild.nodeType === 1) {
          const elChild = liChild as Element;
          const lcTag = elChild.tagName.toLowerCase();
          if (lcTag === 'ul' || lcTag === 'ol') {
            nestedLists.push(elChild);
            continue;
          }
          if (lcTag === 'p' || lcTag === 'div') {
            if (itemRuns.length > 0) {
              itemRuns.push({ text: ' ', bold: false, italic: false, code: false, href: null, fontSizePt: null });
            }
            collectInlineRuns(
              elChild,
              { bold: inherited.bold, italic: inherited.italic, code: false, href: null, fontSizePt: inherited.fontSizePt },
              itemRuns
            );
            continue;
          }
        }
        collectInlineRuns(
          liChild,
          { bold: inherited.bold, italic: inherited.italic, code: false, href: null, fontSizePt: inherited.fontSizePt },
          itemRuns
        );
      }

      const itemText = renderRunsToMarkdown(itemRuns).replace(/\n+/g, ' ').trim();
      if (itemText) {
        lines.push(isOrdered ? `${indent}${counter}. ${itemText}` : `${indent}- ${itemText}`);
        counter++;
      }
      for (const nl of nestedLists) {
        lines.push(...renderListElement(nl, inherited, effectiveDepth + 1));
      }
    }

    return lines;
  };

  const walkNode = (node: Node, inherited: { bold: boolean; italic: boolean; fontSizePt: number | null }) => {
    if (node.nodeType === 3) {
      const txt = sanitizePastedPlainText(node.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) blocks.push({ kind: 'paragraph', text: txt });
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (SKIP_HTML_TAGS.has(tag)) return;

    const css = parseInlineCssMap(el.getAttribute('style'));
    const nextBold = parseBoldOverride(tag, css) ?? inherited.bold;
    const nextItalic = parseItalicOverride(tag, css) ?? inherited.italic;
    const nextSize = parseCssFontSizePt(css.get('font-size')) ?? inherited.fontSizePt;
    const nextState = { bold: nextBold, italic: nextItalic, fontSizePt: nextSize };

    if (tag === 'hr') {
      blocks.push({ kind: 'hr', text: '---' });
      return;
    }

    if (tag === 'br') return;

    // 1. Explicit or visual-size heading (H1–H6)
    const headingLevel = detectExplicitHeadingLevel(el) ?? visualHeadingMap.get(el) ?? null;
    if (headingLevel) {
      const rawTxt = renderElementInline(el, nextState, true).replace(/\s*\n+\s*/g, ' ').trim();
      const cleaned = cleanHeadingRaw(rawTxt);
      if (cleaned) {
        blocks.push({ kind: 'heading', text: `${'#'.repeat(headingLevel)} ${cleaned}` });
      }
      return;
    }

    // 2. Microsoft Word MsoListParagraph
    const wordList = isWordListParagraph(el);
    if (wordList) {
      const rawTxt = renderElementInline(el, nextState).replace(/\s*\n+\s*/g, ' ').trim();
      if (rawTxt) {
        const parsed = stripWordListMarker(rawTxt);
        const indent = '  '.repeat(wordList.level);
        if (parsed.content) {
          blocks.push({
            kind: 'listItem',
            text: parsed.ordered ? `${indent}${parsed.num || '1'}. ${parsed.content}` : `${indent}- ${parsed.content}`,
          });
        }
      }
      return;
    }

    // 3. Standard lists
    if (tag === 'ul' || tag === 'ol') {
      const lines = renderListElement(el, nextState, 0);
      if (lines.length) blocks.push({ kind: 'listBlock', text: lines.join('\n') });
      return;
    }

    // 4. Blockquote
    if (tag === 'blockquote') {
      const innerParas: string[] = [];
      const childEls = Array.from(el.children);
      if (childEls.some((c) => BLOCK_HTML_TAGS.has(c.tagName.toLowerCase()))) {
        for (const c of childEls) {
          const t = renderElementInline(c, nextState).replace(/\s*\n+\s*/g, ' ').trim();
          if (t) innerParas.push(t);
        }
      } else {
        const t = renderElementInline(el, nextState).trim();
        if (t) innerParas.push(...t.split(/\n+/).map((x) => x.trim()).filter(Boolean));
      }
      if (innerParas.length) {
        blocks.push({ kind: 'blockquote', text: innerParas.map((p) => `> ${p}`).join('\n') });
      }
      return;
    }

    // 5. Table
    if (tag === 'table') {
      const trs = Array.from(el.querySelectorAll('tr')).filter((tr) => tr.closest('table') === el);
      const rows = trs
        .map((tr) =>
          Array.from(tr.children)
            .filter((c) => c.tagName.toLowerCase() === 'th' || c.tagName.toLowerCase() === 'td')
            .map((cell) => {
              const paras = Array.from(cell.children).filter((c) => c.tagName.toLowerCase() === 'p');
              const rawCell = paras.length
                ? paras.map((p) => renderElementInline(p, nextState)).filter(Boolean).join(' ')
                : renderElementInline(cell, nextState);
              return rawCell
                .replace(/\s*\n+\s*/g, ' ')
                .replace(/[ \t]+/g, ' ')
                .replace(/\|/g, '/')
                .trim();
            })
        )
        .filter((row) => row.length > 0 && row.some((c) => c.length > 0));

      if (rows.length >= 2) {
        const colCount = Math.max(...rows.map((r) => r.length));
        if (colCount >= 2) {
          const pad = (r: string[]) => {
            const copy = [...r];
            while (copy.length < colCount) copy.push('');
            return copy.slice(0, colCount);
          };
          const header = `| ${pad(rows[0]).join(' | ')} |`;
          const sep = `| ${Array(colCount).fill('---').join(' | ')} |`;
          const body = rows.slice(1).map((r) => `| ${pad(r).join(' | ')} |`);
          blocks.push({ kind: 'table', text: [header, sep, ...body].join('\n') });
          return;
        }
      }
      if (rows.length) {
        blocks.push({ kind: 'paragraph', text: rows.map((r) => r.join(' | ')).join('\n') });
      }
      return;
    }

    // 6. Preformatted block
    if (tag === 'pre') {
      const txt = sanitizePastedPlainText(el.textContent || '').trim();
      if (txt) blocks.push({ kind: 'paragraph', text: txt });
      return;
    }

    // 7. Paragraph
    if (tag === 'p') {
      const txt = renderElementInline(el, nextState);
      if (txt) blocks.push({ kind: 'paragraph', text: txt });
      return;
    }

    // 8. Container elements (div, section, article, Google Docs outer <b style="font-weight:normal">, span wrappers...)
    const hasBlockDescendant =
      Array.from(el.children).some((c) => {
        const ct = c.tagName.toLowerCase();
        return BLOCK_HTML_TAGS.has(ct) || detectExplicitHeadingLevel(c) !== null || visualHeadingMap.has(c);
      }) ||
      Boolean(
        el.querySelector(
          'h1,h2,h3,h4,h5,h6,p,div,ul,ol,table,blockquote,pre,hr,section,article,main,[role="heading"]'
        )
      );

    if (hasBlockDescendant) {
      let inlineBuf: Node[] = [];
      const flushInline = () => {
        if (!inlineBuf.length) return;
        const runs: TextRunStyle[] = [];
        for (const n of inlineBuf) {
          collectInlineRuns(
            n,
            { bold: nextState.bold, italic: nextState.italic, code: false, href: null, fontSizePt: nextState.fontSizePt },
            runs
          );
        }
        const txt = renderRunsToMarkdown(runs);
        if (txt) blocks.push({ kind: 'paragraph', text: txt });
        inlineBuf = [];
      };

      for (const child of Array.from(el.childNodes)) {
        if (
          child.nodeType === 1 &&
          (BLOCK_HTML_TAGS.has((child as Element).tagName.toLowerCase()) ||
            detectExplicitHeadingLevel(child as Element) !== null ||
            visualHeadingMap.has(child as Element))
        ) {
          flushInline();
          walkNode(child, nextState);
        } else {
          inlineBuf.push(child);
        }
      }
      flushInline();
      return;
    }

    // Leaf container (e.g. a <div> or <span> with inline content only)
    const txt = renderElementInline(el, nextState);
    if (txt) blocks.push({ kind: 'paragraph', text: txt });
  };

  for (const child of Array.from(doc.body.childNodes)) {
    walkNode(child, { bold: false, italic: false, fontSizePt: null });
  }

  // Join emitted blocks: keep consecutive Word list items tight (\n), separate distinct blocks with \n\n.
  const out: string[] = [];
  for (let idx = 0; idx < blocks.length; idx++) {
    const cur = blocks[idx];
    const prev = idx > 0 ? blocks[idx - 1] : null;
    if (prev && prev.kind === 'listItem' && cur.kind === 'listItem') {
      out[out.length - 1] = `${out[out.length - 1]}\n${cur.text}`;
    } else {
      out.push(cur.text);
    }
  }

  return out
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const EXPLICIT_HTML_HEADING_HINT_RE = /<h[1-6]\b|role=["']heading["']|MsoHeading|MsoTitle|MsoSubtitle|mso-outline-level/i;

/**
 * Given clipboard `text/html` and `text/plain`, decides whether rich formatting exists and converts it cleanly
 * to Markdown without corrupting raw Markdown copied from code editors or plain textareas.
 */
export function extractMarkdownFromHtmlAndPlain(html: string, plain: string): RichPasteResult {
  const cleanPlain = sanitizePastedPlainText(plain || '');
  const trimmedHtml = (html || '').trim();

  if (!trimmedHtml) {
    return {
      text: cleanPlain,
      preservedRich: false,
      summary: summarizeMarkdownStructure(cleanPlain),
      hasInlineStyles: false,
    };
  }

  // If plain text already contains Markdown headings and HTML has no semantic headings (e.g. copied from VS Code),
  // preserve the user's raw Markdown as-is.
  const plainHasMdHeadings = /^\s*#{1,6}\s+\S/m.test(cleanPlain);
  if (plainHasMdHeadings && !EXPLICIT_HTML_HEADING_HINT_RE.test(trimmedHtml)) {
    return {
      text: cleanPlain,
      preservedRich: false,
      summary: summarizeMarkdownStructure(cleanPlain),
      hasInlineStyles: false,
    };
  }

  const converted = htmlToCleanMarkdown(trimmedHtml);
  if (!converted) {
    return {
      text: cleanPlain,
      preservedRich: false,
      summary: summarizeMarkdownStructure(cleanPlain),
      hasInlineStyles: false,
    };
  }

  const convSummary = summarizeMarkdownStructure(converted);
  const plainSummary = summarizeMarkdownStructure(cleanPlain);
  const convHasInline = /\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\//.test(converted);
  const plainHasInline = /\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\//.test(cleanPlain);

  const gainedStructure =
    convSummary.totalHeadings > plainSummary.totalHeadings ||
    convSummary.tables > plainSummary.tables ||
    convSummary.lists > plainSummary.lists ||
    convSummary.blockquotes > plainSummary.blockquotes ||
    (convHasInline && !plainHasInline);

  if (gainedStructure) {
    return {
      text: converted,
      preservedRich: true,
      summary: convSummary,
      hasInlineStyles: convHasInline,
    };
  }

  // No rich formatting gained over plain text: prefer cleanPlain to preserve exact user spacing/linebreaks.
  const fallback = cleanPlain || converted;
  return {
    text: fallback,
    preservedRich: false,
    summary: summarizeMarkdownStructure(fallback),
    hasInlineStyles: plainHasInline,
  };
}

/**
 * Formats a concise Vietnamese status toast describing preserved formatting after a rich Word/Docs paste.
 */
export function formatRichPasteNotice(result: RichPasteResult): string | null {
  if (!result.preservedRich) return null;
  const parts: string[] = [];
  if (result.summary.h1 > 0) parts.push(`${result.summary.h1} H1`);
  if (result.summary.h2 > 0) parts.push(`${result.summary.h2} H2`);
  if (result.summary.h3 > 0) parts.push(`${result.summary.h3} H3`);
  if (result.summary.h4Plus > 0) parts.push(`${result.summary.h4Plus} H4+`);
  if (result.summary.tables > 0) parts.push(`${result.summary.tables} bảng`);
  if (result.summary.lists > 0 && parts.length < 3) parts.push('danh sách');
  if (!parts.length && result.hasInlineStyles) parts.push('in đậm/nghiêng/liên kết');
  return parts.length
    ? `Đã giữ nguyên định dạng khi dán (${parts.join(' · ')})!`
    : 'Đã giữ nguyên định dạng văn bản khi dán!';
}

/**
 * Intercepts a React/DOM paste event on any `<textarea>` to preserve H1–H6, bold, italic, lists, links, and tables
 * copied from Microsoft Word, Google Docs, Notion, WordPress, or webpages.
 * Returns `true` when paste was handled cleanly (preventDefault called).
 */
export function applyRichPasteToTextarea(
  e: {
    clipboardData: DataTransfer | null;
    currentTarget: HTMLTextAreaElement;
    preventDefault: () => void;
  },
  currentValue: string,
  onChange: (next: string) => void,
  options?: { maxLength?: number; onRichPaste?: (result: RichPasteResult) => void }
): boolean {
  const dt = e.clipboardData;
  if (!dt) return false;
  const html = dt.getData('text/html') || '';
  const plain = dt.getData('text/plain') || '';
  if (!html && !plain) return false;

  const result = extractMarkdownFromHtmlAndPlain(html, plain);
  const needsSanitize = !result.preservedRich && plain !== result.text;
  if (!result.preservedRich && !needsSanitize) {
    return false;
  }

  e.preventDefault();
  const el = e.currentTarget;
  const start = el.selectionStart ?? currentValue.length;
  const end = el.selectionEnd ?? currentValue.length;
  let next = currentValue.slice(0, start) + result.text + currentValue.slice(end);
  let caretPos = start + result.text.length;

  if (options?.maxLength && next.length > options.maxLength) {
    next = next.slice(0, options.maxLength);
    caretPos = Math.min(caretPos, next.length);
  }

  onChange(next);
  if (result.preservedRich) {
    options?.onRichPaste?.(result);
  }
  window.requestAnimationFrame(() => {
    try {
      el.focus();
      el.setSelectionRange(caretPos, caretPos);
    } catch {
      // ignore if unmounted
    }
  });
  return true;
}

/**
 * Reads clipboard via async Clipboard API preserving `text/html` (H1–H6, bold, lists, tables) when available,
 * with automatic fallback to `navigator.clipboard.readText()`.
 */
export async function readRichClipboard(): Promise<RichPasteResult | null> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return null;

  if (typeof navigator.clipboard.read === 'function') {
    try {
      const items = await navigator.clipboard.read();
      let html = '';
      let plain = '';
      for (const item of items) {
        if (!html && item.types.includes('text/html')) {
          html = await (await item.getType('text/html')).text();
        }
        if (!plain && item.types.includes('text/plain')) {
          plain = await (await item.getType('text/plain')).text();
        }
      }
      if (html || plain) {
        return extractMarkdownFromHtmlAndPlain(html, plain);
      }
    } catch {
      // Fall back to readText() when clipboard.read() is blocked or unavailable
    }
  }

  const plain = await navigator.clipboard.readText();
  if (!plain) return null;
  return extractMarkdownFromHtmlAndPlain('', plain);
}
