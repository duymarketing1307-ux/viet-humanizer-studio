import { analyzeText, type AuditReport } from './analyzer';
import type { GrowthPublicConfig } from './analytics';
import { VOICE_PROFILES, type VoiceProfileId } from './dictionaries';
import type { HumanizerStep } from './humanizerPrompts';
import { PARTS_AT_ONCE, splitArticle } from './longArticle';
import type { BrandVoiceProfile } from './studioStorage';

export type AiProvider = 'gemini' | 'openai' | 'openrouter';

export interface ServerStatus {
  version: string;
  saasAuthEnabled?: boolean;
  serverKeyConfigured: boolean;
  usRelayActive?: boolean;
  serperConfigured?: boolean;
  providers: Record<AiProvider, boolean>;
  defaultProvider: AiProvider;
  defaultModels: Record<AiProvider, string>;
  growthConfig?: GrowthPublicConfig;
}

export class ApiGateError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiGateError';
    this.status = status;
    this.code = code;
  }
}

export interface DiscoveredModel {
  id: string;
  displayName: string;
  tierHint: 'recommended' | 'pro' | 'fast' | 'other';
  description: string;
}

export interface ModelsResponse {
  models: DiscoveredModel[];
  recommendedModel: string;
  usRelayActive?: boolean;
  error?: string;
}

export interface LlmConfig {
  provider: AiProvider;
  model: string;
  customApiKey?: string;
  /** Reports how long each AI step took and, for admins, which model answered. */
  onStep?: (info: string) => void;
}

export interface PipelineProgress {
  phase: 'audit' | 'factsheet' | 'draft' | 'critic' | 'surgery' | 'done';
  label: string;
  detail: string;
  percent: number;
}

export interface PipelineResult {
  beforeAudit: AuditReport;
  factSheet: string;
  finalText: string;
  afterAudit: AuditReport;
  criticVerdict: string;
  passesUsed: number;
  /** Parts of a long article that failed and still hold the original text. */
  unfinishedParts: number[];
}

async function callStep(
  cfg: LlmConfig,
  step: HumanizerStep,
  payload: Record<string, unknown>,
  runId?: string
): Promise<{ text: string; runId?: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.customApiKey && cfg.customApiKey.trim()) {
    headers['X-Custom-Api-Key'] = cfg.customApiKey.trim();
  }

  const startedAt = Date.now();
  const res = await fetch('/api/llm', {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...payload, step, runId, provider: cfg.provider, model: cfg.model }),
  });

  const data = (await res.json()) as {
    text?: string;
    error?: string;
    code?: string;
    runId?: string;
    model?: string;
    fallbackFrom?: string;
    fallbackReasons?: string[];
  };
  const model = data.fallbackReasons
    ? `${data.model}, sau khi lỗi ở ${data.fallbackReasons.join(' | ')}`
    : data.model || `lỗi ${res.status}`;
  cfg.onStep?.(`P${payload.part} ${step}: ${Math.round((Date.now() - startedAt) / 1000)}s (${model})`);
  if (!res.ok || !data.text) {
    throw new ApiGateError(data.error || `Lỗi kết nối AI API (${res.status})`, res.status, data.code);
  }
  return { text: data.text.trim(), runId: data.runId };
}

