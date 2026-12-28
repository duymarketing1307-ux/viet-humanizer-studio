import { normTokens } from '../../src/engine/plagiarism';
import { enforceServerQuota, type SaasEnv } from '../_lib/saas';

const MAX_FETCH_CHARS = 34000;

/**
 * Safe HTML-to-Article Extractor for "Check plagiarism via URL" & full-page plagiarism verification.
 * Strictly blocks private/loopback/link-local hosts (SSRF protection).
 */

export function isSafePublicUrl(rawUrl: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.')) return null;
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^0\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.includes(':')
  ) {
    return null;
  }
  return parsed;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;/gi, '-')
    .replace(/&mdash;/gi, '-')
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : ' ';
    });
}

/**
 * Attribute values can hold ">" and even whole tags (Wikipedia does this), which breaks tag patterns.
 * Reads the page once and replaces "<" and ">" inside quoted values with spaces.
 */
function blankAnglesInAttributes(html: string): string {
  const quoted = /=\s*(["'])|>/g;
  let out = '';
  let done = 0;
  let open = html.search(/<[a-z]/i);
  while (open !== -1) {
    quoted.lastIndex = open;
    let hit = quoted.exec(html);
    while (hit && hit[1]) {
      const start = quoted.lastIndex;
      const end = html.indexOf(hit[1], start);
      if (end === -1) return out + html.slice(done);
      out += html.slice(done, start) + html.slice(start, end).replace(/[<>]/g, ' ');
      done = end;
      quoted.lastIndex = end + 1;
      hit = quoted.exec(html);
    }
    if (!hit) break;
    const next = /<[a-z]/gi;
    next.lastIndex = hit.index;
    open = next.exec(html)?.index ?? -1;
  }
  return out + html.slice(done);
}

export function extractArticleFromHtml(
  html: string,
  skipBoilerplate = true
): { title: string; text: string; truncated: boolean } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : '';

  html = blankAnglesInAttributes(html);
  let chunk = html;

  // Prefer <article> or <main> when skipping header/menu/footer boilerplate
  if (skipBoilerplate) {
    const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    if (articleMatch && articleMatch[1].length > 350) {
      chunk = articleMatch[1];
    } else if (mainMatch && mainMatch[1].length > 350) {
      chunk = mainMatch[1];
    } else {
      const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
      if (bodyMatch) chunk = bodyMatch[1];
    }
  } else {
    const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch) chunk = bodyMatch[1];
  }

  // Always strip scripts, styles, SVGs, iframes, comments
  chunk = chunk
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|canvas|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

  if (skipBoilerplate) {
    chunk = chunk
      .replace(/<(header|nav|footer|aside|form|button|select)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<(?:table|div)\b[^>]*class=["'][^"']*(?:ambox|infobox|navbox|hatnote|mw-editsection|toc)[^"']*["'][^>]*>[\s\S]*?<\/(?:table|div)>/gi, ' ')
      .replace(
        /<div\b[^>]*(?:class|id)=["'][^"']*(?:navbar|header|footer|sidebar|breadcrumb|menu|comment|related|share|cookie|popup|modal)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi,
        ' '
      );
  }

  // Preserve readable paragraph breaks around block elements
  chunk = chunk
    .replace(/<(?:br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|section|h[1-6]|li|tr|blockquote)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ');

  const decoded = decodeHtmlEntities(chunk)
    // Footnote marks such as [12] are not facts of the article.
    .replace(/\s*\[\s*\d{1,3}\s*\]/g, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => {
      if (!line) return false;
      if (skipBoilerplate && line.length < 22 && !/[.!?]$/.test(line)) return false;
      return true;
    })
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const truncated = decoded.length > MAX_FETCH_CHARS;
  return { title, text: decoded.slice(0, MAX_FETCH_CHARS), truncated };
}

export async function fetchCleanPage(
  rawUrl: string,
  skipBoilerplate = true,
  timeoutMs = 7000
): Promise<{ ok: boolean; finalUrl: string; title: string; text: string; truncated?: boolean; error?: string }> {
  const safe = isSafePublicUrl(rawUrl);
  if (!safe) {
    return { ok: false, finalUrl: rawUrl, title: '', text: '', error: 'URL không hợp lệ hoặc không thuộc mạng công khai.' };
  }

  try {
    const res = await fetch(safe.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; VietHumanizerBot/6.0; +https://viethumanizer.io.vn)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.7',
      },
    });

    const finalUrl = res.url || safe.toString();
    if (!isSafePublicUrl(finalUrl)) {
      return { ok: false, finalUrl, title: '', text: '', error: 'URL chuyển hướng không thuộc mạng công khai.' };
    }

    if (!res.ok) {
      return { ok: false, finalUrl, title: '', text: '', error: `Trang trả về HTTP ${res.status}` };
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const isAllowedMime =
      contentType.includes('text/html') ||
      contentType.includes('application/xhtml+xml') ||
      contentType.includes('text/plain');
    if (!isAllowedMime) {
      return {
        ok: false,
        finalUrl,
        title: '',
        text: '',
        error: `Không hỗ trợ định dạng nội dung (${contentType || 'binary'})`,
      };
    }

    const rawBody = (await res.text()).slice(0, 650000);
    if (contentType.includes('text/plain')) {
      const trimmed = rawBody.trim();
      return {
        ok: true,
        finalUrl,
        title: safe.hostname,
        text: trimmed.slice(0, MAX_FETCH_CHARS),
        truncated: trimmed.length > MAX_FETCH_CHARS,
      };
    }

    const { title, text, truncated } = extractArticleFromHtml(rawBody, skipBoilerplate);
    if (text.length < 40) {
      return {
        ok: false,
        finalUrl,
        title,
        text,
        error: 'Trang web dùng render JavaScript động hoặc chặn bot nên không trích xuất đủ văn bản.',
      };
    }
    return { ok: true, finalUrl, title: title || safe.hostname, text, truncated };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Không thể tải URL';
    return { ok: false, finalUrl: safe.toString(), title: '', text: '', error: msg };
  }
}

export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  const gate = await enforceServerQuota({
    request,
    env,
    kind: 'fetch_url',
    consume: false,
    usingByok: false,
  });
  if (!gate.ok) {
    return gate.response;
  }

  let body: { url?: string; skipBoilerplate?: boolean };
  try {
    body = (await request.json()) as { url?: string; skipBoilerplate?: boolean };
  } catch {
    return new Response(JSON.stringify({ error: 'Payload JSON không hợp lệ.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const rawUrl = (body.url || '').trim();
  if (!rawUrl) {
    return new Response(JSON.stringify({ error: 'Vui lòng nhập đường dẫn URL cần lấy bài.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const result = await fetchCleanPage(rawUrl, body.skipBoilerplate !== false, 9000);
  if (!result.ok) {
    return new Response(JSON.stringify({ error: result.error || 'Không thể tải nội dung URL.' }), {
      status: 422,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const words = normTokens(result.text);
  let domain = '';
  try {
    domain = new URL(result.finalUrl).hostname.replace(/^www\./i, '');
  } catch {
    domain = rawUrl;
  }

  return new Response(
    JSON.stringify({
      url: rawUrl,
      finalUrl: result.finalUrl,
      domain,
      title: result.title,
      text: result.text,
      wordCount: words.length,
      truncated: Boolean(result.truncated),
    }),
    { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
  );
};
