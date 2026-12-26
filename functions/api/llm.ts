import { generateText, type AiEnv, type AiProviderId } from '../_lib/ai';
import {
  enforceServerQuota,
  getAuthenticatedUser,
  getMonthKey,
  jsonResponse,
  randomHex,
  refundUsage,
  sha256Hex,
} from '../_lib/saas';
import { tokenizeWords } from '../../src/engine/analyzer';
import { MAX_PART_WORDS } from '../../src/engine/longArticle';
import { VOICE_PROFILES, type VoiceProfileId } from '../../src/engine/dictionaries';
import {
  buildHumanizerPrompt,
  HUMANIZER_STEPS,
  type HumanizerStep,
  type HumanizerStepInput,
  type PromptBrandVoice,
} from '../../src/engine/humanizerPrompts';

const MAX_PROMPT_CHARS = 48_000;
const MAX_BODY_BYTES = 400_000;
const RUN_TTL_MS = 20 * 60 * 1000;

/** AI calls one paid rewrite may open after its fact sheet. */
const RUN_CALLS = {
  draft: { column: 'draft_calls', max: 1 },
  repair: { column: 'repair_calls', max: 2 },
  critic: { column: 'critic_calls', max: 1 },
  surgery: { column: 'surgery_calls', max: 1 },
} as const;

interface AiRunRow {
  month_key: string;
  source_words: number;
  source_chars: number;
}

/** Same count the editor shows. The length floor stops text without spaces from passing as short. */
function countWords(text: string): number {
  return Math.max(tokenizeWords(text).length, Math.ceil(text.length / 12));
}

function readText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function readList(value: unknown, items: number, max: number): string[] {
  return Array.isArray(value)
    ? value
        .slice(0, items)
        .map((v) => readText(v, max))
        .filter(Boolean)
    : [];
}

function readBrandVoice(value: unknown): PromptBrandVoice | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  return {
    name: readText(v.name, 120),
    toneRule: readText(v.toneRule, 1500),
    bannedPhrases: readList(v.bannedPhrases, 80, 80),
    preferredTerms: readList(v.preferredTerms, 80, 120),
    sampleExcerpt: readText(v.sampleExcerpt, 3000),
  };
}

function readCount(value: unknown): number {
  return Math.min(20, Math.max(1, Math.floor(Number(value)) || 1));
}

function tooLong(): Response {
  return jsonResponse({ error: 'Nội dung quá dài (> 48.000 ký tự). Vui lòng chia nhỏ bài viết.' }, 413);
}