function cleanMarkdownOutput(raw: string): string {
  let txt = raw.trim();
  if (txt.startsWith('```')) {
    txt = txt.replace(/^```(?:markdown|md|text)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
  }
  return txt;
}

function formatAuditIssuesForPrompt(audit: AuditReport): string {
  const lines: string[] = [
    `Tổng điểm 5 trục hiện tại: ${audit.humanScore}/100 | Nguy cơ báo oan AI: ${audit.falseFlagRiskPct}% (mục tiêu <= 12%)`,
    `5 Trục: Quetext=${audit.axes.quetextFactDirectness} | GPTZero=${audit.axes.gptzeroBurstinessRhythm} | Turnitin=${audit.axes.turnitinAntiEchoEntropy} | Google E-E-A-T=${audit.axes.googleEeatTrust} (E1=${audit.eeatBreakdown.experience}, E2=${audit.eeatBreakdown.expertise}, A=${audit.eeatBreakdown.authoritativeness}, T=${audit.eeatBreakdown.trustworthiness}) | SEO & AI Overviews=${audit.axes.googleSeoAiSearch}`,
  ];
  // First, because the server cuts long reports at the end.
  if (audit.comparison) {
    if (audit.comparison.missingNumbers.length) {
      lines.push(`SỐ LIỆU BỊ THIẾU BẮT BUỘC PHẢI BỔ SUNG (trích từ bản gốc, viết lại bằng câu khác):\n- ${audit.comparison.missingNumberContexts.join('\n- ')}`);
    }
    if (audit.comparison.missingEntities.length) {
      lines.push(`TÊN RIÊNG / PHÁP NHÂN BỊ THIẾU BẮT BUỘC PHẢI BỔ SUNG: ${audit.comparison.missingEntities.join(', ')}`);
    }
    const missingKw = audit.comparison.keywords.filter((k) => !k.present).map((k) => k.keyword);
    if (missingKw.length) {
      lines.push(`TỪ KHÓA SEO BỊ THIẾU: ${missingKw.join(', ')}`);
    }
  }
  if (audit.gateFailures.length) {
    lines.push('CÁC LỖI CHƯA ĐẠT GATE v4.0:\n- ' + audit.gateFailures.join('\n- '));
  }
  const seoFixes = audit.seoRecommendations.filter((r) => !r.startsWith('Hậu kiểm Who–How–Why'));
  if (seoFixes.length) {
    lines.push('CẦN TỐI ƯU GOOGLE E-E-A-T & SEO AI OVERVIEWS:\n- ' + seoFixes.join('\n- '));
  }
  if (audit.weakSpotWindows.length) {
    lines.push(
      'VÙNG TRƯỢT YẾU (WEAK-SPOT):\n' +
        audit.weakSpotWindows.map((w) => `- ${w.range} (rủi ro ${w.riskPct}%): ${w.reasons.join('; ')}`).join('\n')
    );
  }
  const flagged = audit.sentences.filter((s) => s.riskLevel !== 'LOW');
  if (flagged.length) {
    lines.push(
      'CÁC CÂU BỊ GẮN CỜ:\n' +
        flagged
          .slice(0, 14)
          .map((s) => `- Câu #${s.index} (${s.wordCount}t): "${s.text}" -> Lỗi: ${s.flags.join('; ')}`)
          .join('\n')
    );
  }
  return lines.join('\n\n');
}

interface PipelineParams {
  sourceText: string;
  voiceId: VoiceProfileId;
  brandVoice?: BrandVoiceProfile | null;
  keywords: string[];
  config: LlmConfig;
  runCriticPass: boolean;
  onProgress: (p: PipelineProgress) => void;
}

/** The AI service's per-minute limit clears within a minute. */
const BUSY_WAIT_MS = 30_000;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const isBusy = (err: ApiGateError) => err.status === 429 && !err.code;

/** Rewrites an article, one credit per part. Parts run side by side and are joined in order. */
export async function runHumanizerPipeline(params: PipelineParams): Promise<PipelineResult> {
  const { sourceText, keywords, brandVoice, onProgress } = params;
  const parts = splitArticle(sourceText);
  if (parts.length === 1) return rewritePart(params, 1, 1);

  const progress = parts.map(() => 0);
  const results: Array<PipelineResult | null> = parts.map(() => null);
  let firstError: unknown;
  let next = 0;

  const worker = async () => {
    while (next < parts.length) {
      const i = next++;
      const run = () =>
        rewritePart(
          {
            ...params,
            sourceText: parts[i],
            // Asking for a keyword that this part never mentions would stuff it into every part.
            keywords: i === 0 ? keywords : keywords.filter((k) => parts[i].toLowerCase().includes(k.toLowerCase())),
            onProgress: (p) => {
              progress[i] = p.percent;
              if (p.phase === 'done') return;
              onProgress({
                ...p,
                detail: `Phần ${i + 1}/${parts.length}: ${p.detail}`,
                percent: Math.round(progress.reduce((a, b) => a + b, 0) / parts.length),
              });
            },
          },
          i + 1,
          parts.length
        );
      try {
        results[i] = await run().catch((err) => {
          // Try once more only after a server error or a busy AI service: the credit was returned.
          if (!(err instanceof ApiGateError) || (err.status < 500 && !isBusy(err))) throw err;
          return isBusy(err) ? wait(BUSY_WAIT_MS).then(run) : run();
        });
      } catch (err) {
        firstError ??= err;
        progress[i] = 100;
      }
    }
  };
  await Promise.all(Array.from({ length: PARTS_AT_ONCE }, worker));

  const done = results.filter((r): r is PipelineResult => r !== null);
  if (!done.length) throw firstError;

  const banned = brandVoice?.bannedPhrases || [];
  const finalText = results.map((r, i) => (r ? r.finalText : parts[i]).trim()).join('\n\n');
  const afterAudit = analyzeText(finalText, sourceText, keywords, banned);
  onProgress({
    phase: 'done',
    label: 'Hoàn tất — Bài viết đã sẵn sàng xuất bản',
    detail: `Độ tự nhiên đạt ${afterAudit.humanScore}/100 · Rủi ro nhận diện máy chỉ còn ${afterAudit.falseFlagRiskPct}%`,
    percent: 100,
  });
  return {
    beforeAudit: analyzeText(sourceText, undefined, keywords, banned),
    factSheet: results.map((r, i) => `PHẦN ${i + 1}/${parts.length}\n${r ? r.factSheet : '(giữ nguyên bản gốc)'}`).join('\n\n'),
    finalText,
    afterAudit,
    criticVerdict: done.map((r) => r.criticVerdict).join(' | '),
    passesUsed: done.reduce((sum, r) => sum + r.passesUsed, 0),
    unfinishedParts: results.flatMap((r, i) => (r ? [] : [i + 1])),
  };
}

