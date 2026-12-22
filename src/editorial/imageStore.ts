import type { Assets } from './imageCanvas';
import type { ImageMeta, ImageSettings } from './imageTools';

export interface Batch {
  rows: ImageMeta[];
  settings: ImageSettings;
  assets: Assets;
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
        details.result && assets.result ? { ...details.result, assets: assets.result } : null;
      return { batch, temporary: false };
    } catch {
      return { batch: null, temporary: true };
    }
  });
}

export function saveImages(id: string, batch: Batch | null, filesChanged: boolean) {
  return queue(async () => {
    try {
      const tx = (await database()).transaction(['assets', 'details'], 'readwrite');
      if (batch) {
        if (filesChanged || memory.has(id)) tx.objectStore('assets').put(batch.assets, id);
        tx.objectStore('details').put({ rows: batch.rows, settings: batch.settings }, id);
      } else {
        tx.objectStore('assets').delete(id);
        tx.objectStore('details').delete(id);
      }
      await complete(tx);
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
