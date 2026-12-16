interface Env {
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
}

function jsonError(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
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
  const maxTokens = typeof body.maxTokens === 'number' ? Math.min(8192, Math.max(512, body.maxTokens)) : 4096;

  try {
    if (provider === 'gemini') {
      const apiKey = customKey || (env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        return jsonError(
          'Chưa cấu hình GEMINI_API_KEY trên server Cloudflare. Bạn có thể tự nhập Gemini API Key miễn phí trong mục Cài đặt (⚙️).',
          401
        );
      }
      const model = (body.model || env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
          },
        }),
      });

      const data = (await upstream.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      };
      if (!upstream.ok) {
        return jsonError(`Lỗi Gemini API (${upstream.status}): ${data?.error?.message || 'Không thể xử lý yêu cầu'}`, upstream.status);
      }
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
      if (!text) {
        return jsonError('Gemini API trả về nội dung trống.', 502);
      }
      return new Response(JSON.stringify({ text, provider: 'gemini', model, usedServerKey: !customKey }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    if (provider === 'openai' || provider === 'openrouter') {
      const isOpenRouter = provider === 'openrouter';
      const apiKey = customKey || (isOpenRouter ? env.OPENROUTER_API_KEY || '' : env.OPENAI_API_KEY || '').trim();
      if (!apiKey) {
        return jsonError(
          `Chưa cấu hình ${isOpenRouter ? 'OPENROUTER_API_KEY' : 'OPENAI_API_KEY'} trên server. Vui lòng nhập key của bạn trong mục Cài đặt (⚙️).`,
          401
        );
      }
      const model = (
        body.model ||
        (isOpenRouter ? env.OPENROUTER_MODEL || 'google/gemini-2.5-flash' : env.OPENAI_MODEL || 'gpt-4o-mini')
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
        headers['X-Title'] = 'Viet Humanizer Studio v3.0';
      }

      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          temperature,
          max_tokens: maxTokens,
          messages: [
            ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
            { role: 'user', content: userPrompt },
          ],
        }),
      });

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
      return new Response(JSON.stringify({ text, provider, model, usedServerKey: !customKey }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    return jsonError(`Nhà cung cấp AI không hợp lệ: ${provider}`, 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ AI';
    return jsonError(`Lỗi xử lý API: ${msg}`, 500);
  }
};
