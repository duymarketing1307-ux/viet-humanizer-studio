import { VOICE_PROFILES, type VoiceProfileId } from './dictionaries';
import type { BrandVoiceProfile } from './studioStorage';

/**
 * Prompts for the rewrite pipeline. They are built on the server, so a browser can
 * choose a step and supply article data but never the instructions sent to the AI.
 */
export const HUMANIZER_STEPS = ['factsheet', 'draft', 'repair', 'critic', 'surgery'] as const;
export type HumanizerStep = (typeof HUMANIZER_STEPS)[number];

export type PromptBrandVoice = Pick<
  BrandVoiceProfile,
  'name' | 'toneRule' | 'bannedPhrases' | 'preferredTerms' | 'sampleExcerpt'
>;

export interface HumanizerStepInput {
  step: HumanizerStep;
  voiceId: VoiceProfileId;
  brandVoice?: PromptBrandVoice | null;
  keywords: string[];
  /** Word count of the original article. */
  words: number;
  sourceText: string;
  factSheet: string;
  draft: string;
  /** Audit issues for `repair`, scores for `critic`, critic notes for `surgery`. */
  report: string;
  /** The draft lost facts, so `repair` sees the fact sheet again. */
  includeFactSheet?: boolean;
  /** Position in a long article that is rewritten in parts. */
  part?: number;
  parts?: number;
}

export interface StepPrompt {
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens: number;
}

