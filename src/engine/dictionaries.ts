export type VoiceProfileId =
  | 'bds-thuc-dia'
  | 'bao-chi-seo'
  | 'review-trai-nghiem'
  | 'chuyen-gia-phan-tich';

export interface VoiceProfile {
  id: VoiceProfileId;
  name: string;
  tagline: string;
  description: string;
  promptRule: string;
}

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: 'bds-thuc-dia',
    name: 'Thực địa BĐS',
    tagline: 'Mặc định cho BĐS & Dự án',
    description: 'Phóng viên địa ốc / chuyên viên khảo sát thực tế — trực diện, dày dữ kiện, chuẩn pháp lý.',
    promptRule:
      'Viết như phóng viên địa ốc thực địa 10 năm kinh nghiệm: đặt cơ quan, doanh nghiệp, khu đất, hồ sơ lên làm chủ ngữ + động từ hành động trực diện. Mô tả đường sá, dân cư, thông số quy hoạch và ranh giới pháp lý khách quan, tuyệt đối không giọng quảng cáo hay khuyên bảo độc giả.',
  },
  {
    id: 'bao-chi-seo',
    name: 'Báo chí SEO',
    tagline: 'Chuẩn VnExpress / CafeF',
    description: 'Biên tập viên báo kinh tế — khách quan, thông tin dày, tối ưu Google E-E-A-T.',
    promptRule:
      'Viết như phóng viên kinh tế - đô thị VnExpress / CafeF: trung lập, lạnh, bám chặt mốc ngày/năm và nguồn tin công khai, mỗi câu đều mang thông tin mới, tuyệt đối không cảm thán hay tính từ tâng bốc.',
  },
  {
    id: 'review-trai-nghiem',
    name: 'Review Thực tế',
    tagline: 'Blog / Chia sẻ trải nghiệm',
    description: 'Ghi chép thực tế người đi khảo sát khu vực — mộc mạc, gần gũi nhưng không gồng khẩu ngữ.',
    promptRule:
      'Viết như người trực tiếp đi khảo sát thực địa ghi chép lại đường sá, tiện ích và giấy tờ cần kiểm tra. Mộc mạc, tự nhiên, tránh hẳn khẩu ngữ AI cố gồng và tránh câu hỏi tu từ giả tạo.',
  },
  {
    id: 'chuyen-gia-phan-tich',
    name: 'Phân tích Đầu tư',
    tagline: 'Báo cáo cho Doanh nhân',
    description: 'Chuyên viên phân tích quỹ đầu tư — tách bạch dữ kiện đã duyệt với đề xuất, đánh giá rủi ro.',
    promptRule:
      'Viết như báo cáo phân tích đầu tư gửi doanh nhân: rành mạch, tách biệt dữ kiện pháp lý đã xác nhận với chỉ tiêu đề xuất, phân tích trực diện ưu nhược điểm hạ tầng và thanh khoản mà không dùng khung Thứ nhất/Thứ hai/Thứ ba/Thứ tư.',
  },
];

export const ZERO_WIDTH_CHARS: Record<string, string> = {
  '\u200b': 'ZERO WIDTH SPACE',
  '\u200c': 'ZERO WIDTH NON-JOINER',
  '\u200d': 'ZERO WIDTH JOINER',
  '\u2060': 'WORD JOINER',
  '\ufeff': 'BOM / ZERO WIDTH NO-BREAK SPACE',
  '\u00ad': 'SOFT HYPHEN',
  '\u180e': 'MONGOLIAN VOWEL SEPARATOR',
};

export const TIER1_AI_TRANSITIONS_VI: string[] = [
  'trong bối cảnh', 'hơn nữa', 'bên cạnh đó', 'không chỉ vậy', 'không chỉ thế',
  'đáng chú ý', 'điều đáng chú ý', 'điểm đáng chú ý', 'có thể thấy',
  'nhìn chung', 'tóm lại', 'kết luận lại', 'tựu trung lại',
  'một cách toàn diện', 'một cách hiệu quả', 'một cách tối ưu',
  'đóng vai trò quan trọng', 'đóng vai trò then chốt',
  'điều này cho thấy', 'điều này giúp', 'điều này mang lại',
  'từ đó giúp', 'qua đó góp phần', 'góp phần nâng tầm', 'góp phần nâng cao',
  'góp phần kiến tạo', 'góp phần khẳng định', 'đánh dấu bước ngoặt',
  'mở ra cơ hội', 'không thể phủ nhận', 'không thể không nhắc đến',
  'như một minh chứng', 'minh chứng rõ nét', 'là một trong những',
  'hãy cùng tìm hiểu', 'hãy cùng khám phá', 'trong bài viết dưới đây',
  'trong bài viết này', 'vậy điều gì làm nên',
];

