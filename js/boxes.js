/* Custom resizable boxes: pure glass/colour/clear, Reset colour, Reset box, multi-media (image/GIF/<=30s video) */
(() => {
  'use strict';

  const {
    DEFAULT_BOX,
    SHAPE_OPTIONS,
    MIN_BOX_SCALE,
    MAX_SCALE,
    MIN_BOX_WIDTH,
    MAX_BOX_WIDTH,
    MIN_BOX_HEIGHT,
    MAX_BOX_HEIGHT,
    clampNumber,
    normalizeUrl,
  } = window.NT.config;
  const { media } = window.NT;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ALL_SHAPE_CLASSES = SHAPE_OPTIONS.map((s) => `shape-${s.id}`);
  const openMediaLinkEditors = new Set(); // `${boxId}::${entryId}`

  function getShapeMeta(shapeId) {
    return SHAPE_OPTIONS.find((s) => s.id === shapeId) || SHAPE_OPTIONS[0];
  }

  function createDuplicateIconSvg() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '13');
    svg.setAttribute('height', '13');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.4');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const back = document.createElementNS(SVG_NS, 'rect');
    back.setAttribute('x', '2');
    back.setAttribute('y', '2');
    back.setAttribute('width', '8');
    back.setAttribute('height', '8');
    back.setAttribute('rx', '1.5');
    const front = document.createElementNS(SVG_NS, 'rect');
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

  function createShapeIconSvg(shapeMeta) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    if (shapeMeta.id === 'rect') {
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', '3');
      rect.setAttribute('y', '4');
      rect.setAttribute('width', '18');
      rect.setAttribute('height', '16');
      rect.setAttribute('rx', '3');
      rect.setAttribute('fill', 'currentColor');
      rect.setAttribute('fill-opacity', '0.28');
      rect.setAttribute('stroke', 'currentColor');
      rect.setAttribute('stroke-width', '1.7');
      svg.appendChild(rect);
    } else if (shapeMeta.id === 'circle') {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', '12');
      circle.setAttribute('cy', '12');
      circle.setAttribute('r', '9');
      circle.setAttribute('fill', 'currentColor');
      circle.setAttribute('fill-opacity', '0.28');
      circle.setAttribute('stroke', 'currentColor');
      circle.setAttribute('stroke-width', '1.7');
      svg.appendChild(circle);
    } else if (shapeMeta.points) {
      const innerSvg = document.createElementNS(SVG_NS, 'svg');
      innerSvg.setAttribute('viewBox', '0 0 100 100');
      innerSvg.setAttribute('x', '2');
      innerSvg.setAttribute('y', '2');
      innerSvg.setAttribute('width', '20');
      innerSvg.setAttribute('height', '20');
      const poly = document.createElementNS(SVG_NS, 'polygon');
      poly.setAttribute('points', shapeMeta.points);
      poly.setAttribute('fill', 'currentColor');
      poly.setAttribute('fill-opacity', '0.28');
      poly.setAttribute('stroke', 'currentColor');
      poly.setAttribute('stroke-width', '7');
      poly.setAttribute('stroke-linejoin', 'round');
      innerSvg.appendChild(poly);
      svg.appendChild(innerSvg);
    }
    return svg;
  }

  function createBorderSvg(shapeMeta) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('custom-box-border-svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const poly = document.createElementNS(SVG_NS, 'polygon');
    if (shapeMeta.points) poly.setAttribute('points', shapeMeta.points);
    svg.appendChild(poly);
    return svg;
  }

  function hexToRgba(hex, opacityPct) {
    const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#ffffff';
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    const a = clampNumber(Number(opacityPct) / 100, 0, 1);
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  function computeGridCols(count) {
    if (count <= 1) return 1;
    if (count <= 4) return 2;
    if (count <= 9) return 3;
    return 4;
  }

  function getBoxBackgroundValue(box) {
    if (box.styleMode === 'transparent') return 'transparent';
    if (box.styleMode === 'glass') {
      if (!box.glassTintEnabled || Number(box.fillOpacity) <= 0) {
        return 'transparent';
      }
      return hexToRgba(box.fillColor, box.fillOpacity);
    }
    return hexToRgba(box.fillColor, box.fillOpacity);
  }

  function applyBoxStyles(el, box) {
    const shapeMeta = getShapeMeta(box.shape);
    const isPolygon = Boolean(shapeMeta.points);
    const borderGap = Math.round(clampNumber(Number(box.paddingPx ?? 0), 0, 80));

    el.classList.remove('style-glass', 'style-solid', 'style-transparent', ...ALL_SHAPE_CLASSES);
    el.classList.add(`style-${box.styleMode}`, `shape-${shapeMeta.id}`);
    el.classList.toggle('is-polygon', isPolygon);
    el.classList.toggle('has-border', Boolean(box.borderVisible));
    el.classList.toggle('has-shadow', Boolean(box.shadowVisible));
    el.classList.toggle('is-front', box.layer === 'front');
    el.classList.toggle('media-cover', box.mediaFit === 'cover');
    el.classList.toggle('fills-shape', borderGap === 0);

    el.style.width = `${box.width}px`;
    el.style.height = `${box.height}px`;
    el.style.setProperty('--box-radius', `${box.radiusPx}px`);
    if (isPolygon && shapeMeta.clipPath) {
      el.style.setProperty('--box-clip-path', shapeMeta.clipPath);
    } else {
      el.style.removeProperty('--box-clip-path');
    }
    el.style.setProperty('--box-padding', `${borderGap}px`);
    el.style.setProperty('--box-media-radius', `${box.mediaRadiusPx ?? 0}px`);
    el.style.setProperty('--box-media-gap', `${box.mediaGapPx ?? 10}px`);
    el.style.setProperty('--box-blur', `${box.blurPx}px`);
    el.style.setProperty('--box-bg', getBoxBackgroundValue(box));
    el.style.setProperty('--box-border-color', hexToRgba(box.borderColor, box.borderOpacity));
    el.style.setProperty('--box-media-size', `${box.mediaSizePct}%`);

    const polyEl = el.querySelector('.custom-box-border-svg polygon');
    if (polyEl) {
      polyEl.setAttribute('points', shapeMeta.points || '');
    }

    const wrap = el.querySelector('.custom-box-media-wrap');
    if (wrap) {
      const count = (box.mediaEntries || []).length;
      const isMulti = count > 1;
      wrap.classList.toggle('is-multi', isMulti);
      wrap.classList.remove('media-layout-grid', 'media-layout-row', 'media-layout-column');
      wrap.classList.add(`media-layout-${box.mediaLayout || 'grid'}`);
      wrap.style.setProperty('--box-grid-cols', String(computeGridCols(count)));
    }
  }

  function createResizeHandle(edge) {
    const handle = document.createElement('div');
    handle.className = `box-resize-handle box-resize-${edge}`;
    handle.dataset.resizeEdge = edge;
    handle.title = edge === 'left' || edge === 'right' ? 'Drag to resize width' : 'Drag to resize height';
    return handle;
  }

  function createMediaNode(entryMeta, activeMedia, fallbackAlt) {
    let mediaEl;
    if (activeMedia.kind === 'video') {
      const video = document.createElement('video');
      video.className = 'custom-box-media';
      video.src = activeMedia.url;
      video.muted = true;
      video.loop = true;
      video.autoplay = true;
      video.playsInline = true;
      const p = video.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      mediaEl = video;
    } else {
      const img = document.createElement('img');
      img.className = 'custom-box-media';
      img.src = activeMedia.url;
      img.alt = entryMeta.name || fallbackAlt || 'Box media';
      mediaEl = img;
    }

    const safeUrl = normalizeUrl(entryMeta.linkUrl);
    if (safeUrl) {
      const link = document.createElement('a');
      link.className = 'custom-box-media-link';
      link.href = safeUrl;
      link.title = `Open ${safeUrl}`;
      link.dataset.boxMediaEntryId = entryMeta.id;
      link.appendChild(mediaEl);
      return link;
    }

    mediaEl.dataset.boxMediaEntryId = entryMeta.id;
    return mediaEl;
  }

  function syncBoxEntryLink(boxId, entryMeta) {
    const boxEl = document.querySelector(`[data-element-id="box:${CSS.escape(boxId)}"]`);
    if (!boxEl) return;
    const node = boxEl.querySelector(`[data-box-media-entry-id="${CSS.escape(entryMeta.id)}"]`);
    if (!node) return;
    const safeUrl = normalizeUrl(entryMeta.linkUrl);
    const isLink = node.tagName.toLowerCase() === 'a';

    if (safeUrl) {
      if (isLink) {
        node.href = safeUrl;
        node.title = `Open ${safeUrl}`;
      } else {
        const link = document.createElement('a');
        link.className = 'custom-box-media-link';
        link.href = safeUrl;
        link.title = `Open ${safeUrl}`;
        link.dataset.boxMediaEntryId = entryMeta.id;
        node.removeAttribute('data-box-media-entry-id');
        node.parentNode.insertBefore(link, node);
        link.appendChild(node);
      }
    } else if (isLink) {
      const innerMedia = node.querySelector('.custom-box-media');
      if (innerMedia) {
        innerMedia.dataset.boxMediaEntryId = entryMeta.id;
        node.parentNode.insertBefore(innerMedia, node);
      }
      node.remove();
    }
  }

  function createBoxElement(box) {
    const el = document.createElement('div');
    el.className = 'layout-item custom-box';
    el.dataset.elementId = `box:${box.id}`;
    el.dataset.boxId = box.id;

    const surface = document.createElement('div');
    surface.className = 'custom-box-surface';

    const mediaWrap = document.createElement('div');
    mediaWrap.className = 'custom-box-media-wrap';

    const entries = Array.isArray(box.mediaEntries) ? box.mediaEntries : [];
    const activeItems = entries
      .map((meta) => ({ meta, active: media.getActiveBoxMediaEntry(box.id, meta.id) }))
      .filter((pair) => Boolean(pair.active?.url));

    if (activeItems.length > 0) {
      el.classList.add('has-media');
      const isMulti = activeItems.length > 1;
      activeItems.forEach(({ meta, active }) => {
        const node = createMediaNode(meta, active, box.name);
        if (isMulti) {
          const slot = document.createElement('div');
          slot.className = 'custom-box-media-slot';
          slot.appendChild(node);
          mediaWrap.appendChild(slot);
        } else {
          mediaWrap.appendChild(node);
        }
      });
    } else {
      el.classList.remove('has-media');
      const hint = document.createElement('span');
      hint.className = 'custom-box-empty';
      hint.textContent = `${box.name} · Add GIFs, images or videos (≤30s)`;
      mediaWrap.appendChild(hint);
    }

    surface.appendChild(mediaWrap);
    el.appendChild(surface);
    el.appendChild(createBorderSvg(getShapeMeta(box.shape)));
    el.appendChild(createResizeHandle('left'));
    el.appendChild(createResizeHandle('right'));
    el.appendChild(createResizeHandle('top'));
    el.appendChild(createResizeHandle('bottom'));

    applyBoxStyles(el, box);
    return el;
  }

  function renderBoxes(state, selectedId = null) {
    const layer = document.getElementById('boxes-layer');
    if (!layer) return;

    const oldNodes = [...layer.querySelectorAll('.custom-box')];
    const boxes = Array.isArray(state.boxes) ? state.boxes : [];

    boxes.forEach((box) => {
      const next = createBoxElement(box);
      if (selectedId === `box:${box.id}`) {
        next.classList.add('is-selected');
      }
      layer.appendChild(next);
    });

    oldNodes.forEach((oldNode) => oldNode.remove());
  }

  function updateBoxElementLive(box) {
    const el = document.querySelector(`[data-element-id="box:${CSS.escape(box.id)}"]`);
    if (!el) return;
    applyBoxStyles(el, box);
  }

  function resetBoxToDefault(box) {
    // Restore default shape/position/glass (no tint), while keeping added media centered
    // and preserving user's paddingPx & mediaRadiusPx!
    box.shape = DEFAULT_BOX.shape;
    box.xPct = DEFAULT_BOX.xPct;
    box.yPct = DEFAULT_BOX.yPct;
    box.scale = DEFAULT_BOX.scale;
    box.visible = true;
    box.width = DEFAULT_BOX.width;
    box.height = DEFAULT_BOX.height;
    box.styleMode = 'glass';
    box.glassTintEnabled = false;
    box.fillColor = DEFAULT_BOX.fillColor;
    box.fillOpacity = 0;
    box.blurPx = DEFAULT_BOX.blurPx;
    box.radiusPx = DEFAULT_BOX.radiusPx;
    box.borderVisible = DEFAULT_BOX.borderVisible;
    box.borderColor = DEFAULT_BOX.borderColor;
    box.borderOpacity = DEFAULT_BOX.borderOpacity;
    box.shadowVisible = DEFAULT_BOX.shadowVisible;
    box.layer = DEFAULT_BOX.layer;
    box.mediaFit = 'contain';
    box.mediaSizePct = DEFAULT_BOX.mediaSizePct;
    box.mediaLayout = DEFAULT_BOX.mediaLayout;
    box.mediaGapPx = DEFAULT_BOX.mediaGapPx;
  }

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

  function createStackedSliderRow(labelText, min, max, step, value, formatValue, onInput) {
    const wrap = document.createElement('div');
    wrap.className = 'stacked-slider-row';

    const top = document.createElement('div');
    top.className = 'stacked-slider-top';

    const label = document.createElement('span');
    label.className = 'stacked-slider-label';
    label.textContent = labelText;

    const out = document.createElement('span');
    out.className = 'stacked-slider-value';
    out.textContent = formatValue(value);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'element-slider';
    slider.min = String(min);
    slider.max = String(max);
    slider.step = String(step);
    slider.value = String(value);
    slider.setAttribute('aria-label', labelText);

    slider.addEventListener('input', () => {
      const nextVal = Number(slider.value);
      out.textContent = formatValue(nextVal);
      onInput(nextVal);
    });

    top.appendChild(label);
    top.appendChild(out);
    wrap.appendChild(top);
    wrap.appendChild(slider);
    return { row: wrap, slider, out };
  }

  function renderBoxesPanel(draftState, selectedId, expandedIds, actions) {
    const list = document.getElementById('panel-boxes-list');
    if (!list) return;
    list.textContent = '';

    const boxes = Array.isArray(draftState.boxes) ? draftState.boxes : [];
    if (boxes.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'file-hint';
      empty.textContent = 'No shapes yet. Add a box, circle, triangle, diamond, pentagon, hexagon, octagon, or star with images, GIFs, or videos (≤30s).';
      list.appendChild(empty);
      return;
    }

    boxes.forEach((box) => {
      const id = `box:${box.id}`;
      const isSelected = selectedId === id;
      const isExpanded = expandedIds.has(id);
      const card = document.createElement('div');
      card.className = 'box-panel-card';
      card.dataset.cardId = id;
      if (isSelected) card.classList.add('is-selected');
      if (isExpanded) card.classList.add('is-expanded');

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
      titleSpan.textContent = box.name;

      nameBtn.appendChild(chevron);
      nameBtn.appendChild(titleSpan);
      nameBtn.addEventListener('click', () => {
        if (!isExpanded && !box.visible) {
          box.visible = true;
          actions.onLayoutChange(box);
        }
        actions.onToggleExpand(id);
      });

      const headerActions = document.createElement('div');
      headerActions.className = 'box-card-header-actions';

      const toggleWrap = document.createElement('label');
      toggleWrap.className = 'toggle-switch';
      toggleWrap.title = `Show or hide ${box.name}`;
      const toggleInput = document.createElement('input');
      toggleInput.type = 'checkbox';
      toggleInput.checked = Boolean(box.visible);
      toggleInput.setAttribute('aria-label', `Show ${box.name}`);
      const track = document.createElement('span');
      track.className = 'toggle-track';
      toggleInput.addEventListener('change', () => {
        box.visible = toggleInput.checked;
        actions.onLayoutChange(box);
        if (box.visible) actions.onSelect(`box:${box.id}`);
        else if (isSelected) actions.onSelect(null);
      });
      toggleWrap.appendChild(toggleInput);
      toggleWrap.appendChild(track);

      const dupHeaderBtn = document.createElement('button');
      dupHeaderBtn.type = 'button';
      dupHeaderBtn.className = 'box-mini-dup';
      dupHeaderBtn.title = `Duplicate ${box.name}`;
      dupHeaderBtn.setAttribute('aria-label', `Duplicate ${box.name}`);
      dupHeaderBtn.appendChild(createDuplicateIconSvg());
      dupHeaderBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (actions.onDuplicate) actions.onDuplicate(box.id);
      });

      const resetHeaderBtn = document.createElement('button');
      resetHeaderBtn.type = 'button';
      resetHeaderBtn.className = 'box-mini-reset';
      resetHeaderBtn.title = `Reset ${box.name} to default`;
      resetHeaderBtn.setAttribute('aria-label', `Reset ${box.name}`);
      resetHeaderBtn.textContent = '↺';
      resetHeaderBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        actions.onResetBox(box.id);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'box-mini-del';
      delBtn.title = `Delete ${box.name}`;
      delBtn.setAttribute('aria-label', `Delete ${box.name}`);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => actions.onDelete(box.id));

      headerActions.appendChild(dupHeaderBtn);
      headerActions.appendChild(resetHeaderBtn);
      headerActions.appendChild(toggleWrap);
      headerActions.appendChild(delBtn);
      top.appendChild(nameBtn);
      top.appendChild(headerActions);
      card.appendChild(top);

      if (isExpanded) {
        const details = document.createElement('div');
        details.className = 'box-panel-details';

        // Shape name
        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.className = 'panel-input';
        nameInput.maxLength = 32;
        nameInput.value = box.name;
        nameInput.placeholder = 'Shape name';
        nameInput.setAttribute('aria-label', 'Shape name');
        nameInput.addEventListener('input', () => {
          box.name = nameInput.value.trim() || 'Shape';
          titleSpan.textContent = box.name;
          actions.onBadgeUpdate();
        });
        details.appendChild(nameInput);

        // Shape picker (Box, Circle, Triangle, Diamond, Pentagon, Hexagon, Octagon, Star)
        const shapeLabelRow = document.createElement('div');
        shapeLabelRow.className = 'shape-ratio-row';
        const shapeLabel = document.createElement('span');
        shapeLabel.className = 'panel-label';
        shapeLabel.textContent = 'Shape';
        shapeLabelRow.appendChild(shapeLabel);

        const activeShapeId = getShapeMeta(box.shape).id;
        if (activeShapeId !== 'rect') {
          const sqBtn = document.createElement('button');
          sqBtn.type = 'button';
          sqBtn.className = 'mini-reset-btn';
          sqBtn.textContent = 'Original shape';
          sqBtn.title = 'Make width and height equal to restore the original shape proportions';
          sqBtn.setAttribute('aria-label', 'Original shape');
          sqBtn.addEventListener('click', () => {
            const side = Math.round((box.width + box.height) / 2);
            box.width = clampNumber(side, MIN_BOX_WIDTH, MAX_BOX_WIDTH);
            box.height = clampNumber(side, MIN_BOX_HEIGHT, MAX_BOX_HEIGHT);
            actions.onLayoutChange(box);
            syncBoxDimensionSliders(box);
          });
          shapeLabelRow.appendChild(sqBtn);
        }
        details.appendChild(shapeLabelRow);

        const shapeGrid = document.createElement('div');
        shapeGrid.className = 'shape-picker-grid';
        shapeGrid.setAttribute('role', 'group');
        shapeGrid.setAttribute('aria-label', 'Shape type');
        SHAPE_OPTIONS.forEach((opt) => {
          const sBtn = document.createElement('button');
          sBtn.type = 'button';
          sBtn.className = 'shape-picker-btn';
          if (activeShapeId === opt.id) sBtn.classList.add('is-active');
          sBtn.setAttribute('aria-pressed', String(activeShapeId === opt.id));
          sBtn.title = opt.label;
          sBtn.appendChild(createShapeIconSvg(opt));
          const txt = document.createElement('span');
          txt.textContent = opt.label;
          sBtn.appendChild(txt);
          sBtn.addEventListener('click', () => {
            box.shape = opt.id;
            updateBoxElementLive(box);
            actions.onRerenderPanel();
          });
          shapeGrid.appendChild(sBtn);
        });
        details.appendChild(shapeGrid);

        // Style mode: Glass / Colour / Clear
        const styleSeg = document.createElement('div');
        styleSeg.className = 'segmented-3';
        [
          ['glass', 'Glass'],
          ['solid', 'Colour'],
          ['transparent', 'Clear'],
        ].forEach(([mode, text]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'segmented-btn';
          if (box.styleMode === mode) btn.classList.add('is-active');
          btn.textContent = text;
          btn.addEventListener('click', () => {
            box.styleMode = mode;
            if (mode === 'solid' && box.fillOpacity < 20) {
              if (box.fillColor.toLowerCase() === '#ffffff' && !box.glassTintEnabled) {
                box.fillColor = '#16243b';
              }
              box.fillOpacity = 90;
            }
            updateBoxElementLive(box);
            actions.onRerenderPanel();
          });
          styleSeg.appendChild(btn);
        });
        details.appendChild(styleSeg);

        // Uniform whole-shape Size slider (5%..200%, scales width & height equally in all directions)
        details.appendChild(
          createSliderRow(
            'Size',
            Math.round(MIN_BOX_SCALE * 100),
            Math.round(MAX_SCALE * 100),
            1,
            Math.round((box.scale ?? 1) * 100),
            '%',
            (pct) => {
              box.scale = clampNumber(pct / 100, MIN_BOX_SCALE, MAX_SCALE);
              actions.onLayoutChange(box);
            }
          ).row
        );

        // Dimensions (Width / Height / Shape corner / Content corner / Content to border)
        const wSlider = createSliderRow('Width', MIN_BOX_WIDTH, MAX_BOX_WIDTH, 2, box.width, 'px', (v) => {
          box.width = v;
          actions.onLayoutChange(box);
        });
        wSlider.slider.dataset.boxDim = 'width';
        wSlider.out.dataset.boxDimOut = 'width';
        details.appendChild(wSlider.row);

        const hSlider = createSliderRow('Height', MIN_BOX_HEIGHT, MAX_BOX_HEIGHT, 2, box.height, 'px', (v) => {
          box.height = v;
          actions.onLayoutChange(box);
        });
        hSlider.slider.dataset.boxDim = 'height';
        hSlider.out.dataset.boxDimOut = 'height';
        details.appendChild(hSlider.row);

        if (activeShapeId === 'rect') {
          details.appendChild(
            createStackedSliderRow('Shape corner', 0, 64, 1, box.radiusPx, (v) => `${v}px`, (v) => {
              box.radiusPx = v;
              updateBoxElementLive(box);
            }).row
          );
        }

        details.appendChild(
          createStackedSliderRow('Content corner', 0, 64, 1, box.mediaRadiusPx ?? 0, (v) => `${v}px`, (v) => {
            box.mediaRadiusPx = v;
            updateBoxElementLive(box);
          }).row
        );

        details.appendChild(
          createStackedSliderRow(
            'Content to border',
            0,
            80,
            1,
            Math.max(0, box.paddingPx ?? 0),
            (v) => (v === 0 ? '0px (Full)' : `${v}px`),
            (v) => {
              box.paddingPx = v;
              updateBoxElementLive(box);
            }
          ).row
        );

        // Glass blur & optional tint colour (with Reset colour button)
        if (box.styleMode === 'glass') {
          details.appendChild(
            createSliderRow('Blur', 0, 32, 1, box.blurPx, 'px', (v) => {
              box.blurPx = v;
              updateBoxElementLive(box);
            }).row
          );

          const tintLabel = document.createElement('span');
          tintLabel.className = 'panel-label';
          tintLabel.textContent = box.glassTintEnabled ? 'Glass tint colour' : 'Glass tint (none — pure blur)';
          details.appendChild(tintLabel);

          const colorRow = document.createElement('div');
          colorRow.className = 'color-row';
          const picker = document.createElement('input');
          picker.type = 'color';
          picker.className = 'color-picker';
          picker.value = box.fillColor;
          picker.setAttribute('aria-label', 'Glass tint colour');

          const hex = document.createElement('input');
          hex.type = 'text';
          hex.className = 'panel-input';
          hex.maxLength = 7;
          hex.value = box.glassTintEnabled ? box.fillColor : '';
          hex.placeholder = 'No tint';
          hex.setAttribute('aria-label', 'Glass tint hex colour');

          const resetTintBtn = document.createElement('button');
          resetTintBtn.type = 'button';
          resetTintBtn.className = 'btn';
          resetTintBtn.style.height = '32px';
          resetTintBtn.style.padding = '0 10px';
          resetTintBtn.style.fontSize = '11px';
          resetTintBtn.textContent = 'Reset colour';
          resetTintBtn.disabled = !box.glassTintEnabled;
          resetTintBtn.addEventListener('click', () => {
            box.glassTintEnabled = false;
            box.fillColor = DEFAULT_BOX.fillColor;
            box.fillOpacity = 0;
            updateBoxElementLive(box);
            actions.onRerenderPanel();
          });

          const enableTint = (nextColor) => {
            box.fillColor = nextColor;
            box.glassTintEnabled = true;
            if (box.fillOpacity <= 0) box.fillOpacity = 24;
            tintLabel.textContent = 'Glass tint colour';
            resetTintBtn.disabled = false;
            updateBoxElementLive(box);
          };

          picker.addEventListener('input', () => {
            hex.value = picker.value;
            enableTint(picker.value);
          });
          hex.addEventListener('input', () => {
            const raw = hex.value.trim();
            if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
              picker.value = raw;
              enableTint(raw);
            }
          });

          colorRow.appendChild(picker);
          colorRow.appendChild(hex);
          colorRow.appendChild(resetTintBtn);
          details.appendChild(colorRow);

          if (box.glassTintEnabled) {
            details.appendChild(
              createSliderRow('Opacity', 0, 100, 1, box.fillOpacity, '%', (v) => {
                box.fillOpacity = v;
                updateBoxElementLive(box);
              }).row
            );
          }
        }

        // Solid Colour fill controls
        if (box.styleMode === 'solid') {
          const colorRow = document.createElement('div');
          colorRow.className = 'color-row';
          const picker = document.createElement('input');
          picker.type = 'color';
          picker.className = 'color-picker';
          picker.value = box.fillColor;
          picker.setAttribute('aria-label', 'Box fill colour');
          const hex = document.createElement('input');
          hex.type = 'text';
          hex.className = 'panel-input';
          hex.maxLength = 7;
          hex.value = box.fillColor;
          hex.setAttribute('aria-label', 'Box fill hex colour');
          picker.addEventListener('input', () => {
            box.fillColor = picker.value;
            hex.value = picker.value;
            updateBoxElementLive(box);
          });
          hex.addEventListener('input', () => {
            const raw = hex.value.trim();
            if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
              box.fillColor = raw;
              picker.value = raw;
              updateBoxElementLive(box);
            }
          });
          colorRow.appendChild(picker);
          colorRow.appendChild(hex);
          details.appendChild(colorRow);

          details.appendChild(
            createSliderRow('Opacity', 0, 100, 1, box.fillOpacity, '%', (v) => {
              box.fillOpacity = v;
              updateBoxElementLive(box);
            }).row
          );
        }

        // Border & Shadow toggles
        const borderRow = document.createElement('label');
        borderRow.className = 'box-toggle-row';
        borderRow.textContent = 'Show border';
        const bCheck = document.createElement('input');
        bCheck.type = 'checkbox';
        bCheck.checked = Boolean(box.borderVisible);
        bCheck.addEventListener('change', () => {
          box.borderVisible = bCheck.checked;
          updateBoxElementLive(box);
        });
        borderRow.appendChild(bCheck);
        details.appendChild(borderRow);

        const shadowRow = document.createElement('label');
        shadowRow.className = 'box-toggle-row';
        shadowRow.textContent = 'Drop shadow';
        const sCheck = document.createElement('input');
        sCheck.type = 'checkbox';
        sCheck.checked = Boolean(box.shadowVisible);
        sCheck.addEventListener('change', () => {
          box.shadowVisible = sCheck.checked;
          updateBoxElementLive(box);
        });
        shadowRow.appendChild(sCheck);
        details.appendChild(shadowRow);

        // Layer toggle: Behind items / In front
        const layerSeg = document.createElement('div');
        layerSeg.className = 'segmented';
        [
          ['back', 'Behind items'],
          ['front', 'In front'],
        ].forEach(([layerMode, text]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'segmented-btn';
          if (box.layer === layerMode) btn.classList.add('is-active');
          btn.textContent = text;
          btn.addEventListener('click', () => {
            box.layer = layerMode;
            updateBoxElementLive(box);
            actions.onRerenderPanel();
          });
          layerSeg.appendChild(btn);
        });
        details.appendChild(layerSeg);

        // Multi-media upload (images / GIFs / videos <= 30s)
        const mediaBtns = document.createElement('div');
        mediaBtns.className = 'btn-row';
        const uploadBtn = document.createElement('button');
        uploadBtn.type = 'button';
        uploadBtn.className = 'btn';
        uploadBtn.style.flex = '1';
        uploadBtn.textContent = 'Add GIF / video';
        uploadBtn.addEventListener('click', () => actions.onUploadMedia(box.id));

        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'btn btn-danger';
        clearBtn.textContent = 'Clear';
        clearBtn.disabled = !media.hasAnyBoxMedia(box);
        clearBtn.addEventListener('click', () => actions.onClearMedia(box.id));

        mediaBtns.appendChild(uploadBtn);
        mediaBtns.appendChild(clearBtn);
        details.appendChild(mediaBtns);

        // Multi-media list with reorder & delete
        const entries = Array.isArray(box.mediaEntries) ? box.mediaEntries : [];
        if (entries.length > 0) {
          const mList = document.createElement('div');
          mList.className = 'box-media-list';
          entries.forEach((entry, idx) => {
            const entryKey = `${box.id}::${entry.id}`;
            const wrap = document.createElement('div');
            wrap.className = 'box-media-entry-wrap';

            const row = document.createElement('div');
            row.className = 'box-media-row';

            const badge = document.createElement('span');
            badge.className = 'box-media-badge';
            badge.textContent = entry.type === 'video' ? 'VID' : 'IMG';

            const label = document.createElement('span');
            label.className = 'box-media-name';
            label.textContent = entry.name || `Item ${idx + 1}`;
            label.title = label.textContent;

            const replaceBtn = document.createElement('button');
            replaceBtn.type = 'button';
            replaceBtn.className = 'icon-btn';
            replaceBtn.textContent = '⇄';
            replaceBtn.title = 'Replace media';
            replaceBtn.setAttribute('aria-label', `Replace ${label.textContent}`);
            replaceBtn.addEventListener('click', () => {
              if (actions.onReplaceMediaEntry) {
                actions.onReplaceMediaEntry(box.id, entry.id);
              }
            });

            const linkBtn = document.createElement('button');
            linkBtn.type = 'button';
            linkBtn.className = 'icon-btn';
            if (normalizeUrl(entry.linkUrl)) linkBtn.classList.add('has-link');
            linkBtn.textContent = '↗';
            linkBtn.title = normalizeUrl(entry.linkUrl)
              ? `Edit link (${normalizeUrl(entry.linkUrl)})`
              : 'Add link URL';
            linkBtn.setAttribute('aria-label', `Link for ${label.textContent}`);
            linkBtn.addEventListener('click', () => {
              if (openMediaLinkEditors.has(entryKey)) openMediaLinkEditors.delete(entryKey);
              else openMediaLinkEditors.add(entryKey);
              actions.onRerenderPanel();
            });

            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'icon-btn';
            upBtn.textContent = '↑';
            upBtn.title = 'Move up';
            upBtn.disabled = idx === 0;
            upBtn.addEventListener('click', () => actions.onMoveMediaEntry(box.id, idx, -1));

            const downBtn = document.createElement('button');
            downBtn.type = 'button';
            downBtn.className = 'icon-btn';
            downBtn.textContent = '↓';
            downBtn.title = 'Move down';
            downBtn.disabled = idx === entries.length - 1;
            downBtn.addEventListener('click', () => actions.onMoveMediaEntry(box.id, idx, 1));

            const rmBtn = document.createElement('button');
            rmBtn.type = 'button';
            rmBtn.className = 'icon-btn is-danger';
            rmBtn.textContent = '×';
            rmBtn.title = 'Remove item';
            rmBtn.addEventListener('click', () => {
              openMediaLinkEditors.delete(entryKey);
              actions.onRemoveMediaEntry(box.id, entry.id);
            });

            row.appendChild(badge);
            row.appendChild(label);
            row.appendChild(replaceBtn);
            row.appendChild(linkBtn);
            if (entries.length > 1) {
              row.appendChild(upBtn);
              row.appendChild(downBtn);
            }
            row.appendChild(rmBtn);
            wrap.appendChild(row);

            if (openMediaLinkEditors.has(entryKey)) {
              const linkRow = document.createElement('div');
              linkRow.className = 'box-media-link-row';

              const linkInput = document.createElement('input');
              linkInput.type = 'url';
              linkInput.className = 'panel-input';
              linkInput.style.height = '28px';
              linkInput.style.fontSize = '11px';
              linkInput.placeholder = 'https://example.com';
              linkInput.value = entry.linkUrl || '';
              linkInput.setAttribute('aria-label', `Link URL for ${label.textContent}`);

              const clrBtn = document.createElement('button');
              clrBtn.type = 'button';
              clrBtn.className = 'btn btn-danger link-clear-btn';
              clrBtn.style.height = '28px';
              clrBtn.textContent = 'Clear';
              clrBtn.disabled = !entry.linkUrl;

              linkInput.addEventListener('input', () => {
                entry.linkUrl = linkInput.value;
                const valid = Boolean(normalizeUrl(entry.linkUrl));
                linkBtn.classList.toggle('has-link', valid);
                clrBtn.disabled = !entry.linkUrl.trim();
                syncBoxEntryLink(box.id, entry);
              });

              clrBtn.addEventListener('click', () => {
                entry.linkUrl = '';
                linkInput.value = '';
                linkBtn.classList.remove('has-link');
                clrBtn.disabled = true;
                syncBoxEntryLink(box.id, entry);
              });

              linkRow.appendChild(linkInput);
              linkRow.appendChild(clrBtn);
              wrap.appendChild(linkRow);
            }

            mList.appendChild(wrap);
          });
          details.appendChild(mList);

          // Fit toggle
          const fitSeg = document.createElement('div');
          fitSeg.className = 'segmented';
          [
            ['contain', 'Centered'],
            ['cover', 'Fill shape'],
          ].forEach(([fitMode, text]) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'segmented-btn';
            if (box.mediaFit === fitMode) btn.classList.add('is-active');
            btn.textContent = text;
            btn.addEventListener('click', () => {
              box.mediaFit = fitMode;
              updateBoxElementLive(box);
              actions.onRerenderPanel();
            });
            fitSeg.appendChild(btn);
          });
          details.appendChild(fitSeg);

          if (entries.length === 1 && box.mediaFit === 'contain') {
            details.appendChild(
              createSliderRow('Media', 20, 100, 1, box.mediaSizePct, '%', (v) => {
                box.mediaSizePct = v;
                updateBoxElementLive(box);
              }).row
            );
          }

          if (entries.length > 1) {
            const layoutSeg = document.createElement('div');
            layoutSeg.className = 'segmented-3';
            [
              ['grid', 'Grid'],
              ['row', 'Row'],
              ['column', 'Column'],
            ].forEach(([layoutMode, text]) => {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'segmented-btn';
              if (box.mediaLayout === layoutMode) btn.classList.add('is-active');
              btn.textContent = text;
              btn.addEventListener('click', () => {
                box.mediaLayout = layoutMode;
                updateBoxElementLive(box);
                actions.onRerenderPanel();
              });
              layoutSeg.appendChild(btn);
            });
            details.appendChild(layoutSeg);

            details.appendChild(
              createSliderRow('Gap', 0, 40, 1, box.mediaGapPx ?? 10, 'px', (v) => {
                box.mediaGapPx = v;
                updateBoxElementLive(box);
              }).row
            );
          }
        }

        // Full Reset shape button (resets shape/style/tint, keeps media & content corner/border length unchanged)
        const resetBoxBtn = document.createElement('button');
        resetBoxBtn.type = 'button';
        resetBoxBtn.className = 'btn btn-full btn-subtle-reset';
        resetBoxBtn.textContent = 'Reset shape';
        resetBoxBtn.title = 'Reset shape to default form (keeps media, content corner & content to border length unchanged)';
        resetBoxBtn.addEventListener('click', () => actions.onResetBox(box.id));
        details.appendChild(resetBoxBtn);

        const hint = document.createElement('p');
        hint.className = 'file-hint';
        hint.textContent = 'Drag left/right edges to resize. You can select multiple images, GIFs, or videos (≤30s).';
        details.appendChild(hint);

        card.appendChild(details);
      }

      list.appendChild(card);
    });
  }

  function syncBoxDimensionSliders(box) {
    const card = document.querySelector(`.box-panel-card[data-card-id="box:${CSS.escape(box.id)}"]`);
    if (!card) return;
    const wSlider = card.querySelector('input[data-box-dim="width"]');
    const wOut = card.querySelector('[data-box-dim-out="width"]');
    const hSlider = card.querySelector('input[data-box-dim="height"]');
    const hOut = card.querySelector('[data-box-dim-out="height"]');
    if (wSlider) wSlider.value = String(box.width);
    if (wOut) wOut.textContent = `${box.width}px`;
    if (hSlider) hSlider.value = String(box.height);
    if (hOut) hOut.textContent = `${box.height}px`;
  }

  window.NT = window.NT || {};
  window.NT.boxes = {
    renderBoxes,
    updateBoxElementLive,
    renderBoxesPanel,
    resetBoxToDefault,
    syncBoxDimensionSliders,
  };
})();