export function buildHumanizerPrompt(input: HumanizerStepInput): StepPrompt {
  const { voiceId, brandVoice, keywords, words, sourceText, factSheet } = input;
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

  // The fact sheet alone loses detail, so the writer also sees the original, for facts and length only.
  const sourceBlock = sourceText
    ? `\n\nBẢN GỐC (chỉ để đối chiếu, bảo đảm KHÔNG bỏ sót ý, số liệu, tên riêng và đủ độ dài; TUYỆT ĐỐI không chép lại câu hay thứ tự câu):\n"""\n${sourceText}\n"""`
    : '';

  const { part = 1, parts = 1 } = input;
  const partBlock =
    parts > 1
      ? `\n\nĐÂY LÀ PHẦN ${part}/${parts} CỦA MỘT BÀI DÀI (quy định này ưu tiên hơn luật 9):\n${
          part > 1
            ? '- Nối tiếp phần trước: KHÔNG viết thẻ H1, KHÔNG viết mở bài hay giới thiệu lại chủ đề. Bắt đầu ngay bằng một thẻ "## H2".\n'
            : '- Viết 1 thẻ H1 và mở bài cho cả bài.\n'
        }${part < parts ? '- KHÔNG viết kết bài hay câu tổng kết, vì còn phần sau.\n' : ''}- Chỉ dùng dữ kiện của phần này và viết đủ độ dài yêu cầu, không rút gọn.`
      : '';

  const articleTokens = Math.min(8192, Math.max(2048, Math.round(words * 6)));

  if (input.step === 'factsheet') {
    return {
      systemPrompt:
        'Bạn là Chuyên gia Bóc tách Dữ liệu & Chiến lược Content SEO Google (E-E-A-T). Nhiệm vụ của bạn là bóc toàn bộ dữ kiện của văn bản đầu vào thành bảng Fact-Sheet thô ngắn gọn (mảnh sự kiện 3–10 từ/ý). TUYỆT ĐỐI KHÔNG chép lại câu văn hoàn chỉnh của bản gốc, KHÔNG giữ từ nối AI, KHÔNG bịa thêm số liệu hay sự kiện ngoài bản gốc.',
      userPrompt: `Hãy bóc tách văn bản sau thành bảng FACT_SHEET gồm 5 mục:
1. VOICE_AND_LENGTH: Giọng mục tiêu "${activeVoiceName}", khoảng số từ mục tiêu ~${words} từ (±12%).
2. PROTECTED_FACTS: Liệt kê ĐẦY ĐỦ 100% mọi con số, diện tích, địa chỉ, tên đường, phường/quận, ngày/năm, tên dự án, pháp nhân, nguồn trích dẫn và ranh giới pháp lý (tách rõ phần đã phê duyệt vs đề xuất/chưa chính thức và mọi rủi ro/lưu ý có trong bài).
3. SEO_KEYWORDS: ${kwText}
4. SEARCH_INTENT_AND_HEADINGS: Gợi ý 1 thẻ H1 (35–75 ký tự, chứa từ khóa chính, không clickbait), câu trả lời trực diện cho 2 câu mở bài Answer-First, và 2–4 thẻ H2 bám sát các câu hỏi con (Query Fan-Out) của người tìm kiếm.
5. RAW_FACTS_BY_ANGLE: Chia toàn bộ ý chính thành các mảnh dữ kiện ngắn theo mạch thực địa (bỏ sạch mở bài vòng vo, câu hỏi tu từ, khung Thứ nhất..Thứ tư, dẫn nguồn mơ hồ và câu kết tổng kết).

${partBlock ? `${partBlock.trim()}\n\n` : ''}VĂN BẢN GỐC:
"""
${sourceText}
"""`,
      temperature: 0.3,
      maxTokens: Math.min(4096, Math.max(1536, Math.round(words * 4))),
    };
  }

  if (input.step === 'critic') {
    return {
      systemPrompt: `Bạn là Kiểm duyệt viên Phản biện Khử AI & Chuyên gia SEO Google E-E-A-T (ai-critic v5.0). Đọc mù bản thảo và chỉ số 5 trục để săn 7 lỗi tinh vi:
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
Nếu còn lỗi đáng sửa, liệt kê ngắn gọn tối đa 5 điểm cần phẫu thuật (chỉ rõ đoạn nào, câu nào, sửa thế nào).`,
      userPrompt: `CHỈ SỐ 5 TRỤC: ${input.report}

BẢN THẢO:
${input.draft}`,
      temperature: 0.3,
      maxTokens: 1024,
    };
  }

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

Chỉ xuất ra DUY NHẤT bài viết hoàn chỉnh bằng Markdown (1 H1, các H2, đoạn văn xuôi sạch), không kèm lời bình luận mở đầu hay kết thúc.${partBlock}`;

  if (input.step === 'draft') {
    return {
      systemPrompt: editorSystem,
      userPrompt: `Dựa CHỈ vào bảng FACT_SHEET${sourceText ? ' và BẢN GỐC' : ''} dưới đây, hãy viết bài mới hoàn chỉnh (khoảng ${Math.max(120, words)} từ, tối thiểu ${Math.max(100, Math.round(words * 0.9))} từ, giữ nguyên 100% số liệu & từ khóa SEO: ${kwText}):

${factSheet}${sourceBlock}`,
      temperature: 0.78,
      maxTokens: articleTokens,
    };
  }

  if (input.step === 'repair') {
    const missingFactBlock = input.includeFactSheet
      ? `\nBẢNG FACT_SHEET ĐỂ BỔ SUNG SỐ LIỆU THIẾU:\n${factSheet}\n${sourceBlock}\n`
      : '';
    return {
      systemPrompt: editorSystem,
      userPrompt: `Bản viết hiện tại chưa đạt chuẩn khép kín 5 trục. Hãy sửa TRIỆT ĐỂ các lỗi dưới đây trên đúng bài viết này:
- LƯU Ý NHỊP ĐOẠN: Nếu đang có quá nhiều đoạn 1 câu rời rạc, hãy GOM các câu cùng ý thành đoạn 3–5 câu liền mạch (chỉ giữ 1–2 đoạn 1 câu nhấn mạnh).
- LƯU Ý NHỊP CÂU (CHỐNG BÁO OAN GPTZERO): Nếu CV câu < 0.34 hoặc có vùng trượt yếu (Weak-Spot), BẮT BUỘC chẻ gọn một số câu dài thành các câu dữ kiện ngắn 9–13 từ (chứa mốc năm/số liệu/địa danh thật) đứng xen giữa các câu dài 25–35 từ, đồng thời xoay vòng kiểu mở câu (Thời gian / Địa điểm / Điều kiện / Số liệu / Chủ thể).
- Giữ 100% số liệu đã có và từ khóa ${kwText}.

BÁO CÁO LỖI CẦN SỬA:
${input.report}
${missingFactBlock}
BÀI VIẾT HIỆN TẠI CẦN SỬA:
${input.draft}

Chỉ trả về toàn văn bài viết đã sửa sạch sẽ (Markdown), không giải thích thêm.`,
      temperature: 0.65,
      maxTokens: articleTokens,
    };
  }

  return {
    systemPrompt: editorSystem,
    userPrompt: `Hãy sửa gọn gàng các điểm yếu sau do Kiểm duyệt viên Phản biện chỉ ra (giữ 100% số liệu trong bài, giữ từ khóa ${kwText}, giữ nhịp đoạn đa tầng 1..5 câu và đảm bảo không phát sinh từ sáo rỗng):

DANH SÁCH PHẪU THUẬT:
${input.report}

BÀI VIẾT CẦN PHẪU THUẬT:
${input.draft}

Chỉ trả về toàn văn bài viết hoàn chỉnh (Markdown).`,
    temperature: 0.6,
    maxTokens: articleTokens,
  };
}
