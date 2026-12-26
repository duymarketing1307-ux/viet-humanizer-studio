import {
  extractDomain,
  isUrlExcluded,
  normTokens,
  runPlagiarismComparison,
  selectSearchFingerprintSentences,
  type CandidateSourceDoc,
  type PlagiarismSensitivity,
} from '../../src/engine/plagiarism';
import { recordAiUsage, type GeminiUsage } from '../_lib/aiCost';
import { enforceServerQuota, getAuthenticatedUser, type SaasEnv } from '../_lib/saas';
import { fetchCleanPage, isSafePublicUrl } from './fetch-url';

/** Room for the 12,000 words the largest plan allows. */
const MAX_TEXT_CHARS = 75_000;

interface Env extends SaasEnv {
  GEMINI_RELAY?: Fetcher;
  GEMINI_API_KEY?: string;
  SERPER_API_KEY?: string;
  Serper?: string;
  SERPER?: string;
}

interface PlagiarismRequestBody {
  text: string;
  sensitivity?: PlagiarismSensitivity;
  excludeUrls?: string[];
  maxQueries?: number;
}

interface DiscoveredCandidate {
  url: string;
  title: string;
  snippet: string;
  origin: string;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function relayedPost(
  env: Env,
  url: string,
  headers: Record<string, string>,
  body: string,
  timeoutMs = 24000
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

/**
 * Resolves vertexaisearch grounding redirect URLs to real publisher URLs safely.
 */
async function resolveGroundingRedirect(rawUrl: string): Promise<string> {
  if (!rawUrl.includes('vertexaisearch.cloud.google.com/grounding-api-redirect')) {
    return rawUrl;
  }
  try {
    const res = await fetch(rawUrl, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(3500),
    });
    const loc = res.headers.get('location');
    if (loc && isSafePublicUrl(loc)) return loc;
    // Some redirects only respond to GET
    const resGet = await fetch(rawUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(3500),
    });
    const locGet = resGet.headers.get('location');
    if (locGet && isSafePublicUrl(locGet)) return locGet;
  } catch {
    // Keep original if redirect lookup times out
  }
  return rawUrl;
}

/**
 * Engine 1: Serper.dev Google Search API (optional — 2,500 free Google searches)
 */
async function searchViaSerper(
  queries: Array<{ index: number; query: string }>,
  serperKey: string
): Promise<{ candidates: DiscoveredCandidate[]; error?: string }> {
  const candidates: DiscoveredCandidate[] = [];
  const batch = queries.slice(0, 6);

  const tasks = batch.map(async (q) => {
    try {
      // Search with clean phrase + unquoted words so both exact & near-exact pages surface
      const words = q.query.split(/\s+/);
      const exactPart = words.length >= 8 ? `"${words.slice(0, 8).join(' ')}"` : q.query;
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'X-API-KEY': serperKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: exactPart, gl: 'vn', hl: 'vi', num: 4 }),
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        organic?: Array<{ link?: string; title?: string; snippet?: string }>;
      };
      // If strict quoted search returns 0 results, retry unquoted for paraphrase discovery
      let items = data.organic || [];
      if (items.length === 0) {
        const res2 = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: { 'X-API-KEY': serperKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ q: q.query, gl: 'vn', hl: 'vi', num: 4 }),
          signal: AbortSignal.timeout(7000),
        });
        if (res2.ok) {
          const data2 = (await res2.json()) as {
            organic?: Array<{ link?: string; title?: string; snippet?: string }>;
          };
          items = data2.organic || [];
        }
      }
      for (const it of items) {
        if (it.link && isSafePublicUrl(it.link)) {
          candidates.push({
            url: it.link,
            title: it.title || extractDomain(it.link),
            snippet: it.snippet || '',
            origin: 'Google Search (Serper)',
          });
        }
      }
    } catch {
      // ignore individual query failure
    }
  });

  await Promise.all(tasks);
  return { candidates };
}

/**
 * Engine 2: Built-in Google Search Grounding via Gemini API (v1beta tools: [{ google_search: {} }])
 */
