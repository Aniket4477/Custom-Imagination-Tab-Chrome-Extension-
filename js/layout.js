/* Positioning, percentage-to-pixel clamping, scaling, visibility, and centre snapping */
(() => {
  'use strict';

  const {
    ELEMENT_META,
    DEFAULT_ELEMENT_SHADOWS,
    SNAP_THRESHOLD_PX,
    VIEWPORT_MARGIN_PX,
    clampNumber,
  } = window.NT.config;

  function shadowToRgba(hex, opacityPct) {
    const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#000000';
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    const a = clampNumber(Number(opacityPct) / 100, 0, 1);
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  function applyShadows(settings) {
    const root = document.documentElement;
    if (!root || !settings) return;
    const map = settings.elementShadows || {};
    const get = (key) => map[key] || DEFAULT_ELEMENT_SHADOWS[key];
    const fmt = (sh) =>
      sh && sh.enabled && sh.opacity > 0
        ? `${sh.x}px ${sh.y}px ${sh.blur}px ${shadowToRgba(sh.color, sh.opacity)}`
        : 'none';
    const fmtDrop = (sh) =>
      sh && sh.enabled && sh.opacity > 0
        ? `drop-shadow(${sh.x}px ${sh.y}px ${sh.blur}px ${shadowToRgba(sh.color, sh.opacity)})`
        : 'none';

    const logo = get('logo');
    const search = get('search');
    const shortcuts = get('shortcuts');
    const gmail = get('gmail');
    const images = get('images');
    const apps = get('apps');
    const profile = get('profile');

    root.style.setProperty('--shadow-logo-text', fmt(logo));
    root.style.setProperty('--shadow-logo-img', fmtDrop(logo));
    root.style.setProperty('--shadow-search', fmt(search));
    root.style.setProperty('--shadow-shortcut-circle', fmt(shortcuts));
    root.style.setProperty('--shadow-shortcut-label', fmt(shortcuts));
    root.style.setProperty('--shadow-gmail', fmt(gmail));
    root.style.setProperty('--shadow-images', fmt(images));
    root.style.setProperty('--shadow-apps', fmtDrop(apps));
    root.style.setProperty('--shadow-profile', fmt(profile));
  }

  function getViewportSize() {
    return {
      width: Math.max(window.innerWidth || document.documentElement.clientWidth || 1, 1),
      height: Math.max(window.innerHeight || document.documentElement.clientHeight || 1, 1),
    };
  }

  function getElementDom(id) {
    if (id.startsWith('free:')) {
      const scId = id.slice(5);
      return document.querySelector(`[data-element-id="free:${CSS.escape(scId)}"]`);
    }
    if (id.startsWith('box:')) {
      const boxId = id.slice(4);
      return document.querySelector(`[data-element-id="box:${CSS.escape(boxId)}"]`);
    }
    if (id.startsWith('media:')) {
      const mediaId = id.slice(6);
      return document.querySelector(`[data-element-id="media:${CSS.escape(mediaId)}"]`);
    }
    if (id.startsWith('text:')) {
      const textId = id.slice(5);
      return document.querySelector(`[data-element-id="text:${CSS.escape(textId)}"]`);
    }
    if (id.startsWith('top:')) {
      const topId = id.slice(4);
      return document.querySelector(`[data-element-id="top:${CSS.escape(topId)}"]`);
    }
    return document.getElementById(`el-${id}`);
  }

  function getElementConfig(state, id) {
    if (id.startsWith('free:')) {
      const scId = id.slice(5);
      return state.layout.freeShortcuts[scId] || null;
    }
    if (id.startsWith('box:')) {
      const boxId = id.slice(4);
      return (state.boxes || []).find((b) => b.id === boxId) || null;
    }
    if (id.startsWith('media:')) {
      const mediaId = id.slice(6);
      return (state.mediaItems || []).find((m) => m.id === mediaId) || null;
    }
    if (id.startsWith('text:')) {
      const textId = id.slice(5);
      return (state.textItems || []).find((t) => t.id === textId) || null;
    }
    if (id.startsWith('top:')) {
      const topId = id.slice(4);
      return state.layout.freeTopBar?.[topId] || null;
    }
    return state.layout.elements[id] || null;
  }

  function clampCenterPx(el, xPx, yPx, scale) {
    const { width: vw, height: vh } = getViewportSize();
    const rawW = el.offsetWidth || 0;
    const rawH = el.offsetHeight || 0;
    const halfW = (rawW * scale) / 2;
    const halfH = (rawH * scale) / 2;

    const minX = halfW + VIEWPORT_MARGIN_PX;
    const maxX = vw - halfW - VIEWPORT_MARGIN_PX;
    const minY = halfH + VIEWPORT_MARGIN_PX;
    const maxY = vh - halfH - VIEWPORT_MARGIN_PX;

    const clampedX = minX > maxX ? vw / 2 : clampNumber(xPx, minX, maxX);
    const clampedY = minY > maxY ? vh / 2 : clampNumber(yPx, minY, maxY);

    return { x: clampedX, y: clampedY };
  }

  function pxToPct(xPx, yPx) {
    const { width: vw, height: vh } = getViewportSize();
    return {
      xPct: Number(clampNumber((xPx / vw) * 100, 0, 100).toFixed(3)),
      yPct: Number(clampNumber((yPx / vh) * 100, 0, 100).toFixed(3)),
    };
  }

  function pctToPx(xPct, yPct) {
    const { width: vw, height: vh } = getViewportSize();
    return {
      x: (xPct / 100) * vw,
      y: (yPct / 100) * vh,
    };
  }

  function snapCenterPx(xPx, yPx) {
    const { width: vw, height: vh } = getViewportSize();
    const centerX = vw / 2;
    const centerY = vh / 2;
    const snappedX = Math.abs(xPx - centerX) <= SNAP_THRESHOLD_PX;
    const snappedY = Math.abs(yPx - centerY) <= SNAP_THRESHOLD_PX;
    return {
      x: snappedX ? centerX : xPx,
      y: snappedY ? centerY : yPx,
      snappedX,
      snappedY,
    };
  }

  function setGuides(showV, showH) {
    const guideV = document.getElementById('guide-v');
    const guideH = document.getElementById('guide-h');
    if (guideV) guideV.classList.toggle('is-visible', Boolean(showV));
    if (guideH) guideH.classList.toggle('is-visible', Boolean(showH));
  }

  function applySingleElement(el, cfg) {
    if (!el || !cfg) return;

    el.classList.toggle('is-hidden', !cfg.visible);
    el.style.setProperty('--item-scale', String(cfg.scale));

    if (!cfg.visible) return;

    const rawPx = pctToPx(cfg.xPct, cfg.yPct);
    const clamped = clampCenterPx(el, rawPx.x, rawPx.y, cfg.scale);
    el.style.left = `${clamped.x}px`;
    el.style.top = `${clamped.y}px`;
  }

  function applyLayout(state) {
    if (state?.settings) applyShadows(state.settings);
    const isFreeMode = state.settings.shortcutMode === 'free';
    const isTopBarFree = state.settings.topBarMode === 'free';
    const freeLayer = document.getElementById('free-shortcuts-layer');
    const groupEl = document.getElementById('el-shortcuts');
    const freeTopLayer = document.getElementById('free-topbar-layer');
    const topGroupEl = document.getElementById('el-topLinks');

    ELEMENT_META.forEach(({ id }) => {
      const el = getElementDom(id);
      const cfg = state.layout.elements[id];
      if (id === 'shortcuts' && isFreeMode) {
        if (el) el.classList.add('is-hidden');
        return;
      }
      if (id === 'topLinks' && isTopBarFree) {
        if (el) el.classList.add('is-hidden');
        return;
      }
      applySingleElement(el, cfg);
    });

    if (freeLayer) {
      freeLayer.classList.toggle('hidden', !isFreeMode);
    }

    if (isFreeMode) {
      if (groupEl) groupEl.classList.add('is-hidden');
      state.shortcuts.forEach((sc) => {
        const el = getElementDom(`free:${sc.id}`);
        const cfg = state.layout.freeShortcuts[sc.id];
        applySingleElement(el, cfg);
      });
    }

    if (freeTopLayer) {
      freeTopLayer.classList.toggle('hidden', !isTopBarFree || !state.layout.elements.topLinks?.visible);
    }

    if (isTopBarFree) {
      if (topGroupEl) topGroupEl.classList.add('is-hidden');
      const topEnabled = Boolean(state.layout.elements.topLinks?.visible);
      ['gmail', 'images', 'apps', 'profile'].forEach((topId) => {
        const el = getElementDom(`top:${topId}`);
        const cfg = state.layout.freeTopBar?.[topId];
        if (!el || !cfg) return;
        const settingOn =
          (topId === 'gmail' && state.settings.showGmail) ||
          (topId === 'images' && state.settings.showImages) ||
          (topId === 'apps' && state.settings.showApps) ||
          (topId === 'profile' && state.settings.showProfile);
        applySingleElement(el, { ...cfg, visible: Boolean(topEnabled && settingOn && cfg.visible) });
      });
    }

    if (Array.isArray(state.boxes)) {
      state.boxes.forEach((box) => {
        const el = getElementDom(`box:${box.id}`);
        if (el) {
          el.style.width = `${box.width}px`;
          el.style.height = `${box.height}px`;
        }
        applySingleElement(el, box);
      });
    }

    if (Array.isArray(state.mediaItems)) {
      state.mediaItems.forEach((item) => {
        const el = getElementDom(`media:${item.id}`);
        applySingleElement(el, item);
      });
    }

    if (Array.isArray(state.textItems)) {
      state.textItems.forEach((item) => {
        const el = getElementDom(`text:${item.id}`);
        applySingleElement(el, item);
      });
    }
  }

  function getActiveElementIds(state) {
    const isFreeMode = state.settings.shortcutMode === 'free';
    const isTopBarFree = state.settings.topBarMode === 'free';
    const boxIds = (state.boxes || []).map((b) => `box:${b.id}`);
    const mediaIds = (state.mediaItems || []).map((m) => `media:${m.id}`);
    const textIds = (state.textItems || []).map((t) => `text:${t.id}`);
    const extras = boxIds.concat(mediaIds, textIds);
    const base = ELEMENT_META
      .filter((m) => !(m.id === 'shortcuts' && isFreeMode) && !(m.id === 'topLinks' && isTopBarFree))
      .map((m) => m.id);
    const freeSc = isFreeMode ? state.shortcuts.map((sc) => `free:${sc.id}`) : [];
    const freeTop = isTopBarFree ? ['gmail', 'images', 'apps', 'profile'].map((id) => `top:${id}`) : [];
    return base.concat(freeSc, freeTop, extras);
  }

  window.NT = window.NT || {};
  window.NT.layout = {
    getViewportSize,
    getElementDom,
    getElementConfig,
    clampCenterPx,
    pxToPct,
    pctToPx,
    snapCenterPx,
    setGuides,
    applySingleElement,
    applyShadows,
    applyLayout,
    getActiveElementIds,
  };
})();
