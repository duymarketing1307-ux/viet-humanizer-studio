import { recordAiUsage, type GeminiUsage } from '../_lib/aiCost';
import { analyzeText } from '../../src/engine/analyzer';
import { extractDomain, normTokens } from '../../src/engine/plagiarism';
import { enforceServerQuota, refundUsage, type SaasEnv } from '../_lib/saas';
import { extractArticleFromHtml, isSafePublicUrl } from './fetch-url';

interface Env extends SaasEnv {
  GEMINI_RELAY?: Fetcher;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  SERPER_API_KEY?: string;
  Serper?: string;
  SERPER?: string;
}

interface SerpOutlineRequest {
  keyword: string;
  competitorUrls?: string[];
  existingUrl?: string;
  targetIntent?: string;
  model?: string;
}

const ENTITY_STOP = new Set([
  'và', 'của', 'là', 'có', 'các', 'trong', 'cho', 'với', 'được', 'tại', 'từ', 'này', 'đó', 'những',
  'một', 'như', 'khi', 'để', 'về', 'ở', 'đến', 'hay', 'hoặc', 'nhưng', 'mà', 'thì', 'lại', 'cũng',
  'đã', 'đang', 'sẽ', 'không', 'rất', 'nhiều', 'hơn', 'nên', 'vì', 'do', 'nếu', 'theo', 'qua', 'vào',
  'trên', 'dưới', 'giữa', 'sau', 'trước', 'còn', 'vẫn', 'chỉ', 'rồi', 'bởi', 'đây', 'nào', 'tới',
  'bạn', 'người', 'việc', 'cách', 'gì', 'sao', 'nhất', 'mới', 'năm', 'ngày', 'tháng', 'hiện', 'nay',
  'chi', 'tiết', 'cập', 'nhật', 'thông', 'tin', 'tổng', 'quan', 'đánh', 'giá', 'review', 'bài', 'viết',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'your', 'about', 'what', 'how',
]);

function extractTopCompetitorEntities(
  competitors: CompetitorStructure[],
  keyword: string,
  relatedSearches: string[]
): Array<{ term: string; freq: number }> {
  const counts = new Map<string, number>();
  const kwLower = keyword.toLowerCase();

  const addTerm = (raw: string, weight = 1) => {
    const t = raw.trim().replace(/\s+/g, ' ');
    if (t.length < 4 || t.length > 44) return;
    const low = t.toLowerCase();
    if (low === kwLower) return;
    const words = low.split(/\s+/);
    if (words.every((w) => ENTITY_STOP.has(w) || w.length <= 2)) return;
    counts.set(low, (counts.get(low) || 0) + weight);
  };

  for (const c of competitors) {
    const corpus = [c.title, c.h1, ...c.h2List, ...c.h3List, c.snippet].join(' . ');
    // Bigrams & trigrams from headings and snippets
    const toks = normTokens(corpus).filter((w) => w.length >= 2 && !/^\d+$/.test(w));
    for (let i = 0; i < toks.length - 1; i++) {
      if (!ENTITY_STOP.has(toks[i]) && !ENTITY_STOP.has(toks[i + 1])) {
        addTerm(`${toks[i]} ${toks[i + 1]}`, 1);
      }
      if (
        i < toks.length - 2 &&
        !ENTITY_STOP.has(toks[i]) &&
        !ENTITY_STOP.has(toks[i + 2]) &&
        toks[i + 1].length >= 2
      ) {
        addTerm(`${toks[i]} ${toks[i + 1]} ${toks[i + 2]}`, 1);
      }
    }
  }
  for (const rel of relatedSearches) {
    addTerm(rel, 2);
  }

  return Array.from(counts.entries())
    .filter(([, freq]) => freq >= 2)
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 18)
    .map(([term, freq]) => ({ term, freq }));
}

export interface CompetitorStructure {
  position: number;
  url: string;
  domain: string;
  title: string;
  snippet: string;
  metaDescription: string;
  wordCount: number;
  h1: string;
  h2List: string[];
  h3List: string[];
  hasTable: boolean;
  hasFaq: boolean;
  scrapeStatus: 'FULL_HTML' | 'SNIPPET_ONLY';
}

