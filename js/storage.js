/* chrome.storage.local wrapper with validation and safe fallback */
(() => {
  'use strict';

  const { STORAGE_KEY, createDefaultState, normalizeState } = window.NT.config;

  function hasChromeStorage() {
    return typeof chrome !== 'undefined' && Boolean(chrome.storage && chrome.storage.local);
  }

  function loadState() {
    return new Promise((resolve) => {
      if (hasChromeStorage()) {
        chrome.storage.local.get([STORAGE_KEY], (result) => {
          if (chrome.runtime?.lastError) {
            console.error('Failed to load state from chrome.storage.local:', chrome.runtime.lastError.message);
            resolve(createDefaultState());
            return;
          }
          resolve(normalizeState(result?.[STORAGE_KEY]));
        });
        return;
      }

      // Fallback strictly for local static file preview outside Chrome extension context
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        resolve(normalizeState(raw ? JSON.parse(raw) : null));
      } catch {
        resolve(createDefaultState());
      }
    });
  }

  function saveState(state) {
    const normalized = normalizeState(state);
    return new Promise((resolve, reject) => {
      if (hasChromeStorage()) {
        chrome.storage.local.set({ [STORAGE_KEY]: normalized }, () => {
          if (chrome.runtime?.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          resolve(normalized);
        });
        return;
      }

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        resolve(normalized);
      } catch (err) {
        reject(err);
      }
    });
  }

  window.NT = window.NT || {};
  window.NT.storage = {
    loadState,
    saveState,
    hasChromeStorage,
  };
})();
