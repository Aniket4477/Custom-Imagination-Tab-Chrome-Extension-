/* IndexedDB storage for uploaded background media (image/GIF/video) and custom logo image */
(() => {
  'use strict';

  const DB_NAME = 'CustomNewTabMediaDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'media';

  const KEYS = {
    BACKGROUND: 'background',
    LOGO: 'logo',
  };

  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB is not available in this browser context.'));
        return;
      }

      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        dbPromise = null;
        reject(request.error || new Error('Failed to open IndexedDB.'));
      };
    });
    return dbPromise;
  }

  async function putMedia(key, fileOrBlob, kind) {
    const db = await openDb();
    const record = {
      key,
      blob: fileOrBlob,
      mimeType: fileOrBlob.type || '',
      name: fileOrBlob.name || key,
      kind, // 'image' | 'video'
      updatedAt: Date.now(),
    };

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onerror = () => reject(req.error || new Error('Failed to save media to IndexedDB.'));
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
    });
  }

  async function getMedia(key) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('Failed to read media from IndexedDB.'));
    });
  }

  async function deleteMedia(key) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(key);
      req.onerror = () => reject(req.error || new Error('Failed to delete media from IndexedDB.'));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB delete transaction failed.'));
    });
  }

  window.NT = window.NT || {};
  window.NT.db = {
    KEYS,
    putMedia,
    getMedia,
    deleteMedia,
  };
})();
