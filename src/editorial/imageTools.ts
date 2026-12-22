export type ImageMeta = {
  filename: string;
  alt: string;
  caption: string;
  heading: string;
  featured: boolean;
};

export type ImageSettings = {
  width: number;
  height: number;
  fit: 'inside' | 'cover' | 'contain';
  quality: number;
  position: 'tl' | 'tr' | 'bl' | 'br';
};

export const defaults: ImageSettings = {
  width: 1600,
  height: 900,
  fit: 'inside',
  quality: 82,
  position: 'br',
};

export function slug(value: string) {
  const name = value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 84)
    .replace(/^-|-$/g, '');
  if (/^(?:con|prn|aux|nul|com\d|lpt\d)$/.test(name)) return 'anh-' + name;
  return name || 'anh';
}

/** Build names just once for the UI, audit, manifest and ZIP, including manual edits. */
export function metadata(rows: ImageMeta[]): ImageMeta[] {
  const used = new Set<string>();
  return rows.map(({ filename, heading, alt, caption, featured }) => {
    const base = slug(filename.trim().replace(/\.webp$/i, ''));
    let name = base;
    for (let i = 2; used.has(name); i++) name = base + '-' + i;
    used.add(name);
    return { filename: name + '.webp', heading, alt: alt.trim(), caption: caption.trim(), featured };
  });
}

export function getHeadings(text: string) {
  const headings: string[] = [];
  for (const match of text.matchAll(
    /^[ \t]*(?:##[ \t]+|H2\s*[.:–-]\s*)(.+)|<h2\b[^>]*>([\s\S]*?)<\/h2>/gim,
  )) {
    const title = (match[1] || match[2])
      .replace(/<[^>]+>/g, '')
      .replace(/\s+#+$/, '')
      .replace(/\*\*/g, '')
      .trim()
      .slice(0, 200);
    if (title) headings.push(title);
  }
  return [...new Set(headings)];
}

/** Uses filename tokens and headings only. Never claim to have identified the image. */
export function suggest(name: string, topic: string, headings: string[], index: number): ImageMeta {
  const base = name
    .replace(/\.[^.]*$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  const descriptive = /^(?:(?:img|dscn?|pxl|image|anh|screenshot|photo|scan)\s*)?[\d ]*$/i.test(base)
    ? ''
    : base;
  const words = new Set(
    slug(descriptive || topic)
      .split('-')
      .filter((s) => s.length > 1),
  );
  let heading = headings[index] || '';
  let best = 0;
  for (const candidate of headings) {
    const matches = [...new Set(slug(candidate).split('-'))].filter((w) => words.has(w)).length;
    if (matches > best) {
      best = matches;
      heading = candidate;
    }
  }
  const alt = (descriptive || heading || topic).slice(0, 240);
  return {
    filename: slug(alt || 'anh-' + (index + 1)),
    alt,
    caption: heading || alt,
    heading,
    featured: index === 0,
  };
}

/** Preserve the source aspect ratio. Only 'cover' crops, 'inside' never upscales. */
export function layout(w: number, h: number, settings: ImageSettings) {
  const { width, height, fit } = settings;
  const scale =
    fit === 'cover'
      ? Math.max(width / w, height / h)
      : Math.min(width / w, height / h, fit === 'inside' ? 1 : Infinity);
  const drawWidth = Math.max(1, Math.round(w * scale));
  const drawHeight = Math.max(1, Math.round(h * scale));
  const canvasWidth = fit === 'inside' ? drawWidth : width;
  const canvasHeight = fit === 'inside' ? drawHeight : height;
  return {
    width: canvasWidth,
    height: canvasHeight,
    x: Math.floor((canvasWidth - drawWidth) / 2),
    y: Math.floor((canvasHeight - drawHeight) / 2),
    drawWidth,
    drawHeight,
  };
}
