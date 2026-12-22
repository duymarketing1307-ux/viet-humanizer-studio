export interface Suggestion {
  start: number;
  original: string;
  category: string;
  reason: string;
  replacement?: string;
}

export interface Evidence extends Suggestion {
  state: 'match' | 'conflict' | 'missing';
  quote: string;
}

export interface EditorialReport {
  summary: string;
  intent: string;
  requirements: { item: string; result: string }[];
  evidence: Evidence[];
  suggestions: Suggestion[];
}

export const rewriteActions = [
  'Viết tự nhiên hơn',
  'Rút gọn',
  'Giải thích dễ hiểu',
  'Sửa chính tả',
  'Làm rõ lập luận',
  'Tối ưu theo từ khóa',
  'Đổi giọng văn',
  'Yêu cầu riêng',
];

const corrections: Record<string, string> = {
  'chỉnh chu': 'chỉn chu',
  'sát nhập': 'sáp nhập',
  'chuẩn đoán': 'chẩn đoán',
  'sử lý': 'xử lý',
  'xuất xắc': 'xuất sắc',
  'kỉ niệm chương': 'kỷ niệm chương',
  'xắp xếp': 'sắp xếp',
  'bổ xung': 'bổ sung',
  'dành chiến thắng': 'giành chiến thắng',
  'chia sẽ': 'chia sẻ',
  'cọ sát': 'cọ xát',
  'trãi nghiệm': 'trải nghiệm',
};
const typoPattern = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${Object.keys(corrections).join('|')})(?![\\p{L}\\p{N}])`,
  'giu',
);

type Quantity = { start: number; original: string; unit: string; value: string; metric: string };

/** Extract explicit quantities only. A shared unit is a hint, never proof of a contradiction. */
function quantities(text: string): Quantity[] {
  const items: Quantity[] = [];
  const pattern =
    /(?<![\p{L}\d.,])\d+(?:[.,]\d+)*[ \t]*(?:m[²³23]|ha|km|cm|mm|kg|tấn|triệu|tỷ|tỉ|đồng|căn|sản phẩm|tầng|tháng|năm|ngày|%|m)(?![\p{L}\d])/giu;
  for (const m of text.matchAll(pattern)) {
    const value = m[0].match(/^[\d.,]+/)![0];
    const unit = m[0]
      .slice(value.length)
      .trim()
      .toLowerCase()
      .replace('²', '2')
      .replace('³', '3')
      .replace('tỉ', 'tỷ');
    const prefix = text.slice(Math.max(0, m.index - 60), m.index).toLowerCase();
    const metric =
      prefix.match(
        /(diện tích(?: đất| sàn| xây dựng)?|quy mô|giá(?: bán)?|số lượng|chiều (?:cao|rộng|dài)|cân nặng|tải trọng|trọng lượng|bảo hành)(?:[ \t,:*]*(?:là|hơn|khoảng|từ|đạt|có|gần|tới|lên tới)?[ \t:]*)$/u,
      )?.[1] || '';
    items.push({ start: m.index, original: m[0], unit, value, metric });
  }
  return items;
}

export function checkWriting(text: string): Suggestion[] {
  const issues: Suggestion[] = [];
  for (const m of text.matchAll(typoPattern)) {
    const correct = corrections[m[0].toLowerCase()];
    const replacement =
      m[0] === m[0].toUpperCase()
        ? correct.toUpperCase()
        : m[0][0] === m[0][0].toUpperCase()
          ? correct[0].toUpperCase() + correct.slice(1)
          : correct;
    issues.push({
      start: m.index,
      original: m[0],
      category: 'Chính tả',
      reason: 'Kiểm tra cách viết của cụm từ này.',
      replacement,
    });
  }
  for (const m of text.matchAll(
    /(?<!\p{L})(và|là|của|được|trong|đã|có|những|nhưng|với|ngày càng|có thể|sản phẩm|dịch vụ)[ \t]+\1(?!\p{L})/giu,
  )) {
    issues.push({
      start: m.index,
      original: m[0],
      category: 'Lặp từ',
      reason: 'Cụm từ xuất hiện hai lần liên tiếp.',
      replacement: m[1],
    });
  }
  for (const m of text.matchAll(
    /(?:ưu điểm vượt trội|giá trị thiết thực|tối ưu nhất|hàng đầu thị trường|ứng dụng linh hoạt|đẳng cấp quốc tế|vô cùng quan trọng|cam kết 100%|trong bối cảnh hiện nay)/giu,
  )) {
    issues.push({
      start: m.index,
      original: m[0],
      category: 'Giá trị nội dung',
      reason: 'Cân nhắc thay nhận xét chung bằng một ví dụ, điều kiện áp dụng hoặc dữ liệu có nguồn.',
    });
  }
  const seen = new Set<string>();
  for (const m of text.matchAll(/[^.!?\n]+[.!?]*/gu)) {
    const original = m[0].trim();
    if (original.length < 30) continue;
    const key = original.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key))
      issues.push({
        start: m.index + m[0].indexOf(original),
        original,
        category: 'Lặp ý',
        reason: 'Câu này đã xuất hiện trước đó. Cân nhắc gộp hai đoạn.',
      });
    seen.add(key);
  }
  const metrics = new Map<string, Quantity>();
  for (const item of quantities(text)) {
    if (!item.metric) continue;
    const key = item.metric + '/' + item.unit;
    const first = metrics.get(key);
    if (!first) metrics.set(key, item);
    else if (first.value !== item.value)
      issues.push({
        start: item.start,
        original: item.original,
        category: 'Nhất quán số liệu',
        reason: `Có hai giá trị cho “${item.metric}” (${first.original} và ${item.original}). Kiểm tra đối tượng, phạm vi và thời điểm.`,
      });
  }
  return issues.sort((a, b) => a.start - b.start);
}

/** Conservative local comparison of values and units, separate from semantic AI checks. */
export function compareQuantities(text: string, source: string): Evidence[] {
  if (!source.trim()) return [];
  const byUnit = new Map<string, Quantity[]>();
  for (const q of quantities(source)) {
    if (!byUnit.has(q.unit)) byUnit.set(q.unit, []);
    byUnit.get(q.unit)!.push(q);
  }
  return quantities(text)
    .slice(0, 30)
    .map((q) => {
      const pool = byUnit.get(q.unit) || [];
      const comparable = q.metric ? pool.filter((row) => row.metric === q.metric) : [];
      const same = (comparable.length ? comparable : pool).find((row) => row.value === q.value);
      const candidate = same || comparable[0];
      const quote = candidate
        ? source
            .slice(Math.max(candidate.start - 56, 0), candidate.start + candidate.original.length + 40)
            .trim()
        : '';
      return {
        start: q.start,
        original: q.original,
        category: q.metric || 'Số liệu',
        quote,
        state: same ? 'match' : candidate ? 'conflict' : 'missing',
        reason: same
          ? 'Trùng giá trị và đơn vị. Kiểm tra thêm ngữ cảnh.'
          : candidate
            ? `Nguồn ghi ${candidate.original}. Kiểm tra xem hai số liệu có cùng phạm vi.`
            : 'Chưa thấy giá trị tương ứng trong phần nguồn đã nhập.',
      };
    });
}

/** Keep numbers, measurement units and links intact, even when the model forgets the constraint. */
export function safeReplacement(original: string, replacement: string) {
  const facts = (s: string) =>
    JSON.stringify([
      s.match(/\d+(?:[.,]\d+)*%?/g),
      quantities(s).map((q) => q.unit),
      s.match(/https?:\/\/[^\s)\]]+/gi),
    ]);
  return Boolean(replacement.trim() && original !== replacement && facts(original) === facts(replacement));
}

export function applySuggestion(text: string, issue: Suggestion) {
  const { start, original, replacement } = issue;
  if (!replacement || !safeReplacement(original, replacement) || !text.startsWith(original, start))
    return text;
  return text.slice(0, start) + replacement + text.slice(start + original.length);
}

const clean = (value: unknown, max = 1000) =>
  typeof value === 'string' && value.length <= max ? value.trim() : '';
const rows = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object').slice(0, 12) : [];

/** AI is untrusted. A patch must identify one exact quote and source claims must cite real text. */
export function parseEditorialReport(
  raw: string,
  text: string,
  source: string,
  rewrite = false,
): EditorialReport {
  const data = JSON.parse(
    raw
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, ''),
  );
  const report: EditorialReport = {
    summary: '',
    intent: '',
    suggestions: [],
    evidence: [],
    requirements: [],
  };
  if (rewrite) {
    const replacement = clean(data.replacement, 8000);
    if (!replacement) throw new Error('Missing rewrite');
    report.suggestions.push({
      start: 0,
      original: text,
      replacement,
      reason: clean(data.reason),
      category: 'Sửa đoạn đã chọn',
    });
    return report;
  }
  report.summary = clean(data.summary);
  report.intent = clean(data.intent);
  for (const entry of rows(data.requirements)) {
    const item = clean(entry.item);
    const result = clean(entry.result);
    if (item && result) report.requirements.push({ item, result });
  }
  const locate = (original: string) =>
    original && text.indexOf(original) === text.lastIndexOf(original) ? text.indexOf(original) : -1;
  for (const entry of rows(data.suggestions)) {
    const original = clean(entry.original, 2000);
    const start = locate(original);
    const reason = clean(entry.reason);
    if (start < 0 || !reason) continue;
    report.suggestions.push({
      start,
      original,
      reason,
      category: clean(entry.category, 80) || 'Biên tập',
      replacement: clean(entry.replacement, 2400),
    });
  }
  if (source.trim())
    for (const entry of rows(data.evidence)) {
      const original = clean(entry.original);
      const start = locate(original);
      const state = entry.state;
      const quote = clean(entry.quote);
      if (start < 0 || (state !== 'match' && state !== 'conflict' && state !== 'missing')) continue;
      if (state !== 'missing' && (!quote || !source.includes(quote))) continue;
      report.evidence.push({
        start,
        original,
        reason: clean(entry.reason),
        category: 'Nguồn',
        state,
        quote: state === 'missing' ? '' : quote,
      });
    }
  if (
    !report.summary &&
    !report.suggestions.length &&
    !report.evidence.length &&
    !report.requirements.length &&
    !report.intent
  ) {
    throw new Error('No usable result');
  }
  return report;
}