export const TIER2_REAL_ESTATE_SEO_SLOP_VI: string[] = [
  'vị trí đắc địa', 'vị trí vàng', 'tọa lạc tại vị trí', 'sở hữu vị trí',
  'hứa hẹn mang đến', 'hứa hẹn sẽ trở thành', 'hứa hẹn sẽ là',
  'kiến tạo không gian sống', 'nâng tầm chuẩn sống', 'nâng tầm trải nghiệm',
  'chuẩn mực sống mới', 'biểu tượng mới', 'tâm điểm kết nối',
  'kết nối hoàn hảo', 'kết nối đồng bộ', 'tiện ích đẳng cấp',
  'tiện ích vượt trội', 'đa dạng tiện ích', 'đáp ứng trọn vẹn',
  'đáp ứng tối đa nhu cầu', 'mang đến trải nghiệm', 'trải nghiệm sống đích thực',
  'giá trị bền vững', 'tiềm năng tăng giá vượt trội', 'tiềm năng sinh lời vượt trội',
  'kênh đầu tư sáng giá', 'cơ hội đầu tư hấp dẫn', 'lựa chọn lý tưởng',
  'điểm đến lý tưởng', 'chốn an cư lý tưởng', 'quỹ đất hiếm hoi',
  'quỹ đất vàng', 'hội tụ đầy đủ', 'tối ưu hóa công năng',
  'hài hòa với thiên nhiên', 'không gian xanh mát', 'không gian sống lý tưởng',
  'đẳng cấp quốc tế', 'xứng tầm chủ nhân', 'cộng đồng tinh hoa',
];

export const TIER4A_LLM_ADVISOR_COPYWRITER_VI: string[] = [
  'khoan vội bàn', 'bạn cần', 'nhà đầu tư cần', 'nhà đầu tư nên',
  'người mua cần', 'người mua nên', 'đừng tin lời đồn', 'dân làm nghề',
  'giới phân tích để mắt', 'cái đáng soi', 'nghe qua thì', 'tệp khách',
  'hội nhóm địa ốc', 'câu chuyện hoàn toàn khác', 'chuyện không tưởng',
  'tiền thật không thể', 'đặt lên giấy nháp', 'sợ lỡ nhịp', 'tự nó giữ giá',
  'bánh vẽ', 'đầu tiên là', 'biến số thứ', 'sau cùng,', 'thứ nhất,',
  'thứ hai,', 'thứ ba,', 'thứ tư,', 'bước ngoặt lớn', 'nhắc chuyện cũ một chút',
  'ai sống ở sài gòn lâu năm đều rành', 'đều quá rành',
  'cần tách bạch', 'cần canh kỹ', 'buộc phải theo sát',
];

export const ABSTRACT_PADDING_NOUNS_VI: string[] = [
  'bài toán', 'câu chuyện', 'bước ngoặt', 'biến số', 'yếu tố', 'khả năng',
  'vấn đề', 'quá trình', 'sức nặng', 'sức bật', 'nền giá', 'chốt chặn',
  'ranh giới', 'tâm lý', 'bước chuyển lớn', 'chuỗi động thái',
];

export const BOWTIE_WRAPUP_PATTERNS: RegExp[] = [
  /^\s*đó là\b/i,
  /^\s*diễn biến này\b/i,
  /^\s*thương vụ năm\b/i,
  /^\s*cách gọi đó\b/i,
  /^\s*điều này\b/i,
  /^\s*những yếu tố này\b/i,
  /^\s*sự thay đổi này\b/i,
  /^\s*chính vì vậy\b/i,
  /^\s*mặt bằng\b.{1,30}\bđủ lớn để\b/i,
  /^\s*hồ sơ dự án\b.{1,35}\bvẫn chờ\b/i,
  /^\s*hạ tầng xã hội\b.{1,35}\bđã đầy đủ\b/i,
];