async function searchViaGeminiGrounding(
  env: Env,
  queries: Array<{ index: number; query: string }>,
  apiKey: string
): Promise<{ candidates: DiscoveredCandidate[]; modelUsed?: string; error?: string }> {
  const candidates: DiscoveredCandidate[] = [];
  // Group fingerprint sentences into up to 2 compact batches to minimize latency & RPM usage
  const picked = queries.slice(0, 8);
  const batches: Array<Array<{ index: number; query: string }>> = [];
  for (let i = 0; i < picked.length; i += 4) {
    batches.push(picked.slice(i, i + 4));
  }

  // Try models most likely to include Free-tier Google Search Grounding (500-1,500 RPD) first,
  // then newer Flash / Hydrogen models. Fast 429/404 responses fail over in ~300ms each.
  const candidateModels = [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-flash-latest',
    'gemini-4-hydrogen',
    'gemini-3-flash-preview',
  ];
  let workingModel: string | undefined;
  let lastError: string | undefined;

  for (const batch of batches) {
    const numbered = batch.map((q, i) => `${i + 1}. "${q.query}"`).join('\n');
    const prompt = `Hãy dùng Google Search để tìm các trang web, bài báo hoặc tài liệu công khai trên Internet có chứa nội dung trùng khớp nguyên văn hoặc diễn đạt gần giống với từng câu dưới đây. Với mỗi câu tìm thấy nguồn khớp, hãy trích lại ngắn gọn câu gốc trên trang web tìm được:\n\n${numbered}`;

    const modelsToTry = workingModel ? [workingModel] : candidateModels;
    let succeeded = false;

    for (const model of modelsToTry) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const isGen3Or4 = /^gemini-(?:3|4)/i.test(model);
      const isLite = /lite/i.test(model);
      const buildBody = (withMinimalThinking: boolean) =>
        JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 2048,
            ...(withMinimalThinking ? { thinkingConfig: { thinkingLevel: 'MINIMAL' } } : {}),
          },
        });

      try {
        let up = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildBody(isGen3Or4 && !isLite), 18000);
        let rawText = await up.text();
        if (!up.ok && up.status === 400 && /thinking/i.test(rawText)) {
          up = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildBody(false), 18000);
          rawText = await up.text();
        }
        let data: {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string; thought?: boolean }> };
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
              groundingSupports?: Array<{
                segment?: { text?: string };
                groundingChunkIndices?: number[];
              }>;
            };
          }>;
          usageMetadata?: GeminiUsage;
          error?: { message?: string };
        } = {};
        try {
          data = JSON.parse(rawText);
        } catch {
          lastError = `HTTP ${up.status}`;
          continue;
        }

        if (!up.ok) {
          lastError = data.error?.message || `HTTP ${up.status}`;
          continue;
        }

        // Token cost only. Google bills grounded searches separately.
        if (apiKey === (env.GEMINI_API_KEY || '').trim()) await recordAiUsage(env, 'plagiarism', model, data.usageMetadata);
        workingModel = model;
        succeeded = true;
        const cand = data.candidates?.[0];
        const gm = cand?.groundingMetadata;
        const chunks = gm?.groundingChunks || [];
        const supports = gm?.groundingSupports || [];

        // Map each chunk index to any grounded text segments citing it
        const snippetByChunk = new Map<number, string[]>();
        for (const sup of supports) {
          const segText = sup.segment?.text?.trim();
          if (!segText) continue;
          for (const idx of sup.groundingChunkIndices || []) {
            const arr = snippetByChunk.get(idx) || [];
            arr.push(segText);
            snippetByChunk.set(idx, arr);
          }
        }

        for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
          const web = chunks[cIdx]?.web;
          if (!web?.uri) continue;
          const segs = snippetByChunk.get(cIdx) || [];
          candidates.push({
            url: web.uri,
            title: web.title || extractDomain(web.uri),
            snippet: segs.join(' '),
            origin: `Google Search Grounding (${model})`,
          });
        }
        break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Timeout Gemini Grounding';
      }
    }

    if (!succeeded && !workingModel) {
      break;
    }
  }

  return { candidates, modelUsed: workingModel, error: lastError };
}

/**
 * Engine 3: Always-on Open Knowledge Search (Vietnamese & English Wikipedia official REST API — $0, no key, zero CAPTCHA)
 */
