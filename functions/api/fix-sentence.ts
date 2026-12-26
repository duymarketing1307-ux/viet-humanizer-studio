import { recordAiUsage, type GeminiUsage } from '../_lib/aiCost';
import { withinRateLimit } from '../_lib/security';
import { enforceServerQuota, jsonResponse, rateLimitedResponse, type SaasEnv } from '../_lib/saas';
import type { PlanId } from '../../src/engine/plans';

interface Env extends SaasEnv {
  GEMINI_RELAY?: Fetcher;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

/** Fair-use ceiling. It sits far above normal editing and stops scripted calls. */
const FIXES_PER_DAY: Record<PlanId, number> = { free: 0, trial: 100, pro: 500, premium: 2000, agency: 3000 };
const FIXES_PER_MINUTE = 20;

interface FixSentenceRequest {
  sentence: string;
  mode: 'ai' | 'plagiarism';
  issues?: string[];
  sourceExcerpt?: string;
  surroundingContext?: string;
  voiceRule?: string;
  bannedPhrases?: string[];
  keywords?: string[];
  model?: string;
}

async function relayedPost(
  env: Env,
  url: string,
  headers: Record<string, string>,
  body: string,
  timeoutMs = 18000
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
  let body: FixSentenceRequest;
  try {
    body = (await request.json()) as FixSentenceRequest;
  } catch {
    return jsonResponse({ error: 'Dữ liệu JSON không hợp lệ.' }, 400);
  }

  const sentence = (body.sentence || '').trim();
  if (sentence.length < 10) {
    return jsonResponse({ error: 'Câu cần sửa quá ngắn (tối thiểu 10 ký tự).' }, 400);
  }
  if (sentence.length > 1600) {
    return jsonResponse({ error: 'Đoạn cần sửa tại chỗ tối đa 1.600 ký tự.' }, 413);
  }

  const customKey = (request.headers.get('X-Custom-Api-Key') || '').trim();
  const usingByok = Boolean(customKey);

  // Surgical single-sentence fix does NOT burn a full-article humanize credit,
  // but requires Trial / Pro / Premium / Agency plan (or Admin / BYOK).
  const gate = await enforceServerQuota({
    request,
    env,
    kind: 'humanize',
    wordCount: 50,
    consume: false,
    usingByok,
  });
  if (!gate.ok) return gate.response;

  if (!usingByok && gate.user && gate.user.role !== 'admin' && !gate.user.limits.allowSurgicalFix) {
    return jsonResponse(
      {
        error:
          'Tính năng Sửa nhanh từng câu 1 chạm dành cho gói Dùng thử Pro / Pro / Premium / Agency. Nâng cấp ngay để sửa lỗi đạo văn & mùi AI trong 4 giây!',
        code: 'UPGRADE_REQUIRED',
      },
      403
    );
  }

  if (!usingByok && env.DB && gate.user && gate.user.role !== 'admin') {
    const allowed = await withinRateLimit(env.DB, [
      { scope: 'fix-minute', id: gate.user.id, limit: FIXES_PER_MINUTE, windowSeconds: 60 },
      { scope: 'fix-day', id: gate.user.id, limit: FIXES_PER_DAY[gate.user.plan], windowSeconds: 86400 },
    ]);
    if (!allowed) {
      return rateLimitedResponse('Bạn đang sửa câu quá nhanh hoặc đã chạm mức sử dụng hợp lý trong ngày. Vui lòng thử lại sau.');
    }
  }

  const apiKey = customKey || (env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse({ error: 'Hệ thống xử lý AI đang tạm bảo trì. Vui lòng thử lại sau.' }, 503);
  }

  const isPlag = body.mode === 'plagiarism';
  const issuesList = Array.isArray(body.issues) ? body.issues.slice(0, 6).map((v) => String(v).slice(0, 300)) : [];
  const banned = Array.isArray(body.bannedPhrases) ? body.bannedPhrases.slice(0, 20).map((v) => String(v).slice(0, 80)) : [];
  const keywords = Array.isArray(body.keywords) ? body.keywords.slice(0, 10).map((v) => String(v).slice(0, 120)) : [];
  const voiceRule = String(body.voiceRule || '').slice(0, 1500);

  const systemPrompt = isPlag
    ? `Bạn là Biên tập viên Tiếng Việt chuyên gỡ trùng lặp đạo văn chuẩn SEO Google.
Nhiệm vụ: Viết lại DUY NHẤT câu văn được cung cấp sao cho:
1. Giữ nguyên 100% con số, tên riêng, địa danh, ngày tháng và ý nghĩa thực tế.
2. Thay đổi triệt để cấu trúc ngữ pháp, thứ tự mệnh đề và từ vựng so với cả câu gốc lẫn đoạn nguồn bị trùng (tỷ lệ trùng 3-gram phải giảm xuống gần 0%).
3. Tự nhiên như người viết thực địa, KHÔNG dùng cụm chuyển ý AI ("trong bối cảnh", "đáng chú ý", "hơn nữa", "bên cạnh đó", "không chỉ... mà còn...", "nhìn chung", "tóm lại"), KHÔNG dùng dấu gạch ngang dài "—".
4. ${voiceRule ? `Giọng văn mục tiêu: ${voiceRule}` : 'Giọng văn trực diện, súc tích, rõ ràng.'}
${banned.length ? `5. CẤM TUYỆT ĐỐI các từ sau: ${banned.join(', ')}.` : ''}
Chỉ trả về DUY NHẤT 1 câu (hoặc tối đa 2 câu ngắn gọn nếu cần tách nhịp) đã viết lại hoàn chỉnh — KHÔNG giải thích, KHÔNG ngoặc kép bọc ngoài, KHÔNG lời mở đầu.`
    : `Bạn là Biên tập viên Khử mùi AI & Google E-E-A-T tiếng Việt.
Nhiệm vụ: Sửa DUY NHẤT câu văn được gắn cờ dưới đây sao cho 100% tự nhiên như phóng viên/chuyên gia viết thật:
1. Xử lý triệt để toàn bộ lỗi đã chỉ ra (xóa cụm AI sáo rỗng, câu chốt thắt nơ, danh từ đệm, dẫn nguồn mơ hồ, hoặc cam kết phóng đại YMYL).
2. Giữ nguyên 100% mọi con số, diện tích, địa chỉ, pháp nhân, mốc thời gian và từ khóa SEO liên quan.
3. Đặt chủ thể cụ thể + động từ trực diện; độ dài súc tích, tránh dấu gạch ngang dài "—", tránh câu hỏi tu từ.
4. ${voiceRule ? `Giọng văn mục tiêu: ${voiceRule}` : 'Giọng văn thực tế, sắc nét, có dữ kiện.'}
${banned.length ? `5. CẤM TUYỆT ĐỐI các từ công ty cấm: ${banned.join(', ')}.` : ''}
Chỉ trả về DUY NHẤT câu đã sửa sạch sẽ — KHÔNG giải thích, KHÔNG ngoặc kép bọc ngoài, KHÔNG đánh số.`;

  const userPrompt = [
    `CÂU CẦN SỬA:\n${sentence}`,
    issuesList.length ? `LỖI CẦN KHẮC PHỤC:\n- ${issuesList.join('\n- ')}` : '',
    isPlag && body.sourceExcerpt ? `ĐOẠN NGUỒN BỊ TRÙNG (PHẢI TRÁNH LẶP CẤU TRÚC & CỤM TỪ):\n${body.sourceExcerpt.slice(0, 600)}` : '',
    body.surroundingContext ? `NGỮ CẢNH ĐOẠN VĂN XUNG QUANH (chỉ tham khảo mạch văn, KHÔNG viết lại cả đoạn):\n${body.surroundingContext.slice(0, 500)}` : '',
    keywords.length ? `TỪ KHÓA SEO CẦN GIỮ NẾU CÓ TRONG CÂU: ${keywords.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const mayChooseModel = usingByok || gate.user?.role === 'admin';
  const models = [
    ((mayChooseModel && body.model) || env.GEMINI_MODEL || 'gemini-4-hydrogen').trim(),
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

  let lastErr = 'Hệ thống AI tạm bận.';
  for (const m of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const isGen3Or4 = /^gemini-(?:3|4|flash-latest)/i.test(m);
    const isLite = /lite/i.test(m);
    const buildBody = (useThinking: boolean) =>
      JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: isPlag ? 0.82 : 0.72,
          maxOutputTokens: 640,
          ...(useThinking ? { thinkingConfig: { thinkingLevel: 'MINIMAL' } } : {}),
        },
      });
    try {
      let up = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildBody(isGen3Or4 && !isLite), 16000);
      let raw = await up.text();
      if (!up.ok && up.status === 400 && /thinking/i.test(raw)) {
        up = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildBody(false), 16000);
        raw = await up.text();
      }
      if (!up.ok) {
        lastErr = `HTTP ${up.status}`;
        continue;
      }
      const parsed = JSON.parse(raw) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
        usageMetadata?: GeminiUsage;
      };
      if (!customKey) await recordAiUsage(env, 'fix_sentence', m, parsed.usageMetadata);
      const parts = parsed.candidates?.[0]?.content?.parts || [];
      const vis = parts.filter((p) => !p.thought && typeof p.text === 'string');
      let rewritten = (vis.length ? vis : parts).map((p) => p.text || '').join('').trim();
      rewritten = rewritten
        .replace(/^```(?:text|markdown|md)?\s*\n?/i, '')
        .replace(/\n?```\s*$/i, '')
        .replace(/^["“]|["”]$/g, '')
        .trim();
      if (rewritten.length >= 8) {
        return jsonResponse({ rewritten }, 200);
      }
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'Timeout';
    }
  }

  return jsonResponse(
    { error: `Không thể sửa câu lúc này (${lastErr}). Vui lòng bấm thử lại sau vài giây.` },
    502
  );
};
