import { recordAiUsage, type GeminiUsage } from './aiCost';
import { modelsFor, noteBusy, noteLimit, type ModelJob } from './models';
import type { SaasEnv } from './saas';

export type AiProviderId = 'gemini' | 'openai' | 'openrouter';

export interface AiEnv extends SaasEnv {
  GEMINI_RELAY?: Fetcher;
  DEFAULT_PROVIDER?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
}

export interface GenerateOptions {
  /** Groups the cost of this call in the admin area, e.g. "humanize". */
  feature: string;
  /** Writing an article gets the best models. Everything else runs on the light ones. */
  job: ModelJob;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  thinkingLevel?: 'MINIMAL' | 'LOW' | 'MEDIUM';
  /** Only pass a caller's provider or model for admins and callers using their own key. */
  provider?: AiProviderId;
  model?: string;
  customKey?: string;
  /** Provider and model details appear in error messages. Admins only. */
  verbose?: boolean;
}

export type GenerateResult =
  | { ok: true; text: string; details: Record<string, unknown> }
  | { ok: false; status: number; error: string };

function failure(error: string, status = 400): GenerateResult {
  return { ok: false, status, error };
}

async function relayedPost(
  env: AiEnv,
  url: string,
  headers: Record<string, string>,
  body: string,
  timeoutMs = 30000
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

export async function generateText(env: AiEnv, opts: GenerateOptions): Promise<GenerateResult> {
  const { systemPrompt, userPrompt, customKey = '', verbose = false } = opts;
  const provider = opts.provider || (env.DEFAULT_PROVIDER as AiProviderId | undefined) || 'gemini';
  const temperature = typeof opts.temperature === 'number' ? Math.min(1.2, Math.max(0.1, opts.temperature)) : 0.75;
  const maxTokens = typeof opts.maxTokens === 'number' ? Math.min(16384, Math.max(512, opts.maxTokens)) : 6144;

  try {
    if (provider === 'gemini') {
      const apiKey = customKey || (env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        return failure(
          verbose
            ? 'Chưa cấu hình GEMINI_API_KEY trên server Cloudflare. Hãy kiểm tra biến môi trường hoặc nhập key trong Cài đặt AI.'
            : 'Hệ thống xử lý AI đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
          503
        );
      }
      const models = modelsFor(opts.job, apiKey, (opts.model || env.GEMINI_MODEL || '').trim());
      const requestedModel = models[0];

      type GeminiParsed = {
        candidates?: Array<{
          finishReason?: string;
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
        usageMetadata?: GeminiUsage;
        error?: { message?: string };
      };

      const extractText = (parsed: GeminiParsed) => {
        const parts = parsed.candidates?.[0]?.content?.parts || [];
        const visibleParts = parts.filter((p) => !p.thought && typeof p.text === 'string');
        return (visibleParts.length ? visibleParts : parts).map((p) => p.text || '').join('').trim();
      };

      const runModelAttempt = async (targetModel: string, timeoutMs = 28000) => {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const isGen3Or4 = /^gemini-(?:3|4|flash-latest|pro-latest)/i.test(targetModel);
        const isLite = /lite/i.test(targetModel);
        const effectiveMaxTokens = isGen3Or4 ? Math.max(maxTokens, 12288) : maxTokens;

        const buildPayload = (thinkingLevel?: 'MINIMAL' | 'LOW' | 'MEDIUM') =>
          JSON.stringify({
            systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature,
              maxOutputTokens: effectiveMaxTokens,
              ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
            },
          });

        const invokeOnce = async (thinkingLevel?: 'MINIMAL' | 'LOW' | 'MEDIUM') => {
          try {
            const up = await relayedPost(
              env,
              url,
              { 'Content-Type': 'application/json' },
              buildPayload(thinkingLevel),
              timeoutMs
            );
            const rawText = await up.text();
            let parsed: GeminiParsed = {};
            try {
              parsed = JSON.parse(rawText) as GeminiParsed;
            } catch {
              parsed = { error: { message: rawText.trim().slice(0, 180) || `HTTP ${up.status}` } };
            }
            if (up.status === 429) noteLimit(targetModel, apiKey, rawText);
            else if (up.status === 503 || up.status === 504) noteBusy(targetModel, apiKey);
            if (up.ok && !customKey) await recordAiUsage(env, opts.feature, targetModel, parsed.usageMetadata);
            return { ok: up.ok, status: up.status, parsed, timedOut: false };
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Timeout kết nối Gemini';
            const isTimeout = /abort|timeout|timed out/i.test(msg);
            if (isTimeout) noteBusy(targetModel, apiKey);
            return {
              ok: false,
              status: isTimeout ? 504 : 502,
              parsed: { error: { message: msg } } as GeminiParsed,
              timedOut: isTimeout,
            };
          }
        };

        const preferredThinking = opts.thinkingLevel || (isGen3Or4 && !isLite ? 'MINIMAL' : undefined);
        let res = await invokeOnce(preferredThinking);

        if (!res.ok && res.status === 400 && /thinking/i.test(res.parsed?.error?.message || '')) {
          res = preferredThinking === 'MINIMAL' ? await invokeOnce('LOW') : await invokeOnce(undefined);
          if (!res.ok && res.status === 400 && /thinking/i.test(res.parsed?.error?.message || '')) {
            res = await invokeOnce(undefined);
          }
        }

        const text = res.ok ? extractText(res.parsed) : '';
        return { ...res, text, model: targetModel };
      };

      let result = await runModelAttempt(requestedModel, opts.job === 'write' ? 35000 : 26000);
      const skipped: string[] = [];
      const noteSkipped = (r: typeof result) => {
        const reason = r.parsed?.error?.message || r.parsed?.candidates?.[0]?.finishReason || 'trả về rỗng';
        skipped.push(`${r.model} ${r.status}: ${reason.replace(/\s+/g, ' ').slice(0, 160)}`);
      };

      // Automatic failover on transient Google overload/stall (503 / 504 / 524 / empty output)
      // OR per-minute Free-tier RPM throttling on non-paid models (excludes paid-only limit:0 models).
      const isPaidOnlyModel = /pro|neon|carbon/i.test(requestedModel);
      const isFreeTierRpmThrottle = (r: typeof result) =>
        r.status === 429 &&
        !isPaidOnlyModel &&
        !/limit:\s*0\b/i.test(r.parsed?.error?.message || '');

      const isTransientFailure = (r: typeof result) =>
        r.timedOut ||
        r.status === 404 ||
        r.status === 503 ||
        r.status === 504 ||
        r.status === 524 ||
        (r.ok && !r.text) ||
        isFreeTierRpmThrottle(r);

      if (isTransientFailure(result)) {
        noteSkipped(result);
        for (const fbModel of models.slice(1)) {
          const fbRes = await runModelAttempt(fbModel, 20000);
          if (fbRes.ok && fbRes.text) {
            result = fbRes;
            break;
          }
          noteSkipped(fbRes);
        }
      }

      if (!result.ok) {
        const rawErr = result.parsed?.error?.message || 'Không thể xử lý yêu cầu';
        if (result.status === 429) {
          return failure(
            verbose
              ? `Model "${requestedModel}" chạm giới hạn RPM/Billing (429): ${rawErr}`
              : 'Hệ thống đang có lượng truy cập cao. Vui lòng chờ 15–30 giây rồi bấm thử lại.',
            429
          );
        }
        return failure(
          verbose
            ? `Lỗi Gemini API (${result.status}): ${rawErr}`
            : 'Hệ thống AI tạm thời quá tải, vui lòng bấm thử lại sau vài giây.',
          result.status
        );
      }

      if (!result.text) {
        const reason = result.parsed.candidates?.[0]?.finishReason || 'UNKNOWN';
        const thoughtTok = result.parsed.usageMetadata?.thoughtsTokenCount ?? 0;
        return failure(
          verbose
            ? `Gemini API (${result.model}) trả về nội dung trống (finishReason=${reason}, thoughtsTokens=${thoughtTok}).`
            : 'Hệ thống chưa tạo được kết quả cho đoạn này. Vui lòng bấm thử lại.',
          502
        );
      }

      // A cut-off answer reads like a finished article, so the customer must never receive one.
      if (result.parsed.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
        return failure('Nội dung quá dài để xử lý trọn vẹn trong một lượt. Vui lòng chia bài thành các phần ngắn hơn.', 422);
      }

      return {
        ok: true,
        text: result.text,
        details: {
          provider: 'gemini',
          model: result.model,
          fallbackFrom: result.model !== requestedModel ? requestedModel : undefined,
          fallbackReasons: skipped.length ? skipped : undefined,
          usedServerKey: !customKey,
          usRelay: Boolean(env.GEMINI_RELAY),
        },
      };
    }

    if (provider === 'openai' || provider === 'openrouter') {
      const isOpenRouter = provider === 'openrouter';
      const apiKey = customKey || (isOpenRouter ? env.OPENROUTER_API_KEY || '' : env.OPENAI_API_KEY || '').trim();
      if (!apiKey) {
        return failure(
          verbose
            ? `Chưa cấu hình ${isOpenRouter ? 'OPENROUTER_API_KEY' : 'OPENAI_API_KEY'} trên server.`
            : 'Hệ thống xử lý AI đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
          503
        );
      }
      const model = (
        opts.model ||
        (isOpenRouter ? env.OPENROUTER_MODEL || 'google/gemini-3.5-flash-lite' : env.OPENAI_MODEL || 'gpt-4o-mini')
      ).trim();
      const endpoint = isOpenRouter
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      };
      if (isOpenRouter) {
        headers['HTTP-Referer'] = 'https://viethumanizer.io.vn';
        headers['X-Title'] = 'Viet Humanizer Studio v6.0';
      }

      const upstream = await relayedPost(
        env,
        endpoint,
        headers,
        JSON.stringify({
          model,
          temperature,
          max_tokens: maxTokens,
          messages: [
            ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
            { role: 'user', content: userPrompt },
          ],
        })
      );

      const data = (await upstream.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };
      if (!upstream.ok) {
        return failure(
          verbose
            ? `Lỗi ${isOpenRouter ? 'OpenRouter' : 'OpenAI'} API (${upstream.status}): ${data?.error?.message || 'Không thể xử lý yêu cầu'}`
            : 'Hệ thống AI tạm thời quá tải, vui lòng thử lại sau vài giây.',
          upstream.status
        );
      }
      const text = (data.choices?.[0]?.message?.content || '').trim();
      if (!text) {
        return failure('Hệ thống chưa tạo được kết quả. Vui lòng thử lại.', 502);
      }
      return {
        ok: true,
        text,
        details: { provider, model, usedServerKey: !customKey, usRelay: Boolean(env.GEMINI_RELAY) },
      };
    }

    return failure(`Nhà cung cấp AI không hợp lệ: ${provider}`, 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ AI';
    return failure(`Lỗi xử lý API: ${msg}`, 500);
  }
}