async function rewritePart(params: PipelineParams, part: number, parts: number): Promise<PipelineResult> {
  const { sourceText, voiceId, brandVoice, keywords, config, runCriticPass, onProgress } = params;
  const activeVoiceName = brandVoice
    ? `${brandVoice.name} (Brand Voice)`
    : (VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0]).name;
  const customBanned = brandVoice?.bannedPhrases || [];
  // Only the first part carries the article's H1. Later parts are scored as if it were above them.
  const clean = (raw: string) => (part > 1 ? cleanMarkdownOutput(raw).replace(/^# /gm, '## ') : cleanMarkdownOutput(raw));
  const audited = (text: string) =>
    analyzeText(part > 1 ? `# ${keywords[0] || 'Nội dung chi tiết của bài viết'}\n\n${text}` : text, sourceText, keywords, customBanned);

  // PHA 0: Audit gốc 5 trục
  onProgress({
    phase: 'audit',
    label: 'Bước 1/5 — Đánh giá độ tự nhiên & cấu trúc bài gốc',
    detail: 'Đang phân tích văn phong, số liệu quan trọng và các câu cần tối ưu...',
    percent: 12,
  });
  const beforeAudit = analyzeText(sourceText, undefined, keywords, customBanned);

  // PHA 1: Bóc Fact-Sheet cách ly + Bản đồ Query Fan-Out
  onProgress({
    phase: 'factsheet',
    label: 'Bước 2/5 — Giữ nguyên 100% số liệu & từ khóa SEO',
    detail: 'Đang khóa toàn bộ con số, tên riêng, thông tin pháp lý và ý chính bài viết...',
    percent: 28,
  });

  const shared = { voiceId, brandVoice: brandVoice || null, keywords, words: beforeAudit.summary.totalWords, part, parts };
  const phase1Res = await callStep(config, 'factsheet', { ...shared, sourceText });
  const factSheet = phase1Res.text;
  const runId = phase1Res.runId;

  // PHA 2: Viết mới từ Fact-Sheet, có bản gốc để đối chiếu dữ kiện và độ dài
  onProgress({
    phase: 'draft',
    label: 'Bước 3/5 — Viết lại tự nhiên như người thật',
    detail: `Đang biên tập mới theo phong cách "${activeVoiceName}" chuẩn SEO Google...`,
    percent: 42,
  });

  const phase2Res = await callStep(config, 'draft', { ...shared, factSheet, sourceText }, runId);
  let draft = clean(phase2Res.text);
  let audit = audited(draft);
  let passesUsed = 1;

  const isNearPerfect = (a: AuditReport) =>
    a.overallStatus === 'PASS' ||
    (a.humanScore >= 93 &&
      a.falseFlagRiskPct <= 12 &&
      a.summary.clicheCount === 0 &&
      a.summary.bowtieWrapupCount === 0 &&
      a.summary.echoPairCount === 0);

  const retention = (a: AuditReport) => a.comparison?.factRetentionPct ?? 100;
  const tooShort = (a: AuditReport) => a.summary.totalWords < shared.words * 0.8;

  // PHA 3: Sửa tối đa 2 lần. Lần 2 chỉ chạy khi bài còn thiếu nhiều dữ kiện hoặc quá ngắn, để tiết kiệm hạn mức AI.
  for (let loop = 1; loop <= 2; loop++) {
    const incomplete = retention(audit) < 85 || tooShort(audit);
    if (loop === 1 ? isNearPerfect(audit) && !incomplete : !incomplete) break;
    onProgress({
      phase: 'surgery',
      label: `Bước 4/5 — Tinh chỉnh độ tự nhiên (Lượt ${loop}/2)`,
      detail: `Đang hoàn thiện thêm ${audit.gateFailures.length} chi tiết để bài đọc mượt và tự nhiên hơn...`,
      percent: 58 + loop * 10,
    });

    const factsMissing = Boolean(
      audit.comparison &&
        (audit.comparison.missingNumbers.length > 0 || audit.comparison.missingEntities.length > 0)
    );

    try {
      const candRes = await callStep(
        config,
        'repair',
        {
          ...shared,
          draft,
          report: tooShort(audit)
            ? `BÀI QUÁ NGẮN: đang có ${audit.summary.totalWords} từ, cần khoảng ${shared.words} từ. Bổ sung các ý còn thiếu từ bản gốc, không lặp ý, không bịa.\n\n${formatAuditIssuesForPrompt(audit)}`
            : formatAuditIssuesForPrompt(audit),
          ...(factsMissing || incomplete ? { factSheet, sourceText, includeFactSheet: true } : {}),
        },
        runId
      );
      const candidate = clean(candRes.text);
      const candAudit = audited(candidate);
      const factGain = retention(candAudit) - retention(audit);
      const losesText = tooShort(candAudit) && candAudit.summary.totalWords < audit.summary.totalWords;
      const improved =
        !losesText &&
        factGain > -2 &&
        (candAudit.humanScore > audit.humanScore ||
          (candAudit.humanScore === audit.humanScore && candAudit.falseFlagRiskPct < audit.falseFlagRiskPct) ||
          (candAudit.humanScore >= audit.humanScore - 5 &&
            (factGain >= 3 || (tooShort(audit) && candAudit.summary.totalWords > audit.summary.totalWords * 1.1))));
      if (improved) {
        draft = candidate;
        audit = candAudit;
      }
      passesUsed++;
      if (!improved) break;
    } catch {
      // Keep the best already-generated humanized draft instead of failing the entire run
      break;
    }
  }

  // PHA 4: Phản biện độc lập (AI Critic) — tự bỏ qua nếu bài đã đạt mức xuất sắc >= 95 & báo oan <= 10%
  let criticVerdict = 'PASS_5_AXIS_LOCAL';
  const alreadyElite = audit.overallStatus === 'PASS' && audit.humanScore >= 95 && audit.falseFlagRiskPct <= 10;
  if (alreadyElite) {
    criticVerdict = 'PASS_5_AXIS_ELITE (≥95% tự nhiên)';
  } else if (runCriticPass && audit.summary.totalWords >= 220 && retention(audit) >= 95) {
    // A result below 95% is always rejected further down, so the two calls would be wasted.
    onProgress({
      phase: 'critic',
      label: 'Bước 4/5 — Rà soát độc lập chất lượng văn phong',
      detail: 'Đang kiểm tra lần cuối câu chốt đoạn, nhịp đọc và độ tin cậy nội dung...',
      percent: 82,
    });

    const scores = `${JSON.stringify(audit.axes)} | E-E-A-T: ${JSON.stringify(audit.eeatBreakdown)} | False-Flag: ${audit.falseFlagRiskPct}% | Nhịp đoạn: ${audit.burstiness.paragraphSentCounts.join(', ')}`;

    try {
      const criticCall = await callStep(config, 'critic', { ...shared, draft, report: scores }, runId);
      const criticRes = criticCall.text;
      if (/APPROVED_ZERO_AI/i.test(criticRes)) {
        criticVerdict = 'APPROVED_ZERO_AI_EEAT (AI Critic)';
      } else {
        onProgress({
          phase: 'surgery',
          label: 'Bước 5/5 — Hoàn thiện lần cuối',
          detail: 'Đang chuốt lại các chi tiết cuối cùng trước khi bàn giao...',
          percent: 91,
        });

        const patchCall = await callStep(config, 'surgery', { ...shared, draft, report: criticRes }, runId);
        const patched = clean(patchCall.text);
        const patchedAudit = audited(patched);
        if (
          patchedAudit.humanScore >= audit.humanScore &&
          patchedAudit.falseFlagRiskPct <= audit.falseFlagRiskPct &&
          (!patchedAudit.comparison || patchedAudit.comparison.factRetentionPct >= 95)
        ) {
          draft = patched;
          audit = patchedAudit;
        }
        criticVerdict = 'SURGERY_APPLIED (AI Critic)';
        passesUsed++;
      }
    } catch {
      criticVerdict = 'PASS_5_AXIS_LOCAL';
    }
  }

  onProgress({
    phase: 'done',
    label: 'Hoàn tất — Bài viết đã sẵn sàng xuất bản',
    detail: `Độ tự nhiên đạt ${audit.humanScore}/100 · Rủi ro nhận diện máy chỉ còn ${audit.falseFlagRiskPct}%`,
    percent: 100,
  });

  return {
    beforeAudit,
    factSheet,
    finalText: draft,
    afterAudit: audit,
    criticVerdict,
    passesUsed,
    unfinishedParts: [],
  };
}

/**
 * Upgrade #1: 1-Click Surgical Fix for a single flagged AI or Plagiarism sentence (~3-5s).
 */
export async function fixSingleSentence(params: {
  sentence: string;
  mode: 'ai' | 'plagiarism';
  issues?: string[];
  sourceExcerpt?: string;
  surroundingContext?: string;
  voiceId?: VoiceProfileId;
  brandVoice?: BrandVoiceProfile | null;
  keywords?: string[];
  config: LlmConfig;
}): Promise<{ rewritten: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.config.customApiKey?.trim()) {
    headers['X-Custom-Api-Key'] = params.config.customApiKey.trim();
  }
  const profile = VOICE_PROFILES.find((v) => v.id === params.voiceId) || VOICE_PROFILES[0];
  const res = await fetch('/api/fix-sentence', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      sentence: params.sentence,
      mode: params.mode,
      issues: params.issues || [],
      sourceExcerpt: params.sourceExcerpt || '',
      surroundingContext: params.surroundingContext || '',
      voiceRule: params.brandVoice?.toneRule || profile.promptRule,
      bannedPhrases: params.brandVoice?.bannedPhrases || [],
      keywords: params.keywords || [],
      model: params.config.model,
    }),
  });
  let data: { rewritten?: string; error?: string; code?: string };
  try {
    data = await res.json();
  } catch {
    throw new ApiGateError(
      `Dịch vụ sửa câu tạm thời chưa trả được kết quả (HTTP ${res.status}). Hãy thử lại. Nội dung vẫn được giữ nguyên.`,
      res.status,
    );
  }
  if (!res.ok || !data.rewritten) {
    throw new ApiGateError(data.error || `Không thể sửa câu này (${res.status})`, res.status, data.code);
  }
  return { rewritten: data.rewritten.trim() };
}

