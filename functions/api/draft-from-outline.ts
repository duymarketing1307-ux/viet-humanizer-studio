import { recordAiUsage, type GeminiUsage } from '../_lib/aiCost';
import { enforceServerQuota, jsonResponse, refundUsage, type SaasEnv } from '../_lib/saas';

interface Env extends SaasEnv {
  GEMINI_RELAY?: Fetcher;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

interface DraftFromOutlineRequest {
  keyword: string;
  h1: string;
  answerFirstIntro: string;
  h2Sections: Array<{ heading: string; intent?: string; keyPoints?: string[]; h3List?: string[] }>;
  requiredEntities?: string[];
  faqQuestions?: string[];
  targetWordCount?: number;
  voiceName?: string;
  voiceRule?: string;
  bannedPhrases?: string[];
  model?: string;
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

function toVietnameseSlug(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (Number(request.headers.get('Content-Length')) > 60_000) {
    return jsonResponse({ error: 'Dàn ý quá dài. Vui lòng rút gọn.' }, 413);
  }
  let body: DraftFromOutlineRequest;
  try {
    body = (await request.json()) as DraftFromOutlineRequest;
  } catch {
    return jsonResponse({ error: 'Dữ liệu JSON không hợp lệ.' }, 400);
  }

  const keyword = (body.keyword || '').trim();
  if (keyword.length < 2) {
    return jsonResponse({ error: 'Thiếu từ khóa SEO chính.' }, 400);
  }

  const customKey = (request.headers.get('X-Custom-Api-Key') || '').trim();
  const usingByok = Boolean(customKey);
  const targetWords = Math.max(700, Math.min(2800, Number(body.targetWordCount) || 1200));

  const gate = await enforceServerQuota({
    request,
    env,
    kind: 'humanize',
    wordCount: targetWords,
    consume: true,
    usingByok,
  });
  if (!gate.ok) return gate.response;

  const apiKey = customKey || (env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse({ error: 'Hệ thống xử lý AI đang tạm bảo trì.' }, 503);
  }

  const entities = Array.isArray(body.requiredEntities) ? body.requiredEntities.slice(0, 24) : [];
  const faqs = Array.isArray(body.faqQuestions) ? body.faqQuestions.slice(0, 6) : [];
  const banned = Array.isArray(body.bannedPhrases) ? body.bannedPhrases.slice(0, 20) : [];
  const sectionsText = (body.h2Sections || [])
    .slice(0, 8)
    .map(
      (s, i) =>
        `${i + 1}. ## ${s.heading}${s.intent ? ` (Ý định: ${s.intent})` : ''}${
          s.h3List?.length ? `\n   H3 gợi ý: ${s.h3List.join(' | ')}` : ''
        }${s.keyPoints?.length ? `\n   Ý cần triển khai: ${s.keyPoints.join('; ')}` : ''}`
    )
    .join('\n');

  const systemPrompt = `Bạn là Chuyên gia viết Content SEO Google E-E-A-T & AI Overviews tiếng Việt tự nhiên như người viết thực địa.
Quy tắc viết bắt buộc:
1. Mở bài Answer-First ngay 2 câu đầu (45–70 từ), gọi thẳng từ khóa "${keyword}", KHÔNG mở bài vòng vo ("Trong bối cảnh...", "Thị trường hiện nay...").
2. Cấu trúc cây tiêu đề sạch: đúng 1 thẻ "# H1", các thẻ "## H2" và "### H3" bám đúng dàn ý; cuối bài có mục "## Câu hỏi thường gặp" (FAQ) trả lời trực diện ngắn gọn.
3. Nhịp câu & đoạn tự nhiên: gom 3–4 câu/đoạn (~60–115 từ), cài câu dữ kiện ngắn 9–13 từ xen kẽ câu phân tích 24–34 từ; TUYỆT ĐỐI cấm cụm AI ("trong bối cảnh", "đáng chú ý", "hơn nữa", "bên cạnh đó", "không chỉ... mà còn...", "nhìn chung", "tóm lại", "vị trí đắc địa", "hứa hẹn mang đến", "theo các chuyên gia"), cấm dấu gạch ngang dài "—" và cấm bullet "- **Tiêu đề:**".
4. Trung thực 2 chiều (E-E-A-T Trustworthiness): phân biệt rõ thông tin đã xác nhận và lưu ý/điều kiện thực tế; nếu thiếu số liệu cụ thể của doanh nghiệp thì đánh dấu chỗ điền rõ ràng dạng [Cập nhật số liệu thực tế] thay vì bịa số.
5. Phủ tự nhiên các thực thể/thuật ngữ Top 5 Google được cung cấp (mật độ từ khóa chính 0.8%–2.2%, không nhồi nhét).
6. ${body.voiceRule ? `Phong cách viết: ${body.voiceRule}` : 'Phong cách báo chí/thực địa sắc nét, đi thẳng trọng tâm.'}
${banned.length ? `7. TỪ CẤM CÔNG TY (0 lần xuất hiện): ${banned.join(', ')}.` : ''}
Xuất DUY NHẤT bài viết hoàn chỉnh bằng Markdown sạch, không kèm lời dẫn.`;

  const userPrompt = `TỪ KHÓA CHÍNH: "${keyword}"
TIÊU ĐỀ H1 ĐỀ XUẤT: ${body.h1 || keyword}
ĐỘ DÀI MỤC TIÊU: khoảng ${targetWords} từ
ĐOẠN MỞ BÀI ANSWER-FIRST GỢI Ý:
${body.answerFirstIntro || '(Tự mở bài Answer-First trực diện 45–70 từ)'}

CÁC MỤC H2/H3 CẦN TRIỂN KHAI:
${sectionsText || '(Tự lập 4–5 thẻ H2 sâu sắc theo ý định tìm kiếm)'}

THỰC THỂ / THUẬT NGỮ TOP 5 ĐỐI THỦ CẦN PHỦ TỰ NHIÊN:
${entities.length ? entities.join(', ') : '(Tự dùng thuật ngữ chuyên ngành chính xác)'}

CÂU HỎI FAQ CẦN GIẢI ĐÁP NGẮN GỌN CUỐI BÀI:
${faqs.length ? faqs.map((q) => `- ${q}`).join('\n') : '(Tạo 3–4 câu hỏi thực tế nhất của người đọc)'}

Hãy viết hoàn chỉnh bài viết SEO chuẩn E-E-A-T bằng Markdown.`;

  const mayChooseModel = usingByok || gate.user?.role === 'admin';
  const models = [
    ((mayChooseModel && body.model) || env.GEMINI_MODEL || 'gemini-4-hydrogen').trim(),
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

  let lastErr = 'Hệ thống AI tạm quá tải.';
  for (const m of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const isGen3Or4 = /^gemini-(?:3|4|flash-latest)/i.test(m);
    const isLite = /lite/i.test(m);
    const buildBody = (useThinking: boolean) =>
      JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.72,
          maxOutputTokens: Math.min(8192, Math.max(3072, targetWords * 5)),
          ...(useThinking ? { thinkingConfig: { thinkingLevel: 'MINIMAL' } } : {}),
        },
      });
    try {
      let up = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildBody(isGen3Or4 && !isLite), 28000);
      let raw = await up.text();
      if (!up.ok && up.status === 400 && /thinking/i.test(raw)) {
        up = await relayedPost(env, url, { 'Content-Type': 'application/json' }, buildBody(false), 28000);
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
      if (!customKey) await recordAiUsage(env, 'outline_draft', m, parsed.usageMetadata);
      const parts = parsed.candidates?.[0]?.content?.parts || [];
      const vis = parts.filter((p) => !p.thought && typeof p.text === 'string');
      let draft = (vis.length ? vis : parts).map((p) => p.text || '').join('').trim();
      if (draft.startsWith('```')) {
        draft = draft.replace(/^```(?:markdown|md|text)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
      }
      if (draft.length >= 200) {
        const h1Match = draft.match(/^#\s+(.+)$/m);
        const metaTitle = (h1Match ? h1Match[1].trim() : body.h1 || keyword).slice(0, 65);
        const firstPara = draft
          .replace(/^#.*$/gm, '')
          .split(/\n{2,}/)
          .map((p) => p.replace(/[*_`[\]()#]/g, '').trim())
          .find((p) => p.length > 50);
        const metaDescription = (body.answerFirstIntro || firstPara || metaTitle).replace(/\s+/g, ' ').trim().slice(0, 155);
        const slug = toVietnameseSlug(keyword || metaTitle);
        return jsonResponse({ draft, metaTitle, metaDescription, slug }, 200);
      }
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'Timeout';
    }
  }

  if (!usingByok) await refundUsage(env, gate.user, 'humanize', targetWords);
  return jsonResponse({ error: `Không thể tạo bài nháp lúc này (${lastErr}). Vui lòng thử lại.` }, 502);
};
