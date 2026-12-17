import { analyzeText, type AuditReport } from './analyzer';
import { VOICE_PROFILES, type VoiceProfileId } from './dictionaries';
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
}

async function callLlm(
  cfg: LlmConfig,
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.72,
  billing?: { phase: 'start' | 'continue'; pipelineToken?: string; wordCount?: number }
): Promise<{ text: string; pipelineToken?: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.customApiKey && cfg.customApiKey.trim()) {
    headers['X-Custom-Api-Key'] = cfg.customApiKey.trim();
  }
  if (billing) {
    headers['X-Billing-Phase'] = billing.phase;
    if (billing.pipelineToken) headers['X-Pipeline-Token'] = billing.pipelineToken;
    if (typeof billing.wordCount === 'number' && billing.wordCount > 0) {
      headers['X-Word-Count'] = String(Math.round(billing.wordCount));
    }
  }

  const res = await fetch('/api/llm', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      provider: cfg.provider,
      model: cfg.model,
      systemPrompt,
      userPrompt,
      temperature,
      maxTokens: 8192,
    }),
  });

  const data = (await res.json()) as { text?: string; error?: string; code?: string; pipelineToken?: string };
  if (!res.ok || !data.text) {
    throw new ApiGateError(data.error || `Lỗi kết nối AI API (${res.status})`, res.status, data.code);
  }
  return { text: data.text.trim(), pipelineToken: data.pipelineToken };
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
  if (audit.comparison) {
    if (audit.comparison.missingNumbers.length) {
      lines.push(`SỐ LIỆU BỊ THIẾU BẮT BUỘC PHẢI BỔ SUNG: ${audit.comparison.missingNumbers.join(', ')}`);
    }
    if (audit.comparison.missingEntities.length) {
      lines.push(`TÊN RIÊNG / PHÁP NHÂN BỊ THIẾU BẮT BUỘC PHẢI BỔ SUNG: ${audit.comparison.missingEntities.join(', ')}`);
    }
    const missingKw = audit.comparison.keywords.filter((k) => !k.present).map((k) => k.keyword);
    if (missingKw.length) {
      lines.push(`TỪ KHÓA SEO BỊ THIẾU: ${missingKw.join(', ')}`);
    }
  }
  return lines.join('\n\n');
}