/**
 * Upgrade #2: Generate a complete E-E-A-T Answer-First SEO draft directly from a SERP Outline.
 */
export async function generateDraftFromOutline(params: {
  keyword: string;
  h1: string;
  answerFirstIntro: string;
  h2Sections: Array<{ heading: string; intent?: string; keyPoints?: string[]; h3List?: string[] }>;
  requiredEntities: string[];
  faqQuestions: string[];
  targetWordCount: number;
  voiceId?: VoiceProfileId;
  brandVoice?: BrandVoiceProfile | null;
  config: LlmConfig;
}): Promise<{ draft: string; metaTitle: string; metaDescription: string; slug: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.config.customApiKey?.trim()) {
    headers['X-Custom-Api-Key'] = params.config.customApiKey.trim();
  }
  const profile = VOICE_PROFILES.find((v) => v.id === params.voiceId) || VOICE_PROFILES[0];
  const res = await fetch('/api/draft-from-outline', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      keyword: params.keyword,
      h1: params.h1,
      answerFirstIntro: params.answerFirstIntro,
      h2Sections: params.h2Sections,
      requiredEntities: params.requiredEntities,
      faqQuestions: params.faqQuestions,
      targetWordCount: params.targetWordCount,
      voiceName: params.brandVoice ? params.brandVoice.name : profile.name,
      voiceRule: params.brandVoice?.toneRule || profile.promptRule,
      bannedPhrases: params.brandVoice?.bannedPhrases || [],
      model: params.config.model,
    }),
  });
  const data = (await res.json()) as {
    draft?: string;
    metaTitle?: string;
    metaDescription?: string;
    slug?: string;
    error?: string;
    code?: string;
  };
  if (!res.ok || !data.draft) {
    throw new ApiGateError(data.error || `Không thể tạo bài nháp từ dàn ý (${res.status})`, res.status, data.code);
  }
  return {
    draft: data.draft.trim(),
    metaTitle: data.metaTitle || params.h1,
    metaDescription: data.metaDescription || params.answerFirstIntro.slice(0, 155),
    slug: data.slug || '',
  };
}
