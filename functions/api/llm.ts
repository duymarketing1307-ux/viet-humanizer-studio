interface Env {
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
  body: string
): Promise<Response> {
  if (env.GEMINI_RELAY) {
    return env.GEMINI_RELAY.fetch('https://relay.internal/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, method: 'POST', headers, body }),
    });
  }
  return fetch(url, { method: 'POST', headers, body });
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
          'Chưa cấu hình GEMINI_API_KEY trên server Cloudflare. Bạn có thể tự nhập Gemini API Key miễn phí trong mục Cài đặt AI (⚙️).',
          401
        );
      }
      const model = (body.model || env.GEMINI_MODEL || 'gemini-4-hydrogen').trim();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const isGen3Or4 = /^gemini-(?:3|4|flash-latest|pro-latest)/i.test(model);
      const isLite = /lite/i.test(model);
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

      const callGeminiOnce = async (thinkingLevel?: 'MINIMAL' | 'LOW' | 'MEDIUM') => {
        const up = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildPayload(thinkingLevel));
        const parsed = (await up.json()) as {
          candidates?: Array<{
            finishReason?: string;
            content?: { parts?: Array<{ text?: string; thought?: boolean }> };
          }>;
          usageMetadata?: { thoughtsTokenCount?: number; candidatesTokenCount?: number };
          error?: { message?: string };
        };
        return { up, parsed };
      };

      // Gemini 3.x / 4.x models default to deep thinking (can exceed 45-60s).
      // Use thinkingLevel: 'MINIMAL' by default for crisp low-latency prose; fallback to 'LOW' or none if unsupported.
      const preferredThinking = body.thinkingLevel || (isGen3Or4 && !isLite ? 'MINIMAL' : undefined);
      let attempt = await callGeminiOnce(preferredThinking);

      if (!attempt.up.ok && attempt.up.status === 503) {
        await new Promise((r) => setTimeout(r, 1500));
        attempt = await callGeminiOnce(preferredThinking);
      }

      if (
        !attempt.up.ok &&
        attempt.up.status === 400 &&
        /thinking/i.test(attempt.parsed?.error?.message || '')
      ) {
        if (preferredThinking === 'MINIMAL') {
          attempt = await callGeminiOnce('LOW');
          if (
            !attempt.up.ok &&
            attempt.up.status === 400 &&
            /thinking/i.test(attempt.parsed?.error?.message || '')
          ) {
            attempt = await callGeminiOnce(undefined);
          }
        } else {
          attempt = await callGeminiOnce(undefined);
        }
      }

      const extractText = (parsed: typeof attempt.parsed) => {
        const parts = parsed.candidates?.[0]?.content?.parts || [];
        const visibleParts = parts.filter((p) => !p.thought && typeof p.text === 'string');
        return (visibleParts.length ? visibleParts : parts).map((p) => p.text || '').join('').trim();
      };

      let text = attempt.up.ok ? extractText(attempt.parsed) : '';
      if (attempt.up.ok && !text && isGen3Or4 && !isLite && preferredThinking !== 'MINIMAL') {
        const retry = await callGeminiOnce('MINIMAL');
        if (retry.up.ok) {
          attempt = retry;
          text = extractText(retry.parsed);
        }
      }

      if (!attempt.up.ok) {
        const rawErr = attempt.parsed?.error?.message || 'Không thể xử lý yêu cầu';
        if (attempt.up.status === 429) {
          return jsonError(
            `Model "${model}" đang chạm giới hạn tốc độ hoặc chỉ dành cho gói trả phí (Billing) trên Google AI Studio. Hãy mở Cài đặt AI (⚙️) và chọn Gemini 4 Hydrogen hoặc Gemini 3.8 Flash trong danh sách Free tier. (Chi tiết: ${rawErr})`,
            429
          );
        }
        return jsonError(`Lỗi Gemini API (${attempt.up.status}): ${rawErr}`, attempt.up.status);
      }

      if (!text) {
        const reason = attempt.parsed.candidates?.[0]?.finishReason || 'UNKNOWN';
        const thoughtTok = attempt.parsed.usageMetadata?.thoughtsTokenCount ?? 0;
        return jsonError(
          `Gemini API (${model}) trả về nội dung trống (finishReason=${reason}, thoughtsTokens=${thoughtTok}). Hãy thử lại hoặc đổi sang Gemini 3.8 Flash / Gemini 3.6 Flash trong Cài đặt AI (⚙️).`,
          502
        );
      }
      return new Response(
        JSON.stringify({
          text,
          provider: 'gemini',
          model,
          usedServerKey: !customKey,
          usRelay: Boolean(env.GEMINI_RELAY),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    if (provider === 'openai' || provider === 'openrouter') {
      const isOpenRouter = provider === 'openrouter';
      const apiKey = customKey || (isOpenRouter ? env.OPENROUTER_API_KEY || '' : env.OPENAI_API_KEY || '').trim();
      if (!apiKey) {
        return jsonError(
          `Chưa cấu hình ${isOpenRouter ? 'OPENROUTER_API_KEY' : 'OPENAI_API_KEY'} trên server. Vui lòng nhập key của bạn trong mục Cài đặt AI (⚙️).`,
          401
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
        headers['HTTP-Referer'] = request.headers.get('Origin') || 'https://viet-humanizer-studio.pages.dev';
        headers['X-Title'] = 'Viet Humanizer Studio v3.1';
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
          `Lỗi ${isOpenRouter ? 'OpenRouter' : 'OpenAI'} API (${upstream.status}): ${data?.error?.message || 'Không thể xử lý yêu cầu'}`,
          upstream.status
        );
      }
      const text = (data.choices?.[0]?.message?.content || '').trim();
      if (!text) {
        return jsonError('API trả về nội dung trống.', 502);
      }
      return new Response(
        JSON.stringify({ text, provider, model, usedServerKey: !customKey, usRelay: Boolean(env.GEMINI_RELAY) }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    return jsonError(`Nhà cung cấp AI không hợp lệ: ${provider}`, 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ AI';
    return jsonError(`Lỗi xử lý API: ${msg}`, 500);
  }
};
