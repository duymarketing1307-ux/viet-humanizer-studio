import {
  createPipelineToken,
  enforceServerQuota,
  getAuthenticatedUser,
  verifyPipelineToken,
  type SaasEnv,
} from '../_lib/saas';

interface Env extends SaasEnv {
  GEMINI_RELAY?: Fetcher;
  DEFAULT_PROVIDER?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
}

interface LlmRequestBody {
  provider?: 'gemini' | 'openai' | 'openrouter';
  model?: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  thinkingLevel?: 'MINIMAL' | 'LOW' | 'MEDIUM';
}

function jsonError(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function relayedPost(
  env: Env,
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

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: LlmRequestBody;
  try {
    body = (await request.json()) as LlmRequestBody;
  } catch {
    return jsonError('Payload JSON không hợp lệ.', 400);
  }

  const systemPrompt = (body.systemPrompt || '').trim();
  const userPrompt = (body.userPrompt || '').trim();
  if (!userPrompt) {
    return jsonError('Thiếu nội dung đầu vào (userPrompt).', 400);
  }
  if (systemPrompt.length + userPrompt.length > 48000) {
    return jsonError('Nội dung quá dài (> 48.000 ký tự). Vui lòng chia nhỏ bài viết.', 413);
  }

  const customKey = (request.headers.get('X-Custom-Api-Key') || '').trim();
  const usingByok = Boolean(customKey);
  const billingPhase = (request.headers.get('X-Billing-Phase') || 'start').trim().toLowerCase();
  const incomingPipeToken = (request.headers.get('X-Pipeline-Token') || '').trim();
  const wordCountHeader = Number(request.headers.get('X-Word-Count') || '0');
  const approxWords =
    Number.isFinite(wordCountHeader) && wordCountHeader > 0
      ? Math.round(wordCountHeader)
      : Math.max(1, Math.round(userPrompt.split(/\s+/).length));

  let consumeCredit = true;
  if (!usingByok && env.DB && billingPhase === 'continue' && incomingPipeToken) {
    const curUser = await getAuthenticatedUser(request, env);
    if (curUser && (await verifyPipelineToken(request, curUser.id, incomingPipeToken))) {
      consumeCredit = false;
    }
  }

  const gate = await enforceServerQuota({
    request,
    env,
    kind: 'humanize',
    wordCount: approxWords,
    consume: consumeCredit,
    usingByok,
  });
  if (!gate.ok) {
    return gate.response;
  }
  const issuedPipelineToken =
    !usingByok && gate.user
      ? consumeCredit
        ? await createPipelineToken(request, gate.user.id)
        : incomingPipeToken
      : undefined;

  const isAdminUser = gate.user?.role === 'admin';
  const provider =
    body.provider ||
    (env.DEFAULT_PROVIDER as 'gemini' | 'openai' | 'openrouter' | undefined) ||
    'gemini';
  const temperature = typeof body.temperature === 'number' ? Math.min(1.2, Math.max(0.1, body.temperature)) : 0.75;
  const maxTokens = typeof body.maxTokens === 'number' ? Math.min(16384, Math.max(512, body.maxTokens)) : 6144;

  try {
    if (provider === 'gemini') {
      const apiKey = customKey || (env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        return jsonError(
          isAdminUser
            ? 'Chưa cấu hình GEMINI_API_KEY trên server Cloudflare. Hãy kiểm tra biến môi trường hoặc nhập key trong Cài đặt AI.'
            : 'Hệ thống xử lý AI đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
          503
        );
      }
      const requestedModel = (body.model || env.GEMINI_MODEL || 'gemini-4-hydrogen').trim();

      type GeminiParsed = {
        candidates?: Array<{
          finishReason?: string;
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
        usageMetadata?: { thoughtsTokenCount?: number; candidatesTokenCount?: number };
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
            return { ok: up.ok, status: up.status, parsed, timedOut: false };
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Timeout kết nối Gemini';
            const isTimeout = /abort|timeout|timed out/i.test(msg);
            return {
              ok: false,
              status: isTimeout ? 504 : 502,
              parsed: { error: { message: msg } } as GeminiParsed,
              timedOut: isTimeout,
            };
          }
        };

        const preferredThinking = body.thinkingLevel || (isGen3Or4 && !isLite ? 'MINIMAL' : undefined);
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

      let result = await runModelAttempt(requestedModel, 26000);

      // Automatic failover on transient Google overload/stall (503 / 504 / 524 / empty output)
      // OR per-minute Free-tier RPM throttling on non-paid models (excludes paid-only limit:0 models).
      const isPaidOnlyModel = /pro|neon|carbon/i.test(requestedModel);
      const isFreeTierRpmThrottle = (r: typeof result) =>
        r.status === 429 &&
        !isPaidOnlyModel &&
        !/limit:\s*0\b/i.test(r.parsed?.error?.message || '');

      const isTransientFailure = (r: typeof result) =>
        r.timedOut ||
        r.status === 503 ||
        r.status === 504 ||
        r.status === 524 ||
        (r.ok && !r.text) ||
        isFreeTierRpmThrottle(r);

      if (isTransientFailure(result)) {
        const fallbackChain = [
          'gemini-3.8-flash',
          'gemini-3.5-flash',
          'gemini-3-flash-preview',
          'gemini-3.5-flash-lite',
          'gemini-flash-latest',
          'gemini-3.1-flash-lite',
        ].filter((m) => m !== requestedModel);
        for (const fbModel of fallbackChain) {
          const fbRes = await runModelAttempt(fbModel, 20000);
          if (fbRes.ok && fbRes.text) {
            result = fbRes;
            break;
          }
        }
      }

      if (!result.ok) {
        const rawErr = result.parsed?.error?.message || 'Không thể xử lý yêu cầu';
        if (result.status === 429) {
          return jsonError(
            isAdminUser
              ? `Model "${requestedModel}" chạm giới hạn RPM/Billing (429): ${rawErr}`
              : 'Hệ thống đang có lượng truy cập cao. Vui lòng chờ 15–30 giây rồi bấm thử lại.',
            429
          );
        }
        return jsonError(
          isAdminUser
            ? `Lỗi Gemini API (${result.status}): ${rawErr}`
            : 'Hệ thống AI tạm thời quá tải, vui lòng bấm thử lại sau vài giây.',
          result.status
        );
      }

      if (!result.text) {
        const reason = result.parsed.candidates?.[0]?.finishReason || 'UNKNOWN';
        const thoughtTok = result.parsed.usageMetadata?.thoughtsTokenCount ?? 0;
        return jsonError(
          isAdminUser
            ? `Gemini API (${result.model}) trả về nội dung trống (finishReason=${reason}, thoughtsTokens=${thoughtTok}).`
            : 'Hệ thống chưa tạo được kết quả cho đoạn này. Vui lòng bấm thử lại.',
          502
        );
      }

      return new Response(
        JSON.stringify({
          text: result.text,
          ...(isAdminUser
            ? {
                provider: 'gemini',
                model: result.model,
                fallbackFrom: result.model !== requestedModel ? requestedModel : undefined,
                usedServerKey: !customKey,
                usRelay: Boolean(env.GEMINI_RELAY),
              }
            : {}),
          pipelineToken: issuedPipelineToken,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    if (provider === 'openai' || provider === 'openrouter') {
      const isOpenRouter = provider === 'openrouter';
      const apiKey = customKey || (isOpenRouter ? env.OPENROUTER_API_KEY || '' : env.OPENAI_API_KEY || '').trim();
      if (!apiKey) {
        return jsonError(
          isAdminUser
            ? `Chưa cấu hình ${isOpenRouter ? 'OPENROUTER_API_KEY' : 'OPENAI_API_KEY'} trên server.`
            : 'Hệ thống xử lý AI đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
          503
        );
      }
      const model = (
        body.model ||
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
        headers['HTTP-Referer'] = request.headers.get('Origin') || 'https://viethumanizer.io.vn';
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
        return jsonError(
          isAdminUser
            ? `Lỗi ${isOpenRouter ? 'OpenRouter' : 'OpenAI'} API (${upstream.status}): ${data?.error?.message || 'Không thể xử lý yêu cầu'}`
            : 'Hệ thống AI tạm thời quá tải, vui lòng thử lại sau vài giây.',
          upstream.status
        );
      }
      const text = (data.choices?.[0]?.message?.content || '').trim();
      if (!text) {
        return jsonError('Hệ thống chưa tạo được kết quả. Vui lòng thử lại.', 502);
      }
      return new Response(
        JSON.stringify({
          text,
          ...(isAdminUser
            ? { provider, model, usedServerKey: !customKey, usRelay: Boolean(env.GEMINI_RELAY) }
            : {}),
          pipelineToken: issuedPipelineToken,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    return jsonError(`Nhà cung cấp AI không hợp lệ: ${provider}`, 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ AI';
    return jsonError(`Lỗi xử lý API: ${msg}`, 500);
  }
};
