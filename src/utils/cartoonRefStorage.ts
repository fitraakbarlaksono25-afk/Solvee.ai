export interface CartoonRefTrait {
  label: string;
  value: string;
}

export interface CustomCartoonRefRecord {
  id: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  themeTag: string;
  aspect: string;
  sourceType: 'upload' | 'url';
  externalUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  mimeType?: string;
  durationSec?: number;
  width?: number;
  height?: number;
  posterDataUrl?: string;
  note?: string;
  traits: CartoonRefTrait[];
  promptDigest: string;
  isCustom: true;
  createdAt: string;
}

export interface StoredCustomCartoonRef extends CustomCartoonRefRecord {
  blob?: Blob;
}

const DB_NAME = 'bullscope_cartoon_refs_v1';
const DB_VERSION = 1;
const STORE_NAME = 'refs';

export const MAX_REF_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB

export const ALLOWED_REF_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
]);

function openRefDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listCustomCartoonRefs(): Promise<StoredCustomCartoonRef[]> {
  const db = await openRefDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as StoredCustomCartoonRef[]) : [];
        items.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
        resolve(items);
      };
      req.onerror = () => resolve([]);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function saveCustomCartoonRef(record: CustomCartoonRefRecord, blob?: Blob): Promise<void> {
  const db = await openRefDb();
  if (!db) return;
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const payload: StoredCustomCartoonRef = blob ? { ...record, blob } : { ...record };
      const req = store.put(payload);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Gagal menyimpan video referensi.'));
      tx.oncomplete = () => db.close();
    } catch (err) {
      db.close();
      reject(err instanceof Error ? err : new Error('Penyimpanan browser tidak tersedia.'));
    }
  });
}

export async function updateCustomCartoonRefMeta(
  id: string,
  patch: Partial<CustomCartoonRefRecord>,
): Promise<void> {
  const db = await openRefDb();
  if (!db) return;
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as StoredCustomCartoonRef | undefined;
        if (!existing) {
          resolve();
          return;
        }
        const putReq = store.put({ ...existing, ...patch, id });
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error || new Error('Gagal memperbarui metadata referensi.'));
      };
      getReq.onerror = () => reject(getReq.error || new Error('Gagal membaca metadata referensi.'));
      tx.oncomplete = () => db.close();
    } catch (err) {
      db.close();
      reject(err instanceof Error ? err : new Error('Gagal memperbarui data referensi.'));
    }
  });
}

export async function deleteCustomCartoonRef(id: string): Promise<void> {
  const db = await openRefDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve();
    }
  });
}

export function isValidSafeVideoUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatRefBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatRefAspect(width: number, height: number, durationSec: number): string {
  const dur = durationSec > 0 ? `${durationSec.toFixed(1)} dtk` : 'durasi otomatis';
  if (width <= 0 || height <= 0) return dur;
  const ratio = width / height;
  const label =
    ratio < 0.7 ? '9:16' : ratio > 1.35 ? '16:9' : ratio < 0.9 ? '4:5' : ratio > 1.1 ? '4:3' : '1:1';
  return `${label} (${width}×${height}, ${dur})`;
}

export async function probeVideoMetadataAndFrames(
  srcUrl: string,
  options?: { captureFrames?: boolean; maxFrameWidth?: number },
): Promise<{
  durationSec: number;
  width: number;
  height: number;
  posterDataUrl?: string;
  frames: string[];
}> {
  const captureFrames = options?.captureFrames !== false;
  const maxWidth = options?.maxFrameWidth ?? 480;

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    if (/^https?:\/\//i.test(srcUrl)) {
      video.crossOrigin = 'anonymous';
    }

    let finished = false;
    const finish = (res: {
      durationSec: number;
      width: number;
      height: number;
      posterDataUrl?: string;
      frames: string[];
    }) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(safetyTimer);
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        // ignore cleanup error
      }
      resolve(res);
    };

    const safetyTimer = window.setTimeout(() => {
      finish({ durationSec: 0, width: 0, height: 0, frames: [] });
    }, 8000);

    const captureAt = (timeSec: number, targetW: number, quality: number): Promise<string | null> =>
      new Promise((resCap) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          try {
            const vw = video.videoWidth || 0;
            const vh = video.videoHeight || 0;
            if (vw === 0 || vh === 0) {
              resCap(null);
              return;
            }
            const scale = Math.min(1, targetW / vw);
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(vw * scale));
            canvas.height = Math.max(1, Math.round(vh * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resCap(null);
              return;
            }
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            resCap(canvas.toDataURL('image/jpeg', quality));
          } catch {
            resCap(null);
          }
        };
        const tTimer = window.setTimeout(() => {
          video.removeEventListener('seeked', onSeeked);
          resCap(null);
        }, 2500);
        video.addEventListener('seeked', () => {
          window.clearTimeout(tTimer);
          onSeeked();
        });
        try {
          video.currentTime = Math.max(0.05, timeSec);
        } catch {
          window.clearTimeout(tTimer);
          resCap(null);
        }
      });

    video.addEventListener('loadedmetadata', async () => {
      const durationSec = Number.isFinite(video.duration) ? Math.round(video.duration * 10) / 10 : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;

      if (!captureFrames || width === 0 || height === 0) {
        finish({ durationSec, width, height, frames: [] });
        return;
      }

      const frames: string[] = [];
      let posterDataUrl: string | undefined;
      const t1 = durationSec > 1 ? Math.min(durationSec * 0.15, 2.5) : 0.1;
      const t2 = durationSec > 3 ? durationSec * 0.55 : Math.max(0.2, durationSec * 0.5);

      const f1 = await captureAt(t1, maxWidth, 0.72);
      if (f1) {
        posterDataUrl = f1;
        frames.push(f1);
      }
      if (durationSec > 2) {
        const f2 = await captureAt(t2, maxWidth, 0.7);
        if (f2) frames.push(f2);
      }

      finish({ durationSec, width, height, posterDataUrl, frames });
    });

    video.addEventListener('error', () => {
      finish({ durationSec: 0, width: 0, height: 0, frames: [] });
    });

    video.src = srcUrl;
  });
}

export function buildDefaultCustomTraits(title: string, note: string, aspect: string): CartoonRefTrait[] {
  const cleanNote = note.trim();
  return [
    {
      label: 'Sumber & Format',
      value: `Video referensi kustom "${title}" (${aspect}).`,
    },
    {
      label: 'Arah Gaya Visual',
      value: cleanNote || 'Gunakan komposisi, palet warna, dan tempo pergantian shot sesuai video referensi ini.',
    },
    {
      label: 'Ritme & Kamera',
      value: 'Pergantian adegan cepat setiap 2–4 detik, hook visual kuat pada frame awal, serta variasi jarak kamera.',
    },
    {
      label: 'Catatan Produksi',
      value: 'Klik "Analisis Gaya AI" pada kartu referensi untuk mengekstrak DNA visual otomatis dari cuplikan frame video.',
    },
  ];
}
