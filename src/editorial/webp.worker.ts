import createEncoder from '@jsquash/webp/codec/enc/webp_enc.js';
import { defaultOptions } from '@jsquash/webp/meta.js';

self.onmessage = async ({ data }: MessageEvent<{ pixels: ImageData; quality: number }>) => {
  try {
    const encoder = await createEncoder();
    const { pixels, quality } = data;
    const encoded = encoder.encode(pixels.data, pixels.width, pixels.height, { ...defaultOptions, quality });
    if (!encoded) throw new Error('WebP encoding failed');
    const bytes = encoded.slice().buffer;
    self.postMessage(bytes, { transfer: [bytes] });
  } catch {
    self.postMessage(null);
  }
};
