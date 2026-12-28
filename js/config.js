/* Shared configuration, defaults, and utility helpers */
(() => {
  'use strict';

  const STORAGE_KEY = 'customNewTabState';
  const SNAP_THRESHOLD_PX = 10;
  const VIEWPORT_MARGIN_PX = 12;
  const NUDGE_STEP_PX = 2;
  const NUDGE_SHIFT_STEP_PX = 16;
  const MIN_SCALE = 0.5;
  const MIN_BOX_SCALE = 0.05;
  const MAX_SCALE = 2.0;
  const MIN_BOX_WIDTH = 120;
  const MAX_BOX_WIDTH = 1600;
  const MIN_BOX_HEIGHT = 80;
  const MAX_BOX_HEIGHT = 1000;
  const MIN_MEDIA_WIDTH = 60;
  const MAX_MEDIA_WIDTH = 1600;
  const MIN_MEDIA_HEIGHT = 60;
  const MAX_MEDIA_HEIGHT = 1000;
  const MAX_BOX_VIDEO_SECONDS = 30;

  const FONT_OPTIONS = [
    { id: 'sans', label: 'Modern Sans', stack: '"Segoe UI", system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif' },
    { id: 'serif', label: 'Classic Serif', stack: 'Georgia, "Times New Roman", Times, serif' },
    { id: 'mono', label: 'Monospace', stack: '"Cascadia Code", "Consolas", "Courier New", monospace' },
    { id: 'rounded', label: 'Clean Display', stack: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif' },
    { id: 'script', label: 'Italic Script', stack: '"Brush Script MT", "Segoe Script", Georgia, cursive' },
  ];

  const SHAPE_OPTIONS = [
    { id: 'rect', label: 'Box', points: null, clipPath: '' },
    { id: 'circle', label: 'Circle', points: null, clipPath: '' },
    { id: 'triangle', label: 'Triangle', points: '50,1.5 98.5,98.5 1.5,98.5', clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)' },
    { id: 'diamond', label: 'Diamond', points: '50,1.5 98.5,50 50,98.5 1.5,50', clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' },
    { id: 'pentagon', label: 'Pentagon', points: '50,1.5 98.5,38 81,98.5 19,98.5 1.5,38', clipPath: 'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)' },
    { id: 'hexagon', label: 'Hexagon', points: '25,1.5 75,1.5 98.5,50 75,98.5 25,98.5 1.5,50', clipPath: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)' },
    { id: 'octagon', label: 'Octagon', points: '30,1.5 70,1.5 98.5,30 98.5,70 70,98.5 30,98.5 1.5,70 1.5,30', clipPath: 'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)' },
    { id: 'star', label: 'Star', points: '50,2 61,35 97,35 68,57 79,92 50,71 21,92 32,57 3,35 39,35', clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)' },
  ];

  const DEFAULT_BOX = {
    shape: 'rect', // id in SHAPE_OPTIONS
    xPct: 50,
    yPct: 50,
    scale: 1,
    visible: true,
    width: 420,
    height: 240,
    paddingPx: 0, // 0..80 (content to border length; 0 covers whole shape)
    mediaRadiusPx: 0, // 0..64 (content corner)
    mediaLayout: 'grid', // 'grid' | 'row' | 'column'
    mediaGapPx: 10, // 0..40
    styleMode: 'glass', // 'glass' | 'solid' | 'transparent'
    glassTintEnabled: false, // pure blur glass by default (no overlay colour)
    fillColor: '#ffffff',
    fillOpacity: 0, // 0..100 (0 for pure glass until a tint colour is chosen)
    blurPx: 14, // 0..32
    radiusPx: 20, // 0..64 (shape corner)
    borderVisible: true,
    borderColor: '#ffffff',
    borderOpacity: 22, // 0..100
    shadowVisible: true,
    layer: 'back', // 'back' | 'front'
    mediaFit: 'cover', // 'contain' | 'cover'
    mediaSizePct: 100, // 20..100
    hasMedia: false,
    mediaType: 'none', // 'none' | 'image' | 'video'
    mediaEntries: [], // [{ id, type: 'image'|'video', name }]
  };

  const DEFAULT_MEDIA_ITEM = {
    xPct: 50,
    yPct: 50,
    scale: 1,
    visible: true,
    width: 280,
    height: 180,
    paddingPx: 0, // 0..60
    radiusPx: 14, // 0..120
    opacityPct: 100, // 10..100
    cropTop: 0, // 0..80
    cropRight: 0, // 0..80
    cropBottom: 0, // 0..80
    cropLeft: 0, // 0..80
    mediaFit: 'contain', // 'contain' | 'cover'
    shadowVisible: false,
    layer: 'front', // 'back' | 'front'
    linkUrl: '',
    hasMedia: false,
    mediaType: 'none', // 'none' | 'image' | 'video'
  };

  const DEFAULT_TEXT_ITEM = {
    xPct: 50,
    yPct: 74,
    scale: 1,
    visible: true,
    text: 'Your text here',
    fontId: 'sans', // key in FONT_OPTIONS
    fontSize: 32, // 12..160
    fontWeight: '600', // '400' | '500' | '600' | '700' | '900'
    italic: false,
    uppercase: false,
    textAlign: 'center', // 'left' | 'center' | 'right'
    letterSpacing: 0, // -2..16
    lineHeight: 1.2, // 0.9..2.2
    color: '#ffffff',
    opacityPct: 100, // 10..100
    shadowVisible: true,
    shadowColor: '#000000',
    shadowBlur: 10, // 0..32
    shadowX: 0, // -20..20
    shadowY: 3, // -20..20
    layer: 'front', // 'back' | 'front'
    linkUrl: '',
  };

  const ELEMENT_META = [
    { id: 'logo', label: 'Logo' },
    { id: 'search', label: 'Search bar' },
    { id: 'shortcuts', label: 'Shortcuts' },
    { id: 'topLinks', label: 'Top-right bar' },
  ];

  const TOP_BAR_ITEMS = [
    { id: 'gmail', label: 'Gmail' },
    { id: 'images', label: 'Images' },
    { id: 'apps', label: 'Google Apps (9 dots)' },
    { id: 'profile', label: 'Profile avatar' },
  ];

  const DEFAULT_SHORTCUTS = [
    { id: 'sc-youtube', name: 'YouTube', url: 'https://www.youtube.com/' },
    { id: 'sc-gmail', name: 'Gmail', url: 'https://mail.google.com/' },
    { id: 'sc-github', name: 'GitHub', url: 'https://github.com/' },
    { id: 'sc-reddit', name: 'Reddit', url: 'https://www.reddit.com/' },
    { id: 'sc-wikipedia', name: 'Wikipedia', url: 'https://www.wikipedia.org/' },
  ];

  const DEFAULT_LAYOUT = {
    elements: {
      logo: { xPct: 50, yPct: 28, scale: 1, visible: true },
      search: { xPct: 50, yPct: 45, scale: 1, visible: true },
      shortcuts: { xPct: 50, yPct: 62, scale: 1, visible: true },
      topLinks: { xPct: 90, yPct: 5, scale: 1, visible: true },
    },
    freeShortcuts: {},
    freeTopBar: {
      gmail: { xPct: 83, yPct: 5, scale: 1, visible: true },
      images: { xPct: 88, yPct: 5, scale: 1, visible: true },
      apps: { xPct: 92.5, yPct: 5, scale: 1, visible: true },
      profile: { xPct: 96.5, yPct: 5, scale: 1, visible: true },
    },
  };

  const ACCOUNT_COLORS = [
    '#ea580c',
    '#7c3aed',
    '#2563eb',
    '#059669',
    '#db2777',
    '#0891b2',
    '#ca8a04',
    '#dc2626',
  ];

  const DEFAULT_ELEMENT_SHADOWS = {
    logo: { enabled: true, color: '#000000', opacity: 24, blur: 14, x: 0, y: 2 },
    search: { enabled: true, color: '#000000', opacity: 22, blur: 24, x: 0, y: 6 },
    shortcuts: { enabled: true, color: '#000000', opacity: 35, blur: 10, x: 0, y: 2 },
    gmail: { enabled: true, color: '#000000', opacity: 45, blur: 4, x: 0, y: 1 },
    images: { enabled: true, color: '#000000', opacity: 45, blur: 4, x: 0, y: 1 },
    apps: { enabled: true, color: '#000000', opacity: 45, blur: 3, x: 0, y: 1 },
    profile: { enabled: true, color: '#000000', opacity: 35, blur: 8, x: 0, y: 2 },
  };

  const DEFAULT_SETTINGS = {
    shortcutMode: 'group', // 'group' | 'free'
    topBarMode: 'group', // 'group' | 'free'
    topBarGap: 18, // 4..48
    showGmail: true,
    showImages: true,
    showApps: true,
    showProfile: true,
    elementShadows: {
      logo: { ...DEFAULT_ELEMENT_SHADOWS.logo },
      search: { ...DEFAULT_ELEMENT_SHADOWS.search },
      shortcuts: { ...DEFAULT_ELEMENT_SHADOWS.shortcuts },
      gmail: { ...DEFAULT_ELEMENT_SHADOWS.gmail },
      images: { ...DEFAULT_ELEMENT_SHADOWS.images },
      apps: { ...DEFAULT_ELEMENT_SHADOWS.apps },
      profile: { ...DEFAULT_ELEMENT_SHADOWS.profile },
    },
    profileName: '',
    profileEmail: '',
    profileTextColor: '', // '' = default (#ffffff / muted white)
    profileAvatarColor: '#384a6c',
    hasProfileAvatar: false,
    accounts: [], // [{ id, name, email, authIndex, color, hasAvatar }]
    activeAccountId: '',
    popoverStyle: 'solid', // 'glass' | 'solid' | 'clear'
    popoverColor: '#28292c',
    popoverOpacity: 96, // 0..100
    popoverBlur: 18, // 0..32
    popoverTintEnabled: false, // pure blur in glass mode until tinted
    popoverRadius: 28, // 8..40
    popoverBorderVisible: true,
    appsPopoverWidth: 340, // 260..460
    appsPopoverMaxHeight: 490, // 260..640
    profilePopoverWidth: 348, // 260..460
    logoMode: 'text', // 'text' | 'image'
    logoText: 'Orbit',
    logoColor: '#ffffff',
    hasCustomBackground: false,
    backgroundType: 'none', // 'none' | 'image' | 'video'
    hasCustomLogoImage: false,
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clampNumber(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function normalizeUrl(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          return parsed.href;
        }
        return '';
      } catch {
        return '';
      }
    }
    try {
      const parsed = new URL('https://' + trimmed);
      return parsed.href;
    } catch {
      return '';
    }
  }

  function createDefaultFreePositions(shortcuts) {
    const result = {};
    const count = shortcuts.length;
    if (count === 0) return result;
    const spacingPct = Math.min(10, 68 / Math.max(count, 1));
    const startPct = 50 - ((count - 1) * spacingPct) / 2;
    shortcuts.forEach((sc, index) => {
      result[sc.id] = {
        xPct: clampNumber(Number((startPct + index * spacingPct).toFixed(2)), 5, 95),
        yPct: 62,
        scale: 1,
        visible: true,
      };
    });
    return result;
  }

  function createDefaultState() {
    const shortcuts = clone(DEFAULT_SHORTCUTS);
    const layout = clone(DEFAULT_LAYOUT);
    layout.freeShortcuts = createDefaultFreePositions(shortcuts);
    return {
      layout,
      settings: clone(DEFAULT_SETTINGS),
      shortcuts,
      boxes: [],
      mediaItems: [],
      textItems: [],
    };
  }

  function sanitizeHex(val, fallback) {
    return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
  }

  function sanitizeNum(val, min, max, fallback) {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? clampNumber(parsed, min, max) : fallback;
  }

  function getFontStack(fontId) {
    return (FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0]).stack;
  }

  function sanitizeMediaItem(raw, idx = 0) {
    const id = typeof raw?.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `media-${Date.now()}-${idx}`;
    const mediaType = raw?.mediaType === 'image' || raw?.mediaType === 'video'
      ? raw.mediaType
      : 'none';
    let cropLeft = Number(sanitizeNum(raw?.cropLeft, 0, 85, 0).toFixed(2));
    let cropRight = Number(sanitizeNum(raw?.cropRight, 0, 85, 0).toFixed(2));
    if (cropLeft + cropRight > 90) {
      cropRight = Number(Math.max(0, 90 - cropLeft).toFixed(2));
    }
    let cropTop = Number(sanitizeNum(raw?.cropTop, 0, 85, 0).toFixed(2));
    let cropBottom = Number(sanitizeNum(raw?.cropBottom, 0, 85, 0).toFixed(2));
    if (cropTop + cropBottom > 90) {
      cropBottom = Number(Math.max(0, 90 - cropTop).toFixed(2));
    }
    return {
      id,
      name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 32) : `Media ${idx + 1}`,
      xPct: sanitizeNum(raw?.xPct, 0, 100, DEFAULT_MEDIA_ITEM.xPct),
      yPct: sanitizeNum(raw?.yPct, 0, 100, DEFAULT_MEDIA_ITEM.yPct),
      scale: sanitizeNum(raw?.scale, MIN_BOX_SCALE, MAX_SCALE, DEFAULT_MEDIA_ITEM.scale),
      visible: typeof raw?.visible === 'boolean' ? raw.visible : DEFAULT_MEDIA_ITEM.visible,
      width: Math.round(sanitizeNum(raw?.width, MIN_MEDIA_WIDTH, MAX_MEDIA_WIDTH, DEFAULT_MEDIA_ITEM.width)),
      height: Math.round(sanitizeNum(raw?.height, MIN_MEDIA_HEIGHT, MAX_MEDIA_HEIGHT, DEFAULT_MEDIA_ITEM.height)),
      paddingPx: Math.round(sanitizeNum(raw?.paddingPx, 0, 60, DEFAULT_MEDIA_ITEM.paddingPx)),
      radiusPx: Math.round(sanitizeNum(raw?.radiusPx, 0, 120, DEFAULT_MEDIA_ITEM.radiusPx)),
      opacityPct: Math.round(sanitizeNum(raw?.opacityPct, 10, 100, DEFAULT_MEDIA_ITEM.opacityPct)),
      cropTop,
      cropRight,
      cropBottom,
      cropLeft,
      mediaFit: raw?.mediaFit === 'cover' ? 'cover' : 'contain',
      shadowVisible: typeof raw?.shadowVisible === 'boolean' ? raw.shadowVisible : DEFAULT_MEDIA_ITEM.shadowVisible,
      layer: raw?.layer === 'back' ? 'back' : 'front',
      linkUrl: normalizeUrl(raw?.linkUrl),
      hasMedia: Boolean(raw?.hasMedia),
      mediaType,
    };
  }

  function createMediaItem(existingCount = 0) {
    const offset = (existingCount % 5) * 3;
    return sanitizeMediaItem(
      {
        ...DEFAULT_MEDIA_ITEM,
        id: makeId('media'),
        name: `Media ${existingCount + 1}`,
        xPct: clampNumber(50 + offset, 15, 85),
        yPct: clampNumber(50 + offset, 15, 85),
      },
      existingCount
    );
  }

  function sanitizeTextItem(raw, idx = 0) {
    const id = typeof raw?.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `text-${Date.now()}-${idx}`;
    const validWeights = ['400', '500', '600', '700', '900'];
    const validAligns = ['left', 'center', 'right'];
    const validFont = FONT_OPTIONS.some((f) => f.id === raw?.fontId) ? raw.fontId : DEFAULT_TEXT_ITEM.fontId;
    return {
      id,
      name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 32) : `Text ${idx + 1}`,
      xPct: sanitizeNum(raw?.xPct, 0, 100, DEFAULT_TEXT_ITEM.xPct),
      yPct: sanitizeNum(raw?.yPct, 0, 100, DEFAULT_TEXT_ITEM.yPct),
      scale: sanitizeNum(raw?.scale, MIN_SCALE, MAX_SCALE, DEFAULT_TEXT_ITEM.scale),
      visible: typeof raw?.visible === 'boolean' ? raw.visible : DEFAULT_TEXT_ITEM.visible,
      text: typeof raw?.text === 'string' ? raw.text.slice(0, 300) : DEFAULT_TEXT_ITEM.text,
      fontId: validFont,
      fontSize: Math.round(sanitizeNum(raw?.fontSize, 12, 160, DEFAULT_TEXT_ITEM.fontSize)),
      fontWeight: validWeights.includes(String(raw?.fontWeight)) ? String(raw.fontWeight) : DEFAULT_TEXT_ITEM.fontWeight,
      italic: Boolean(raw?.italic),
      uppercase: Boolean(raw?.uppercase),
      textAlign: validAligns.includes(raw?.textAlign) ? raw.textAlign : DEFAULT_TEXT_ITEM.textAlign,
      letterSpacing: Number(sanitizeNum(raw?.letterSpacing, -2, 16, DEFAULT_TEXT_ITEM.letterSpacing).toFixed(1)),
      lineHeight: Number(sanitizeNum(raw?.lineHeight, 0.9, 2.2, DEFAULT_TEXT_ITEM.lineHeight).toFixed(2)),
      color: sanitizeHex(raw?.color, DEFAULT_TEXT_ITEM.color),
      opacityPct: Math.round(sanitizeNum(raw?.opacityPct, 10, 100, DEFAULT_TEXT_ITEM.opacityPct)),
      shadowVisible: typeof raw?.shadowVisible === 'boolean' ? raw.shadowVisible : DEFAULT_TEXT_ITEM.shadowVisible,
      shadowColor: sanitizeHex(raw?.shadowColor, DEFAULT_TEXT_ITEM.shadowColor),
      shadowBlur: Math.round(sanitizeNum(raw?.shadowBlur, 0, 32, DEFAULT_TEXT_ITEM.shadowBlur)),
      shadowX: Math.round(sanitizeNum(raw?.shadowX, -20, 20, DEFAULT_TEXT_ITEM.shadowX)),
      shadowY: Math.round(sanitizeNum(raw?.shadowY, -20, 20, DEFAULT_TEXT_ITEM.shadowY)),
      layer: raw?.layer === 'back' ? 'back' : 'front',
      linkUrl: normalizeUrl(raw?.linkUrl),
    };
  }

  function createTextItem(existingCount = 0) {
    const offset = (existingCount % 5) * 4;
    return sanitizeTextItem(
      {
        ...DEFAULT_TEXT_ITEM,
        id: makeId('text'),
        name: `Text ${existingCount + 1}`,
        xPct: 50,
        yPct: clampNumber(76 + offset, 12, 90),
      },
      existingCount
    );
  }

  function sanitizeBox(raw, idx = 0) {
    const id = typeof raw?.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `box-${Date.now()}-${idx}`;
    const styleMode = raw?.styleMode === 'solid' || raw?.styleMode === 'transparent'
      ? raw.styleMode
      : 'glass';
    const mediaType = raw?.mediaType === 'image' || raw?.mediaType === 'video'
      ? raw.mediaType
      : 'none';
    const hexColor = (val, fallback) =>
      typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
    const num = (val, min, max, fallback) => {
      const parsed = Number(val);
      return Number.isFinite(parsed) ? clampNumber(parsed, min, max) : fallback;
    };

    const mediaLayout = raw?.mediaLayout === 'row' || raw?.mediaLayout === 'column'
      ? raw.mediaLayout
      : 'grid';
    const mediaEntries = Array.isArray(raw?.mediaEntries)
      ? raw.mediaEntries
          .filter((entry) => entry && typeof entry === 'object' && typeof entry.id === 'string' && entry.id.trim())
          .map((entry, eIdx) => ({
            id: entry.id.trim(),
            type: entry.type === 'video' ? 'video' : 'image',
            name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim().slice(0, 48) : `Media ${eIdx + 1}`,
            linkUrl: normalizeUrl(entry.linkUrl),
          }))
      : [];
    const glassTintEnabled = typeof raw?.glassTintEnabled === 'boolean'
      ? raw.glassTintEnabled
      : Boolean(raw?.styleMode === 'glass' && Number(raw?.fillOpacity) > 0 && raw?.fillColor && raw.fillColor !== '#16243b');

    const validShape = SHAPE_OPTIONS.some((s) => s.id === raw?.shape) ? raw.shape : DEFAULT_BOX.shape;

    return {
      id,
      shape: validShape,
      name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 32) : `Shape ${idx + 1}`,
      xPct: num(raw?.xPct, 0, 100, DEFAULT_BOX.xPct),
      yPct: num(raw?.yPct, 0, 100, DEFAULT_BOX.yPct),
      scale: num(raw?.scale, MIN_BOX_SCALE, MAX_SCALE, DEFAULT_BOX.scale),
      visible: typeof raw?.visible === 'boolean' ? raw.visible : DEFAULT_BOX.visible,
      width: Math.round(num(raw?.width, MIN_BOX_WIDTH, MAX_BOX_WIDTH, DEFAULT_BOX.width)),
      height: Math.round(num(raw?.height, MIN_BOX_HEIGHT, MAX_BOX_HEIGHT, DEFAULT_BOX.height)),
      paddingPx: Math.round(num(raw?.paddingPx, 0, 80, DEFAULT_BOX.paddingPx)),
      mediaRadiusPx: Math.round(num(raw?.mediaRadiusPx, 0, 64, DEFAULT_BOX.mediaRadiusPx)),
      mediaLayout,
      mediaGapPx: Math.round(num(raw?.mediaGapPx, 0, 40, DEFAULT_BOX.mediaGapPx)),
      styleMode,
      glassTintEnabled,
      fillColor: hexColor(raw?.fillColor, DEFAULT_BOX.fillColor),
      fillOpacity: Math.round(num(raw?.fillOpacity, 0, 100, DEFAULT_BOX.fillOpacity)),
      blurPx: Math.round(num(raw?.blurPx, 0, 32, DEFAULT_BOX.blurPx)),
      radiusPx: Math.round(num(raw?.radiusPx, 0, 64, DEFAULT_BOX.radiusPx)),
      borderVisible: typeof raw?.borderVisible === 'boolean' ? raw.borderVisible : DEFAULT_BOX.borderVisible,
      borderColor: hexColor(raw?.borderColor, DEFAULT_BOX.borderColor),
      borderOpacity: Math.round(num(raw?.borderOpacity, 0, 100, DEFAULT_BOX.borderOpacity)),
      shadowVisible: typeof raw?.shadowVisible === 'boolean' ? raw.shadowVisible : DEFAULT_BOX.shadowVisible,
      layer: raw?.layer === 'front' ? 'front' : 'back',
      mediaFit: raw?.mediaFit === 'cover' ? 'cover' : 'contain',
      mediaSizePct: Math.round(num(raw?.mediaSizePct, 20, 100, DEFAULT_BOX.mediaSizePct)),
      hasMedia: Boolean(raw?.hasMedia) || mediaEntries.length > 0,
      mediaType: mediaEntries.length > 0 ? mediaEntries[0].type : mediaType,
      mediaEntries,
    };
  }

  function createBox(existingCount = 0) {
    const offset = (existingCount % 5) * 3;
    return sanitizeBox(
      {
        ...DEFAULT_BOX,
        id: makeId('box'),
        name: `Shape ${existingCount + 1}`,
        xPct: clampNumber(50 + offset, 15, 85),
        yPct: clampNumber(50 + offset, 15, 85),
      },
      existingCount
    );
  }

  function sanitizeElementState(raw, fallback) {
    const xPct = Number(raw?.xPct);
    const yPct = Number(raw?.yPct);
    const scale = Number(raw?.scale);
    return {
      xPct: Number.isFinite(xPct) ? clampNumber(xPct, 0, 100) : fallback.xPct,
      yPct: Number.isFinite(yPct) ? clampNumber(yPct, 0, 100) : fallback.yPct,
      scale: Number.isFinite(scale) ? clampNumber(scale, MIN_SCALE, MAX_SCALE) : fallback.scale,
      visible: typeof raw?.visible === 'boolean' ? raw.visible : fallback.visible,
    };
  }

  function sanitizeShadow(raw, fallback) {
    return {
      enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : fallback.enabled,
      color: sanitizeHex(raw?.color, fallback.color),
      opacity: Math.round(sanitizeNum(raw?.opacity, 0, 100, fallback.opacity)),
      blur: Math.round(sanitizeNum(raw?.blur, 0, 48, fallback.blur)),
      x: Math.round(sanitizeNum(raw?.x, -24, 24, fallback.x)),
      y: Math.round(sanitizeNum(raw?.y, -24, 24, fallback.y)),
    };
  }

  function normalizeState(raw) {
    const defaults = createDefaultState();
    if (!raw || typeof raw !== 'object') {
      return defaults;
    }

    const shortcuts = Array.isArray(raw.shortcuts)
      ? raw.shortcuts
          .filter((item) => item && typeof item === 'object')
          .map((item, idx) => {
            const url = normalizeUrl(item.url);
            if (!url) return null;
            const name = String(item.name || '').trim() || url;
            const id = typeof item.id === 'string' && item.id.trim()
              ? item.id.trim()
              : `sc-${Date.now()}-${idx}`;
            return { id, name, url };
          })
          .filter(Boolean)
      : defaults.shortcuts;

    const elements = {};
    ELEMENT_META.forEach(({ id }) => {
      elements[id] = sanitizeElementState(raw.layout?.elements?.[id], DEFAULT_LAYOUT.elements[id]);
    });

    const freeDefaults = createDefaultFreePositions(shortcuts);
    const rawFree = raw.layout?.freeShortcuts && typeof raw.layout.freeShortcuts === 'object'
      ? raw.layout.freeShortcuts
      : {};
    const freeShortcuts = {};
    shortcuts.forEach((sc) => {
      freeShortcuts[sc.id] = sanitizeElementState(
        rawFree[sc.id],
        freeDefaults[sc.id] || { xPct: 50, yPct: 60, scale: 1, visible: true }
      );
    });

    const freeTopBar = {};
    const rawFreeTop = raw.layout?.freeTopBar && typeof raw.layout.freeTopBar === 'object'
      ? raw.layout.freeTopBar
      : {};
    TOP_BAR_ITEMS.forEach(({ id }) => {
      freeTopBar[id] = sanitizeElementState(
        rawFreeTop[id],
        DEFAULT_LAYOUT.freeTopBar[id]
      );
    });

    const rawSettings = raw.settings || {};
    const legacyName = typeof rawSettings.profileName === 'string' ? rawSettings.profileName.slice(0, 48) : '';
    const legacyEmail = typeof rawSettings.profileEmail === 'string' ? rawSettings.profileEmail.slice(0, 80) : '';
    const legacyHasAvatar = Boolean(rawSettings.hasProfileAvatar);

    let accounts = Array.isArray(rawSettings.accounts)
      ? rawSettings.accounts
          .filter((acc) => acc && typeof acc === 'object')
          .map((acc, idx) => sanitizeAccount(acc, idx))
      : [];

    // Seamless migration if user previously set a single profile name/email/avatar
    if (accounts.length === 0 && (legacyName.trim() || legacyEmail.trim() || legacyHasAvatar)) {
      accounts = [
        sanitizeAccount(
          {
            id: 'acc-primary',
            name: legacyName.trim() || legacyEmail.split('@')[0] || 'Google Account',
            email: legacyEmail.trim(),
            authIndex: 0,
            color: ACCOUNT_COLORS[0],
            hasAvatar: legacyHasAvatar,
          },
          0
        ),
      ];
    }

    let activeAccountId = typeof rawSettings.activeAccountId === 'string' ? rawSettings.activeAccountId.trim() : '';
    if (accounts.length > 0 && !accounts.some((a) => a.id === activeAccountId)) {
      activeAccountId = accounts[0].id;
    } else if (accounts.length === 0) {
      activeAccountId = '';
    }

    const activeAcc = accounts.find((a) => a.id === activeAccountId) || null;
    const settings = {
      shortcutMode: rawSettings.shortcutMode === 'free' ? 'free' : 'group',
      topBarMode: rawSettings.topBarMode === 'free' ? 'free' : 'group',
      topBarGap: Math.round(sanitizeNum(rawSettings.topBarGap, 4, 48, DEFAULT_SETTINGS.topBarGap)),
      showGmail: typeof rawSettings.showGmail === 'boolean' ? rawSettings.showGmail : DEFAULT_SETTINGS.showGmail,
      showImages: typeof rawSettings.showImages === 'boolean' ? rawSettings.showImages : DEFAULT_SETTINGS.showImages,
      showApps: typeof rawSettings.showApps === 'boolean' ? rawSettings.showApps : DEFAULT_SETTINGS.showApps,
      showProfile: typeof rawSettings.showProfile === 'boolean' ? rawSettings.showProfile : DEFAULT_SETTINGS.showProfile,
      elementShadows: {
        logo: sanitizeShadow(rawSettings.elementShadows?.logo, DEFAULT_ELEMENT_SHADOWS.logo),
        search: sanitizeShadow(rawSettings.elementShadows?.search, DEFAULT_ELEMENT_SHADOWS.search),
        shortcuts: sanitizeShadow(rawSettings.elementShadows?.shortcuts, DEFAULT_ELEMENT_SHADOWS.shortcuts),
        gmail: sanitizeShadow(rawSettings.elementShadows?.gmail, DEFAULT_ELEMENT_SHADOWS.gmail),
        images: sanitizeShadow(rawSettings.elementShadows?.images, DEFAULT_ELEMENT_SHADOWS.images),
        apps: sanitizeShadow(rawSettings.elementShadows?.apps, DEFAULT_ELEMENT_SHADOWS.apps),
        profile: sanitizeShadow(rawSettings.elementShadows?.profile, DEFAULT_ELEMENT_SHADOWS.profile),
      },
      profileName: legacyName,
      profileEmail: legacyEmail,
      profileTextColor: typeof rawSettings.profileTextColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawSettings.profileTextColor)
        ? rawSettings.profileTextColor
        : '',
      profileAvatarColor: sanitizeHex(rawSettings.profileAvatarColor, DEFAULT_SETTINGS.profileAvatarColor),
      hasProfileAvatar: legacyHasAvatar,
      accounts,
      activeAccountId,
      popoverStyle: rawSettings.popoverStyle === 'glass' || rawSettings.popoverStyle === 'clear'
        ? rawSettings.popoverStyle
        : 'solid',
      popoverColor: sanitizeHex(rawSettings.popoverColor, DEFAULT_SETTINGS.popoverColor),
      popoverOpacity: Math.round(sanitizeNum(rawSettings.popoverOpacity, 0, 100, DEFAULT_SETTINGS.popoverOpacity)),
      popoverBlur: Math.round(sanitizeNum(rawSettings.popoverBlur, 0, 32, DEFAULT_SETTINGS.popoverBlur)),
      popoverTintEnabled: Boolean(rawSettings.popoverTintEnabled),
      popoverRadius: Math.round(sanitizeNum(rawSettings.popoverRadius, 8, 40, DEFAULT_SETTINGS.popoverRadius)),
      popoverBorderVisible: typeof rawSettings.popoverBorderVisible === 'boolean'
        ? rawSettings.popoverBorderVisible
        : DEFAULT_SETTINGS.popoverBorderVisible,
      appsPopoverWidth: Math.round(sanitizeNum(rawSettings.appsPopoverWidth, 260, 460, DEFAULT_SETTINGS.appsPopoverWidth)),
      appsPopoverMaxHeight: Math.round(sanitizeNum(rawSettings.appsPopoverMaxHeight, 260, 640, DEFAULT_SETTINGS.appsPopoverMaxHeight)),
      profilePopoverWidth: Math.round(sanitizeNum(rawSettings.profilePopoverWidth, 260, 460, DEFAULT_SETTINGS.profilePopoverWidth)),
      logoMode: rawSettings.logoMode === 'image' ? 'image' : 'text',
      logoText: typeof rawSettings.logoText === 'string' ? rawSettings.logoText.slice(0, 40) : DEFAULT_SETTINGS.logoText,
      logoColor: typeof rawSettings.logoColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawSettings.logoColor)
        ? rawSettings.logoColor
        : DEFAULT_SETTINGS.logoColor,
      hasCustomBackground: Boolean(rawSettings.hasCustomBackground),
      backgroundType: rawSettings.backgroundType === 'video' || rawSettings.backgroundType === 'image'
        ? rawSettings.backgroundType
        : 'none',
      hasCustomLogoImage: Boolean(rawSettings.hasCustomLogoImage),
    };

    const boxes = Array.isArray(raw.boxes)
      ? raw.boxes.filter((item) => item && typeof item === 'object').map((item, idx) => sanitizeBox(item, idx))
      : [];

    const mediaItems = Array.isArray(raw.mediaItems)
      ? raw.mediaItems.filter((item) => item && typeof item === 'object').map((item, idx) => sanitizeMediaItem(item, idx))
      : [];

    const textItems = Array.isArray(raw.textItems)
      ? raw.textItems.filter((item) => item && typeof item === 'object').map((item, idx) => sanitizeTextItem(item, idx))
      : [];

    return {
      layout: { elements, freeShortcuts, freeTopBar },
      settings,
      shortcuts,
      boxes,
      mediaItems,
      textItems,
    };
  }

  function sanitizeAccount(raw, idx = 0) {
    const id = typeof raw?.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `acc-${Date.now()}-${idx}`;
    const email = typeof raw?.email === 'string' ? raw.email.trim().slice(0, 80) : '';
    const name = typeof raw?.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 48)
      : (email ? email.split('@')[0] : `Account ${idx + 1}`);
    const authIndex = Math.round(sanitizeNum(raw?.authIndex, 0, 20, idx));
    const color = sanitizeHex(raw?.color, ACCOUNT_COLORS[idx % ACCOUNT_COLORS.length]);
    return {
      id,
      name,
      email,
      authIndex,
      color,
      hasAvatar: Boolean(raw?.hasAvatar),
    };
  }

  function getActiveAccount(settings) {
    if (!settings || !Array.isArray(settings.accounts) || settings.accounts.length === 0) {
      return null;
    }
    return settings.accounts.find((a) => a.id === settings.activeAccountId) || settings.accounts[0];
  }

  function makeId(prefix = 'id') {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  window.NT = window.NT || {};
  window.NT.config = {
    STORAGE_KEY,
    SNAP_THRESHOLD_PX,
    VIEWPORT_MARGIN_PX,
    NUDGE_STEP_PX,
    NUDGE_SHIFT_STEP_PX,
    MIN_SCALE,
    MIN_BOX_SCALE,
    MAX_SCALE,
    MIN_BOX_WIDTH,
    MAX_BOX_WIDTH,
    MIN_BOX_HEIGHT,
    MAX_BOX_HEIGHT,
    MIN_MEDIA_WIDTH,
    MAX_MEDIA_WIDTH,
    MIN_MEDIA_HEIGHT,
    MAX_MEDIA_HEIGHT,
    MAX_BOX_VIDEO_SECONDS,
    SHAPE_OPTIONS,
    FONT_OPTIONS,
    DEFAULT_BOX,
    DEFAULT_MEDIA_ITEM,
    DEFAULT_TEXT_ITEM,
    ELEMENT_META,
    TOP_BAR_ITEMS,
    ACCOUNT_COLORS,
    DEFAULT_ELEMENT_SHADOWS,
    DEFAULT_LAYOUT,
    DEFAULT_SETTINGS,
    DEFAULT_SHORTCUTS,
    clone,
    clampNumber,
    normalizeUrl,
    getFontStack,
    getActiveAccount,
    sanitizeAccount,
    createDefaultFreePositions,
    createDefaultState,
    createBox,
    sanitizeBox,
    createMediaItem,
    sanitizeMediaItem,
    createTextItem,
    sanitizeTextItem,
    normalizeState,
    makeId,
  };
})();