function jsonRes(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function stripTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

const NON_ARTICLE_HOSTS = /(youtube\.com|youtu\.be|facebook\.com|fb\.com|tiktok\.com|instagram\.com|pinterest\.com|shopee\.vn|lazada\.vn|tiki\.vn)/i;

async function scrapeCompetitorStructure(
  url: string,
  fallbackTitle: string,
  fallbackSnippet: string,
  position: number
): Promise<CompetitorStructure> {
  const domain = extractDomain(url);
  const safe = isSafePublicUrl(url);
  const baseFallback: CompetitorStructure = {
    position,
    url,
    domain,
    title: fallbackTitle || domain,
    snippet: fallbackSnippet || '',
    metaDescription: fallbackSnippet || '',
    wordCount: 0,
    h1: fallbackTitle || '',
    h2List: [],
    h3List: [],
    hasTable: false,
    hasFaq: false,
    scrapeStatus: 'SNIPPET_ONLY',
  };

  if (!safe) return baseFallback;

  try {
    const res = await fetch(safe.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(5500),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.7',
      },
    });
    const finalUrl = res.url || safe.toString();
    if (!res.ok || !isSafePublicUrl(finalUrl)) return baseFallback;
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (!ctype.includes('text/html') && !ctype.includes('application/xhtml+xml')) return baseFallback;

    const rawHtml = (await res.text()).slice(0, 550000);
    const metaDescMatch =
      rawHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
      rawHtml.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i);
    const metaDescription = metaDescMatch ? stripTags(metaDescMatch[1]).slice(0, 260) : fallbackSnippet;

    // Extract main article body for clean headings
    const artMatch = rawHtml.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    const mainMatch = rawHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    const bodyMatch = rawHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    let contentChunk = (artMatch && artMatch[1].length > 350 ? artMatch[1] : mainMatch && mainMatch[1].length > 350 ? mainMatch[1] : bodyMatch ? bodyMatch[1] : rawHtml)
      .replace(/<(script|style|noscript|svg|header|nav|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

    const extractHeadings = (tag: string, limit: number): string[] => {
      const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
      const found: string[] = [];
      const seen = new Set<string>();
      let m: RegExpExecArray | null;
      while ((m = re.exec(contentChunk)) !== null && found.length < limit) {
        const clean = stripTags(m[1]);
        if (clean.length >= 4 && clean.length <= 160 && !seen.has(clean.toLowerCase())) {
          seen.add(clean.toLowerCase());
          found.push(clean);
        }
      }
      return found;
    };

    const h1All = extractHeadings('h1', 2);
    const h2List = extractHeadings('h2', 14);
    const h3List = extractHeadings('h3', 14);
    const { title, text } = extractArticleFromHtml(rawHtml, true);
    const wordCount = normTokens(text).length;

    if (wordCount < 60 && h2List.length === 0) return baseFallback;

    const hasTable = /<table\b/i.test(contentChunk);
    const hasFaq = /faq|câu hỏi thường gặp|FAQPage/i.test(rawHtml);

    return {
      position,
      url: finalUrl,
      domain: extractDomain(finalUrl),
      title: title || fallbackTitle || domain,
      snippet: fallbackSnippet || text.slice(0, 220),
      metaDescription,
      wordCount,
      h1: h1All[0] || title || fallbackTitle || '',
      h2List,
      h3List,
      hasTable,
      hasFaq,
      scrapeStatus: 'FULL_HTML',
    };
  } catch {
    return baseFallback;
  }
}

async function relayedPost(
  env: Env,
  url: string,
  headers: Record<string, string>,
  body: string,
  timeoutMs = 28000
): Promise<Response> {
  const signal = AbortSignal.timeout(timeoutMs);
  if (env.GEMINI_RELAY) {
    return env.GEMINI_RELAY.fetch('https://relay.internal/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, method: 'POST', headers, body, timeoutMs }),
      signal,
    });
  }
  return fetch(url, { method: 'POST', headers, body, signal });
}

