import { defaults, layout, type ImageSettings } from './imageTools';

export interface Photo {
  name: string;
  blob: Blob;
  thumbnail: Blob;
  width: number;
  height: number;
}

export const maxPhotos = 20;
export const maxBytes = 100 * 1024 * 1024;

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

async function encode(canvas: HTMLCanvasElement, type: string, quality?: number) {
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    if (blob?.type === type) return blob;
    if (type !== 'image/webp') throw new Error('Không thể tạo ảnh xem trước.');
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const worker = new Worker(new URL('./webp.worker.ts', import.meta.url), { type: 'module' });
    try {
      return await new Promise<Blob>((resolve, reject) => {
        const failed = () => reject(new Error('Không thể nén WebP. Hãy kiểm tra kết nối và thử lại.'));
        worker.onerror = failed;
        worker.onmessageerror = failed;
        worker.onmessage = ({ data }) => data instanceof ArrayBuffer
          ? resolve(new Blob([data], { type }))
          : failed();
        worker.postMessage({ pixels, quality: (quality ?? 0.82) * 100 }, [pixels.data.buffer]);
      });
    } finally {
      worker.terminate();
    }
  } finally {
    canvas.width = canvas.height = 0;
  }
}

async function decode(blob: Blob) {
  try {
    return await createImageBitmap(blob);
  } catch {
    throw new Error('Không đọc được ảnh. Kiểm tra tệp và trình duyệt.');
  }
}

export async function readPhoto(file: File, pngOnly = false): Promise<Photo> {
  if (file.size > 15 * 1024 * 1024) throw new Error('Mỗi ảnh tối đa 15 MB.');
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  const png = header.startsWith('\x89PNG\r\n\x1a\n');
  if (pngOnly && !png) throw new Error('Khung và logo cần dùng tệp PNG.');
  if (!png && !header.startsWith('\xff\xd8\xff') && !/^RIFF[\s\S]{4}WEBP/.test(header)) {
    throw new Error('Chỉ nhận JPG, PNG và WebP.');
  }
  // Keep a byte copy so moving the original on disk cannot break a saved batch.
  const blob = new Blob([await file.arrayBuffer()], { type: file.type });
  const image = await decode(blob);
  try {
    const { width, height } = image;
    if (width * height > 40_000_000) throw new Error('Ảnh vượt quá 40 megapixel.');
    const size = layout(width, height, { ...defaults, width: 160, height: 120 });
    const ctx = surface(size.width, size.height);
    ctx.drawImage(image, 0, 0, size.width, size.height);
    const thumbnail = await encode(ctx.canvas, 'image/png');
    return { blob, thumbnail, width, height, name: file.name };
  } finally {
    image.close();
  }
}

export interface Assets {
  photos: Photo[];
  frame?: Photo;
  logo?: Photo;
}

/** Preview and both export paths use the same encoded pixels. */
export async function renderPhoto(photo: Photo, settings: ImageSettings, assets: Assets) {
  const { width, height, x, y, drawWidth, drawHeight } = layout(photo.width, photo.height, settings);
  const ctx = surface(width, height);
  if (settings.fit === 'contain') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  async function paint(source: Photo, left: number, top: number, w: number, h: number) {
    const image = await decode(source.blob);
    try {
      ctx.drawImage(image, left, top, w, h);
    } finally {
      image.close();
    }
  }
  await paint(photo, x, y, drawWidth, drawHeight);
  if (assets.frame) await paint(assets.frame, 0, 0, width, height);
  const logo = assets.logo;
  if (logo) {
    const margin = Math.round(Math.min(width, height) * 0.04);
    const scale = Math.min((width * 0.2) / logo.width, (height * 0.22) / logo.height);
    const w = Math.max(1, Math.round(logo.width * scale));
    const h = Math.max(1, Math.round(logo.height * scale));
    await paint(
      logo,
      settings.position.endsWith('l') ? margin : width - w - margin,
      settings.position.startsWith('t') ? margin : height - h - margin,
      w,
      h,
    );
  }
  const blob = await encode(ctx.canvas, 'image/webp', settings.quality / 100);
  return { width, height, blob };
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
