/* Search bar: chrome.search.query and direct URL detection */
(() => {
  'use strict';

  function parseDirectUrl(rawInput) {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) return null;

    // Never execute unsafe pseudo-protocols
    if (/^(javascript|data|vbscript):/i.test(trimmed)) {
      return null;
    }

    // Explicit http/https URL
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        return parsed.href;
      } catch {
        return null;
      }
    }

    // If it contains whitespace, treat it as a search query
    if (/\s/.test(trimmed)) {
      return null;
    }

    // localhost, localhost:port, IPv4, or domain.tld
    const isLocalhost = /^localhost(?::\d{1,5})?(?:[/?#].*)?$/i.test(trimmed);
    const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?(?:[/?#].*)?$/.test(trimmed);
    const isDomain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?(?:[/?#].*)?$/i.test(trimmed);

    if (isLocalhost || isIpv4 || isDomain) {
      const protocol = isLocalhost || isIpv4 ? 'http://' : 'https://';
      try {
        const parsed = new URL(protocol + trimmed);
        return parsed.href;
      } catch {
        return null;
      }
    }

    return null;
  }

  function runSearch(rawQuery) {
    const query = String(rawQuery || '').trim();
    if (!query) return;

    const directUrl = parseDirectUrl(query);
    if (directUrl) {
      window.location.href = directUrl;
      return;
    }

    if (typeof chrome !== 'undefined' && chrome.search && typeof chrome.search.query === 'function') {
      chrome.search.query({ text: query, disposition: 'CURRENT_TAB' });
    }
  }

  function initSearch(isEditMode) {
    const form = document.getElementById('search-form');
    const input = document.getElementById('search-input');

    if (form && input) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (isEditMode()) return;
        runSearch(input.value);
      });
    }
  }

  window.NT = window.NT || {};
  window.NT.search = {
    parseDirectUrl,
    runSearch,
    initSearch,
  };
})();
