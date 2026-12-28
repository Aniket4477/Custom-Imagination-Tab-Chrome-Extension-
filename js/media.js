/* Background, logo, multi-entry box media, and standalone direct media (IndexedDB + staged previews) */
(() => {
  'use strict';

  const { db } = window.NT;
  const { MAX_BOX_VIDEO_SECONDS, makeId } = window.NT.config;

  const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i;
  const VIDEO_EXT_RE = /\.(mp4|webm)$/i;

  let savedBgUrl = null;
  let savedBgKind = 'none'; // 'none' | 'image' | 'video'
  let pendingBgAction = null; // null | { action: 'set', file, kind, url } | { action: 'clear' }

  let savedLogoUrl = null;
  let pendingLogoAction = null; // null | { action: 'set', file, url } | { action: 'clear' }

  let savedAvatarUrl = null;
  let pendingAvatarAction = null; // null | { action: 'set', file, url } | { action: 'clear' }
  const AVATAR_DB_KEY = 'profileAvatar';

  // Per-account avatars keyed by accountId
  const savedAccountAvatars = new Map(); // accountId -> blobUrl
  const pendingAccountAvatars = new Map(); // accountId -> { action: 'set', file, url } | { action: 'clear' }

  function accountAvatarDbKey(accountId) {
    return `accountAvatar:${accountId}`;
  }

  // Multi-entry box media maps keyed by `${boxId}::${entryId}`
  const savedBoxEntries = new Map(); // compositeKey -> { url, kind }
  const pendingBoxEntries = new Map(); // compositeKey -> { action: 'set', file, kind, url } | { action: 'clear' }

  // Legacy single-entry box keys to migrate/clear cleanly
  const legacyBoxKeysToDelete = new Set();

  // Standalone direct media (no box) maps keyed by `itemId`
  const savedStandaloneMedia = new Map(); // itemId -> { url, kind }
  const pendingStandaloneMedia = new Map(); // itemId -> { action: 'set', file, kind, url } | { action: 'clear' }

  function boxEntryComposite(boxId, entryId) {
    return `${boxId}::${entryId}`;
  }

  function boxEntryDbKey(boxId, entryId) {
    return `boxmedia:${boxId}:${entryId}`;
  }

  function legacyBoxDbKey(boxId) {
    return `box:${boxId}`;
  }

  function standaloneDbKey(itemId) {
    return `media:${itemId}`;
  }

  function revokeUrl(url) {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  function detectBgKind(file) {
    const type = (file?.type || '').toLowerCase();
    const name = file?.name || '';
    if (type === 'video/mp4' || type === 'video/webm' || VIDEO_EXT_RE.test(name)) {
      return 'video';
    }
    if (type.startsWith('image/') || IMAGE_EXT_RE.test(name)) {
      return 'image';
    }
    return null;
  }

  function detectImageFile(file) {
    const type = (file?.type || '').toLowerCase();
    const name = file?.name || '';
    return type.startsWith('image/') || IMAGE_EXT_RE.test(name);
  }

  function probeVideoDuration(url) {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      const cleanup = () => {
        video.onloadedmetadata = null;
        video.onerror = null;
        video.removeAttribute('src');
        video.load();
      };
      video.onloadedmetadata = () => {
        const dur = video.duration;
        cleanup();
        resolve(dur);
      };
      video.onerror = () => {
        cleanup();
        reject(new Error('Could not read video metadata. Please choose a valid MP4 or WebM file.'));
      };
      video.src = url;
    });
  }

  async function validateAndCreateMediaAction(file) {
    const kind = detectBgKind(file);
    if (!kind) {
      throw new Error('Please choose an image, GIF, MP4, or WebM file.');
    }

    const url = URL.createObjectURL(file);
    if (kind === 'video') {
      try {
        const duration = await probeVideoDuration(url);
        if (!Number.isFinite(duration) || duration <= 0) {
          revokeUrl(url);
          throw new Error('Could not determine video length. Please choose a valid MP4 or WebM file.');
        }
        if (duration > MAX_BOX_VIDEO_SECONDS + 0.5) {
          revokeUrl(url);
          throw new Error(
            `Video must be ${MAX_BOX_VIDEO_SECONDS} seconds or shorter (this one is ${Math.ceil(duration)}s).`
          );
        }
      } catch (err) {
        revokeUrl(url);
        throw err;
      }
    }

    return { action: 'set', file, kind, url };
  }

  function renderBackgroundMedia(kind, url) {
    const imgEl = document.getElementById('bg-image');
    const videoEl = document.getElementById('bg-video');
    if (!imgEl || !videoEl) return;

    if (kind === 'video' && url) {
      imgEl.classList.add('hidden');
      imgEl.removeAttribute('src');

      videoEl.muted = true;
      videoEl.loop = true;
      videoEl.autoplay = true;
      videoEl.playsInline = true;
      if (videoEl.getAttribute('src') !== url) {
        videoEl.src = url;
        videoEl.load();
      }
      videoEl.classList.remove('hidden');
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
      return;
    }

    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
    videoEl.classList.add('hidden');

    if (kind === 'image' && url) {
      imgEl.src = url;
      imgEl.classList.remove('hidden');
      return;
    }

    imgEl.removeAttribute('src');
    imgEl.classList.add('hidden');
  }

  function getActiveLogoUrl() {
    if (pendingLogoAction?.action === 'clear') return null;
    if (pendingLogoAction?.action === 'set') return pendingLogoAction.url;
    return savedLogoUrl;
  }

  function renderLogo(settings) {
    const textEl = document.getElementById('logo-text');
    const imgEl = document.getElementById('logo-image');
    if (!textEl || !imgEl) return;

    const logoUrl = getActiveLogoUrl();
    const useImage = settings.logoMode === 'image' && Boolean(logoUrl);

    if (useImage) {
      textEl.classList.add('hidden');
      imgEl.src = logoUrl;
      imgEl.alt = settings.logoText || 'Custom logo';
      imgEl.classList.remove('hidden');
      return;
    }

    imgEl.classList.add('hidden');
    imgEl.removeAttribute('src');
    textEl.textContent = settings.logoText || 'Orbit';
    textEl.style.color = settings.logoColor || '#ffffff';
    textEl.classList.remove('hidden');
  }

  async function loadSavedMedia(settings, boxes = [], mediaItems = []) {
    try {
      const bgRecord = await db.getMedia(db.KEYS.BACKGROUND);
      if (bgRecord?.blob) {
        revokeUrl(savedBgUrl);
        savedBgUrl = URL.createObjectURL(bgRecord.blob);
        savedBgKind = bgRecord.kind === 'video' ? 'video' : 'image';
        settings.hasCustomBackground = true;
        settings.backgroundType = savedBgKind;
      } else {
        savedBgUrl = null;
        savedBgKind = 'none';
        settings.hasCustomBackground = false;
        settings.backgroundType = 'none';
      }
      renderBackgroundMedia(savedBgKind, savedBgUrl);
    } catch (err) {
      console.error('Could not load saved background media:', err);
      renderBackgroundMedia('none', null);
    }

    try {
      const logoRecord = await db.getMedia(db.KEYS.LOGO);
      if (logoRecord?.blob) {
        revokeUrl(savedLogoUrl);
        savedLogoUrl = URL.createObjectURL(logoRecord.blob);
        settings.hasCustomLogoImage = true;
      } else {
        savedLogoUrl = null;
        settings.hasCustomLogoImage = false;
      }
    } catch (err) {
      console.error('Could not load saved logo image:', err);
      savedLogoUrl = null;
    }

    renderLogo(settings);

    try {
      const avatarRecord = await db.getMedia(AVATAR_DB_KEY);
      if (avatarRecord?.blob) {
        revokeUrl(savedAvatarUrl);
        savedAvatarUrl = URL.createObjectURL(avatarRecord.blob);
        settings.hasProfileAvatar = true;
      } else {
        savedAvatarUrl = null;
        settings.hasProfileAvatar = false;
      }
    } catch (err) {
      console.error('Could not load saved profile avatar:', err);
      savedAvatarUrl = null;
    }

    // Load per-account avatars
    for (const url of savedAccountAvatars.values()) {
      revokeUrl(url);
    }
    savedAccountAvatars.clear();

    const accounts = Array.isArray(settings.accounts) ? settings.accounts : [];
    for (let i = 0; i < accounts.length; i++) {
      const acc = accounts[i];
      try {
        let rec = await db.getMedia(accountAvatarDbKey(acc.id));
        // Migrate legacy single profileAvatar into the first/primary account
        if (!rec?.blob && i === 0 && savedAvatarUrl) {
          const legacyRec = await db.getMedia(AVATAR_DB_KEY);
          if (legacyRec?.blob) {
            await db.putMedia(accountAvatarDbKey(acc.id), legacyRec.blob, 'image');
            rec = legacyRec;
          }
        }
        if (rec?.blob) {
          savedAccountAvatars.set(acc.id, URL.createObjectURL(rec.blob));
          acc.hasAvatar = true;
        } else {
          acc.hasAvatar = false;
        }
      } catch (err) {
        console.error(`Could not load avatar for account ${acc.id}:`, err);
        acc.hasAvatar = false;
      }
    }

    // Load saved box media entries (and migrate any legacy single box:<id> blob)
    for (const entry of savedBoxEntries.values()) {
      revokeUrl(entry.url);
    }
    savedBoxEntries.clear();

    for (const box of boxes) {
      if (!Array.isArray(box.mediaEntries)) box.mediaEntries = [];

      // Legacy single-blob migration
      if (box.mediaEntries.length === 0) {
        try {
          const legacyRecord = await db.getMedia(legacyBoxDbKey(box.id));
          if (legacyRecord?.blob) {
            const migratedId = makeId('bm');
            const kind = legacyRecord.kind === 'video' ? 'video' : 'image';
            await db.putMedia(boxEntryDbKey(box.id, migratedId), legacyRecord.blob, kind);
            await db.deleteMedia(legacyBoxDbKey(box.id));
            box.mediaEntries.push({
              id: migratedId,
              type: kind,
              name: legacyRecord.name || 'Media 1',
            });
          }
        } catch (err) {
          console.error(`Could not migrate legacy media for box ${box.id}:`, err);
        }
      }

      const validEntries = [];
      for (const meta of box.mediaEntries) {
        try {
          const record = await db.getMedia(boxEntryDbKey(box.id, meta.id));
          if (record?.blob) {
            const url = URL.createObjectURL(record.blob);
            const kind = record.kind === 'video' ? 'video' : 'image';
            savedBoxEntries.set(boxEntryComposite(box.id, meta.id), { url, kind });
            validEntries.push({ ...meta, type: kind });
          }
        } catch (err) {
          console.error(`Could not load media entry ${meta.id} for box ${box.id}:`, err);
        }
      }
      box.mediaEntries = validEntries;
      box.hasMedia = validEntries.length > 0;
      box.mediaType = validEntries.length > 0 ? validEntries[0].type : 'none';
    }

    // Load saved standalone media item blobs
    for (const entry of savedStandaloneMedia.values()) {
      revokeUrl(entry.url);
    }
    savedStandaloneMedia.clear();

    for (const item of mediaItems) {
      try {
        const record = await db.getMedia(standaloneDbKey(item.id));
        if (record?.blob) {
          const url = URL.createObjectURL(record.blob);
          const kind = record.kind === 'video' ? 'video' : 'image';
          savedStandaloneMedia.set(item.id, { url, kind });
          item.hasMedia = true;
          item.mediaType = kind;
        } else {
          item.hasMedia = false;
          item.mediaType = 'none';
        }
      } catch (err) {
        console.error(`Could not load standalone media ${item.id}:`, err);
        item.hasMedia = false;
        item.mediaType = 'none';
      }
    }
  }

  function stageBackgroundFile(file) {
    const kind = detectBgKind(file);
    if (!kind) {
      throw new Error('Please choose an image, GIF, MP4, or WebM file.');
    }
    if (pendingBgAction?.url) revokeUrl(pendingBgAction.url);
    const url = URL.createObjectURL(file);
    pendingBgAction = { action: 'set', file, kind, url };
    renderBackgroundMedia(kind, url);
    return { kind, name: file.name };
  }

  function stageBackgroundClear() {
    if (pendingBgAction?.url) revokeUrl(pendingBgAction.url);
    pendingBgAction = { action: 'clear' };
    renderBackgroundMedia('none', null);
  }

  function stageLogoFile(file) {
    if (!detectImageFile(file)) {
      throw new Error('Please choose an image file (PNG, JPEG, WebP, SVG, or GIF).');
    }
    if (pendingLogoAction?.url) revokeUrl(pendingLogoAction.url);
    const url = URL.createObjectURL(file);
    pendingLogoAction = { action: 'set', file, url };
    return { name: file.name };
  }

  function stageLogoClear() {
    if (pendingLogoAction?.url) revokeUrl(pendingLogoAction.url);
    pendingLogoAction = { action: 'clear' };
  }

  function stageAvatarFile(file) {
    if (!detectImageFile(file)) {
      throw new Error('Please choose an image file (PNG, JPEG, WebP, SVG, or GIF).');
    }
    if (pendingAvatarAction?.url) revokeUrl(pendingAvatarAction.url);
    const url = URL.createObjectURL(file);
    pendingAvatarAction = { action: 'set', file, url };
    return { name: file.name };
  }

  function stageAvatarClear() {
    if (pendingAvatarAction?.url) revokeUrl(pendingAvatarAction.url);
    pendingAvatarAction = { action: 'clear' };
  }

  function getActiveAvatarUrl() {
    if (pendingAvatarAction?.action === 'clear') return null;
    if (pendingAvatarAction?.action === 'set') return pendingAvatarAction.url;
    return savedAvatarUrl;
  }

  function hasAvatarPreview() {
    return Boolean(getActiveAvatarUrl());
  }

  function getAccountAvatarUrl(accountId) {
    if (!accountId) return getActiveAvatarUrl();
    const pending = pendingAccountAvatars.get(accountId);
    if (pending) {
      if (pending.action === 'clear') return null;
      return pending.url;
    }
    return savedAccountAvatars.get(accountId) || null;
  }

  function stageAccountAvatarFile(accountId, file) {
    if (!detectImageFile(file)) {
      throw new Error('Please choose an image file (PNG, JPEG, WebP, SVG, or GIF).');
    }
    const prev = pendingAccountAvatars.get(accountId);
    if (prev?.url) revokeUrl(prev.url);
    const url = URL.createObjectURL(file);
    pendingAccountAvatars.set(accountId, { action: 'set', file, url });
    return url;
  }

  function stageAccountAvatarClear(accountId) {
    const prev = pendingAccountAvatars.get(accountId);
    if (prev?.url) revokeUrl(prev.url);
    pendingAccountAvatars.set(accountId, { action: 'clear' });
  }

  async function saveAccountAvatarNow(accountId, file) {
    if (!detectImageFile(file)) {
      throw new Error('Please choose an image file (PNG, JPEG, WebP, SVG, or GIF).');
    }
    await db.putMedia(accountAvatarDbKey(accountId), file, 'image');
    const oldUrl = savedAccountAvatars.get(accountId);
    if (oldUrl) revokeUrl(oldUrl);
    const url = URL.createObjectURL(file);
    savedAccountAvatars.set(accountId, url);
    pendingAccountAvatars.delete(accountId);
    return url;
  }

  async function deleteAccountAvatarNow(accountId) {
    await db.deleteMedia(accountAvatarDbKey(accountId));
    const oldUrl = savedAccountAvatars.get(accountId);
    if (oldUrl) revokeUrl(oldUrl);
    savedAccountAvatars.delete(accountId);
    pendingAccountAvatars.delete(accountId);
  }

  async function clearAllAccountAvatars(accountIds = []) {
    for (const id of accountIds) {
      await db.deleteMedia(accountAvatarDbKey(id));
    }
    await db.deleteMedia(AVATAR_DB_KEY);
    for (const url of savedAccountAvatars.values()) revokeUrl(url);
    savedAccountAvatars.clear();
    for (const action of pendingAccountAvatars.values()) {
      if (action?.url) revokeUrl(action.url);
    }
    pendingAccountAvatars.clear();
    revokeUrl(savedAvatarUrl);
    savedAvatarUrl = null;
    if (pendingAvatarAction?.url) revokeUrl(pendingAvatarAction.url);
    pendingAvatarAction = null;
  }

  async function stageBoxMediaEntry(boxId, entryId, file) {
    const action = await validateAndCreateMediaAction(file);
    const key = boxEntryComposite(boxId, entryId);
    const prev = pendingBoxEntries.get(key);
    if (prev?.url) revokeUrl(prev.url);
    pendingBoxEntries.set(key, action);
    return { kind: action.kind, name: file.name || `Media` };
  }

  async function cloneBoxMediaEntry(srcBoxId, srcEntryId, dstBoxId, dstEntryId) {
    const srcKey = boxEntryComposite(srcBoxId, srcEntryId);
    const dstKey = boxEntryComposite(dstBoxId, dstEntryId);
    const pending = pendingBoxEntries.get(srcKey);
    if (pending) {
      if (pending.action === 'clear' || !pending.file) return false;
      const url = URL.createObjectURL(pending.file);
      const prev = pendingBoxEntries.get(dstKey);
      if (prev?.url) revokeUrl(prev.url);
      pendingBoxEntries.set(dstKey, { action: 'set', file: pending.file, kind: pending.kind, url });
      return true;
    }
    const record = await db.getMedia(boxEntryDbKey(srcBoxId, srcEntryId));
    if (!record?.blob) return false;
    const kind = record.kind === 'video' ? 'video' : 'image';
    const url = URL.createObjectURL(record.blob);
    const prev = pendingBoxEntries.get(dstKey);
    if (prev?.url) revokeUrl(prev.url);
    pendingBoxEntries.set(dstKey, { action: 'set', file: record.blob, kind, url });
    return true;
  }

  async function cloneStandaloneMedia(srcItemId, dstItemId) {
    const pending = pendingStandaloneMedia.get(srcItemId);
    if (pending) {
      if (pending.action === 'clear' || !pending.file) return false;
      const url = URL.createObjectURL(pending.file);
      const prev = pendingStandaloneMedia.get(dstItemId);
      if (prev?.url) revokeUrl(prev.url);
      pendingStandaloneMedia.set(dstItemId, { action: 'set', file: pending.file, kind: pending.kind, url });
      return true;
    }
    const record = await db.getMedia(standaloneDbKey(srcItemId));
    if (!record?.blob) return false;
    const kind = record.kind === 'video' ? 'video' : 'image';
    const url = URL.createObjectURL(record.blob);
    const prev = pendingStandaloneMedia.get(dstItemId);
    if (prev?.url) revokeUrl(prev.url);
    pendingStandaloneMedia.set(dstItemId, { action: 'set', file: record.blob, kind, url });
    return true;
  }

  function stageBoxMediaEntryDelete(boxId, entryId) {
    const key = boxEntryComposite(boxId, entryId);
    const prev = pendingBoxEntries.get(key);
    if (prev?.url) revokeUrl(prev.url);
    pendingBoxEntries.set(key, { action: 'clear' });
  }

  function stageBoxDeleteAll(box) {
    if (!box) return;
    legacyBoxKeysToDelete.add(box.id);
    const entries = Array.isArray(box.mediaEntries) ? box.mediaEntries : [];
    entries.forEach((entry) => {
      stageBoxMediaEntryDelete(box.id, entry.id);
    });
    // Also mark any saved/pending entries for this boxId
    const prefix = `${box.id}::`;
    for (const key of savedBoxEntries.keys()) {
      if (key.startsWith(prefix)) {
        const entryId = key.slice(prefix.length);
        stageBoxMediaEntryDelete(box.id, entryId);
      }
    }
    for (const key of pendingBoxEntries.keys()) {
      if (key.startsWith(prefix)) {
        const entryId = key.slice(prefix.length);
        stageBoxMediaEntryDelete(box.id, entryId);
      }
    }
  }

  function getActiveBoxMediaEntry(boxId, entryId) {
    const key = boxEntryComposite(boxId, entryId);
    const pending = pendingBoxEntries.get(key);
    if (pending) {
      if (pending.action === 'clear') return null;
      return { url: pending.url, kind: pending.kind };
    }
    return savedBoxEntries.get(key) || null;
  }

  function hasAnyBoxMedia(box) {
    if (!box || !Array.isArray(box.mediaEntries)) return false;
    return box.mediaEntries.some((entry) => Boolean(getActiveBoxMediaEntry(box.id, entry.id)));
  }

  async function stageStandaloneMediaFile(itemId, file) {
    const action = await validateAndCreateMediaAction(file);
    const prev = pendingStandaloneMedia.get(itemId);
    if (prev?.url) revokeUrl(prev.url);
    pendingStandaloneMedia.set(itemId, action);
    return { kind: action.kind, name: file.name };
  }

  function stageStandaloneMediaClear(itemId) {
    const prev = pendingStandaloneMedia.get(itemId);
    if (prev?.url) revokeUrl(prev.url);
    pendingStandaloneMedia.set(itemId, { action: 'clear' });
  }

  function getActiveStandaloneMedia(itemId) {
    const pending = pendingStandaloneMedia.get(itemId);
    if (pending) {
      if (pending.action === 'clear') return null;
      return { url: pending.url, kind: pending.kind };
    }
    return savedStandaloneMedia.get(itemId) || null;
  }

  function hasStandaloneMediaPreview(itemId) {
    return Boolean(getActiveStandaloneMedia(itemId));
  }

  async function commitPending(settings, boxes = [], mediaItems = []) {
    if (pendingBgAction) {
      if (pendingBgAction.action === 'set') {
        await db.putMedia(db.KEYS.BACKGROUND, pendingBgAction.file, pendingBgAction.kind);
        revokeUrl(savedBgUrl);
        savedBgUrl = pendingBgAction.url;
        savedBgKind = pendingBgAction.kind;
        settings.hasCustomBackground = true;
        settings.backgroundType = pendingBgAction.kind;
      } else if (pendingBgAction.action === 'clear') {
        await db.deleteMedia(db.KEYS.BACKGROUND);
        revokeUrl(savedBgUrl);
        savedBgUrl = null;
        savedBgKind = 'none';
        settings.hasCustomBackground = false;
        settings.backgroundType = 'none';
      }
      pendingBgAction = null;
    }

    if (pendingLogoAction) {
      if (pendingLogoAction.action === 'set') {
        await db.putMedia(db.KEYS.LOGO, pendingLogoAction.file, 'image');
        revokeUrl(savedLogoUrl);
        savedLogoUrl = pendingLogoAction.url;
        settings.hasCustomLogoImage = true;
      } else if (pendingLogoAction.action === 'clear') {
        await db.deleteMedia(db.KEYS.LOGO);
        revokeUrl(savedLogoUrl);
        savedLogoUrl = null;
        settings.hasCustomLogoImage = false;
      }
      pendingLogoAction = null;
    }

    if (pendingAvatarAction) {
      if (pendingAvatarAction.action === 'set') {
        await db.putMedia(AVATAR_DB_KEY, pendingAvatarAction.file, 'image');
        revokeUrl(savedAvatarUrl);
        savedAvatarUrl = pendingAvatarAction.url;
        settings.hasProfileAvatar = true;
      } else if (pendingAvatarAction.action === 'clear') {
        await db.deleteMedia(AVATAR_DB_KEY);
        revokeUrl(savedAvatarUrl);
        savedAvatarUrl = null;
        settings.hasProfileAvatar = false;
      }
      pendingAvatarAction = null;
    }

    // Commit per-account avatars
    const activeAccIds = new Set((settings.accounts || []).map((a) => a.id));
    for (const [accId, action] of pendingAccountAvatars.entries()) {
      if (action.action === 'set' && activeAccIds.has(accId)) {
        await db.putMedia(accountAvatarDbKey(accId), action.file, 'image');
        const oldUrl = savedAccountAvatars.get(accId);
        if (oldUrl) revokeUrl(oldUrl);
        savedAccountAvatars.set(accId, action.url);
      } else {
        if (action.url) revokeUrl(action.url);
        await db.deleteMedia(accountAvatarDbKey(accId));
        const oldUrl = savedAccountAvatars.get(accId);
        if (oldUrl) revokeUrl(oldUrl);
        savedAccountAvatars.delete(accId);
      }
    }
    pendingAccountAvatars.clear();

    renderBackgroundMedia(savedBgKind, savedBgUrl);
    renderLogo(settings);

    // Commit multi-entry box media
    const activeBoxMap = new Map(boxes.map((b) => [b.id, b]));
    const activeEntryKeys = new Set();
    boxes.forEach((b) => {
      (b.mediaEntries || []).forEach((e) => activeEntryKeys.add(boxEntryComposite(b.id, e.id)));
    });

    for (const [key, action] of pendingBoxEntries.entries()) {
      const sepIdx = key.indexOf('::');
      const boxId = key.slice(0, sepIdx);
      const entryId = key.slice(sepIdx + 2);
      if (action.action === 'set' && activeEntryKeys.has(key)) {
        await db.putMedia(boxEntryDbKey(boxId, entryId), action.file, action.kind);
        const oldSaved = savedBoxEntries.get(key);
        if (oldSaved?.url) revokeUrl(oldSaved.url);
        savedBoxEntries.set(key, { url: action.url, kind: action.kind });
      } else {
        if (action.url) revokeUrl(action.url);
        await db.deleteMedia(boxEntryDbKey(boxId, entryId));
        const oldSaved = savedBoxEntries.get(key);
        if (oldSaved?.url) revokeUrl(oldSaved.url);
        savedBoxEntries.delete(key);
      }
    }
    pendingBoxEntries.clear();

    for (const legacyBoxId of legacyBoxKeysToDelete) {
      await db.deleteMedia(legacyBoxDbKey(legacyBoxId));
    }
    legacyBoxKeysToDelete.clear();

    for (const box of activeBoxMap.values()) {
      const list = box.mediaEntries || [];
      box.hasMedia = list.length > 0;
      box.mediaType = list.length > 0 ? list[0].type : 'none';
    }

    // Commit standalone media
    const activeMediaIds = new Set(mediaItems.map((m) => m.id));
    for (const [itemId, action] of pendingStandaloneMedia.entries()) {
      if (action.action === 'set' && activeMediaIds.has(itemId)) {
        await db.putMedia(standaloneDbKey(itemId), action.file, action.kind);
        const oldSaved = savedStandaloneMedia.get(itemId);
        if (oldSaved?.url) revokeUrl(oldSaved.url);
        savedStandaloneMedia.set(itemId, { url: action.url, kind: action.kind });
        const item = mediaItems.find((m) => m.id === itemId);
        if (item) {
          item.hasMedia = true;
          item.mediaType = action.kind;
        }
      } else {
        if (action.url) revokeUrl(action.url);
        await db.deleteMedia(standaloneDbKey(itemId));
        const oldSaved = savedStandaloneMedia.get(itemId);
        if (oldSaved?.url) revokeUrl(oldSaved.url);
        savedStandaloneMedia.delete(itemId);
        const item = mediaItems.find((m) => m.id === itemId);
        if (item) {
          item.hasMedia = false;
          item.mediaType = 'none';
        }
      }
    }
    pendingStandaloneMedia.clear();
  }

  function discardPending(settings) {
    if (pendingBgAction?.url) revokeUrl(pendingBgAction.url);
    pendingBgAction = null;

    if (pendingLogoAction?.url) revokeUrl(pendingLogoAction.url);
    pendingLogoAction = null;

    if (pendingAvatarAction?.url) revokeUrl(pendingAvatarAction.url);
    pendingAvatarAction = null;

    for (const action of pendingAccountAvatars.values()) {
      if (action?.url) revokeUrl(action.url);
    }
    pendingAccountAvatars.clear();

    for (const action of pendingBoxEntries.values()) {
      if (action?.url) revokeUrl(action.url);
    }
    pendingBoxEntries.clear();
    legacyBoxKeysToDelete.clear();

    for (const action of pendingStandaloneMedia.values()) {
      if (action?.url) revokeUrl(action.url);
    }
    pendingStandaloneMedia.clear();

    renderBackgroundMedia(savedBgKind, savedBgUrl);
    renderLogo(settings);
  }

  function hasCustomBgPreview() {
    if (pendingBgAction?.action === 'clear') return false;
    if (pendingBgAction?.action === 'set') return true;
    return savedBgKind !== 'none';
  }

  function hasCustomLogoPreview() {
    return Boolean(getActiveLogoUrl());
  }

  window.NT = window.NT || {};
  window.NT.media = {
    loadSavedMedia,
    renderLogo,
    stageBackgroundFile,
    stageBackgroundClear,
    stageLogoFile,
    stageLogoClear,
    stageAvatarFile,
    stageAvatarClear,
    getActiveAvatarUrl,
    hasAvatarPreview,
    getAccountAvatarUrl,
    stageAccountAvatarFile,
    stageAccountAvatarClear,
    saveAccountAvatarNow,
    deleteAccountAvatarNow,
    clearAllAccountAvatars,
    stageBoxMediaEntry,
    cloneBoxMediaEntry,
    stageBoxMediaEntryDelete,
    stageBoxDeleteAll,
    getActiveBoxMediaEntry,
    hasAnyBoxMedia,
    stageStandaloneMediaFile,
    cloneStandaloneMedia,
    stageStandaloneMediaClear,
    getActiveStandaloneMedia,
    hasStandaloneMediaPreview,
    commitPending,
    discardPending,
    hasCustomBgPreview,
    hasCustomLogoPreview,
  };
})();
