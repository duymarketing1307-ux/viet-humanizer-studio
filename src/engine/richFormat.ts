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

function matchHeadingLine(trimmed: string): { level: 1 | 2 | 3 | 4 | 5 | 6; content: string } | null {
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
