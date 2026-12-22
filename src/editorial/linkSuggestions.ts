import { fold, siteUrl, type Article, type Project } from './model.ts';
export interface Suggestion {
  start: number;
  end: number;
  anchor: string;
  url: string;
  position: string;
  title: string;
}

export function suggestLinks(p: Project, a: Article) {
  const results: Suggestion[] = [];
  const seen = new Set(
    [a.url, ...[...a.text.matchAll(/https?:\/\/[^\s)<>"\]]+/g)].map((m) => m[0])].map((v) =>
      siteUrl(v).replace(/\/$/, ''),
    ),
  );
  if (p.site) {
    for (const link of a.text.matchAll(/\]\((\/[^\s)]+)\)/g)) {
      try {
        seen.add(new URL(link[1], p.site).href.replace(/\/$/, ''));
      } catch {
        /* malformed Markdown target */
      }
    }
  }
  const protectedParts = [
    ...a.text.matchAll(/^#{1,6} .*|!\[[^\]]*]\([^)]*\)|\[[^\]]*]\([^)]*\)|https?:\/\/\S+|`[^`]*`|<[^>]*>/gm),
  ];
  const tokens = [...a.text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)].filter(
    (t) => !protectedParts.some((r) => t.index! >= r.index! && t.index! < r.index! + r[0].length),
  );
  const values = tokens.map((t) => fold(t[0]));
  const pages = [
    ...p.articles
      .filter((b) => b.id !== a.id && b.url)
      .map((b) => ({ url: b.url, title: b.keyword || b.title })),
    ...p.pages,
  ];
  for (const page of pages) {
    const url = siteUrl(page.url, p.site);
    if (!p.site || !url || seen.has(url.replace(/\/$/, ''))) continue;
    let slug = new URL(url).pathname.split('/').filter(Boolean).pop() || '';
    try {
      slug = decodeURIComponent(slug);
    } catch {
      continue;
    }
    for (const phrase of [page.title.split(/\s+[|–-]\s+/)[0], slug.replace(/\.\w+$/, '')]) {
      const words = fold(phrase).split(' ');
      if (words.length < 2 || words.length > 16) continue;
      const i = values.findIndex((v, i) => v === words[0] && words.every((w, j) => values[i + j] === w));
      if (i < 0) continue;
      const start = tokens[i].index!,
        last = tokens[i + words.length - 1],
        end = last.index! + last[0].length;
      const anchor = a.text.slice(start, end);
      if (!/^[\p{L}\p{M}\p{N} \t-]+$/u.test(anchor)) continue;
      const heading = [...a.text.slice(0, start).matchAll(/^## (.+)$/gm)].at(-1);
      results.push({ start, end, url, anchor, position: heading?.[1] || 'Mở bài', title: page.title });
      seen.add(url.replace(/\/$/, ''));
      break;
    }
  }
  return results
    .sort((x, y) => y.anchor.length - x.anchor.length)
    .reduce<Suggestion[]>((list, s) => {
      if (!list.some((t) => t.start < s.end && t.end > s.start)) list.push(s);
      return list;
    }, []);
}
export function insertLinks(text: string, links: Suggestion[]) {
  return [...links]
    .sort((a, b) => b.start - a.start)
    .reduce((value, l) => {
      if (value.slice(l.start, l.end) !== l.anchor)
        throw new Error('Văn bản đã thay đổi. Kiểm tra lại vị trí liên kết.');
      return (
        value.slice(0, l.start) +
        '[' +
        l.anchor +
        '](' +
        l.url.replaceAll('(', '%28').replaceAll(')', '%29') +
        ')' +
        value.slice(l.end)
      );
    }, text);
}