export const TIER3_SYNTAX_REGEX_VI: Array<{ label: string; regex: RegExp; penalty: number }> = [
  { label: "Cặp đối xứng 'không chỉ ... mà còn ...'", regex: /\bkhông chỉ\b[^.!?]{2,90}\bmà còn\b/i, penalty: 8 },
  {
    label: "Mở câu AI 'Với + danh từ trừu tượng'",
    regex: /^\s*với\s+(?:diện tích|quy mô|vị trí|lợi thế|hệ thống|thiết kế|những ưu điểm|tầm nhìn|mục tiêu|sự phát triển)\b/i,
    penalty: 6,
  },
  {
    label: "Mở câu AI 'Nhờ sở hữu / Nhờ vị trí / Nhờ hệ thống'",
    regex: /^\s*nhờ\s+(?:sở hữu|vị trí|hệ thống|lợi thế|sự phát triển|những yếu tố)\b/i,
    penalty: 5,
  },
  { label: "Câu tổng kết 'dù là ... hay ...'", regex: /\bdù là\b[^.!?]{2,55}\bhay\b/i, penalty: 5 },
  { label: "Mẫu quét rộng AI 'từ ... đến ... tất cả/đều'", regex: /\btừ\b[^.!?]{2,45}\bđến\b[^.!?]{2,45}\b(?:tất cả|mọi|đều)\b/i, penalty: 5 },
];

export const TIER5_AI_CLICHES_EN: string[] = [
  'furthermore', 'moreover', 'in conclusion', 'delve into', 'rich tapestry',
  'testament to', 'it is important to note', 'it is worth noting',
  "in today's fast-paced", "in today's digital", 'game-changer',
  'ever-evolving', 'seamlessly', 'elevate your', 'unlock the potential',
  'paramount importance',
];

export const VI_STOPWORDS = new Set([
  'và', 'của', 'là', 'có', 'các', 'trong', 'cho', 'với', 'được', 'tại',
  'từ', 'này', 'đó', 'những', 'một', 'như', 'khi', 'để', 'về', 'ở',
  'đến', 'hay', 'hoặc', 'nhưng', 'mà', 'thì', 'lại', 'cũng', 'đã', 'đang',
  'sẽ', 'không', 'rất', 'nhiều', 'hơn', 'nên', 'vì', 'do', 'nếu', 'theo',
  'qua', 'vào', 'ra', 'lên', 'xuống', 'trên', 'dưới', 'giữa', 'sau', 'trước',
  'còn', 'vẫn', 'chỉ', 'rồi', 'bởi', 'đây', 'kia', 'ấy', 'nào', 'tới',
  'sang', 'cùng', 'gồm', 'nhằm', 'tính', 'riêng', 'chưa', 'phải',
  'mới', 'cũ', 'thêm', 'làm', 'đầu', 'cuối', 'khu', 'đất', 'dự', 'án',
  'the', 'and', 'of', 'to', 'in', 'is', 'for', 'with', 'that', 'on', 'as',
]);

// --- NEW v4.0: Official Google Search Central E-E-A-T & SEO/AI Search Signals ---
export const VAGUE_ATTRIBUTION_VI: string[] = [
  'theo các chuyên gia', 'theo nhiều chuyên gia', 'theo giới chuyên gia',
  'theo nhiều nguồn tin', 'theo một số nguồn tin', 'nhiều người cho rằng',
  'một số người tin rằng', 'được biết là', 'theo đánh giá chung',
  'các nghiên cứu chỉ ra rằng', 'theo thống kê chung', 'người ta thường nói',
  'theo giới thạo tin', 'nhiều ý kiến cho rằng',
];

