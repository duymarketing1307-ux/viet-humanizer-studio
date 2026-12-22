import { enforceServerQuota, jsonResponse, type SaasEnv } from '../_lib/saas';
import { siteUrl } from '../../src/editorial/model';

async function readPage(url: string, sitemap: boolean) {
  const response = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(7500),
    headers: { Accept: sitemap ? 'application/xml,text/xml' : 'text/html,application/xhtml+xml' },
  });
  const type = response.headers.get('content-type') || '';
  if (
    !response.ok ||
    !response.body ||
    !(sitemap ? /xml|text\/plain/i : /text\/html|application\/xhtml/i).test(type)
  ) {
    await response.body?.cancel();
    throw new Error(
      'Không đọc được định dạng yêu cầu (HTTP ' + response.status + '). Hãy dùng URL đích sau chuyển hướng.',
    );
  }
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let text = '',
    bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (sitemap && bytes > 2_000_000)
        throw new Error('Sitemap lớn hơn 2 MB. Hãy dùng sitemap con hoặc dán danh sách URL.');
      text += decoder.decode(value, { stream: true });
      if (!sitemap && (bytes > 100000 || /<\/head>/i.test(text))) break;
    }
  } finally {
    await reader.cancel();
  }
  return text + decoder.decode();
}

export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin)
  )
    return jsonResponse({ error: 'Yêu cầu không hợp lệ.' }, 403);
  const gate = await enforceServerQuota({ request, env, kind: 'fetch_url', consume: false });
  if (!gate.ok) return gate.response;
  if (!gate.user) return jsonResponse({ error: 'Cần tài khoản để truy cập website.' }, 401);
  const args = (await request.json().catch(() => null)) as {
    site?: string;
    url?: string;
    mode?: string;
  } | null;
  const site = siteUrl(String(args?.site || '')),
    raw = String(args?.url || '');
  const url = siteUrl(raw, site);
  if (!site || !url || url.length > 2048 || !['sitemap', 'verify'].includes(args?.mode || ''))
    return jsonResponse({ error: 'Chỉ hỗ trợ URL HTTPS công khai cùng website.' }, 400);
  try {
    if (args?.mode === 'sitemap') {
      const xml = await readPage(url, true);
      if (!/<(?:urlset|sitemapindex)\b/i.test(xml)) throw new Error('Không nhận diện được sitemap XML.');
      const urls = new Set<string>();
      for (const m of xml.matchAll(/<loc\b[^>]*>([^<]{1,2048})<\/loc>/gi)) {
        const candidate = siteUrl(m[1].trim().replaceAll('&amp;', '&'), site);
        if (candidate) urls.add(candidate);
        if (urls.size > 500) break;
      }
      if (!urls.size) throw new Error('Không có URL hợp lệ cùng tên miền.');
      return jsonResponse({
        urls: [...urls].slice(0, 500),
        index: /<sitemapindex\b/i.test(xml),
        truncated: urls.size > 500,
      });
    }
    const html = await readPage(url, false);
    const title =
      html
        .match(/<title\b[^>]*>([^<]{1,1000})<\/title>/i)?.[1]
        .replace(/\s+/g, ' ')
        .replaceAll('&amp;', '&')
        .trim() || '';
    return jsonResponse({ url, title: title.slice(0, 240) });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : 'Không đọc được URL.' }, 422);
  }
};