/** Runs one step of the rewrite pipeline. A credit is spent on the first step only. */
export const onRequestPost: PagesFunction<AiEnv> = async ({ request, env }) => {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) return tooLong();
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
    if (!body || typeof body !== 'object') throw new Error();
  } catch {
    return jsonResponse({ error: 'Payload JSON không hợp lệ.' }, 400);
  }

  const step = body.step as HumanizerStep;
  if (!HUMANIZER_STEPS.includes(step)) {
    return jsonResponse({ error: 'Phiên bản trang đã cũ. Vui lòng tải lại trang (F5) rồi thử lại.' }, 400);
  }

  const customKey = (request.headers.get('X-Custom-Api-Key') || '').trim();
  const usingByok = Boolean(customKey);
  const sourceText = readText(body.sourceText, MAX_PROMPT_CHARS + 1);
  const input: HumanizerStepInput = {
    step,
    voiceId: (VOICE_PROFILES.some((v) => v.id === body.voiceId) ? body.voiceId : VOICE_PROFILES[0].id) as VoiceProfileId,
    brandVoice: readBrandVoice(body.brandVoice),
    keywords: readList(body.keywords, 30, 120),
    words: step === 'factsheet' ? countWords(sourceText) : Math.min(12_000, Math.max(1, Number(body.words) || 1)),
    sourceText,
    factSheet: readText(body.factSheet, MAX_PROMPT_CHARS + 1),
    draft: readText(body.draft, MAX_PROMPT_CHARS + 1),
    report: readText(body.report, 12_000),
    includeFactSheet: body.includeFactSheet === true,
    parts: readCount(body.parts),
    part: Math.min(readCount(body.part), readCount(body.parts)),
  };
  const required = step === 'factsheet' ? input.sourceText : step === 'draft' ? input.factSheet : input.draft;
  if (!required) return jsonResponse({ error: 'Thiếu nội dung đầu vào.' }, 400);

  // A longer text would come back shortened. Current pages split it, one credit per part.
  if (step === 'factsheet' && input.words > MAX_PART_WORDS) {
    return jsonResponse({ error: 'Phiên bản trang đã cũ. Vui lòng tải lại trang (F5) rồi thử lại.' }, 400);
  }

  // Reject oversized work before a credit is spent.
  const promptLength = () => {
    const p = buildHumanizerPrompt(input);
    return p.systemPrompt.length + p.userPrompt.length;
  };
  if (promptLength() > MAX_PROMPT_CHARS) return tooLong();

  const metered = !usingByok && Boolean(env.DB);
  let user = null;
  let runId: string | undefined;
  let runHash = '';
  let run: AiRunRow | null = null;

  if (step === 'factsheet' || !metered) {
    const gate = await enforceServerQuota({
      request,
      env,
      kind: 'humanize',
      wordCount: input.words,
      consume: step === 'factsheet',
      usingByok,
    });
    if (!gate.ok) return gate.response;
    user = gate.user;
    if (metered && user && env.DB) {
      runId = randomHex(32);
      runHash = await sha256Hex(runId);
      run = { month_key: getMonthKey(), source_words: input.words, source_chars: sourceText.length };
      await env.DB.prepare(
        `INSERT INTO ai_runs (id_hash, user_id, month_key, source_words, source_chars, expires_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
        .bind(runHash, user.id, run.month_key, run.source_words, run.source_chars, Date.now() + RUN_TTL_MS)
        .run();
    }
  } else {
    user = await getAuthenticatedUser(request, env);
    if (!user) return jsonResponse({ error: 'Phiên đăng nhập đã hết hạn.', code: 'AUTH_REQUIRED' }, 401);
    runId = readText(body.runId, 64);
    runHash = await sha256Hex(runId);
    const { column, max } = RUN_CALLS[step];
    run =
      (await env.DB!.prepare(
        `UPDATE ai_runs SET ${column} = ${column} + 1
         WHERE id_hash = ? AND user_id = ? AND expires_at > ? AND refunded = 0 AND ${column} < ?
         ${step === 'draft' ? '' : 'AND delivered = 1'}
         RETURNING month_key, source_words, source_chars`
      )
        .bind(runHash, user.id, Date.now(), max)
        .first<AiRunRow>()) ?? null;
    if (!run) {
      return jsonResponse(
        { error: 'Lượt viết lại này đã hết hạn hoặc đã hoàn tất. Vui lòng bấm viết lại từ đầu.', code: 'RUN_CLOSED' },
        409
      );
    }
    input.words = run.source_words;
    // A step works on this article, so its text cannot be far larger than the source.
    const maxChars = run.source_chars * 2 + 6000;
    if (input.draft.length > maxChars || input.factSheet.length > maxChars || input.sourceText.length > maxChars) return tooLong();
  }

  const isAdmin = user?.role === 'admin';
  const mayChooseModel = isAdmin || usingByok;
  const result = await generateText(env, {
    feature: 'humanize',
    job: step === 'draft' ? 'write' : 'support',
    ...buildHumanizerPrompt(input),
    thinkingLevel: 'MINIMAL',
    customKey,
    verbose: isAdmin,
    ...(mayChooseModel
      ? { provider: (body.provider as AiProviderId) || undefined, model: readText(body.model, 160) || undefined }
      : {}),
  });

  if (!result.ok) {
    // The customer has no article yet, so the failed attempt must not cost a credit.
    if (run && env.DB && (step === 'factsheet' || step === 'draft')) {
      const refunded = await env.DB.prepare(
        'UPDATE ai_runs SET refunded = 1 WHERE id_hash = ? AND refunded = 0 RETURNING id_hash'
      )
        .bind(runHash)
        .first();
      if (refunded) await refundUsage(env, user, 'humanize', run.source_words, run.month_key);
    }
    return jsonResponse({ error: result.error }, result.status);
  }

  if (step === 'draft' && run && env.DB) {
    await env.DB.prepare('UPDATE ai_runs SET delivered = 1 WHERE id_hash = ?').bind(runHash).run();
  }
  return jsonResponse({ text: result.text, runId, ...(isAdmin ? result.details : {}) });
};