export const YMYL_HYPE_CLICKBAIT_VI: string[] = [
  'chắc chắn sinh lời', 'cam kết tăng giá', 'đảm bảo sinh lời', 'sinh lời chắc chắn',
  'không có rủi ro', '0% rủi ro', 'lợi nhuận khủng', 'cơ hội ngàn năm có một',
  'cơ hội có một không hai', 'mua ngay kẻo lỡ', 'sốt đất', 'cháy hàng',
  'đột phá ngoạn mục', 'bí mật gây sốc', 'sự thật ít ai biết', 'độc quyền siêu hiếm',
  'tăng giá phi mã', 'đảm bảo 100%', 'chắc chắn thành công', 'bạn sẽ không tin',
  'siêu lợi nhuận', 'nhân đôi tài sản', 'bùng nổ lợi nhuận',
];

export const FLUFF_OPENING_PATTERNS_VI: RegExp[] = [
  /^\s*trong bối cảnh(?![0-9A-Za-zÀ-ỹĐđ])/i,
  /^\s*trong thời đại(?![0-9A-Za-zÀ-ỹĐđ])/i,
  /^\s*hiện nay,\s/i,
  /^\s*ngày nay,\s/i,
  /^\s*thị trường.{0,55}\s(?:đang ngày càng|đang dành sự quan tâm|đang thu hút|đang chứng kiến)/i,
  /^\s*bạn đang tìm hiểu/i,
  /^\s*bạn có biết/i,
  /^\s*có bao giờ bạn/i,
  /^\s*như chúng ta đã biết/i,
  /^\s*không thể phủ nhận/i,
  /^\s*khi nhắc đến/i,
];

export const EXPERIENCE_OBSERVATION_REGEXES_VI: RegExp[] = [
  /(?<![0-9A-Za-zÀ-ỹĐđ])số\s+\d+\s+đường(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:phường|quận|huyện|xã|thị trấn)\s+[A-ZÀ-ỸĐ]/g,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:mặt tiền|hẻm|ngã tư|vòng xoay|nút giao|trục đường)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])cách.{1,25}\d+(?:[.,]\d+)?\s*(?:m|km|phút)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:giờ cao điểm|giờ tan tầm|thực địa|hiện trường|hiện trạng|khảo sát|quan sát|kiểm tra trực tiếp|đo thực tế|thử nghiệm|sử dụng thực tế|trải nghiệm thực tế|trên thực tế|đi thực tế)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:mật độ dân cư|mật độ xây dựng|hạ tầng xung quanh|lối thoát xe|nhà phố|khu dân cư hiện hữu)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
];

export const TRUST_NUANCE_REGEXES_VI: RegExp[] = [
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:chưa có văn bản|chưa được phê duyệt|chưa chính thức|chưa xác nhận|mới dừng ở|mới là đề xuất|đề xuất|đang lấy ý kiến|đang chờ|dự kiến)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:rủi ro|hạn chế|nhược điểm|lưu ý|điều kiện|phụ thuộc vào|áp lực|ùn tắc|chậm tiến độ|chi phí phát sinh|cần kiểm chứng)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:tách bạch|phân biệt rõ|khác với|trái lại|ngược lại|tuy nhiên|mặt khác|song cần)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
];

export const AUTHORITY_SOURCE_REGEXES_VI: RegExp[] = [
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:UBND|Sở\s+[A-ZÀ-ỸĐ]|Bộ\s+[A-ZÀ-ỸĐ]|Chính phủ|Quốc hội|Nghị định|Thông tư|Quyết định|Luật\s+[A-ZÀ-ỸĐ])/g,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:quy hoạch\s+1\/\d+|1\/500|1\/2000|giấy phép|chấp thuận chủ trương|hồ sơ pháp lý|hồ sơ|niêm yết|công bố|phê duyệt)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:Tập đoàn|Công ty\s+(?:TNHH|Cổ phần|CP)|Cổ phần|TNHH)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:báo chí đưa tin|theo hồ sơ|theo tài liệu|theo dữ liệu|theo báo cáo|theo VOV|theo VnExpress|theo Tuổi Trẻ|theo CafeF)(?![0-9A-Za-zÀ-ỹĐđ])/gi,
  /(?<![0-9A-Za-zÀ-ỹĐđ])(?:năm\s+(?:19|20)\d{2}|tháng\s+\d{1,2}\/(?:19|20)\d{2}|quý\s+[1-4]\/(?:19|20)\d{2})(?![0-9A-Za-zÀ-ỹĐđ])/gi,
];