async function callGeminiJson(
  env: Env,
  apiKey: string,
  requestedModel: string,
  systemPrompt: string,
  userPrompt: string
): Promise<{ text: string; model: string }> {
  const models = [
    requestedModel,
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
    'gemini-3.1-flash-lite',
  ].filter((m, i, arr) => Boolean(m) && arr.indexOf(m) === i);
  let lastErr = 'Không nhận được phản hồi từ Gemini';

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const isGen3Or4 = /^gemini-(?:3|4)/i.test(model);
    const isLite = /lite/i.test(model);
    const buildPayload = (useThinking: boolean) =>
      JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 8192,
          responseMimeType: 'application/json',
          ...(useThinking ? { thinkingConfig: { thinkingLevel: 'MINIMAL' } } : {}),
        },
      });

    try {
      let res = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildPayload(isGen3Or4 && !isLite), 16000);
      let raw = await res.text();
      if (!res.ok && res.status === 400 && /thinking/i.test(raw)) {
        res = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildPayload(false), 16000);
        raw = await res.text();
      }
      if (!res.ok) {
        lastErr = `HTTP ${res.status}: ${raw.slice(0, 140)}`;
        continue;
      }
      const parsed = JSON.parse(raw) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
        usageMetadata?: GeminiUsage;
      };
      if (apiKey === (env.GEMINI_API_KEY || '').trim()) await recordAiUsage(env, 'serp', model, parsed.usageMetadata);
      const parts = parsed.candidates?.[0]?.content?.parts || [];
      const vis = parts.filter((p) => !p.thought && typeof p.text === 'string');
      const txt = (vis.length ? vis : parts).map((p) => p.text || '').join('').trim();
      if (txt) return { text: txt, model };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : 'Timeout Gemini';
    }
  }
  throw new Error(lastErr);
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: SerpOutlineRequest;
  try {
    body = (await request.json()) as SerpOutlineRequest;
  } catch {
    return jsonRes({ error: 'Payload JSON không hợp lệ.' }, 400);
  }

  const keyword = (body.keyword || '').trim();
  if (keyword.length < 2) {
    return jsonRes({ error: 'Vui lòng nhập từ khóa SEO chính (tối thiểu 2 ký tự).' }, 400);
  }
  if (keyword.length > 160) {
    return jsonRes({ error: 'Từ khóa quá dài (> 160 ký tự).' }, 400);
  }

  const customGeminiKey = (request.headers.get('X-Custom-Api-Key') || '').trim();
  const geminiKey = customGeminiKey || (env.GEMINI_API_KEY || '').trim();
  if (!geminiKey) {
    return jsonRes({ error: 'Chưa có GEMINI_API_KEY trên server hoặc trong Cài đặt AI (⚙️).' }, 401);
  }

  const customSerperKey = (request.headers.get('X-Serper-Api-Key') || '').trim();
  const serperKey = customSerperKey || (env.SERPER_API_KEY || env.Serper || env.SERPER || '').trim();

  // SaaS Auth & Quota Metering (only bypass if user supplies their own keys for all server services used)
  const usingByok = Boolean(customGeminiKey && (!serperKey || customSerperKey));
  const gate = await enforceServerQuota({
    request,
    env,
    kind: 'serp',
    consume: true,
    usingByok,
  });
  if (!gate.ok) {
    return gate.response;
  }
  const isAdminUser = gate.user?.role === 'admin';

  const targetUrls: Array<{ url: string; title: string; snippet: string }> = [];
  const peopleAlsoAsk: string[] = [];
  const relatedSearches: string[] = [];
  const warnings: string[] = [];
  let serpProvider = 'Phân tích từ URL đối thủ & Tri thức SEO';

  // 1. User-supplied competitor URLs (priority)
  const manualUrls = Array.isArray(body.competitorUrls)
    ? body.competitorUrls.map((u) => String(u).trim()).filter(Boolean)
    : [];
  const seenUrl = new Set<string>();
  for (const u of manualUrls) {
    if (isSafePublicUrl(u) && !seenUrl.has(u)) {
      seenUrl.add(u);
      targetUrls.push({ url: u, title: extractDomain(u), snippet: '' });
    }
  }

  // 2. Real Google Vietnam SERP via Serper.dev (auto-reads Secret "Serper" or "SERPER_API_KEY")
  if (serperKey) {
    try {
      const sRes = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'X-API-KEY': serperKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: keyword, gl: 'vn', hl: 'vi', num: 8 }),
        signal: AbortSignal.timeout(9000),
      });
      if (sRes.ok) {
        const sData = (await sRes.json()) as {
          organic?: Array<{ link?: string; title?: string; snippet?: string }>;
          peopleAlsoAsk?: Array<{ question?: string }>;
          relatedSearches?: Array<{ query?: string }>;
        };
        serpProvider = 'Google Search Việt Nam (Serper.dev) + Quét HTML thật';
        for (const item of sData.organic || []) {
          if (!item.link || !isSafePublicUrl(item.link) || seenUrl.has(item.link)) continue;
          if (NON_ARTICLE_HOSTS.test(item.link)) continue;
          seenUrl.add(item.link);
          targetUrls.push({
            url: item.link,
            title: item.title || extractDomain(item.link),
            snippet: item.snippet || '',
          });
          if (targetUrls.length >= 5) break;
        }
        for (const paa of sData.peopleAlsoAsk || []) {
          if (paa.question && peopleAlsoAsk.length < 8) peopleAlsoAsk.push(paa.question.trim());
        }
        for (const rel of sData.relatedSearches || []) {
          if (rel.query && relatedSearches.length < 10) relatedSearches.push(rel.query.trim());
        }
      } else {
        warnings.push(
          isAdminUser
            ? `Serper Google Search trả về HTTP ${sRes.status}; chuyển sang phân tích URL thủ công/kiến thức SERP.`
            : 'Hệ thống tìm kiếm đối thủ tạm chậm, đã tự động phân tích theo dữ liệu SERP tổng hợp.'
        );
      }
    } catch {
      warnings.push(
        isAdminUser
          ? 'Không kịp kết nối Serper Google Search; chuyển sang phân tích từ dữ liệu hiện có.'
          : 'Không kịp tải đầy đủ trang đối thủ, đã tự động phân tích từ dữ liệu hiện có.'
      );
    }
  } else if (targetUrls.length === 0) {
    warnings.push(
      isAdminUser
        ? 'Chưa phát hiện khóa Serper Google Search — hãy kiểm tra Secret Serper hoặc dán URL đối thủ trực tiếp.'
        : 'Bạn có thể dán thêm 2–5 đường dẫn bài viết đối thủ cụ thể vào ô bên dưới để phân tích sâu hơn.'
    );
  }

  // 3. Scrape REAL live HTML headings (H1/H2/H3) & word counts in parallel
  const top5 = targetUrls.slice(0, 5);
  const existingUrlRaw = (body.existingUrl || '').trim();
  const safeExistingUrl = existingUrlRaw ? isSafePublicUrl(/^https?:\/\//i.test(existingUrlRaw) ? existingUrlRaw : `https://${existingUrlRaw}`) : null;

  const [competitors, existingScraped] = await Promise.all([
    Promise.all(top5.map((t, idx) => scrapeCompetitorStructure(t.url, t.title, t.snippet, idx + 1))),
    safeExistingUrl
      ? (async () => {
          try {
            const res = await fetch(safeExistingUrl.toString(), {
              method: 'GET',
              redirect: 'follow',
              signal: AbortSignal.timeout(7500),
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
                'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.7',
              },
            });
            const fUrl = res.url || safeExistingUrl.toString();
            if (!res.ok || !isSafePublicUrl(fUrl)) return null;
            const rawHtml = (await res.text()).slice(0, 650000);
            const { title, text } = extractArticleFromHtml(rawHtml, true);
            const cleanedText = text.trim();
            if (cleanedText.length < 80) return null;
            const h2Matches = Array.from(rawHtml.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi))
              .map((m) => stripTags(m[1]))
              .filter((h) => h.length >= 4 && h.length <= 150)
              .slice(0, 16);
            const audit = analyzeText(cleanedText, undefined, [keyword]);
            return {
              url: fUrl,
              domain: extractDomain(fUrl),
              title: title || extractDomain(fUrl),
              text: cleanedText.slice(0, 28000),
              wordCount: audit.summary.totalWords,
              h2List: h2Matches,
              humanScore: audit.humanScore,
              falseFlagRiskPct: audit.falseFlagRiskPct,
              eeatScore: audit.axes.googleEeatTrust,
              seoAiScore: audit.axes.googleSeoAiSearch,
              gateFailures: audit.gateFailures.slice(0, 6),
            };
          } catch {
            return null;
          }
        })()
      : Promise.resolve(null),
  ]);

  if (existingUrlRaw && !existingScraped) {
    warnings.push('Không tải được nội dung từ URL bài cũ của bạn (trang có thể chặn bot hoặc không truy cập công khai).');
  }

  const scrapedWords = competitors.filter((c) => c.wordCount >= 120).map((c) => c.wordCount);
  const avgCompWords = scrapedWords.length
    ? Math.round(scrapedWords.reduce((a, b) => a + b, 0) / scrapedWords.length)
    : 1200;
  const suggestedWordCount = Math.max(850, Math.min(3500, Math.round(avgCompWords * 1.15)));
  const rawEntities = extractTopCompetitorEntities(competitors, keyword, relatedSearches);

  // 4. Synthesize Content Gaps + Query Fan-Out + SEO/AI Overviews Outline via Gemini
  const compContext = competitors.length
    ? competitors
        .map(
          (c) =>
            `[Top #${c.position}] ${c.domain} | "${c.title}" (${c.wordCount ? `${c.wordCount} từ, ${c.scrapeStatus}` : 'Snippet only'}, Bảng:${c.hasTable ? 'Có' : 'Không'}, FAQ:${c.hasFaq ? 'Có' : 'Không'})\n` +
            `  H1: ${c.h1 || '(trống)'}\n` +
            `  H2: ${c.h2List.length ? c.h2List.join(' | ') : '(không bóc được)'}\n` +
            `  H3: ${c.h3List.slice(0, 8).join(' | ') || '(không có)'}\n` +
            `  Snippet: ${c.snippet.slice(0, 220)}`
        )
        .join('\n\n')
    : '(Chưa có trang đối thủ bóc trực tiếp — hãy phân tích theo chuẩn SERP Google Việt Nam & E-E-A-T)';

  const systemPrompt = `Bạn là Giám đốc Chiến lược SEO & Google AI Overviews nhiều năm kinh nghiệm tại Việt Nam.
Dựa trên dữ liệu cấu trúc H1/H2/H3 THẬT bóc từ Top đối thủ Google (và People Also Ask / Related Searches nếu có), hãy trả về JSON đúng cấu trúc sau (bằng tiếng Việt trực diện, thực chiến, KHÔNG sáo rỗng AI):
{
  "searchIntent": "Mô tả ngắn gọn 1-2 câu về ý định tìm kiếm cốt lõi của người dùng",
  "targetWordCount": ${suggestedWordCount},
  "recommendedH1": "1 tiêu đề H1 sắc nét (40-72 ký tự, chứa từ khóa chính tự nhiên, không clickbait)",
  "answerFirstSummary": "Đoạn mở bài mẫu Answer-First dài 45-70 từ đi thẳng vào câu trả lời cốt lõi chứa từ khóa chính để Google AI Overviews dễ trích dẫn",
  "recommendedEntities": ["10 đến 15 thực thể, thuật ngữ chuyên ngành hoặc khái niệm quan trọng nhất mà Top 5 đối thủ đều nhắc tới để phủ ngữ nghĩa SEO"],
  "h2Sections": [
    {
      "heading": "Tên thẻ H2 rõ nghĩa bám sát Query Fan-Out",
      "intent": "Ý định người tìm kiếm của mục này",
      "keyPoints": ["2-3 luận điểm/dữ kiện thực tế cần triển khai"],
      "h3List": ["Các mục H3 con nếu cần"]
    }
  ],
  "contentGaps": ["5 đến 7 khoảng trống nội dung cụ thể mà Top đối thủ đang thiếu hoặc viết hời hợt (pháp lý, chi phí ẩn, rủi ro, so sánh số liệu, khảo sát thực địa...)"],
  "queryFanOut": ["8 đến 12 câu hỏi con tự nhiên mà Google AI Overviews sẽ mở rộng (Query Fan-Out) từ từ khóa chính"],
  "eeatProofChecklist": ["4 đến 5 bằng chứng Experience/Expertise/Authoritativeness/Trustworthiness cụ thể tác giả cần chèn vào bài"],
  "refreshPlan": ["Nếu có BÀI VIẾT CŨ CỦA NGƯỜI DÙNG: liệt kê 4-6 hành động cụ thể cần bổ sung/cắt bỏ/cập nhật để kéo bài cũ lên Top; nếu không có bài cũ thì trả về mảng rỗng []"],
  "outlineMarkdown": "Dàn ý Markdown chi tiết gồm đúng 1 thẻ # H1 (40-72 ký tự, chứa từ khóa chính, không clickbait), phần mở bài Answer-First, 4-6 thẻ ## H2 bám Query Fan-Out & lấp Content Gap, các ### H3 rõ ý kèm gạch đầu dòng hướng dẫn dữ kiện/bảng so sánh/nguồn cần kiểm chứng, và mục FAQ cuối bài."
}`;

  const existingBlock = existingScraped
    ? `\n\nBÀI VIẾT CŨ CỦA NGƯỜI DÙNG ĐANG CẦN LÀM MỚI (CONTENT REFRESH):
URL: ${existingScraped.url}
Tiêu đề: ${existingScraped.title} (${existingScraped.wordCount} từ | Tự nhiên: ${existingScraped.humanScore}/100 | Báo oan AI: ${existingScraped.falseFlagRiskPct}%)
Các H2 hiện có trong bài cũ: ${existingScraped.h2List.length ? existingScraped.h2List.join(' | ') : '(không có H2 rõ ràng)'}
Trích đoạn bài cũ:
"""
${existingScraped.text.slice(0, 2200)}
"""`
    : '';

  const userPrompt = `TỪ KHÓA SEO CHÍNH: "${keyword}"
LOẠI Ý ĐỊNH MỤC TIÊU: ${body.targetIntent || 'Tự động phát hiện theo SERP'}

DỮ LIỆU TOP ĐỐI THỦ GOOGLE ĐÃ QUÉT:
${compContext}

THỰC THỂ / CỤM TỪ XUẤT HIỆN NHIỀU TRÊN TOP 5:
${rawEntities.length ? rawEntities.map((e) => `${e.term} (x${e.freq})`).join(', ') : '(Tự trích theo ngành)'}

PEOPLE ALSO ASK (GOOGLE):
${peopleAlsoAsk.length ? peopleAlsoAsk.map((q) => `- ${q}`).join('\n') : '(Không có)'}

RELATED SEARCHES (GOOGLE):
${relatedSearches.length ? relatedSearches.map((q) => `- ${q}`).join('\n') : '(Không có)'}${existingBlock}

Hãy tổng hợp JSON chiến lược đánh bại Top 5 đối thủ & tối ưu Google AI Overviews (Query Fan-Out + Entity Coverage + E-E-A-T).`;

  try {
    const requestedModel = (body.model || env.GEMINI_MODEL || 'gemini-4-hydrogen').trim();
    const aiRes = await callGeminiJson(env, geminiKey, requestedModel, systemPrompt, userPrompt);
    let cleanJson = aiRes.text.trim();
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
    }
    const analysis = JSON.parse(cleanJson) as {
      searchIntent?: string;
      targetWordCount?: number;
      recommendedH1?: string;
      answerFirstSummary?: string;
      recommendedEntities?: string[];
      h2Sections?: Array<{ heading: string; intent?: string; keyPoints?: string[]; h3List?: string[] }>;
      contentGaps?: string[];
      queryFanOut?: string[];
      eeatProofChecklist?: string[];
      refreshPlan?: string[];
      outlineMarkdown?: string;
    };

    // Merge AI recommended entities + scraped Top-5 entities (deduped)
    const entitySet = new Set<string>();
    const topEntities: string[] = [];
    for (const ent of [...(analysis.recommendedEntities || []), ...rawEntities.map((r) => r.term)]) {
      const clean = String(ent || '').trim();
      const low = clean.toLowerCase();
      if (clean.length >= 2 && !entitySet.has(low) && topEntities.length < 18) {
        entitySet.add(low);
        topEntities.push(clean);
      }
    }

    // Compute exact Entity Coverage if user provided an existing URL for Content Refresh
    let existingArticle: {
      url: string;
      domain: string;
      title: string;
      text: string;
      wordCount: number;
      h2List: string[];
      humanScore: number;
      falseFlagRiskPct: number;
      eeatScore: number;
      seoAiScore: number;
      gateFailures: string[];
      entityCoveragePct: number;
      coveredEntities: string[];
      missingEntities: string[];
      refreshPlan: string[];
    } | null = null;

    if (existingScraped) {
      const lowerOld = existingScraped.text.toLowerCase();
      const coveredEntities = topEntities.filter((e) => lowerOld.includes(e.toLowerCase()));
      const missingEntities = topEntities.filter((e) => !lowerOld.includes(e.toLowerCase()));
      const entityCoveragePct = topEntities.length
        ? Math.round((coveredEntities.length / topEntities.length) * 100)
        : 100;
      existingArticle = {
        ...existingScraped,
        entityCoveragePct,
        coveredEntities,
        missingEntities,
        refreshPlan: Array.isArray(analysis.refreshPlan) ? analysis.refreshPlan : [],
      };
    }

    return jsonRes({
      keyword,
      serpProvider: isAdminUser ? serpProvider : 'Phân tích Top 5 Google Việt Nam',
      modelUsed: isAdminUser ? aiRes.model : 'Viet Humanizer AI',
      avgCompetitorWords: avgCompWords,
      competitors,
      peopleAlsoAsk,
      relatedSearches,
      topEntities,
      existingArticle,
      warningNote: warnings.length ? warnings.join(' ') : undefined,
      analysis: {
        searchIntent: analysis.searchIntent || 'Thông tin & Đánh giá chuyên sâu',
        targetWordCount: Number(analysis.targetWordCount) || suggestedWordCount,
        recommendedH1: analysis.recommendedH1 || keyword,
        answerFirstSummary: analysis.answerFirstSummary || '',
        h2Sections: Array.isArray(analysis.h2Sections) ? analysis.h2Sections : [],
        contentGaps: Array.isArray(analysis.contentGaps) ? analysis.contentGaps : [],
        queryFanOut: Array.isArray(analysis.queryFanOut) ? analysis.queryFanOut : [],
        eeatProofChecklist: Array.isArray(analysis.eeatProofChecklist) ? analysis.eeatProofChecklist : [],
        outlineMarkdown: analysis.outlineMarkdown || '',
      },
    });
  } catch (err) {
    if (!usingByok) await refundUsage(env, gate.user, 'serp');
    return jsonRes(
      {
        error: isAdminUser
          ? `Lỗi tổng hợp dàn ý AI: ${err instanceof Error ? err.message : 'Không xác định'}`
          : 'Hệ thống đang quá tải khi tổng hợp dàn ý. Vui lòng bấm thử lại sau vài giây.',
        competitors,
        peopleAlsoAsk,
        relatedSearches,
      },
      502
    );
  }
};
