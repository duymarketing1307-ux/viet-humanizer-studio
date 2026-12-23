import type { Assets, Photo } from './imageCanvas';
import type { ImageMeta, ImageSettings } from './imageTools';

export interface Batch {
  rows: ImageMeta[];
  settings: ImageSettings;
  assets: Assets;
}

type BinaryPhoto = Omit<Photo, 'blob' | 'thumbnail'> & {
  mime: string;
  blob: ArrayBuffer;
  thumbnail: ArrayBuffer;
};
type BinaryAssets = { format: 'bytes'; photos: BinaryPhoto[]; frame?: BinaryPhoto; logo?: BinaryPhoto };

async function packPhoto({ blob, thumbnail, ...meta }: Photo): Promise<BinaryPhoto> {
  return { ...meta, mime: blob.type, blob: await blob.arrayBuffer(), thumbnail: await thumbnail.arrayBuffer() };
}

async function packAssets({ photos, frame, logo }: Assets): Promise<BinaryAssets> {
  return {
    format: 'bytes',
    photos: await Promise.all(photos.map(packPhoto)),
    frame: frame && await packPhoto(frame),
    logo: logo && await packPhoto(logo),
  };
}

function unpackAssets(stored: Assets | BinaryAssets): Assets {
  if (!('format' in stored)) return stored;
  const unpack = ({ mime, blob, thumbnail, ...meta }: BinaryPhoto): Photo => ({
    ...meta, blob: new Blob([blob], { type: mime }), thumbnail: new Blob([thumbnail], { type: 'image/png' }),
  });
  return {
    photos: stored.photos.map(unpack),
    frame: stored.frame && unpack(stored.frame),
    logo: stored.logo && unpack(stored.logo),
  };
}

// Only copy image blobs when files change, never on every keystroke in an alt field.
let connection: Promise<IDBDatabase> | undefined;
function database() {
  return (connection ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('vh-editorial-images', 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('assets');
      open.result.createObjectStore('details');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  }));
}

function complete(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

// Serialize a quick edit → switch article → reopen, including browsers without storage.
const memory = new Map<string, Batch | null>();
let pending = Promise.resolve();
function queue<T>(run: () => Promise<T>) {
  const next = pending.then(run);
  pending = next.then(
    () => {},
    () => {},
  );
  return next;
}

export function loadImages(id: string) {
  return queue(async () => {
    if (memory.has(id)) return { batch: memory.get(id), temporary: true };
    try {
      const tx = (await database()).transaction(['assets', 'details']);
      const assets = tx.objectStore('assets').get(id);
      const details = tx.objectStore('details').get(id);
      await complete(tx);
      const batch: Batch | null =
        details.result && assets.result ? { ...details.result, assets: unpackAssets(assets.result) } : null;
      return { batch, temporary: false };
    } catch {
      return { batch: null, temporary: true };
    }
  });
}

let useBinaryAssets = false;

async function writeBatch(id: string, batch: Batch | null, assets?: Assets | BinaryAssets) {
  const tx = (await database()).transaction(['assets', 'details'], 'readwrite');
  const done = complete(tx);
  try {
    if (batch) {
      if (assets) tx.objectStore('assets').put(assets, id);
      tx.objectStore('details').put({ rows: batch.rows, settings: batch.settings }, id);
    } else {
      tx.objectStore('assets').delete(id);
      tx.objectStore('details').delete(id);
    }
  } catch (error) {
    tx.abort();
    await done.catch(() => {});
    throw error;
  }
  await done;
}

export function saveImages(id: string, batch: Batch | null, filesChanged: boolean) {
  return queue(async () => {
    const assets = batch && (filesChanged || memory.has(id)) ? batch.assets : undefined;
    try {
      try {
        await writeBatch(id, batch, assets && useBinaryAssets ? await packAssets(assets) : assets);
      } catch (error) {
        if (!assets || useBinaryAssets || !(error instanceof DOMException) ||
            !['UnknownError', 'DataCloneError'].includes(error.name)) throw error;
        // Some WebKit stores accept array buffers but reject Blob values at commit.
        await writeBatch(id, batch, await packAssets(assets));
        useBinaryAssets = true;
      }
      memory.delete(id);
    } catch (error) {
      memory.set(id, batch);
      throw error;
    }
  });
}

export function clearArticleImages(articleId: string): Promise<void> {
  return saveImages(articleId, null, true);
}