export async function runHumanizerPipeline(params: {
  sourceText: string;
  voiceId: VoiceProfileId;
  brandVoice?: BrandVoiceProfile | null;
  keywords: string[];
  config: LlmConfig;
  runCriticPass: boolean;
  onProgress: (p: PipelineProgress) => void;
}): Promise<PipelineResult> {
  const { sourceText, voiceId, brandVoice, keywords, config, runCriticPass, onProgress } = params;
  const profile = VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0];
  const activeVoiceName = brandVoice ? `${brandVoice.name} (Brand Voice)` : profile.name;
  const customBanned = brandVoice?.bannedPhrases || [];
  const kwText = keywords.length ? keywords.join(', ') : '(tự động trích từ tiêu đề/chủ đề chính)';

  const brandBlock = brandVoice
    ? `\nCHUẨN GIỌNG THƯƠNG HIỆU RIÊNG ("${brandVoice.name}") — BẮT BUỘC TUÂN THỦ:\n- Tông giọng & xưng hô: ${brandVoice.toneRule || profile.promptRule}\n${
        brandVoice.bannedPhrases.length
          ? `- TỪ/CỤM TỪ CẤM TUYỆT ĐỐI CỦA CÔNG TY (0 lần xuất hiện): ${brandVoice.bannedPhrases.join(', ')}\n`
          : ''
      }${
        brandVoice.preferredTerms.length
          ? `- THUẬT NGỮ / CÁCH GỌI CHUẨN ƯU TIÊN: ${brandVoice.preferredTerms.join('; ')}\n`
          : ''
      }${
        brandVoice.sampleExcerpt.trim()
          ? `- ĐOẠN VĂN MẪU NHỊP ĐIỆU THƯƠNG HIỆU (học nhịp & văn phong, KHÔNG chép lại dữ kiện mẫu): "${brandVoice.sampleExcerpt.trim()}"\n`
          : ''
      }`
    : '';

  // PHA 0: Audit gốc 5 trục
  onProgress({
    phase: 'audit',
    label: 'Pha 0/5 — Audit 5 trục (Zero-AI + Google E-E-A-T)',
    detail: 'Đang đo điểm AI nền, Burstiness, 4 trụ E-E-A-T, cấu trúc SEO/AI Overviews và khóa số liệu...',
    percent: 12,
  });
  const beforeAudit = analyzeText(sourceText, undefined, keywords, customBanned);

  // PHA 1: Bóc Fact-Sheet cách ly + Bản đồ Query Fan-Out
  onProgress({
    phase: 'factsheet',
    label: 'Pha 1/5 — Bóc Fact-Sheet & Bản đồ Search Intent',
    detail: 'Đang tách sạch sự kiện, ranh giới pháp lý, câu trả lời Answer-First & dàn ý H2 khớp Query Fan-Out...',
    percent: 28,
  });

  const factSheetSystem =
    'Bạn là Chuyên gia Bóc tách Dữ liệu & Chiến lược Content SEO Google (E-E-A-T). Nhiệm vụ của bạn là bóc toàn bộ dữ kiện của văn bản đầu vào thành bảng Fact-Sheet thô ngắn gọn (mảnh sự kiện 3–10 từ/ý). TUYỆT ĐỐI KHÔNG chép lại câu văn hoàn chỉnh của bản gốc, KHÔNG giữ từ nối AI, KHÔNG bịa thêm số liệu hay sự kiện ngoài bản gốc.';

  const factSheetUser = `Hãy bóc tách văn bản sau thành bảng FACT_SHEET gồm 5 mục:
1. VOICE_AND_LENGTH: Giọng mục tiêu "${activeVoiceName}", khoảng số từ mục tiêu ~${beforeAudit.summary.totalWords} từ (±12%).
2. PROTECTED_FACTS: Liệt kê ĐẦY ĐỦ 100% mọi con số, diện tích, địa chỉ, tên đường, phường/quận, ngày/năm, tên dự án, pháp nhân, nguồn trích dẫn và ranh giới pháp lý (tách rõ phần đã phê duyệt vs đề xuất/chưa chính thức và mọi rủi ro/lưu ý có trong bài).
3. SEO_KEYWORDS: ${kwText}
4. SEARCH_INTENT_AND_HEADINGS: Gợi ý 1 thẻ H1 (35–75 ký tự, chứa từ khóa chính, không clickbait), câu trả lời trực diện cho 2 câu mở bài Answer-First, và 2–4 thẻ H2 bám sát các câu hỏi con (Query Fan-Out) của người tìm kiếm.
5. RAW_FACTS_BY_ANGLE: Chia toàn bộ ý chính thành các mảnh dữ kiện ngắn theo mạch thực địa (bỏ sạch mở bài vòng vo, câu hỏi tu từ, khung Thứ nhất..Thứ tư, dẫn nguồn mơ hồ và câu kết tổng kết).

VĂN BẢN GỐC:
"""
${sourceText}
"""`;

  const phase1Res = await callLlm(config, factSheetSystem, factSheetUser, 0.3, {
    phase: 'start',
    wordCount: beforeAudit.summary.totalWords,
  });
  const factSheet = phase1Res.text;
  const pipelineToken = phase1Res.pipelineToken;

  // PHA 2: Viết mới cách ly hoàn toàn (Blind Rewrite từ Fact-Sheet — KHÔNG thấy sourceText!)
  onProgress({
    phase: 'draft',
    label: 'Pha 2/5 — Viết mới cách ly 0% AI + Chuẩn Google E-E-A-T',
    detail: `Đang viết mới hoàn toàn theo giọng "${activeVoiceName}" từ Fact-Sheet (Answer-First + 10 Luật Thép v5.0)...`,
    percent: 50,
  });

  const editorSystem = `Bạn là Biên tập viên Khử mùi AI & Chuyên gia Content SEO Google E-E-A-T v5.0 viết tiếng Việt 100% người thật.
${brandVoice?.toneRule ? brandVoice.toneRule : profile.promptRule}${brandBlock}

10 LUẬT THÉP BẮT BUỘC (VỪA 0% AI VỪA CHUẨN GOOGLE E-E-A-T & AI OVERVIEWS):
1. CHỦ THỂ CỤ THỂ + ĐỘNG TỪ TRỰC DIỆN: Đặt cơ quan, doanh nghiệp, địa điểm, hồ sơ làm chủ ngữ + động từ hành động mạnh (cấp phép, phê duyệt, góp vốn, niêm yết, đề xuất...).
2. CẤM GIỌNG AI RĂN DẠY / COPYWRITER: Cấm tuyệt đối "bạn cần", "nhà đầu tư cần/nên", "người mua cần/nên", "đừng tin lời đồn", "khoan vội bàn", "dân làm nghề", câu hỏi tu từ (?), câu châm ngôn 6-10 từ rỗng, khung "Thứ nhất.. Thứ tư.." hay "Đầu tiên.. Sau cùng..".
3. CẤM TỪ SÁO RỖNG, DANH TỪ ĐỆM & NGUỒN MƠ HỒ: Cấm "trong bối cảnh", "đáng chú ý", "hơn nữa", "bên cạnh đó", "không chỉ... mà còn...", "tóm lại", "nhìn chung", "vị trí đắc địa", "tọa lạc tại", "mở ra cơ hội"; cấm danh từ đệm LLM ("bài toán", "câu chuyện", "bước ngoặt", "biến số", "yếu tố", "khả năng", "vấn đề", "quá trình"); CẤM dẫn nguồn mơ hồ ("theo các chuyên gia", "theo nhiều nguồn tin", "nhiều người cho rằng").
4. TRIỆT TIÊU CÂU CHỐT THẮT NƠ (BOW-TIE) & LẶP Ý LIỀN KỀ: Tuyệt đối không kết đoạn bằng câu tóm lại ý vừa viết ("Đó là mốc...", "Diễn biến này...", "Điều này..."). Dừng đoạn ngay khi hết dữ kiện mới.
5. NHỊP ĐOẠN ĐA TẦNG & DỄ QUÉT CHO AI OVERVIEWS:
   - KHÔNG BAO GIỜ tách mọi câu thành từng đoạn 1 câu rời rạc, và cũng không viết đoạn tường chữ > 165 từ.
   - Gom các câu cùng ý thành đoạn dài 3–5 câu liền mạch (~55–115 từ, không xuống dòng giữa các câu trong cùng đoạn), xen kẽ với đúng 1–2 đoạn ngắn 1 câu để nhấn mạnh dữ kiện.
6. NHỊP CÂU BIẾN THIÊN MẠNH (BURSTINESS CV >= 0.36 — CỰC KỲ QUAN TRỌNG):
   - TUYỆT ĐỐI KHÔNG viết mọi câu đều dài 22–40 từ!
   - Trong MỖI đoạn 3–4 câu, BẮT BUỘC cài ít nhất 1–2 câu dữ kiện ngắn gọn CHỈ 9–13 TỪ (chứa số liệu/mốc năm/địa danh thật, ví dụ: "Năm 2011, đồ án quy hoạch 1/500 cũ được phê duyệt." hoặc "Khu đất tại số 238 đường 3 Tháng 2 rộng 8,2 ha.") đứng xen kẽ câu phân tích dài 25–35 từ. Không để 3 câu liên tiếp dài bằng nhau.
7. XOAY VÒNG 6 KIỂU MỞ CÂU TRONG TỪNG CỤM 6 CÂU: Luân phiên Thời gian / Địa điểm / Điều kiện-Nguồn / Số liệu / Chủ thể riêng / Mệnh đề thường.
8. TÍN HIỆU E-E-A-T & TRUNG THỰC 2 CHIỀU (TRUSTWORTHINESS): Ghi đích danh pháp nhân, cơ quan, mốc năm/tháng; tách bạch rõ hồ sơ đã duyệt vs đề xuất/chưa chính thức; giữ góc nhìn khách quan 2 chiều (nêu hạn chế/rủi ro/điều kiện có trong Fact-Sheet). CẤM tuyệt đối cam kết phóng đại YMYL ("chắc chắn sinh lời", "cam kết tăng giá", "không có rủi ro", "cơ hội ngàn năm có một", "sốt đất").
9. MỞ BÀI ANSWER-FIRST & CẤU TRÚC H1 -> H2 CHUẨN QUERY FAN-OUT:
   - Đúng 1 thẻ "# H1" (35–75 ký tự, chứa từ khóa chính tự nhiên, không clickbait).
   - 2 câu mở đầu (~40–70 từ) đi thẳng vào tên thực thể/từ khóa và câu trả lời cốt lõi (CẤM mở bài "Trong bối cảnh...", "Thị trường hiện nay...", "Bạn đang tìm hiểu...").
   - Chia các thẻ "## H2" rõ nghĩa trả lời từng câu hỏi con (vị trí, pháp lý, quy hoạch, hạ tầng, lưu ý...); không nhảy cấp H1 -> H3.
   - Rải từ khóa chính tự nhiên (mật độ 0.5% – 2.8%, TUYỆT ĐỐI không nhồi nhét > 3.2%).
10. DÀY DỮ KIỆN THẬT + NGOẶC ĐƠN/NGOẶC KÉP + BẢO TOÀN 100% SỐ LIỆU: >= 75% câu có mỏ neo thật, có ngoặc kép "..." hoặc ngoặc đơn (...). Cấm bullet "- **Tiêu đề:**" và cấm dấu gạch ngang dài "—" hoặc " – ". Giữ 100% con số, ngày tháng, tên pháp nhân trong PROTECTED_FACTS.

Chỉ xuất ra DUY NHẤT bài viết hoàn chỉnh bằng Markdown (1 H1, các H2, đoạn văn xuôi sạch), không kèm lời bình luận mở đầu hay kết thúc.`;

  const editorUser = `Dựa CHỈ vào bảng FACT_SHEET dưới đây, hãy viết bài mới hoàn chỉnh (khoảng ${Math.max(120, beforeAudit.summary.totalWords)} từ, giữ nguyên 100% số liệu & từ khóa SEO: ${kwText}):

${factSheet}`;

  const phase2Res = await callLlm(config, editorSystem, editorUser, 0.78, {
    phase: 'continue',
    pipelineToken,
  });
  let draft = cleanMarkdownOutput(phase2Res.text);
  let audit = analyzeText(draft, sourceText, keywords, customBanned);
  let passesUsed = 1;

  // PHA 3: Vòng lặp tự vá lỗi 5 trục (tối đa 3 vòng tự sửa nếu chưa PASS)
  for (let loop = 1; loop <= 3 && audit.overallStatus === 'FAIL'; loop++) {
    onProgress({
      phase: 'surgery',
      label: `Pha 3/5 — Tự tinh chỉnh 5 trục (Vòng ${loop}/3)`,
      detail: `Đang sửa ${audit.gateFailures.length} điểm chưa đạt ngưỡng xanh (Score ${audit.humanScore}/100, False-Flag ${audit.falseFlagRiskPct}%)...`,
      percent: 58 + loop * 8,
    });

    const missingFactBlock =
      audit.comparison &&
      (audit.comparison.missingNumbers.length > 0 || audit.comparison.missingEntities.length > 0)
        ? `\nBẢNG FACT_SHEET ĐỂ BỔ SUNG SỐ LIỆU THIẾU:\n${factSheet}\n`
        : '';

    const fixPrompt = `Bản viết hiện tại chưa đạt chuẩn khép kín 4 trục. Hãy sửa TRIỆT ĐỂ các lỗi dưới đây trên đúng bài viết này:
- LƯU Ý NHỊP ĐOẠN: Nếu đang có quá nhiều đoạn 1 câu rời rạc, hãy GOM các câu cùng ý thành đoạn 3–5 câu liền mạch (chỉ giữ 1–2 đoạn 1 câu nhấn mạnh).
- LƯU Ý NHỊP CÂU (CHỐNG BÁO OAN GPTZERO): Nếu CV câu < 0.34 hoặc có vùng trượt yếu (Weak-Spot), BẮT BUỘC chẻ gọn một số câu dài thành các câu dữ kiện ngắn 9–13 từ (chứa mốc năm/số liệu/địa danh thật) đứng xen giữa các câu dài 25–35 từ, đồng thời xoay vòng kiểu mở câu (Thời gian / Địa điểm / Điều kiện / Số liệu / Chủ thể).
- Giữ 100% số liệu đã có và từ khóa ${kwText}.

BÁO CÁO LỖI CẦN SỬA:
${formatAuditIssuesForPrompt(audit)}
${missingFactBlock}
BÀI VIẾT HIỆN TẠI CẦN SỬA:
${draft}

Chỉ trả về toàn văn bài viết đã sửa sạch sẽ (Markdown), không giải thích thêm.`;

    try {
      const candRes = await callLlm(config, editorSystem, fixPrompt, 0.65, {
        phase: 'continue',
        pipelineToken,
      });
      const candidate = cleanMarkdownOutput(candRes.text);
      const candAudit = analyzeText(candidate, sourceText, keywords, customBanned);
      if (
        candAudit.humanScore > audit.humanScore ||
        (candAudit.humanScore === audit.humanScore && candAudit.falseFlagRiskPct < audit.falseFlagRiskPct)
      ) {
        draft = candidate;
        audit = candAudit;
      }
      passesUsed++;
    } catch {
      // Keep the best already-generated humanized draft instead of failing the entire run
      break;
    }
  }

  // PHA 4: Phản biện độc lập (AI Critic)
  let criticVerdict = 'PASS_5_AXIS_LOCAL';
  if (runCriticPass && audit.summary.totalWords >= 220) {
    onProgress({
      phase: 'critic',
      label: 'Pha 4/5 — Phản biện độc lập (AI Critic)',
      detail: 'Subagent phản biện đang đọc mù để săn nốt câu thắt nơ, lặp ý ngầm và cụm dịch cứng...',
      percent: 84,
    });

    const criticSystem = `Bạn là Kiểm duyệt viên Phản biện Khử AI & Chuyên gia SEO Google E-E-A-T (ai-critic v4.0). Đọc mù bản thảo và chỉ số 5 trục để săn 7 lỗi tinh vi:
1. Câu chốt "thắt nơ" cuối đoạn không mang dữ kiện mới.
2. Lặp ý ngữ nghĩa giữa 2 câu kề nhau.
3. Nhịp đoạn quá đều hoặc có đoạn tường chữ > 165 từ.
4. Cụm dịch cứng từ tiếng Anh / giọng máy tinh vi.
5. Vùng trượt có mở câu lặp lại.
6. [Google E-E-A-T] Dẫn nguồn mơ hồ ("theo các chuyên gia"), PR 1 chiều/phóng đại YMYL, thiếu tách bạch pháp lý.
7. [SEO & AI Overviews] Mở bài vòng vo không Answer-First, thiếu H1/H2 rõ nghĩa theo Query Fan-Out hoặc nhồi nhét từ khóa.${
      customBanned.length ? `\n8. [Brand Voice] Vi phạm bất kỳ từ cấm công ty nào: ${customBanned.join(', ')}.` : ''
    }
Nếu sạch hoàn toàn, trả về đúng 1 dòng: APPROVED_ZERO_AI_EEAT
Nếu còn lỗi đáng sửa, liệt kê ngắn gọn tối đa 5 điểm cần phẫu thuật (chỉ rõ đoạn nào, câu nào, sửa thế nào).`;

    const criticInput = `CHỈ SỐ 5 TRỤC: ${JSON.stringify(audit.axes)} | E-E-A-T: ${JSON.stringify(audit.eeatBreakdown)} | False-Flag: ${audit.falseFlagRiskPct}% | Nhịp đoạn: ${audit.burstiness.paragraphSentCounts.join(', ')}

BẢN THẢO:
${draft}`;

    try {
      const criticCall = await callLlm(config, criticSystem, criticInput, 0.3, {
        phase: 'continue',
        pipelineToken,
      });
      const criticRes = criticCall.text;
      if (/APPROVED_ZERO_AI/i.test(criticRes)) {
        criticVerdict = 'APPROVED_ZERO_AI_EEAT (AI Critic)';
      } else {
        onProgress({
          phase: 'surgery',
          label: 'Pha 4.5/5 — Phẫu thuật theo AI Critic',
          detail: 'Đang tinh chỉnh các điểm yếu tinh vi do AI Critic chỉ ra...',
          percent: 92,
        });

        const surgeryPrompt = `Hãy sửa gọn gàng các điểm yếu sau do Kiểm duyệt viên Phản biện chỉ ra (giữ 100% số liệu trong bài, giữ từ khóa ${kwText}, giữ nhịp đoạn đa tầng 1..5 câu và đảm bảo không phát sinh từ sáo rỗng):

DANH SÁCH PHẪU THUẬT:
${criticRes}

BÀI VIẾT CẦN PHẪU THUẬT:
${draft}

Chỉ trả về toàn văn bài viết hoàn chỉnh (Markdown).`;

        const patchCall = await callLlm(config, editorSystem, surgeryPrompt, 0.6, {
          phase: 'continue',
          pipelineToken,
        });
        const patched = cleanMarkdownOutput(patchCall.text);
        const patchedAudit = analyzeText(patched, sourceText, keywords, customBanned);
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
    label: 'Hoàn tất 5/5 — Sẵn sàng xuất bản',
    detail: `Đạt ${audit.humanScore}/100 điểm tự nhiên · Nguy cơ báo oan ${audit.falseFlagRiskPct}%`,
    percent: 100,
  });

  return {
    beforeAudit,
    factSheet,
    finalText: draft,
    afterAudit: audit,
    criticVerdict,
    passesUsed,
  };
}
