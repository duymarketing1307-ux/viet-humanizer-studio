import type { ImageMeta } from './Images';

export const stages = {
  idea: 'Chưa viết',
  outline: 'Có dàn ý',
  draft: 'Bản nháp',
  review: 'Chờ duyệt',
  changes: 'Cần sửa',
  approved: 'Đã duyệt',
  published: 'Đã đăng',
};
export type Stage = keyof typeof stages;
export interface Research {
  keyword: string;
  intent: string;
  entities: string[];
  gaps: string[];
  urls: string[];
}
export interface Article {
  id: string;
  keyword: string;
  secondary: string;
  title: string;
  description: string;
  text: string;
  audience: string;
  brief: string;
  url: string;
  owner: string;
  due: string;
  stage: Stage;
  images: ImageMeta[];
  research?: Research;
  factSheet?: string;
}
export interface Project {
  id: string;
  name: string;
  site: string;
  pages: { url: string; title: string }[];
  articles: Article[];
}
export interface Book {
  projects: Project[];
  projectId: string;
  articleId: string;
}
export type Seed = Partial<
  Pick<Article, 'text' | 'title' | 'keyword' | 'description' | 'stage' | 'research' | 'factSheet'>
>;
export function newArticle(seed: Seed = {}): Article {
  return {
    id: crypto.randomUUID(),
    keyword: '',
    secondary: '',
    title: '',
    description: '',
    text: '',
    audience: '',
    brief: '',
    url: '',
    owner: '',
    due: '',
    stage: seed.text ? 'draft' : 'idea',
    images: [],
    ...seed,
  };
}
export function newBook(name = 'Dự án của tôi'): Book {
  const a = newArticle(),
    p = { id: crypto.randomUUID(), name, site: '', pages: [], articles: [a] };
  return { projects: [p], projectId: p.id, articleId: a.id };
}
export const articleName = (a: Article) =>
  a.title.trim() ||
  a.keyword.trim() ||
  a.text
    .trim()
    .replace(/^#+\s*/, '')
    .split('\n')[0]
    .slice(0, 70) ||
  'Bài chưa đặt tên';
export const blank = (a: Article) =>
  !a.images.length &&
  !a.research &&
  ![a.title, a.keyword, a.text, a.secondary, a.url, a.audience, a.brief, a.due, a.owner, a.description].some(
    Boolean,
  );
export const fold = (v: string) =>
  v
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
export function siteUrl(raw: string, site?: string) {
  try {
    const u = new URL(raw.includes('://') ? raw.trim() : 'https://' + raw.trim());
    if (
      u.protocol !== 'https:' ||
      u.port ||
      u.username ||
      u.password ||
      !u.hostname.includes('.') ||
      !/[a-z]$/i.test(u.hostname) ||
      /(\.local|\.internal|\.localhost)$/i.test(u.hostname)
    )
      return '';
    if (site && u.origin !== new URL(site).origin) return '';
    u.hash = '';
    return u.href;
  } catch {
    return '';
  }
}
export function revise(a: Article, patch: Partial<Article>): Article {
  const next = { ...a, ...patch };
  if (next.text !== a.text || next.title !== a.title || articleName(next) !== articleName(a)) {
    next.stage = next.text.trim() ? 'draft' : 'idea';
  }
  return next;
}

const fields = [
  'keyword',
  'title',
  'secondary',
  'url',
  'owner',
  'due',
  'audience',
  'brief',
  'description',
  'stage',
] as const;
const headers = [
  'Từ khóa chính',
  'Tiêu đề',
  'Từ khóa phụ',
  'URL',
  'Phụ trách',
  'Hạn viết',
  'Độc giả',
  'Brief',
  'Meta description',
  'Trạng thái',
];
export function planRows(articles: Article[]) {
  return [
    headers,
    ...articles
      .filter((a) => !blank(a))
      .map((a) => fields.map((k) => (k === 'stage' ? stages[a.stage] : a[k]))),
  ];
}
export function csv(rows: string[][]) {
  return (
    '\uFEFF' +
    rows
      .map((r) =>
        r.map((v) => '"' + (/^[\s]*[=+@-]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"').join(','),
      )
      .join('\r\n')
  );
}
export function splitRows(raw: string) {
  const data = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const first = data.split('\n')[0];
  const sep = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let quoted = false,
    part = '',
    row: string[] = [];
  for (let i = 0; i <= data.length; i++) {
    const ch = data[i] ?? '\n';
    if (ch === '"' && quoted && data[i + 1] === '"') {
      part += '"';
      i++;
    } else if (ch === '"' && (quoted || !part)) quoted = !quoted;
    else if (!quoted && (ch === sep || ch === '\n')) {
      row.push(part.trim());
      part = '';
      if (ch === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else part += ch;
  }
  if (quoted) throw new Error('Thiếu dấu ngoặc kép đóng trong bảng.');
  return rows;
}
export function importRows(rows: string[][]) {
  const names = rows[0]?.map(fold) ?? [];
  const map = fields.map((k, i) =>
    names.findIndex((n) =>
      [fold(headers[i]), k, ...(i === 0 ? ['tu khoa', 'keyword chinh', 'main keyword'] : [])].includes(n),
    ),
  );
  const hasHeader = map[0] >= 0;
  const otherColumns = map.slice(1).filter((column) => column >= 0);
  if (!hasHeader && (otherColumns.includes(0) || otherColumns.length > 1)) {
    throw new Error('Bảng có tiêu đề nhưng thiếu cột “Từ khóa chính”. Hãy bổ sung cột này trước khi nhập.');
  }
  const body = rows.slice(hasHeader ? 1 : 0);
  if (body.length > 500) throw new Error('Mỗi lần nhập tối đa 500 dòng.');
  const result: Article[] = [];
  for (const row of body) {
    if (!row.some(Boolean)) continue;
    const a = newArticle();
    fields.forEach((k, i) => {
      // Approval and publication must not be inferred from an imported spreadsheet.
      if (k !== 'stage') a[k] = (row[hasHeader ? map[i] : i] || '').trim();
    });
    if (!a.keyword) throw new Error('Mỗi dòng cần từ khóa chính. Kiểm tra tiêu đề cột hoặc dùng bảng mẫu.');
    if (a.keyword.length > 300) throw new Error('Từ khóa quá dài (tối đa 300 ký tự).');
    if (a.url && !siteUrl(a.url)) throw new Error('URL bài phải là địa chỉ HTTPS công khai.');
    if (a.due) {
      if (!/^\d{4}-\d\d-\d\d$/.test(a.due)) throw new Error('Nhập hạn viết theo mẫu YYYY-MM-DD.');
      const date = new Date(a.due + 'T00:00:00Z');
      if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 || date.toISOString().slice(0, 10) !== a.due)
        throw new Error('Hạn viết không hợp lệ: ' + a.due + '. Hãy kiểm tra ngày, tháng và năm.');
    }
    result.push(a);
  }
  if (!result.length) throw new Error('Chưa có dòng nào để nhập.');
  return result;
}
export function intent(keyword: string) {
  const q = ' ' + fold(keyword) + ' ';
  if (/ (bao gia|gia|chi phi|bao nhieu tien) /.test(q.replace(/\bdanh gia\b/g, ' '))) return 'Báo giá';
  if (/ (huong dan|cach|quy trinh) /.test(q)) return 'Hướng dẫn';
  if (/ (la gi|khai niem|vi sao|tai sao) /.test(q)) return 'Tìm hiểu';
  if (/ (so sanh|hay hon|tot nhat|danh gia) /.test(q)) return 'So sánh';
  if (/ (mua|o dau|nha cung cap|dat hang) /.test(q)) return 'Mua hàng';
  return 'Chủ đề chung';
}
export function conflicts(articles: Article[]) {
  const items = articles
    .filter((a) => a.keyword.trim())
    .map((a) => {
      const key = fold(a.keyword)
        .replace(/\bcont\b/g, 'container')
        .replace(/\bbao gia\b/g, 'gia');
      return {
        a,
        key,
        kind: intent(key),
        tokens: [...new Set(key.split(' '))],
        urls: new Set(a.research?.keyword === a.keyword ? a.research.urls : []),
      };
    });
  const pairs = [];
  for (let i = 0; i < items.length; i++) {
    const x = items[i];
    for (let j = i + 1; j < items.length; j++) {
      const y = items[j];
      const sameUrl = x.a.url && y.a.url && siteUrl(x.a.url) === siteUrl(y.a.url);
      const overlap = x.tokens.filter((t) => y.tokens.includes(t)).length;
      const ratio = overlap / (x.tokens.length + y.tokens.length - overlap);
      const n = [...x.urls].filter((u) => y.urls.has(u)).length;
      if (!sameUrl && n < 3 && !(x.key === y.key || (overlap >= 2 && ratio >= 0.6))) continue;
      const strong = !!sameUrl || n >= 3 || (x.kind === y.kind && ratio >= 0.72);
      pairs.push({
        a: x.a,
        b: y.a,
        ratio,
        kind: x.kind === y.kind ? x.kind : x.kind + ' / ' + y.kind,
        strong,
        reason: sameUrl
          ? 'Cùng URL đích'
          : n >= 3
            ? n + ' kết quả tìm kiếm chung'
            : Math.round(ratio * 100) + '% trùng từ sau chuẩn hóa',
      });
    }
  }
  return pairs.sort((x, y) => Number(y.strong) - Number(x.strong) || y.ratio - x.ratio);
}
