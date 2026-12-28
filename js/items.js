/* Standalone direct media items (image/GIF/<=30s video without a box) and editable text items */
(() => {
  'use strict';

  const {
    MIN_BOX_SCALE,
    MAX_SCALE,
    DEFAULT_MEDIA_ITEM,
    DEFAULT_TEXT_ITEM,
    FONT_OPTIONS,
    getFontStack,
    normalizeUrl,
  } = window.NT.config;
  const { media } = window.NT;

  function createSliderRow(labelText, min, max, step, value, suffix, onInput) {
    const row = document.createElement('div');
    row.className = 'element-slider-row';

    const label = document.createElement('span');
    label.className = 'box-slider-label';
    label.textContent = labelText;

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'element-slider';
    slider.min = String(min);
    slider.max = String(max);
    slider.step = String(step);
    slider.value = String(value);
    slider.setAttribute('aria-label', labelText);

    const out = document.createElement('span');
    out.className = 'element-slider-value';
    out.textContent = `${value}${suffix}`;

    slider.addEventListener('input', () => {
      const nextVal = Number(slider.value);
      out.textContent = `${nextVal}${suffix}`;
      onInput(nextVal);
    });

    row.appendChild(label);
    row.appendChild(slider);
    row.appendChild(out);
    return { row, slider, out };
  }

  function createResizeHandle(edge) {
    const handle = document.createElement('div');
    handle.className = `box-resize-handle box-resize-${edge}`;
    handle.dataset.resizeEdge = edge;
    handle.title = edge === 'left' || edge === 'right' ? 'Drag to resize width' : 'Drag to resize height';
    return handle;
  }

  function createColorRow(value, ariaLabel, onInput) {
    const row = document.createElement('div');
    row.className = 'color-row';
    const picker = document.createElement('input');
    picker.type = 'color';
    picker.className = 'color-picker';
    picker.value = value;
    picker.setAttribute('aria-label', ariaLabel);

    const hex = document.createElement('input');
    hex.type = 'text';
    hex.className = 'panel-input';
    hex.maxLength = 7;
    hex.value = value;
    hex.setAttribute('aria-label', `${ariaLabel} hex`);

    picker.addEventListener('input', () => {
      hex.value = picker.value;
      onInput(picker.value);
    });
    hex.addEventListener('input', () => {
      const raw = hex.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
        picker.value = raw;
        onInput(raw);
      }
    });

    row.appendChild(picker);
    row.appendChild(hex);
    return row;
  }

  function createLinkControl(initialUrl, ariaLabel, onInputUrl) {
    const wrap = document.createElement('div');
    wrap.className = 'panel-field';

    const label = document.createElement('span');
    label.className = 'panel-label';
    label.textContent = 'Link (opens when clicked)';

    const row = document.createElement('div');
    row.className = 'link-input-row';

    const input = document.createElement('input');
    input.type = 'url';
    input.className = 'panel-input';
    input.placeholder = 'https://example.com';
    input.value = initialUrl || '';
    input.setAttribute('aria-label', ariaLabel);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-danger link-clear-btn';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = !initialUrl;

    const hint = document.createElement('p');
    hint.className = 'link-status-hint hidden';

    const updateHint = (raw) => {
      const trimmed = String(raw || '').trim();
      clearBtn.disabled = !trimmed;
      if (!trimmed) {
        hint.textContent = '';
        hint.classList.add('hidden');
        hint.classList.remove('is-error');
        return;
      }
      const normalized = normalizeUrl(trimmed);
      if (normalized) {
        hint.textContent = `Opens ${normalized}`;
        hint.classList.remove('hidden', 'is-error');
      } else {
        hint.textContent = 'Enter a valid http:// or https:// URL';
        hint.classList.remove('hidden');
        hint.classList.add('is-error');
      }
    };

    input.addEventListener('input', () => {
      updateHint(input.value);
      onInputUrl(input.value);
    });

    clearBtn.addEventListener('click', () => {
      input.value = '';
      updateHint('');
      onInputUrl('');
    });

    updateHint(initialUrl);

    row.appendChild(input);
    row.appendChild(clearBtn);
    wrap.appendChild(label);
    wrap.appendChild(row);
    wrap.appendChild(hint);
    return wrap;
  }

  const MEDIA_MAX_BASE_PX = 360;

  function fitMediaBaseSize(natW, natH) {
    const w = Number(natW) || 0;
    const h = Number(natH) || 0;
    if (w <= 0 || h <= 0) return { baseW: 280, baseH: 180 };
    const ratio = Math.min(1, MEDIA_MAX_BASE_PX / w, MEDIA_MAX_BASE_PX / h);
    return {
      baseW: Math.max(24, w * ratio),
      baseH: Math.max(24, h * ratio),
    };
  }

  function hasMediaCrop(item) {
    return (
      Number(item.cropTop || 0) > 0.1 ||
      Number(item.cropRight || 0) > 0.1 ||
      Number(item.cropBottom || 0) > 0.1 ||
      Number(item.cropLeft || 0) > 0.1
    );
  }

  function createMediaCropHandle(edge) {
    const handle = document.createElement('div');
    handle.className = `media-crop-handle media-crop-${edge}`;
    handle.dataset.cropEdge = edge;
    handle.title = `Drag to crop ${edge} edge`;
    return handle;
  }

  function createMediaCornerHandle(corner) {
    const handle = document.createElement('div');
    handle.className = `media-corner-handle media-corner-${corner}`;
    handle.dataset.scaleCorner = corner;
    handle.title = 'Drag corner to resize';
    return handle;
  }

  function resetMediaItemDefaults(item) {
    Object.assign(item, {
      xPct: DEFAULT_MEDIA_ITEM.xPct,
      yPct: DEFAULT_MEDIA_ITEM.yPct,
      scale: DEFAULT_MEDIA_ITEM.scale,
      visible: true,
      width: DEFAULT_MEDIA_ITEM.width,
      height: DEFAULT_MEDIA_ITEM.height,
      paddingPx: DEFAULT_MEDIA_ITEM.paddingPx,
      radiusPx: DEFAULT_MEDIA_ITEM.radiusPx,
      opacityPct: DEFAULT_MEDIA_ITEM.opacityPct,
      cropTop: 0,
      cropRight: 0,
      cropBottom: 0,
      cropLeft: 0,
      mediaFit: DEFAULT_MEDIA_ITEM.mediaFit,
      shadowVisible: DEFAULT_MEDIA_ITEM.shadowVisible,
      layer: DEFAULT_MEDIA_ITEM.layer,
      linkUrl: '',
    });
    updateMediaItemLive(item);
    syncMediaItemLink(item);
  }

  function resetTextItemDefaults(item) {
    Object.assign(item, {
      xPct: DEFAULT_TEXT_ITEM.xPct,
      yPct: DEFAULT_TEXT_ITEM.yPct,
      scale: DEFAULT_TEXT_ITEM.scale,
      visible: true,
      fontId: DEFAULT_TEXT_ITEM.fontId,
      fontSize: DEFAULT_TEXT_ITEM.fontSize,
      fontWeight: DEFAULT_TEXT_ITEM.fontWeight,
      italic: DEFAULT_TEXT_ITEM.italic,
      uppercase: DEFAULT_TEXT_ITEM.uppercase,
      textAlign: DEFAULT_TEXT_ITEM.textAlign,
      letterSpacing: DEFAULT_TEXT_ITEM.letterSpacing,
      lineHeight: DEFAULT_TEXT_ITEM.lineHeight,
      color: DEFAULT_TEXT_ITEM.color,
      opacityPct: DEFAULT_TEXT_ITEM.opacityPct,
      shadowVisible: DEFAULT_TEXT_ITEM.shadowVisible,
      shadowColor: DEFAULT_TEXT_ITEM.shadowColor,
      shadowBlur: DEFAULT_TEXT_ITEM.shadowBlur,
      shadowX: DEFAULT_TEXT_ITEM.shadowX,
      shadowY: DEFAULT_TEXT_ITEM.shadowY,
      layer: DEFAULT_TEXT_ITEM.layer,
      linkUrl: '',
    });
    updateTextItemLive(item);
  }

  function createDuplicateIconSvg() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '13');
    svg.setAttribute('height', '13');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.4');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const back = document.createElementNS(NS, 'rect');
    back.setAttribute('x', '2');
    back.setAttribute('y', '2');
    back.setAttribute('width', '8');
    back.setAttribute('height', '8');
    back.setAttribute('rx', '1.5');
    const front = document.createElementNS(NS, 'rect');
    front.setAttribute('x', '6');
    front.setAttribute('y', '6');
    front.setAttribute('width', '8');
    front.setAttribute('height', '8');
    front.setAttribute('rx', '1.5');
    front.setAttribute('fill', 'rgba(20, 23, 29, 0.85)');
    svg.appendChild(back);
    svg.appendChild(front);
    return svg;
  }

  function createCardHeader(id, item, isSelected, isExpanded, actions, onReset) {
    const top = document.createElement('div');
    top.className = 'element-card-top';

    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'element-name-btn';
    nameBtn.setAttribute('aria-expanded', String(isExpanded));

    const chevron = document.createElement('span');
    chevron.className = 'card-chevron';
    chevron.setAttribute('aria-hidden', 'true');

    const titleSpan = document.createElement('span');
    titleSpan.className = 'card-title-text';
    titleSpan.textContent = item.name;

    nameBtn.appendChild(chevron);
    nameBtn.appendChild(titleSpan);
    nameBtn.addEventListener('click', () => {
      if (!isExpanded && !item.visible) {
        item.visible = true;
        actions.onLayoutChange(item);
      }
      actions.onToggleExpand(id);
    });

    const headerActions = document.createElement('div');
    headerActions.className = 'box-card-header-actions';

    const toggleWrap = document.createElement('label');
    toggleWrap.className = 'toggle-switch';
    toggleWrap.title = `Show or hide ${item.name}`;
    const toggleInput = document.createElement('input');
    toggleInput.type = 'checkbox';
    toggleInput.checked = Boolean(item.visible);
    toggleInput.setAttribute('aria-label', `Show ${item.name}`);
    const track = document.createElement('span');
    track.className = 'toggle-track';
    toggleInput.addEventListener('change', () => {
      item.visible = toggleInput.checked;
      actions.onLayoutChange(item);
      if (item.visible) actions.onSelect(id);
      else if (isSelected) actions.onSelect(null);
    });
    toggleWrap.appendChild(toggleInput);
    toggleWrap.appendChild(track);

    if (actions.onDuplicate) {
      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'box-mini-dup';
      dupBtn.title = `Duplicate ${item.name}`;
      dupBtn.setAttribute('aria-label', `Duplicate ${item.name}`);
      dupBtn.appendChild(createDuplicateIconSvg());
      dupBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        actions.onDuplicate(item.id);
      });
      headerActions.appendChild(dupBtn);
    }

    if (onReset) {
      const resetIconBtn = document.createElement('button');
      resetIconBtn.type = 'button';
      resetIconBtn.className = 'box-mini-reset';
      resetIconBtn.title = `Reset ${item.name} to default`;
      resetIconBtn.setAttribute('aria-label', `Reset ${item.name}`);
      resetIconBtn.textContent = '↺';
      resetIconBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onReset();
      });
      headerActions.appendChild(resetIconBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'box-mini-del';
    delBtn.title = `Delete ${item.name}`;
    delBtn.setAttribute('aria-label', `Delete ${item.name}`);
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => actions.onDelete(item.id));

    headerActions.appendChild(toggleWrap);
    headerActions.appendChild(delBtn);
    top.appendChild(nameBtn);
    top.appendChild(headerActions);
    return { top, titleSpan };
  }

  /* ---------- Standalone Media Items ---------- */

  function applyMediaCropGeometry(el, item) {
    const inner = el.querySelector('.custom-media-inner');
    const mediaNode = el.querySelector('.custom-media-el');
    if (!inner || !mediaNode) return;

    const baseW = Number(el.dataset.baseW) || 0;
    const baseH = Number(el.dataset.baseH) || 0;
    if (baseW <= 0 || baseH <= 0) return;

    const cTop = Math.max(0, Number(item.cropTop || 0));
    const cRight = Math.max(0, Number(item.cropRight || 0));
    const cBottom = Math.max(0, Number(item.cropBottom || 0));
    const cLeft = Math.max(0, Number(item.cropLeft || 0));

    const visW = Math.max(8, baseW * (1 - (cLeft + cRight) / 100));
    const visH = Math.max(8, baseH * (1 - (cTop + cBottom) / 100));

    inner.style.width = `${visW}px`;
    inner.style.height = `${visH}px`;

    mediaNode.style.width = `${baseW}px`;
    mediaNode.style.height = `${baseH}px`;
    mediaNode.style.left = `${-(baseW * cLeft) / 100}px`;
    mediaNode.style.top = `${-(baseH * cTop) / 100}px`;
  }

  function applyMediaItemStyles(el, item) {
    el.classList.toggle('is-front', item.layer === 'front');
    el.classList.toggle('has-shadow', Boolean(item.shadowVisible));
    el.style.removeProperty('width');
    el.style.removeProperty('height');
    el.style.setProperty('--media-radius', `${item.radiusPx}px`);
    el.style.setProperty('--media-opacity', String((item.opacityPct / 100).toFixed(2)));
    applyMediaCropGeometry(el, item);
  }

  function createMediaElement(item) {
    const el = document.createElement('div');
    el.className = 'layout-item custom-media-item';
    el.dataset.elementId = `media:${item.id}`;
    el.dataset.mediaItemId = item.id;

    const inner = document.createElement('div');
    inner.className = 'custom-media-inner';

    const activeMedia = media.getActiveStandaloneMedia(item.id);
    if (activeMedia?.url) {
      let mediaNode;
      const syncNatural = (nw, nh) => {
        const { baseW, baseH } = fitMediaBaseSize(nw, nh);
        el.dataset.baseW = String(baseW);
        el.dataset.baseH = String(baseH);
        applyMediaCropGeometry(el, item);
        if (window.NT?.layout) {
          window.NT.layout.applySingleElement(el, item);
        }
      };

      if (activeMedia.kind === 'video') {
        const video = document.createElement('video');
        video.className = 'custom-media-el';
        video.src = activeMedia.url;
        video.muted = true;
        video.loop = true;
        video.autoplay = true;
        video.playsInline = true;
        video.addEventListener('loadedmetadata', () => {
          syncNatural(video.videoWidth, video.videoHeight);
        });
        const p = video.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        mediaNode = video;
      } else {
        const img = document.createElement('img');
        img.className = 'custom-media-el';
        img.src = activeMedia.url;
        img.alt = item.name || 'Custom media';
        img.addEventListener('load', () => {
          syncNatural(img.naturalWidth, img.naturalHeight);
        });
        mediaNode = img;
      }

      const safeUrl = normalizeUrl(item.linkUrl);
      if (safeUrl) {
        const link = document.createElement('a');
        link.className = 'custom-item-link';
        link.href = safeUrl;
        link.title = `Open ${safeUrl}`;
        link.appendChild(mediaNode);
        inner.appendChild(link);
      } else {
        inner.appendChild(mediaNode);
      }
    }

    el.appendChild(inner);
    // 4 middle-edge crop bars
    el.appendChild(createMediaCropHandle('top'));
    el.appendChild(createMediaCropHandle('right'));
    el.appendChild(createMediaCropHandle('bottom'));
    el.appendChild(createMediaCropHandle('left'));
    // 4 corner resize dots
    el.appendChild(createMediaCornerHandle('nw'));
    el.appendChild(createMediaCornerHandle('ne'));
    el.appendChild(createMediaCornerHandle('se'));
    el.appendChild(createMediaCornerHandle('sw'));

    applyMediaItemStyles(el, item);
    return el;
  }

  function renderMediaItems(state, selectedId = null) {
    const layer = document.getElementById('media-items-layer');
    if (!layer) return;

    const oldNodes = [...layer.querySelectorAll('.custom-media-item')];
    const items = Array.isArray(state.mediaItems) ? state.mediaItems : [];
    items.forEach((item) => {
      const next = createMediaElement(item);
      if (selectedId === `media:${item.id}`) {
        next.classList.add('is-selected');
      }
      layer.appendChild(next);
    });
    oldNodes.forEach((node) => node.remove());
  }

  function updateMediaItemLive(item) {
    const el = document.querySelector(`[data-element-id="media:${CSS.escape(item.id)}"]`);
    if (el) applyMediaItemStyles(el, item);
  }

  function syncMediaItemLink(item) {
    const el = document.querySelector(`[data-element-id="media:${CSS.escape(item.id)}"]`);
    if (!el) return;
    const inner = el.querySelector('.custom-media-inner');
    if (!inner) return;
    const safeUrl = normalizeUrl(item.linkUrl);
    const existingLink = inner.querySelector('.custom-item-link');
    const mediaNode = inner.querySelector('.custom-media-el');
    if (!mediaNode) return;

    if (safeUrl) {
      if (existingLink) {
        existingLink.href = safeUrl;
        existingLink.title = `Open ${safeUrl}`;
      } else {
        const link = document.createElement('a');
        link.className = 'custom-item-link';
        link.href = safeUrl;
        link.title = `Open ${safeUrl}`;
        inner.appendChild(link);
        link.appendChild(mediaNode);
      }
    } else if (existingLink) {
      inner.appendChild(mediaNode);
      existingLink.remove();
    }
  }

  function renderMediaItemsPanel(draftState, selectedId, expandedIds, actions) {
    const list = document.getElementById('panel-media-items-list');
    if (!list) return;
    list.textContent = '';

    const items = Array.isArray(draftState.mediaItems) ? draftState.mediaItems : [];
    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'file-hint';
      empty.textContent = 'Place an image, GIF, or video (≤30s) straight onto the page without a box.';
      list.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const id = `media:${item.id}`;
      const isSelected = selectedId === id;
      const isExpanded = expandedIds.has(id);
      const card = document.createElement('div');
      card.className = 'box-panel-card';
      card.dataset.cardId = id;
      if (isSelected) card.classList.add('is-selected');
      if (isExpanded) card.classList.add('is-expanded');

      const handleResetMedia = () => {
        resetMediaItemDefaults(item);
        actions.onLayoutChange(item);
        actions.onRerenderPanel();
        if (actions.onStatus) actions.onStatus('media-items-status', 'Media reset to default (file kept)');
      };

      const { top, titleSpan } = createCardHeader(id, item, isSelected, isExpanded, actions, handleResetMedia);
      card.appendChild(top);

      if (isExpanded) {
        const details = document.createElement('div');
        details.className = 'box-panel-details';

        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.className = 'panel-input';
        nameInput.maxLength = 32;
        nameInput.value = item.name;
        nameInput.placeholder = 'Media name';
        nameInput.setAttribute('aria-label', 'Media name');
        nameInput.addEventListener('input', () => {
          item.name = nameInput.value.trim() || 'Media';
          titleSpan.textContent = item.name;
          actions.onBadgeUpdate();
        });
        details.appendChild(nameInput);

        const sizeSl = createSliderRow(
          'Size',
          Math.round(MIN_BOX_SCALE * 100),
          Math.round(MAX_SCALE * 100),
          1,
          Math.round((item.scale ?? 1) * 100),
          '%',
          (pct) => {
            item.scale = Math.min(MAX_SCALE, Math.max(MIN_BOX_SCALE, pct / 100));
            actions.onLayoutChange(item);
          }
        );
        sizeSl.slider.dataset.mediaDim = 'scale';
        sizeSl.out.dataset.mediaDimOut = 'scale';
        details.appendChild(sizeSl.row);

        details.appendChild(
          createSliderRow('Corner', 0, 120, 1, item.radiusPx, 'px', (v) => {
            item.radiusPx = v;
            updateMediaItemLive(item);
          }).row
        );

        details.appendChild(
          createSliderRow('Opacity', 10, 100, 1, item.opacityPct, '%', (v) => {
            item.opacityPct = v;
            updateMediaItemLive(item);
          }).row
        );

        if (hasMediaCrop(item)) {
          const uncropBtn = document.createElement('button');
          uncropBtn.type = 'button';
          uncropBtn.className = 'btn btn-full btn-subtle-reset';
          uncropBtn.textContent = 'Reset crop';
          uncropBtn.addEventListener('click', () => {
            item.cropTop = 0;
            item.cropRight = 0;
            item.cropBottom = 0;
            item.cropLeft = 0;
            updateMediaItemLive(item);
            actions.onLayoutChange(item);
            actions.onRerenderPanel();
          });
          details.appendChild(uncropBtn);
        }

        const shadowRow = document.createElement('label');
        shadowRow.className = 'box-toggle-row';
        shadowRow.textContent = 'Drop shadow';
        const sCheck = document.createElement('input');
        sCheck.type = 'checkbox';
        sCheck.checked = Boolean(item.shadowVisible);
        sCheck.addEventListener('change', () => {
          item.shadowVisible = sCheck.checked;
          updateMediaItemLive(item);
        });
        shadowRow.appendChild(sCheck);
        details.appendChild(shadowRow);

        const layerSeg = document.createElement('div');
        layerSeg.className = 'segmented';
        [
          ['back', 'Behind items'],
          ['front', 'In front'],
        ].forEach(([mode, label]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'segmented-btn';
          if (item.layer === mode) btn.classList.add('is-active');
          btn.textContent = label;
          btn.addEventListener('click', () => {
            item.layer = mode;
            updateMediaItemLive(item);
            actions.onRerenderPanel();
          });
          layerSeg.appendChild(btn);
        });
        details.appendChild(layerSeg);

        details.appendChild(
          createLinkControl(item.linkUrl, 'Media link URL', (rawUrl) => {
            item.linkUrl = rawUrl;
            syncMediaItemLink(item);
          })
        );

        const replaceBtn = document.createElement('button');
        replaceBtn.type = 'button';
        replaceBtn.className = 'btn btn-full';
        replaceBtn.textContent = 'Replace media';
        replaceBtn.addEventListener('click', () => actions.onReplaceMedia(item.id));
        details.appendChild(replaceBtn);

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'btn btn-full btn-subtle-reset';
        resetBtn.textContent = 'Reset media';
        resetBtn.addEventListener('click', handleResetMedia);
        details.appendChild(resetBtn);

        card.appendChild(details);
      }

      list.appendChild(card);
    });
  }

  /* ---------- Standalone Text Items ---------- */

  function syncTextNodeContent(el, item) {
    const displayText = item.text || 'Text';
    const safeUrl = normalizeUrl(item.linkUrl);
    if (safeUrl) {
      let link = el.querySelector('.custom-item-text-link');
      if (!link) {
        el.textContent = '';
        link = document.createElement('a');
        link.className = 'custom-item-text-link';
        el.appendChild(link);
      }
      link.href = safeUrl;
      link.title = `Open ${safeUrl}`;
      link.textContent = displayText;
    } else {
      el.textContent = displayText;
    }
  }

  function applyTextItemStyles(el, item) {
    el.classList.toggle('is-front', item.layer === 'front');
    syncTextNodeContent(el, item);
    el.style.fontFamily = getFontStack(item.fontId);
    el.style.fontSize = `${item.fontSize}px`;
    el.style.fontWeight = item.fontWeight;
    el.style.fontStyle = item.italic ? 'italic' : 'normal';
    el.style.textTransform = item.uppercase ? 'uppercase' : 'none';
    el.style.textAlign = item.textAlign;
    el.style.letterSpacing = `${item.letterSpacing}px`;
    el.style.lineHeight = String(item.lineHeight);
    el.style.color = item.color;
    el.style.opacity = String((item.opacityPct / 100).toFixed(2));
    el.style.textShadow = item.shadowVisible
      ? `${item.shadowX}px ${item.shadowY}px ${item.shadowBlur}px ${item.shadowColor}`
      : 'none';
  }

  function createTextElement(item) {
    const el = document.createElement('div');
    el.className = 'layout-item custom-text-item';
    el.dataset.elementId = `text:${item.id}`;
    el.dataset.textItemId = item.id;
    applyTextItemStyles(el, item);
    return el;
  }

  function renderTextItems(state, selectedId = null) {
    const layer = document.getElementById('text-items-layer');
    if (!layer) return;

    const oldNodes = [...layer.querySelectorAll('.custom-text-item')];
    const items = Array.isArray(state.textItems) ? state.textItems : [];
    items.forEach((item) => {
      const next = createTextElement(item);
      if (selectedId === `text:${item.id}`) {
        next.classList.add('is-selected');
      }
      layer.appendChild(next);
    });
    oldNodes.forEach((node) => node.remove());
  }

  function updateTextItemLive(item, onLayoutChange) {
    const el = document.querySelector(`[data-element-id="text:${CSS.escape(item.id)}"]`);
    if (!el) return;
    applyTextItemStyles(el, item);
    if (onLayoutChange) onLayoutChange(item);
  }

  function renderTextItemsPanel(draftState, selectedId, expandedIds, actions) {
    const list = document.getElementById('panel-text-items-list');
    if (!list) return;
    list.textContent = '';

    const items = Array.isArray(draftState.textItems) ? draftState.textItems : [];
    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'file-hint';
      empty.textContent = 'Add custom text with font, colour, alignment, spacing, and shadow controls.';
      list.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const id = `text:${item.id}`;
      const isSelected = selectedId === id;
      const isExpanded = expandedIds.has(id);
      const card = document.createElement('div');
      card.className = 'box-panel-card';
      card.dataset.cardId = id;
      if (isSelected) card.classList.add('is-selected');
      if (isExpanded) card.classList.add('is-expanded');

      const handleResetText = () => {
        resetTextItemDefaults(item);
        if (actions.onLayoutChange) actions.onLayoutChange(item);
        actions.onRerenderPanel();
      };

      const { top, titleSpan } = createCardHeader(id, item, isSelected, isExpanded, actions, handleResetText);
      card.appendChild(top);

      if (isExpanded) {
        const details = document.createElement('div');
        details.className = 'box-panel-details';

        const textArea = document.createElement('textarea');
        textArea.className = 'panel-textarea';
        textArea.maxLength = 300;
        textArea.value = item.text;
        textArea.placeholder = 'Enter text…';
        textArea.setAttribute('aria-label', 'Text content');
        textArea.addEventListener('input', () => {
          item.text = textArea.value;
          const shortName = item.text.trim().split('\n')[0]?.slice(0, 20);
          item.name = shortName || 'Text';
          titleSpan.textContent = item.name;
          updateTextItemLive(item, actions.onLayoutChange);
        });
        details.appendChild(textArea);

        // Font family select
        const fontSelect = document.createElement('select');
        fontSelect.className = 'panel-select';
        fontSelect.setAttribute('aria-label', 'Font family');
        FONT_OPTIONS.forEach((opt) => {
          const option = document.createElement('option');
          option.value = opt.id;
          option.textContent = opt.label;
          if (item.fontId === opt.id) option.selected = true;
          fontSelect.appendChild(option);
        });
        fontSelect.addEventListener('change', () => {
          item.fontId = fontSelect.value;
          updateTextItemLive(item, actions.onLayoutChange);
        });
        details.appendChild(fontSelect);

        // Font weight select
        const weightSelect = document.createElement('select');
        weightSelect.className = 'panel-select';
        weightSelect.setAttribute('aria-label', 'Font weight');
        [
          ['400', 'Regular'],
          ['500', 'Medium'],
          ['600', 'Semi-bold'],
          ['700', 'Bold'],
          ['900', 'Black'],
        ].forEach(([val, label]) => {
          const option = document.createElement('option');
          option.value = val;
          option.textContent = label;
          if (item.fontWeight === val) option.selected = true;
          weightSelect.appendChild(option);
        });
        weightSelect.addEventListener('change', () => {
          item.fontWeight = weightSelect.value;
          updateTextItemLive(item, actions.onLayoutChange);
        });
        details.appendChild(weightSelect);

        // Font size / spacing / line height
        details.appendChild(
          createSliderRow('Size', 12, 160, 1, item.fontSize, 'px', (v) => {
            item.fontSize = v;
            updateTextItemLive(item, actions.onLayoutChange);
          }).row
        );

        details.appendChild(
          createSliderRow('Space', -2, 16, 0.5, item.letterSpacing, 'px', (v) => {
            item.letterSpacing = v;
            updateTextItemLive(item, actions.onLayoutChange);
          }).row
        );

        details.appendChild(
          createSliderRow('Line', 0.9, 2.2, 0.05, item.lineHeight, '', (v) => {
            item.lineHeight = v;
            updateTextItemLive(item, actions.onLayoutChange);
          }).row
        );

        // Alignment
        const alignSeg = document.createElement('div');
        alignSeg.className = 'segmented-3';
        [
          ['left', 'Left'],
          ['center', 'Center'],
          ['right', 'Right'],
        ].forEach(([mode, label]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'segmented-btn';
          if (item.textAlign === mode) btn.classList.add('is-active');
          btn.textContent = label;
          btn.addEventListener('click', () => {
            item.textAlign = mode;
            updateTextItemLive(item, actions.onLayoutChange);
            actions.onRerenderPanel();
          });
          alignSeg.appendChild(btn);
        });
        details.appendChild(alignSeg);

        // Italic / Uppercase toggles
        const styleSeg = document.createElement('div');
        styleSeg.className = 'segmented';
        const italicBtn = document.createElement('button');
        italicBtn.type = 'button';
        italicBtn.className = 'segmented-btn';
        if (item.italic) italicBtn.classList.add('is-active');
        italicBtn.textContent = 'Italic';
        italicBtn.addEventListener('click', () => {
          item.italic = !item.italic;
          updateTextItemLive(item, actions.onLayoutChange);
          actions.onRerenderPanel();
        });
        const upperBtn = document.createElement('button');
        upperBtn.type = 'button';
        upperBtn.className = 'segmented-btn';
        if (item.uppercase) upperBtn.classList.add('is-active');
        upperBtn.textContent = 'UPPER';
        upperBtn.addEventListener('click', () => {
          item.uppercase = !item.uppercase;
          updateTextItemLive(item, actions.onLayoutChange);
          actions.onRerenderPanel();
        });
        styleSeg.appendChild(italicBtn);
        styleSeg.appendChild(upperBtn);
        details.appendChild(styleSeg);

        // Text colour & opacity
        details.appendChild(
          createColorRow(item.color, 'Text colour', (nextHex) => {
            item.color = nextHex;
            updateTextItemLive(item);
          })
        );
        details.appendChild(
          createSliderRow('Opacity', 10, 100, 1, item.opacityPct, '%', (v) => {
            item.opacityPct = v;
            updateTextItemLive(item);
          }).row
        );

        // Shadow toggle & controls
        const shadowRow = document.createElement('label');
        shadowRow.className = 'box-toggle-row';
        shadowRow.textContent = 'Text shadow';
        const sCheck = document.createElement('input');
        sCheck.type = 'checkbox';
        sCheck.checked = Boolean(item.shadowVisible);
        sCheck.addEventListener('change', () => {
          item.shadowVisible = sCheck.checked;
          updateTextItemLive(item);
          actions.onRerenderPanel();
        });
        shadowRow.appendChild(sCheck);
        details.appendChild(shadowRow);

        if (item.shadowVisible) {
          details.appendChild(
            createColorRow(item.shadowColor, 'Shadow colour', (nextHex) => {
              item.shadowColor = nextHex;
              updateTextItemLive(item);
            })
          );
          details.appendChild(
            createSliderRow('Blur', 0, 32, 1, item.shadowBlur, 'px', (v) => {
              item.shadowBlur = v;
              updateTextItemLive(item);
            }).row
          );
          details.appendChild(
            createSliderRow('Shift X', -20, 20, 1, item.shadowX, 'px', (v) => {
              item.shadowX = v;
              updateTextItemLive(item);
            }).row
          );
          details.appendChild(
            createSliderRow('Shift Y', -20, 20, 1, item.shadowY, 'px', (v) => {
              item.shadowY = v;
              updateTextItemLive(item);
            }).row
          );
        }

        // Layer toggle
        const layerSeg = document.createElement('div');
        layerSeg.className = 'segmented';
        [
          ['back', 'Behind items'],
          ['front', 'In front'],
        ].forEach(([mode, label]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'segmented-btn';
          if (item.layer === mode) btn.classList.add('is-active');
          btn.textContent = label;
          btn.addEventListener('click', () => {
            item.layer = mode;
            updateTextItemLive(item);
            actions.onRerenderPanel();
          });
          layerSeg.appendChild(btn);
        });
        details.appendChild(layerSeg);

        details.appendChild(
          createLinkControl(item.linkUrl, 'Text link URL', (rawUrl) => {
            item.linkUrl = rawUrl;
            updateTextItemLive(item);
          })
        );

        const resetTextBtn = document.createElement('button');
        resetTextBtn.type = 'button';
        resetTextBtn.className = 'btn btn-full btn-subtle-reset';
        resetTextBtn.textContent = 'Reset text style';
        resetTextBtn.addEventListener('click', handleResetText);
        details.appendChild(resetTextBtn);

        card.appendChild(details);
      }

      list.appendChild(card);
    });
  }

  function syncMediaSizeSlider(item) {
    const card = document.querySelector(`.box-panel-card[data-card-id="media:${CSS.escape(item.id)}"]`);
    if (!card) return;
    const pct = Math.round((item.scale ?? 1) * 100);
    const sl = card.querySelector('input[data-media-dim="scale"]');
    const out = card.querySelector('[data-media-dim-out="scale"]');
    if (sl) sl.value = String(pct);
    if (out) out.textContent = `${pct}%`;
  }

  function syncMediaDimensionSliders(item) {
    syncMediaSizeSlider(item);
  }

  window.NT = window.NT || {};
  window.NT.items = {
    renderMediaItems,
    updateMediaItemLive,
    applyMediaCropGeometry,
    renderMediaItemsPanel,
    resetMediaItemDefaults,
    syncMediaSizeSlider,
    syncMediaDimensionSliders,
    renderTextItems,
    updateTextItemLive,
    renderTextItemsPanel,
    resetTextItemDefaults,
  };
})();
