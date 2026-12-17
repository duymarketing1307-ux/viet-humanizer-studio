# Chuẩn Content SEO Google Thời Đại AI (E-E-A-T · People-First · AI Overviews)

Tài liệu tham chiếu vận hành cho `viet-humanizer` v5.0 — tổng hợp trực tiếp từ hệ thống **Google Search Central** (*Search Quality Rater Guidelines E-E-A-T*, *SEO Starter Guide*, *Creating Helpful, Reliable, People-First Content*, *Optimizing for Generative AI Features*, *Using Generative AI Content*, *Search Essentials & Spam Policies*).

## 1. Quy tắc E-E-A-T (Trustworthiness là trung tâm)
- **E1 — Experience (Trải nghiệm thực tế):** Mỏ neo thực địa, số đo, địa chỉ, hiện trạng thực tế, trải nghiệm trực tiếp mà bản tóm tắt AI chung chung không có. Chống lỗi *Scaled Content Abuse* (viết lại thông tin chung chung không thêm giá trị).
- **E2 — Expertise (Chuyên môn & Information Gain):** Dùng đúng thuật ngữ chuyên ngành, phân tích cơ chế/pháp lý/thông số sâu sắc thay vì định nghĩa sách giáo khoa vòng vo.
- **A — Authoritativeness (Thẩm quyền & Trích dẫn rõ):** Gọi tên chính xác pháp nhân, cơ quan, văn bản, mốc thời gian (`UBND TP.HCM`, `Berjaya VFC`, `đồ án 1/500 năm 2011`). **Cấm dẫn nguồn mơ hồ:** `"theo các chuyên gia"`, `"theo nhiều nguồn tin"`, `"nhiều người cho rằng"`, `"được biết là"`.
- **T — Trustworthiness (Độ tin cậy — Tối thượng với YMYL như BĐS/Tài chính/Pháp lý):**
  - Tách bạch rạch ròi **đã phê duyệt vs đề xuất/tin đồn/chưa có văn bản**.
  - Tư duy 2 chiều: nêu rõ giới hạn, rủi ro, điều kiện áp dụng thay vì viết PR 1 chiều.
  - **Cấm tuyệt đối cam kết phóng đại / clickbait YMYL:** `"chắc chắn sinh lời"`, `"cam kết tăng giá"`, `"không có rủi ro"`, `"cơ hội ngàn năm có một"`, `"mua ngay kẻo lỡ"`, `"sốt đất"`, `"đảm bảo 100%"`, `"bí mật gây sốc"`.
  - Bảo toàn **100% số liệu & pháp nhân gốc** (chống *hallucination* của AI).

## 2. Quy tắc SEO Starter Guide & AI Overviews (RAG + Query Fan-Out)
- **Mở bài Answer-First (40–70 từ đầu tiên):** Trả lời ngay thực thể & câu hỏi cốt lõi trong 2 câu đầu. Cấm mở bài câu giờ (`"Trong bối cảnh thị trường..."`, `"Bạn đang tìm hiểu..."`, `"Ngày nay..."`).
- **Cấu trúc Heading `H1 → H2 → H3` khớp Query Fan-Out:**
  - Đúng **1 thẻ `H1`** rõ nghĩa (35–75 ký tự), chứa từ khóa chính tự nhiên, không clickbait.
  - Mỗi thẻ **`H2`** giải quyết trọn vẹn 1 truy vấn con (sub-intent) người tìm kiếm quan tâm; không nhảy cấp `H1 → H3`.
- **Đoạn văn giàu dữ kiện độc lập (AI Overviews Citability):**
  - Giữ nhịp đoạn đa tầng 1–5 câu, tránh tường chữ > 170 từ/đoạn để cả người đọc mobile lẫn Google RAG trích xuất nguyên đoạn dễ dàng.
- **Mật độ từ khóa tự nhiên & Anti-Keyword-Stuffing:**
  - Từ khóa chính xuất hiện tự nhiên ở `H1`, đoạn mở đầu và phân bố đều thân bài (**0.5% – 2.8%**); **cấm nhồi nhét > 3.2%**.
- **An toàn tuyệt đối (Google Search Essentials):**
  - `0` ký tự ẩn Zero-Width, `0` homoglyph Cyrillic/Greek, `0` cố ý sai chính tả.

## 3. Khuyến nghị xuất bản (Who · How · Why & Provenance)
Khi bàn giao bài viết SEO chuẩn Google, luôn nhắc người đăng web 4 điểm hậu kiểm trên CMS:
1. **Who:** Gắn tác giả thật (Author Bio + chuyên môn thật, không dùng ảnh đại diện/hồ sơ giả tạo bằng AI).
2. **How & Provenance:** Ưu tiên ảnh chụp hiện trường/sản phẩm thực tế (có nguồn gốc rõ ràng, alt text mô tả trung thực thay vì ảnh tạo bằng AI dễ bị gắn nhãn C2PA/SynthID).
3. **Structured Data:** Gắn Schema `Article` / `Person` / `FAQPage` khớp nội dung thật trên trang.
4. **Đo lường thật:** Theo dõi lập chỉ mục và hiệu suất bằng **Google Search Console**, không chặn `nosnippet` nếu muốn xuất hiện trong AI Overviews.
