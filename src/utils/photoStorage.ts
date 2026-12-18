export interface CustomMemoryEntry {
  photo?: string;
  title?: string;
  quote?: string;
  plaque?: string;
}

export type CustomMemoriesMap = Record<string, CustomMemoryEntry>;

const DB_NAME = 'christmas_keepsake_gallery_db';
const DB_VERSION = 1;
const STORE_NAME = 'entries';
const FALLBACK_STORAGE_KEY = 'christmas_keepsake_gallery_fallback_v1';
const LEGACY_PHOTO_KEY = 'christmas_locket_memory_photo_v1';

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadAllCustomMemories(): Promise<CustomMemoriesMap> {
  const result: CustomMemoriesMap = {};

  // Check IndexedDB first (handles dozens of compressed photos without 5MB localStorage failures)
  const db = await openDatabase();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            const key = String(cursor.key);
            const val = cursor.value as CustomMemoryEntry;
            if (val && typeof val === 'object') {
              result[key] = val;
            }
            cursor.continue();
          } else {
            resolve();
          }
        };
        req.onerror = () => resolve();
      });
    } catch {
      // Ignore read errors and fall through to fallback
    } finally {
      db.close();
    }
  }

  // Merge fallback / legacy localStorage keys if present
  try {
    const rawFallback = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (rawFallback) {
      const parsed = JSON.parse(rawFallback) as CustomMemoriesMap;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (!result[k] && v) result[k] = v;
        }
      }
    }
    const legacyPhoto = window.localStorage.getItem(LEGACY_PHOTO_KEY);
    if (legacyPhoto && !result['locket-1']?.photo) {
      result['locket-1'] = { ...(result['locket-1'] || {}), photo: legacyPhoto };
    }
  } catch {
    // Ignore storage read errors
  }

  return result;
}

export async function saveCustomMemory(id: string, entry: CustomMemoryEntry): Promise<void> {
  const db = await openDatabase();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(entry, id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return;
    } catch {
      db.close();
    }
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as CustomMemoriesMap) : {};
    existing[id] = entry;
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Keep changes in session state if browser storage is full or disabled
  }
}

export async function deleteCustomMemory(id: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore delete error
    } finally {
      db.close();
    }
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) {
      const existing = JSON.parse(raw) as CustomMemoriesMap;
      delete existing[id];
      window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(existing));
    }
    if (id === 'locket-1') {
      window.localStorage.removeItem(LEGACY_PHOTO_KEY);
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

/**
 * Downscales & compresses uploaded phone photos client-side (max 1080px, JPEG 0.8)
 * so they load instantaneously, render smoothly on mobile, and persist reliably in IndexedDB.
 */
export function compressImageFile(file: File, maxDim = 1080, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w <= 0 || h <= 0) {
          throw new Error('Invalid image dimensions');
        }
        const scale = Math.min(1, maxDim / Math.max(w, h));
        w = Math.round(w * scale);
        h = Math.round(h * scale);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas unavailable');
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image'));
    };

    img.src = objectUrl;
  });
}

const _preloadedSet = new Set<string>();

/**
 * Preloads & decodes images in the background so opening any hanging ornament feels instantaneous.
 */
export function preloadHolidayImages(urls: string[]): void {
  if (typeof Image === 'undefined') return;
  for (const url of urls) {
    if (!url || _preloadedSet.has(url)) continue;
    _preloadedSet.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {
        // Ignore decode errors on background preload; img element handles fallback
      });
    }
  }
}