async function searchViaWikipedia(
  queries: Array<{ index: number; query: string }>
): Promise<CandidateSourceDoc[]> {
  const docs: CandidateSourceDoc[] = [];
  const seenPageIds = new Set<string>();
  const sampleQueries = queries.slice(0, 5);

  const tasks = sampleQueries.map(async (q) => {
    const cleanQ = q.query
      .replace(/["'“”()[\]{}?!.,;:]/g, ' ')
      .split(/\s+/)
      .slice(0, 10)
      .join(' ')
      .trim();
    if (cleanQ.length < 8) return;

    const isLikelyVi = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i.test(cleanQ);
    const wikiHost = isLikelyVi ? 'vi.wikipedia.org' : 'en.wikipedia.org';

    try {
      const searchUrl = `https://${wikiHost}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQ)}&srlimit=3&format=json`;
      const sRes = await fetch(searchUrl, {
        headers: { 'User-Agent': 'VietHumanizerBot/6.0 (https://viethumanizer.io.vn)' },
        signal: AbortSignal.timeout(4500),
      });
      if (!sRes.ok) return;
      const sData = (await sRes.json()) as {
        query?: { search?: Array<{ pageid: number; title: string; snippet?: string }> };
      };
      for (const hit of sData.query?.search || []) {
        const key = `${wikiHost}:${hit.pageid}`;
        if (seenPageIds.has(key)) continue;
        seenPageIds.add(key);

        const extUrl = `https://${wikiHost}/w/api.php?action=query&prop=extracts|info&inprop=url&explaintext=1&exchars=12000&pageids=${hit.pageid}&format=json`;
        const eRes = await fetch(extUrl, {
          headers: { 'User-Agent': 'VietHumanizerBot/6.0 (https://viethumanizer.io.vn)' },
          signal: AbortSignal.timeout(4500),
        });
        if (!eRes.ok) continue;
        const eData = (await eRes.json()) as {
          query?: { pages?: Record<string, { title?: string; fullurl?: string; extract?: string }> };
        };
        const page = eData.query?.pages?.[String(hit.pageid)];
        if (page?.extract && page.extract.length >= 80) {
          const fullUrl = page.fullurl || `https://${wikiHost}/wiki/${encodeURIComponent(hit.title)}`;
          docs.push({
            id: `wiki-${hit.pageid}`,
            url: fullUrl,
            domain: wikiHost,
            title: `${page.title || hit.title} — Wikipedia`,
            text: page.extract,
            verification: 'FULL_PAGE',
            snippet: page.extract.slice(0, 240),
          });
        }
      }
    } catch {
      // ignore wikipedia timeout
    }
  });

  await Promise.all(tasks);
  return docs;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: PlagiarismRequestBody;
  try {
    body = (await request.json()) as PlagiarismRequestBody;
  } catch {
    return jsonResponse({ error: 'Payload JSON không hợp lệ.' }, 400);
  }

  const text = (body.text || '').trim();
  if (!text) {
    return jsonResponse({ error: 'Vui lòng dán nội dung cần kiểm tra đạo văn.' }, 400);
  }
  if (text.length > MAX_TEXT_CHARS) {
    return jsonResponse({ error: 'Văn bản quá dài (> 75.000 ký tự). Vui lòng chia nhỏ trước khi quét.' }, 413);
  }

  const sensitivity: PlagiarismSensitivity =
    body.sensitivity === 'strict' || body.sensitivity === 'relaxed' ? body.sensitivity : 'standard';
  const excludeUrls = Array.isArray(body.excludeUrls)
    ? body.excludeUrls.map((u) => String(u).trim()).filter(Boolean)
    : [];
  const maxQueries = Math.min(12, Math.max(3, Number(body.maxQueries) || 8));

  const fingerprints = selectSearchFingerprintSentences(text, maxQueries);
  if (fingerprints.length === 0) {
    return jsonResponse(
      { error: 'Nội dung quá ngắn (cần ít nhất 1 câu hoàn chỉnh từ 7 từ trở lên để quét đạo văn trên web).' },
      400
    );
  }

  const customSerperKey = (request.headers.get('X-Serper-Api-Key') || '').trim();
  const serperKey = customSerperKey || (env.SERPER_API_KEY || env.Serper || env.SERPER || '').trim();
  const customGeminiKey = (request.headers.get('X-Custom-Api-Key') || '').trim();
  const geminiKey = customGeminiKey || (env.GEMINI_API_KEY || '').trim();

  // SaaS Auth & Quota Metering (BYOK with personal Serper key bypasses server quota)
  const usingByok = Boolean(customSerperKey || (!serperKey && customGeminiKey));
  if (!usingByok && env.DB && excludeUrls.length > 0) {
    const curUser = await getAuthenticatedUser(request, env);
    if (curUser && curUser.role !== 'admin' && !curUser.limits.allowExcludeUrls) {
      return jsonResponse(
        {
          error:
            'Tính năng Loại trừ URL (Exclude URLs) chỉ mở từ gói Dùng thử Pro / Pro / Premium. Nâng cấp gói Pro để sử dụng!',
          code: 'UPGRADE_REQUIRED',
        },
        403
      );
    }
  }
  const wordCount = normTokens(text).length;
  const gate = await enforceServerQuota({
    request,
    env,
    kind: 'plagiarism_web',
    wordCount,
    consume: true,
    usingByok,
  });
  if (!gate.ok) {
    return gate.response;
  }
  const isAdminUser = gate.user?.role === 'admin';

  const discoveredRaw: DiscoveredCandidate[] = [];
  const activeEngines: string[] = [];
  const warnings: string[] = [];

  // Run Web Search Engines + Wikipedia in parallel
  const [serperRes, geminiRes, wikiDocs] = await Promise.all([
    serperKey ? searchViaSerper(fingerprints, serperKey) : Promise.resolve({ candidates: [] as DiscoveredCandidate[] }),
    !serperKey && geminiKey
      ? searchViaGeminiGrounding(env, fingerprints, geminiKey)
      : Promise.resolve({ candidates: [] as DiscoveredCandidate[], modelUsed: undefined, error: undefined }),
    searchViaWikipedia(fingerprints),
  ]);

  if (serperKey) {
    activeEngines.push('Google Search (Serper)');
    discoveredRaw.push(...serperRes.candidates);
  } else if (geminiKey) {
    if (geminiRes.modelUsed) {
      activeEngines.push(`Google Search Grounding (${geminiRes.modelUsed})`);
      discoveredRaw.push(...geminiRes.candidates);
    } else if (geminiRes.error) {
      warnings.push(
        isAdminUser
          ? `Google Search Grounding qua Gemini API tạm chưa khả dụng (${geminiRes.error}). Đã tự động quét qua kho Wikipedia VI/EN.`
          : 'Hệ thống tìm kiếm mở rộng đang tạm quá tải nhẹ, đã tự động đối chiếu trên kho dữ liệu mở.'
      );
    }
  }
  if (wikiDocs.length > 0) {
    activeEngines.push('Wikipedia VI/EN');
  }

  // Resolve grounding redirect URLs to real publisher URLs in parallel (top 14 unique raw entries)
  const uniqueRaw: DiscoveredCandidate[] = [];
  const seenRawUrl = new Set<string>();
  for (const c of discoveredRaw) {
    if (seenRawUrl.has(c.url)) continue;
    seenRawUrl.add(c.url);
    uniqueRaw.push(c);
    if (uniqueRaw.length >= 14) break;
  }

  const resolvedList = await Promise.all(
    uniqueRaw.map(async (c) => {
      const realUrl = await resolveGroundingRedirect(c.url);
      return { ...c, url: realUrl };
    })
  );

  // Deduplicate by resolved URL & apply user Exclude URLs
  const dedupedByUrl = new Map<string, DiscoveredCandidate>();
  for (const c of resolvedList) {
    if (isUrlExcluded(c.url, excludeUrls)) continue;
    const prev = dedupedByUrl.get(c.url);
    if (prev) {
      if (c.snippet && !prev.snippet.includes(c.snippet)) {
        prev.snippet = `${prev.snippet} ${c.snippet}`.trim();
      }
    } else {
      dedupedByUrl.set(c.url, { ...c });
    }
  }

  // Fetch REAL full-page text for top 8 discovered web URLs so alignment is verified against real pages!
  const topCandidates = [...dedupedByUrl.values()].slice(0, 8);
  const fetchedDocs = await Promise.all(
    topCandidates.map(async (cand, idx): Promise<CandidateSourceDoc | null> => {
      const domain = extractDomain(cand.url);
      const page = await fetchCleanPage(cand.url, true, 5200);
      if (page.ok && page.text.length >= 120) {
        return {
          id: `web-${idx + 1}`,
          url: page.finalUrl || cand.url,
          domain: extractDomain(page.finalUrl || cand.url),
          title: page.title || cand.title || domain,
          text: `${page.text}\n\n${cand.snippet || ''}`.trim(),
          verification: 'FULL_PAGE',
          snippet: cand.snippet || page.text.slice(0, 240),
        };
      }
      if (cand.snippet && cand.snippet.length >= 35) {
        return {
          id: `web-${idx + 1}`,
          url: cand.url,
          domain,
          title: cand.title || domain,
          text: cand.snippet,
          verification: 'SEARCH_SNIPPET',
          snippet: cand.snippet,
        };
      }
      return null;
    })
  );

  const candidateDocs: CandidateSourceDoc[] = [
    ...fetchedDocs.filter((d): d is CandidateSourceDoc => d !== null),
    ...wikiDocs.filter((w) => !isUrlExcluded(w.url, excludeUrls) && !dedupedByUrl.has(w.url)),
  ];

  const report = runPlagiarismComparison({
    inputText: text,
    candidateDocs,
    mode: 'web',
    sensitivity,
    excludedUrls: excludeUrls,
    webSearchProvider: isAdminUser
      ? activeEngines.length
        ? activeEngines.join(' + ')
        : 'Chưa kết nối nguồn Web Search'
      : 'Hệ thống Quét Đạo Văn Trực Tuyến Viet Humanizer',
    warningNote: warnings.length ? warnings.join(' ') : undefined,
  });

  return jsonResponse(report, 200);
};
