import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react';
import type { AuditReport } from '../engine/analyzer';
import type { PlagiarismReport } from '../engine/plagiarism';
import { matchHeadingLine } from '../engine/richFormat';
import { fold, intent, siteUrl, type Article } from './model';

interface Criterion {
  name: string;
  ok: boolean | null;
  hint: string;
  target?: string;
}
export function Audit({
  a,
  report,
  site,
  brand,
  plagiarism,
  select,
}: {
  a: Article;
  report: AuditReport | null;
  site: string;
  brand: string;
  plagiarism: PlagiarismReport | null;
  select: (start: number, end: number) => void;
}) {
  if (!report)
    return <p>Nhập nội dung để kiểm tra cấu trúc, từ khóa và các điểm cần bổ sung trước khi đăng.</p>;
  const seo = report.seoAiSearch,
    stats = report.summary;
  const checks: Criterion[] = [];
  const add = (name: string, ok: boolean | null, hint: string, target?: string) =>
    checks.push({ name, ok, hint, target });
  const normalized = fold(a.text);
  const goal = intent(a.keyword);
  const signals: Record<string, RegExp> = {
    'Báo giá': /\b(chi phi|so luong|don gia|yeu cau bao gia|lien he bao gia|vnd|dong)\b/,
    'Hướng dẫn': /\b(buoc|dau tien|sau do|chuan bi)\b/,
    'So sánh': /\b(uu diem|nhuoc diem|trong khi|khac biet)\b/,
    'Mua hàng': /\b(dat hang|lien he|dia chi|mua tai)\b/,
    'Tìm hiểu': /\b(la|vi du|nghia la)\b/,
  };
  const signal = signals[goal];
  const research = a.research?.keyword === a.keyword ? a.research : undefined;
  add(
    'Ý định tìm kiếm',
    !signal ? null : signal.test(normalized),
    research?.intent ||
      (!a.keyword
        ? 'Thêm từ khóa chính.'
        : signal
          ? goal + ' · Kiểm tra câu trả lời, điều kiện và ví dụ cụ thể trong bài.'
          : 'Cần xem kết quả tìm kiếm để xác định nhu cầu.'),
  );
  add(
    'Tiêu đề SEO',
    !!a.title.trim() && (!a.keyword || fold(a.title).includes(fold(a.keyword))),
    a.title.length + ' ký tự. Nêu chủ đề chính ngay trong tiêu đề, tránh nhồi từ khóa.',
  );
  add(
    'Mô tả tìm kiếm',
    !!a.description.trim(),
    a.description.length + ' ký tự. Tóm tắt lợi ích cụ thể và đúng với bài viết.',
  );
  const headings = a.text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      const m = matchHeadingLine(line.trim());
      return m ? { raw: line.trim(), text: m.content } : null;
    })
    .filter((h): h is { raw: string; text: string } => h !== null);
  const repeated = headings.find((h, i) => headings.slice(0, i).some((x) => fold(x.text) === fold(h.text)));
  add(
    'Hệ thống đề mục',
    seo.h1Count <= 1 &&
      seo.h2Count > 0 &&
      !seo.skippedHeadingLevel &&
      !repeated &&
      !!(seo.h1Count || a.title),
    [
      seo.h1Count + ' H1',
      seo.h2Count + ' H2',
      seo.h3Count + ' H3',
      repeated
        ? 'Lặp đề mục'
        : seo.skippedHeadingLevel
          ? 'Nhảy cấp'
          : !seo.h1Count
            ? 'Kiểm tra H1 do giao diện website tạo.'
            : 'Dùng #, ## và ###.',
    ].join(' · '),
    repeated?.raw,
  );
  add(
    'Từ khóa chính và phụ',
    !a.keyword ? null : !seo.keywordStuffing && !seo.missingKeywords.length && seo.primaryKwInIntro,
    seo.keywordStuffing
      ? 'Lặp nhiều: ' + seo.stuffedKeywords.join(', ')
      : seo.missingKeywords.length
        ? 'Chưa thấy ' + seo.missingKeywords.join(', ')
        : 'Đưa chủ đề vào mở bài một cách tự nhiên.',
  );
  const missing = research?.entities.filter((e) => !normalized.includes(fold(e))) || [];
  add(
    'Độ phủ chủ đề',
    !research?.entities.length ? null : !missing.length,
    research
      ? 'Cụm từ chưa thấy · ' + (missing.slice(0, 6).join(', ') || 'Không có')
      : 'Chạy SERP cho từ khóa này để đối chiếu.',
  );
  add(
    'Chiều sâu',
    null,
    research?.gaps.length
      ? 'Đối chiếu các ý còn thiếu trên SERP · ' + research.gaps.slice(0, 3).join(' • ')
      : 'Dùng AI Editor để đối chiếu brief, ví dụ và câu hỏi chưa được trả lời.',
  );
  const wall = a.text.split(/\n+/).find((p) => p.split(/\s+/).length > 120);
  add(
    'Khả năng đọc',
    !stats.echoPairCount && !wall && !seo.wallOfTextCount,
    stats.echoPairCount + ' cặp lặp ý · ' + seo.wallOfTextCount + ' đoạn dài theo bộ chấm 5 trục.',
    wall,
  );
  const links = [...a.text.matchAll(/(?<!!)\[[^\]]+\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g)].map((m) => m[1]);
  const internal = links.filter((l) => /^\/(?!\/)/.test(l) || (site && siteUrl(l, site))).length;
  add(
    'Liên kết nội bộ',
    site ? internal > 0 : null,
    site ? internal + ' liên kết Markdown cùng website.' : 'Thiết lập website trong dự án.',
  );
  const markdownImages = [...a.text.matchAll(/!\[([^\]]*)\]\([^)]+\)/g)];
  const count = a.images.length + markdownImages.length;
  const noAlt =
    a.images.filter((i) => !i.alt.trim()).length + markdownImages.filter((i) => !i[1].trim()).length;
  add(
    'Ảnh và văn bản thay thế',
    !count ? null : !noAlt,
    count + ' ảnh trong bài và bộ ảnh · ' + noAlt + ' ảnh thiếu alt. Đối chiếu với ảnh gốc.',
  );
  add(
    'Hành động tiếp theo',
    /\b(lien he|dang ky|nhan bao gia|tai ve|xem them|dat hang|dung thu|bat dau|tim hieu them)\b/.test(
      normalized,
    ),
    'Kiểm tra lời mời hành động phù hợp với người đọc.',
  );
  const claim = a.text.match(/[^\n.!?]*\d+(?:[,.]\d+)?\s*(?:%|ha\b|kg\b|triệu|tỷ|đồng|năm)[^\n.!?]*/i)?.[0];
  add(
    'Nguồn và dữ kiện',
    null,
    claim
      ? 'Phát hiện số liệu cần đối chiếu với tài liệu gốc.'
      : 'Xác minh tác giả, nguồn dẫn và trải nghiệm thực tế.',
    claim,
  );
  add(
    'Quy tắc thương hiệu',
    brand ? !stats.brandBannedCount : null,
    brand
      ? brand + ' · ' + (stats.brandBannedHits?.join(', ') || 'Không thấy cụm từ cấm.')
      : 'Chọn Brand Voice để kiểm tra cụm từ cấm.',
  );
  add(
    'Đạo văn',
    null,
    plagiarism
      ? plagiarism.overallPlagiarismPct +
          '% trùng trên ' +
          plagiarism.sourcesScannedCount +
          ' nguồn đã quét. Xem chi tiết ở mục Đạo văn.'
      : 'Chưa có kết quả cho phiên bản này.',
  );
  const passed = checks.filter((c) => c.ok).length,
    tested = checks.filter((c) => c.ok !== null).length;
  return (
    <div className="ed-stack">
      <h3>Kiểm duyệt SEO</h3>
      <div className="ed-sub">
        <strong>
          {passed}/{tested} tiêu chí đạt
        </strong>{' '}
        · {checks.length - tested} mục cần đối chiếu
        <progress value={passed} max={tested || 1} aria-label="Tiêu chí SEO đạt" />
        Độ tự nhiên {report.humanScore}/100 · E-E-A-T {report.axes.googleEeatTrust}/100
        <small>Chỉ báo biên tập nội bộ, cập nhật khi sửa bài. Không dự đoán thứ hạng Google.</small>
      </div>
      {checks
        .sort((x, y) => Number(x.ok ?? 2) - Number(y.ok ?? 2))
        .map((c) => {
          const Icon = c.ok === null ? CircleDashed : c.ok ? CheckCircle2 : CircleAlert;
          return (
            <div key={c.name} className="ed-check">
              <Icon aria-hidden size={18} color={c.ok === null ? '#657186' : c.ok ? '#08785d' : '#a74e05'} />
              <div>
                <strong>{c.name}</strong>
                <small>
                  {c.ok === null
                    ? c.name === 'Đạo văn' && plagiarism
                      ? 'Đã quét'
                      : 'Chưa kiểm tra'
                    : c.ok
                      ? 'Đạt'
                      : 'Cần xem lại'}{' '}
                  · {c.hint}
                </small>
                {c.target && (
                  <button
                    className="ed-name"
                    onClick={() => {
                      const start = a.text.indexOf(c.target!);
                      select(start, start + c.target!.length);
                    }}
                  >
                    Xem vị trí
                  </button>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
