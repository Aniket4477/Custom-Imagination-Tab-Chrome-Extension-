/* Top chrome strip preview + zero-dependency Chrome Theme (.zip) exporter */
(() => {
  'use strict';

  const { clampNumber } = window.NT.config;

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function hexToRgb(hex) {
    const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#0e1d36';
    return [
      parseInt(clean.slice(1, 3), 16),
      parseInt(clean.slice(3, 5), 16),
      parseInt(clean.slice(5, 7), 16),
    ];
  }

  function hexToRgba(hex, opacityPct) {
    const [r, g, b] = hexToRgb(hex);
    const a = clampNumber(Number(opacityPct) / 100, 0, 1);
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  function getStripBackground(settings) {
    if (settings.topStripStyle === 'clear') return 'transparent';
    if (settings.topStripStyle === 'glass') {
      if (!settings.topStripTintEnabled || Number(settings.topStripOpacity) <= 0) {
        return 'transparent';
      }
      return hexToRgba(settings.topStripColor, settings.topStripOpacity);
    }
    return hexToRgba(settings.topStripColor, settings.topStripOpacity);
  }

  function applyTopStrip(settings) {
    const strip = document.getElementById('top-chrome-strip');
    const metaTheme = document.getElementById('meta-theme-color');

    if (metaTheme) {
      if (settings.topStripEnabled && settings.topStripStyle === 'solid') {
        metaTheme.content = settings.topStripColor;
      } else {
        metaTheme.content = '#0b1628';
      }
    }

    if (!strip) return;
    strip.classList.toggle('hidden', !settings.topStripEnabled);
    strip.classList.remove('style-glass', 'style-solid', 'style-clear');
    strip.classList.add(`style-${settings.topStripStyle || 'glass'}`);
    strip.classList.toggle('has-fade', Boolean(settings.topStripFade));
    strip.classList.toggle('has-border', Boolean(settings.topStripBorderVisible));

    strip.style.setProperty('--strip-height', `${settings.topStripHeight || 56}px`);
    strip.style.setProperty('--strip-blur', `${settings.topStripBlur ?? 16}px`);
    strip.style.setProperty('--strip-bg', getStripBackground(settings));
    strip.style.setProperty(
      '--strip-border-color',
      hexToRgba(settings.topStripBorderColor || '#ffffff', settings.topStripBorderOpacity ?? 28)
    );
  }

  /* Pure-JS STORE ZIP archive writer (no external dependencies) */
  function createZipBlob(files) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach(({ name, data }) => {
      const nameBytes = encoder.encode(name);
      const fileBytes = data instanceof Uint8Array ? data : encoder.encode(String(data));
      const crc = crc32(fileBytes);
      const size = fileBytes.length;

      // Local file header (30 bytes + name)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 flag
      lv.setUint16(8, 0, true); // method = STORE
      lv.setUint16(10, 0, true); // mod time
      lv.setUint16(12, 0x5421, true); // mod date
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, fileBytes);

      // Central directory entry (46 bytes + name)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + fileBytes.length;
    });

    const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
  }

  function drawCover(ctx, source, srcW, srcH, dstW, dstH) {
    const scale = Math.max(dstW / srcW, dstH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const dx = (dstW - drawW) / 2;
    const dy = (dstH - drawH) / 2;
    ctx.drawImage(source, dx, dy, drawW, drawH);
  }

  function drawDefaultGradient(ctx, w, h) {
    const base = ctx.createLinearGradient(0, 0, w * 0.65, h);
    base.addColorStop(0, '#0b1628');
    base.addColorStop(0.42, '#102542');
    base.addColorStop(0.72, '#0e334a');
    base.addColorStop(1, '#0b1a2e');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    const g1 = ctx.createRadialGradient(w * 0.2, h * 0.18, 0, w * 0.2, h * 0.18, w * 0.55);
    g1.addColorStop(0, 'rgba(56, 130, 198, 0.45)');
    g1.addColorStop(1, 'rgba(56, 130, 198, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.82, h * 0.24, 0, w * 0.82, h * 0.24, w * 0.48);
    g2.addColorStop(0, 'rgba(28, 152, 168, 0.36)');
    g2.addColorStop(1, 'rgba(28, 152, 168, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  }

  function sampleAverageRgb(ctx, w, h) {
    const data = ctx.getImageData(0, 0, w, h).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    const step = Math.max(4, Math.floor((data.length / 4) / 800) * 4);
    for (let i = 0; i < data.length; i += step) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count += 1;
    }
    if (!count) return [14, 29, 54];
    return [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
  }

  function getLuminance([r, g, b]) {
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  function canvasToPngBytes(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          reject(new Error('Could not encode PNG strip.'));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      }, 'image/png');
    });
  }

  function makeStripCanvas(sourceCanvas, startY, stripW, stripH, opts) {
    const out = document.createElement('canvas');
    out.width = stripW;
    out.height = stripH;
    const ctx = out.getContext('2d');

    if (opts.style === 'solid') {
      const baseAlpha = clampNumber(Number(opts.opacity) / 100, 0, 1);
      if (baseAlpha < 1) {
        ctx.drawImage(sourceCanvas, 0, startY, stripW, stripH, 0, 0, stripW, stripH);
      }
      ctx.fillStyle = hexToRgba(opts.color, opts.opacity);
      ctx.fillRect(0, 0, stripW, stripH);
    } else if (opts.style === 'glass') {
      const blur = clampNumber(Number(opts.blur) || 0, 0, 32);
      if (blur > 0) {
        // Mirror/clamp edge pixels into an offscreen padded canvas so blur never darkens edges
        const pad = Math.ceil(blur * 2);
        const padded = document.createElement('canvas');
        padded.width = stripW + pad * 2;
        padded.height = stripH + pad * 2;
        const pctx = padded.getContext('2d');

        // Fill with clamped strip region
        pctx.drawImage(sourceCanvas, 0, startY, stripW, stripH, pad, pad, stripW, stripH);
        // Stretch 1px border strips outward
        pctx.drawImage(sourceCanvas, 0, startY, stripW, 1, pad, 0, stripW, pad);
        pctx.drawImage(sourceCanvas, 0, startY + stripH - 1, stripW, 1, pad, pad + stripH, stripW, pad);
        pctx.drawImage(sourceCanvas, 0, startY, 1, stripH, 0, pad, pad, stripH);
        pctx.drawImage(sourceCanvas, stripW - 1, startY, 1, stripH, pad + stripW, pad, pad, stripH);

        ctx.save();
        ctx.filter = `blur(${blur}px)`;
        ctx.drawImage(padded, -pad, -pad);
        ctx.restore();
      } else {
        ctx.drawImage(sourceCanvas, 0, startY, stripW, stripH, 0, 0, stripW, stripH);
      }

      if (opts.tintEnabled && Number(opts.opacity) > 0) {
        ctx.fillStyle = hexToRgba(opts.color, opts.opacity);
        ctx.fillRect(0, 0, stripW, stripH);
      }
    } else {
      // Clear: raw wallpaper slice with zero overlay or blur
      ctx.drawImage(sourceCanvas, 0, startY, stripW, stripH, 0, 0, stripW, stripH);
    }

    const avgRgb = sampleAverageRgb(ctx, stripW, stripH);
    return { canvas: out, avgRgb };
  }

  function resolveLayerOptions(settings, isToolbar) {
    if (isToolbar && !settings.toolbarMatchStrip) {
      return {
        style: settings.toolbarStyle || 'glass',
        color: settings.toolbarColor || '#ffffff',
        opacity: settings.toolbarOpacity ?? 0,
        blur: settings.toolbarBlur ?? 16,
        tintEnabled: Boolean(settings.toolbarTintEnabled),
      };
    }
    return {
      style: settings.topStripStyle || 'glass',
      color: settings.topStripColor || '#0e1d36',
      opacity: settings.topStripOpacity ?? 0,
      blur: settings.topStripBlur ?? 16,
      tintEnabled: Boolean(settings.topStripTintEnabled),
    };
  }

  function blendRgbOver(baseRgb, topHex, alphaPct) {
    const [tr, tg, tb] = hexToRgb(topHex);
    const a = clampNumber(Number(alphaPct) / 100, 0, 1);
    return [
      Math.round(baseRgb[0] * (1 - a) + tr * a),
      Math.round(baseRgb[1] * (1 - a) + tg * a),
      Math.round(baseRgb[2] * (1 - a) + tb * a),
    ];
  }

  async function buildThemeManifestAndImages(settings) {
    const W = 1920;
    const H = 1080;
    const TAB_STRIP_OFFSET_Y = 42; // typical Chrome desktop tab strip height
    const FRAME_H = 120;
    const TOOLBAR_H = 120;

    const full = document.createElement('canvas');
    full.width = W;
    full.height = H;
    const fctx = full.getContext('2d');

    const imgEl = document.getElementById('bg-image');
    const videoEl = document.getElementById('bg-video');
    let sourceLabel = 'default wallpaper';

    if (videoEl && !videoEl.classList.contains('hidden') && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      drawCover(fctx, videoEl, videoEl.videoWidth, videoEl.videoHeight, W, H);
      sourceLabel = 'video frame';
    } else if (imgEl && !imgEl.classList.contains('hidden') && imgEl.complete && imgEl.naturalWidth > 0) {
      drawCover(fctx, imgEl, imgEl.naturalWidth, imgEl.naturalHeight, W, H);
      sourceLabel = 'wallpaper image';
    } else {
      drawDefaultGradient(fctx, W, H);
    }

    const frameOpts = resolveLayerOptions(settings, false);
    const toolbarOpts = resolveLayerOptions(settings, true);

    // No dark radial scrim here — keep glass/clear strips bright and true to the wallpaper
    const frame = makeStripCanvas(full, 0, W, FRAME_H, frameOpts);
    const toolbar = makeStripCanvas(full, Math.min(TAB_STRIP_OFFSET_Y, H - TOOLBAR_H), W, TOOLBAR_H, toolbarOpts);

    // Draw optional bottom hairline border right into toolbar image if requested
    const showBorder = Boolean(settings.topStripBorderVisible);
    const separatorRgb = showBorder
      ? blendRgbOver(toolbar.avgRgb, settings.topStripBorderColor || '#ffffff', settings.topStripBorderOpacity ?? 28)
      : toolbar.avgRgb;

    const isLightFrame = getLuminance(frame.avgRgb) > 0.58;
    const isLightToolbar = getLuminance(toolbar.avgRgb) > 0.58;

    const tabText = isLightFrame ? [28, 30, 34] : [255, 255, 255];
    const tabBgText = isLightFrame ? [72, 76, 84] : [215, 222, 232];
    const toolbarText = isLightToolbar ? [28, 30, 34] : [245, 248, 252];
    const inactiveFrame = frame.avgRgb.map((c) => Math.max(0, Math.round(c * 0.92)));
    const omniboxBg = toolbarOpts.style === 'clear' || (toolbarOpts.style === 'glass' && !toolbarOpts.tintEnabled)
      ? toolbar.avgRgb.map((c) => Math.min(255, Math.max(0, Math.round(c + (isLightToolbar ? 14 : 18)))))
      : (isLightToolbar ? [255, 255, 255] : [22, 28, 38]);

    const manifest = {
      manifest_version: 3,
      name: `Custom New Tab Theme (${frameOpts.style}/${toolbarOpts.style})`,
      version: '1.1.0',
      description: 'Matching Chrome tab strip & toolbar theme generated by Custom New Tab.',
      theme: {
        images: {
          theme_frame: 'images/theme_frame.png',
          theme_toolbar: 'images/theme_toolbar.png',
        },
        colors: {
          frame: frame.avgRgb,
          frame_inactive: inactiveFrame,
          toolbar: toolbar.avgRgb,
          toolbar_text: toolbarText,
          tab_text: tabText,
          tab_background_text: tabBgText,
          bookmark_text: toolbarText,
          toolbar_button_icon: toolbarText,
          toolbar_top_separator: separatorRgb,
          toolbar_content_area_separator: separatorRgb,
          toolbar_vertical_separator: showBorder ? separatorRgb : toolbar.avgRgb,
          ntp_background: frame.avgRgb,
          ntp_text: tabText,
          omnibox_background: omniboxBg,
          omnibox_text: isLightToolbar ? [28, 30, 34] : [245, 248, 252],
        },
        properties: {
          ntp_background_alignment: 'top',
          ntp_background_repeat: 'no-repeat',
        },
        tints: {
          buttons: isLightToolbar ? [-1, 0, 0.15] : [-1, 0, 0.94],
        },
      },
    };

    const readme = [
      'Custom New Tab — Matching Chrome Theme',
      '======================================',
      '',
      'How to turn ON:',
      '1. Unzip this folder somewhere permanent.',
      '2. Open chrome://extensions and enable Developer mode.',
      '3. Click "Load unpacked" and select the unzipped folder.',
      '',
      'How to turn OFF / reset:',
      'Open a New Tab -> Customise Chrome -> Reset to default chrome theme',
      '(or disable/remove the theme in chrome://extensions).',
      '',
    ].join('\n');

    const framePng = await canvasToPngBytes(frame.canvas);
    const toolbarPng = await canvasToPngBytes(toolbar.canvas);

    return {
      manifest,
      readme,
      framePng,
      toolbarPng,
      sourceLabel,
      frameRgb: frame.avgRgb,
      toolbarRgb: toolbar.avgRgb,
    };
  }

  async function exportThemeZip(settings) {
    const built = await buildThemeManifestAndImages(settings);
    const zipBlob = createZipBlob([
      { name: 'manifest.json', data: JSON.stringify(built.manifest, null, 2) },
      { name: 'README.txt', data: built.readme },
      { name: 'images/theme_frame.png', data: built.framePng },
      { name: 'images/theme_toolbar.png', data: built.toolbarPng },
    ]);

    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'custom-new-tab-theme.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    return {
      filename: 'custom-new-tab-theme.zip',
      sizeBytes: zipBlob.size,
      sourceLabel: built.sourceLabel,
      frameRgb: built.frameRgb,
      toolbarRgb: built.toolbarRgb,
    };
  }

  window.NT = window.NT || {};
  window.NT.themeExport = {
    applyTopStrip,
    buildThemeManifestAndImages,
    exportThemeZip,
    createZipBlob,
  };
})();
