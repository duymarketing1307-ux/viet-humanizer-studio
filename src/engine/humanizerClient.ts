import { analyzeText, type AuditReport } from './analyzer';
import { VOICE_PROFILES, type VoiceProfileId } from './dictionaries';

export type AiProvider = 'gemini' | 'openai' | 'openrouter';

export interface ServerStatus {
  version: string;
  serverKeyConfigured: boolean;
  usRelayActive?: boolean;
  providers: Record<AiProvider, boolean>;
  defaultProvider: AiProvider;
  defaultModels: Record<AiProvider, string>;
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
  temperature = 0.72
): Promise<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.customApiKey && cfg.customApiKey.trim()) {
    headers['X-Custom-Api-Key'] = cfg.customApiKey.trim();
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

  const data = (await res.json()) as { text?: string; error?: string };
  if (!res.ok || !data.text) {
    throw new Error(data.error || `Lỗi kết nối AI API (${res.status})`);
  }
  return data.text.trim();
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
    `Human Score hiện tại: ${audit.humanScore}/100 | Nguy cơ báo oan: ${audit.falseFlagRiskPct}% (mục tiêu <= 12%)`,
    `4 Trục: Quetext=${audit.axes.quetextFactDirectness} | GPTZero=${audit.axes.gptzeroBurstinessRhythm} | Turnitin=${audit.axes.turnitinAntiEchoEntropy} | Google=${audit.axes.googleSeoEeatHygiene}`,
  ];
  if (audit.gateFailures.length) {
    lines.push('CÁC LỖI CHƯA ĐẠT GATE:\n- ' + audit.gateFailures.join('\n- '));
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
  keywords: string[];
  config: LlmConfig;
  runCriticPass: boolean;
  onProgress: (p: PipelineProgress) => void;
}): Promise<PipelineResult> {
  const { sourceText, voiceId, keywords, config, runCriticPass, onProgress } = params;
  const profile = VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0];
  const kwText = keywords.length ? keywords.join(', ') : '(tự động trích từ tiêu đề/chủ đề chính)';

  // PHA 0: Audit gốc
  onProgress({
    phase: 'audit',
    label: 'Pha 0/5 — Audit 4 trục bản gốc',
    detail: 'Đang đo điểm AI nền, Burstiness, cụm sáo rỗng và khóa danh sách số liệu/thực thể...',
    percent: 12,
  });
  const beforeAudit = analyzeText(sourceText, undefined, keywords);

  // PHA 1: Bóc Fact-Sheet cách ly (Phá hủy bộ xương câu của AI gốc)
  onProgress({
    phase: 'factsheet',
    label: 'Pha 1/5 — Bóc Fact-Sheet & Khóa sự kiện',
    detail: 'Đang tách sạch sự kiện, con số, địa danh, pháp lý thành dữ liệu thô (xóa cấu trúc câu AI gốc)...',
    percent: 28,
  });

  const factSheetSystem =
    'Bạn là Chuyên gia Bóc tách Dữ liệu & Khóa Sự thật. Nhiệm vụ của bạn là bóc toàn bộ dữ kiện của văn bản đầu vào thành bảng Fact-Sheet thô ngắn gọn (dạng gạch đầu dòng mảnh sự kiện 3–10 từ/ý). TUYỆT ĐỐI KHÔNG chép lại câu văn hoàn chỉnh của bản gốc, KHÔNG giữ từ nối AI, KHÔNG bịa thêm bất kỳ số liệu hay sự kiện nào ngoài bản gốc.';

  const factSheetUser = `Hãy bóc tách văn bản sau thành bảng FACT_SHEET gồm 4 mục:
1. VOICE_AND_LENGTH: Giọng mục tiêu "${profile.name}", khoảng số từ mục tiêu ~${beforeAudit.summary.totalWords} từ (±12%).
2. PROTECTED_FACTS: Liệt kê ĐẦY ĐỦ 100% mọi con số, diện tích, địa chỉ, tên đường, phường/quận, ngày/năm, tên dự án, pháp nhân, nguồn trích dẫn và ranh giới pháp lý (chưa duyệt vs đã duyệt).
3. SEO_KEYWORDS: ${kwText}
4. RAW_FACTS_BY_ANGLE: Chia toàn bộ ý chính thành các mảnh dữ kiện ngắn theo mạch thực địa (bỏ sạch các câu mở bài sáo rỗng, câu hỏi tu từ, khung Thứ nhất/Thứ hai/Thứ ba/Thứ tư và câu kết tổng kết).

VĂN BẢN GỐC:
"""
${sourceText}
"""`;

  const factSheet = await callLlm(config, factSheetSystem, factSheetUser, 0.3);

  // PHA 2: Viết mới cách ly hoàn toàn (Blind Rewrite từ Fact-Sheet — KHÔNG thấy sourceText!)
  onProgress({
    phase: 'draft',
    label: 'Pha 2/5 — Viết mới cách ly (Blind Rewrite)',
    detail: `Đang viết mới hoàn toàn theo giọng "${profile.name}" từ Fact-Sheet (cách ly 100% khỏi câu chữ AI gốc)...`,
    percent: 50,
  });

  const editorSystem = `Bạn là Biên tập viên Khử mùi AI v3.0 viết tiếng Việt chuẩn người thật.
${profile.promptRule}

8 LUẬT THÉP BẮT BUỘC (VI PHẠM SẼ BỊ TỪ CHỐI):
1. CHỦ THỂ CỤ THỂ + ĐỘNG TỪ TRỰC DIỆN: Đặt cơ quan, doanh nghiệp, địa điểm, hồ sơ làm chủ ngữ + động từ hành động mạnh (cấp phép, phê duyệt, góp vốn, niêm yết, đề xuất...).
2. CẤM GIỌNG AI RĂN DẠY / COPYWRITER: Cấm tuyệt đối "bạn cần", "nhà đầu tư cần/nên", "người mua cần/nên", "đừng tin lời đồn", "khoan vội bàn", "dân làm nghề", câu hỏi tu từ (?), câu châm ngôn 6-10 từ rỗng, khung "Thứ nhất.. Thứ tư.." hay "Đầu tiên.. Sau cùng..".
3. CẤM TỪ SÁO RỖNG & DANH TỪ ĐỆM: Cấm "trong bối cảnh", "đáng chú ý", "hơn nữa", "bên cạnh đó", "không chỉ... mà còn...", "tóm lại", "nhìn chung", "vị trí đắc địa", "tọa lạc tại", "mở ra cơ hội"; cấm tối đa danh từ đệm kiểu LLM ("bài toán", "câu chuyện", "bước ngoặt", "biến số", "yếu tố", "khả năng", "vấn đề", "quá trình", "chốt chặn").
4. TRIỆT TIÊU CÂU CHỐT THẮT NƠ (BOW-TIE) & LẶP Ý LIỀN KỀ: Tuyệt đối không kết đoạn bằng câu tóm lại ý vừa viết ("Đó là mốc...", "Diễn biến này...", "Điều này..."). Dừng đoạn ngay khi hết dữ kiện mới.
5. NHỊP ĐOẠN ĐA TẦNG (CHỐNG BÁO OAN — RẤT QUAN TRỌNG):
   - KHÔNG BAO GIỜ tách mọi câu thành từng đoạn 1 câu rời rạc!
   - Phải gom các câu cùng ý thành đoạn dài 3–5 câu liền mạch (không xuống dòng giữa các câu trong cùng một đoạn), xen kẽ với đúng 1–2 đoạn ngắn 1 câu để nhấn ý.
   - Ví dụ nhịp chuẩn cho bài ~400 từ (4–5 đoạn): Đoạn 1 gồm 3 câu liền nhau; Đoạn 2 gồm 4 câu liền nhau; Đoạn 3 gồm 1 câu nhấn mạnh dữ kiện; Đoạn 4 gồm 4 câu liền nhau.
6. NHỊP CÂU BIẾN THIÊN MẠNH (BURSTINESS CV >= 0.36): Trong mỗi đoạn 3–5 câu, BẮT BUỘC trộn câu thông tin ngắn gọn (10–13 từ, chứa số liệu/địa danh thật) xen kẽ câu phân tích dài 25–35 từ, không để 3 câu liên tiếp dài bằng nhau.
7. XOAY VÒNG 6 KIỂU MỞ CÂU TRONG TỪNG CỤM 6 CÂU: Luân phiên Thời gian (Năm 2008..., Tháng 10/2026...) / Địa điểm (Tại số 238..., Quanh khu đất...) / Điều kiện-Nguồn (Theo hồ sơ..., Nếu triển khai...) / Số liệu (Hơn 4,2 ha..., 8,2 ha...) / Chủ thể riêng (Vingroup..., Berjaya...) / Mệnh đề thường.
8. DÀY DỮ KIỆN THẬT + NGOẶC ĐƠN/NGOẶC KÉP + BẢO TOÀN 100% SỐ LIỆU & TỪ KHÓA SEO: >= 75% số câu có mỏ neo thật (số, ngày/năm, địa danh, ngoặc kép "...", ngoặc đơn (...)). Cấm bullet "- **Tiêu đề:**" và cấm dấu gạch ngang dài "—" hoặc " – ". Giữ 100% mọi con số, ngày tháng, tên pháp nhân trong PROTECTED_FACTS.

Chỉ xuất ra DUY NHẤT bài viết hoàn chỉnh bằng Markdown (H1, H2, đoạn văn xuôi sạch), không kèm lời bình luận mở đầu hay kết thúc.`;

  const editorUser = `Dựa CHỈ vào bảng FACT_SHEET dưới đây, hãy viết bài mới hoàn chỉnh (khoảng ${Math.max(120, beforeAudit.summary.totalWords)} từ, giữ nguyên 100% số liệu & từ khóa SEO: ${kwText}):

${factSheet}`;

  let draft = cleanMarkdownOutput(await callLlm(config, editorSystem, editorUser, 0.78));
  let audit = analyzeText(draft, sourceText, keywords);
  let passesUsed = 1;

  // PHA 3: Vòng lặp tự vá lỗi 4 trục (tối đa 3 vòng tự sửa nếu chưa PASS)
  for (let loop = 1; loop <= 3 && audit.overallStatus === 'FAIL'; loop++) {
    onProgress({
      phase: 'surgery',
      label: `Pha 3/5 — Tự tinh chỉnh 4 trục (Vòng ${loop}/3)`,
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
- LƯU Ý NHỊP CÂU: Trộn câu ngắn 10–13 từ (chứa số liệu/sự kiện thật) với câu dài 25–35 từ, xoay vòng kiểu mở câu (Thời gian / Địa điểm / Điều kiện / Số liệu / Chủ thể).
- Giữ 100% số liệu đã có và từ khóa ${kwText}.

BÁO CÁO LỖI CẦN SỬA:
${formatAuditIssuesForPrompt(audit)}
${missingFactBlock}
BÀI VIẾT HIỆN TẠI CẦN SỬA:
${draft}

Chỉ trả về toàn văn bài viết đã sửa sạch sẽ (Markdown), không giải thích thêm.`;

    try {
      const candidate = cleanMarkdownOutput(await callLlm(config, editorSystem, fixPrompt, 0.65));
      const candAudit = analyzeText(candidate, sourceText, keywords);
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
  let criticVerdict = 'PASS_4_AXIS_LOCAL';
  if (runCriticPass && audit.summary.totalWords >= 220) {
    onProgress({
      phase: 'critic',
      label: 'Pha 4/5 — Phản biện độc lập (AI Critic)',
      detail: 'Subagent phản biện đang đọc mù để săn nốt câu thắt nơ, lặp ý ngầm và cụm dịch cứng...',
      percent: 84,
    });

    const criticSystem = `Bạn là Kiểm duyệt viên Phản biện Khử AI (ai-critic v3.0). Chỉ đọc bản thảo và thống kê kỹ thuật để săn 5 lỗi tinh vi:
1. Câu chốt "thắt nơ" cuối đoạn không mang dữ kiện mới.
2. Lặp ý ngữ nghĩa giữa 2 câu kề nhau.
3. Nhịp đoạn quá đều hoặc nhét câu ngắn lặp ý vào vị trí #2 một cách cơ học.
4. Cụm dịch cứng từ tiếng Anh / sai kết hợp từ tiếng Việt / né từ đồng nghĩa thô.
5. Vùng trượt có mở câu lặp lại.
Nếu sạch hoàn toàn, trả về đúng 1 dòng: APPROVED_ZERO_AI
Nếu còn lỗi đáng sửa, liệt kê ngắn gọn tối đa 5 điểm cần phẫu thuật (chỉ rõ đoạn nào, câu nào, sửa thế nào).`;

    const criticInput = `CHỈ SỐ 4 TRỤC: ${JSON.stringify(audit.axes)} | False-Flag: ${audit.falseFlagRiskPct}% | Nhịp đoạn: ${audit.burstiness.paragraphSentCounts.join(', ')}

BẢN THẢO:
${draft}`;

    try {
      const criticRes = await callLlm(config, criticSystem, criticInput, 0.3);
      if (/APPROVED_ZERO_AI/i.test(criticRes)) {
        criticVerdict = 'APPROVED_ZERO_AI (AI Critic)';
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

        const patched = cleanMarkdownOutput(await callLlm(config, editorSystem, surgeryPrompt, 0.6));
        const patchedAudit = analyzeText(patched, sourceText, keywords);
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
      criticVerdict = 'PASS_4_AXIS_LOCAL';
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
