/* Edit mode controller: drag, snap guides, arrow nudging, side panel, Save/Cancel/Reset */
(() => {
  'use strict';

  const {
    ELEMENT_META,
    TOP_BAR_ITEMS,
    DEFAULT_ELEMENT_SHADOWS,
    DEFAULT_LAYOUT,
    DEFAULT_SETTINGS,
    DEFAULT_SHORTCUTS,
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
    VIEWPORT_MARGIN_PX,
    NUDGE_STEP_PX,
    NUDGE_SHIFT_STEP_PX,
    clone,
    clampNumber,
    createDefaultState,
    createDefaultFreePositions,
    createBox,
    createMediaItem,
    createTextItem,
    makeId,
  } = window.NT.config;

  const { layout, media, topbar, boxes, items, shortcuts } = window.NT;

  const PANEL_POS_KEY = 'customNewTabPanelPos';
  const PANEL_STYLE_KEY = 'customNewTabPanelStyle';
  const DEFAULT_PANEL_STYLE = {
    mode: 'solid', // 'glass' | 'solid' (only glass and colour)
    color: '#14171d',
    opacity: 94, // 0..100
    blur: 18, // 0..32
    tintEnabled: false, // pure blur glass by default
  };
  let editMode = false;
  let selectedId = null;
  let activePanelTab = 'layout'; // 'layout' | 'add' | 'style'
  const expandedCardIds = new Set();
  const expandedShadowKeys = new Set();
  let draftState = null;
  let dragState = null;
  let resizeState = null;
  let cropState = null;
  let cornerScaleState = null;
  let panelDragState = null;
  let panelPos = { mode: 'dock-right', xPct: 1, yPct: 0 };
  let panelStyle = clone(DEFAULT_PANEL_STYLE);
  let pendingBoxUploadId = null;
  let pendingBoxReplaceEntryId = null;
  let pendingStandaloneUploadId = null; // null = create new item on file select, else replace itemId

  let hooks = {
    getSavedState: () => null,
    commitSavedState: async () => {},
    showToast: () => {},
  };

  function isEditMode() {
    return editMode;
  }

  function getActiveState() {
    return editMode && draftState ? draftState : hooks.getSavedState();
  }

  function getElementDisplayName(id) {
    const base = ELEMENT_META.find((m) => m.id === id);
    if (base) return base.label;
    if (id.startsWith('free:')) {
      const scId = id.slice(5);
      const sc = getActiveState()?.shortcuts.find((s) => s.id === scId);
      return sc ? sc.name : 'Shortcut';
    }
    if (id.startsWith('box:')) {
      const boxId = id.slice(4);
      const box = (getActiveState()?.boxes || []).find((b) => b.id === boxId);
      return box ? box.name : 'Shape';
    }
    if (id.startsWith('media:')) {
      const mediaId = id.slice(6);
      const item = (getActiveState()?.mediaItems || []).find((m) => m.id === mediaId);
      return item ? item.name : 'Media';
    }
    if (id.startsWith('text:')) {
      const textId = id.slice(5);
      const item = (getActiveState()?.textItems || []).find((t) => t.id === textId);
      return item ? item.name : 'Text';
    }
    if (id.startsWith('top:')) {
      const topId = id.slice(4);
      const meta = TOP_BAR_ITEMS.find((t) => t.id === topId);
      return meta ? meta.label : topId;
    }
    return id;
  }

  function updateDragBadge() {
    const badge = document.getElementById('drag-badge');
    if (!badge) return;

    if (!editMode) {
      badge.classList.add('hidden');
      return;
    }

    badge.classList.remove('hidden');
    if (!selectedId || !draftState) {
      badge.textContent = 'Edit mode · Drag items or select one to nudge';
      return;
    }

    const cfg = layout.getElementConfig(draftState, selectedId);
    if (!cfg) {
      badge.textContent = 'Edit mode · Drag to move · Arrow keys to nudge';
      return;
    }

    const name = getElementDisplayName(selectedId);
    const x = Math.round(cfg.xPct);
    const y = Math.round(cfg.yPct);
    if (selectedId.startsWith('box:')) {
      badge.textContent = `${name} · ${cfg.width}×${cfg.height}px · X ${x}% · Y ${y}% · Drag edges to resize`;
      return;
    }
    if (selectedId.startsWith('media:')) {
      badge.textContent = `${name} · ${Math.round((cfg.scale ?? 1) * 100)}% · X ${x}% · Y ${y}% · Edges crop · Corners resize`;
      return;
    }
    badge.textContent = `${name} · X ${x}% · Y ${y}% · Arrow keys to nudge (Shift = larger)`;
  }

  function getTabForElementId(id) {
    if (!id) return null;
    if (id.startsWith('box:') || id.startsWith('media:') || id.startsWith('text:')) {
      return 'add';
    }
    return 'layout';
  }

  function setPanelTab(tabName, resetScroll = true) {
    if (tabName !== 'layout' && tabName !== 'add' && tabName !== 'style') return;
    activePanelTab = tabName;

    document.querySelectorAll('.panel-tab').forEach((btn) => {
      const isMatch = btn.dataset.panelTab === tabName;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });

    document.querySelectorAll('.panel-tab-pane').forEach((pane) => {
      pane.classList.toggle('is-active', pane.dataset.tabPane === tabName);
    });

    if (resetScroll) {
      const scroller = document.querySelector('.panel-scroll');
      if (scroller) scroller.scrollTop = 0;
    }
  }

  function setSectionExpanded(elInsideSection, expanded) {
    const section = elInsideSection?.closest('.panel-section');
    if (!section) return;
    section.classList.toggle('is-collapsed', !expanded);
    const btn = section.querySelector('.panel-section-toggle');
    if (btn) btn.setAttribute('aria-expanded', String(expanded));
  }

  function toggleCardExpanded(id) {
    if (!editMode || !draftState) return;
    if (expandedCardIds.has(id)) {
      expandedCardIds.delete(id);
      renderSidePanel();
      return;
    }
    expandedCardIds.add(id);
    setSelectedElement(id, false);
    renderSidePanel();
  }

  function setSelectedElement(id, syncPanel = false) {
    const prevId = selectedId;
    selectedId = id;
    document.querySelectorAll('.layout-item.is-selected').forEach((el) => {
      el.classList.remove('is-selected');
    });
    if (id) {
      const el = layout.getElementDom(id);
      if (el) el.classList.add('is-selected');
    }

    document.querySelectorAll('.element-card, .box-panel-card').forEach((card) => {
      card.classList.toggle('is-selected', card.dataset.cardId === id);
    });

    if (syncPanel && editMode && id) {
      const targetTab = getTabForElementId(id);
      const switchedTab = Boolean(targetTab && targetTab !== activePanelTab);
      if (switchedTab) {
        setPanelTab(targetTab, false);
      }
      if (prevId !== id || switchedTab) {
        expandedCardIds.add(id);
        renderSidePanel();
        const cardEl = document.querySelector(`[data-card-id="${CSS.escape(id)}"]`);
        if (cardEl) {
          cardEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    }

    updateDragBadge();
  }

  function ensureElementShadows(settings) {
    if (!settings) return null;
    if (!settings.elementShadows || typeof settings.elementShadows !== 'object') {
      settings.elementShadows = clone(DEFAULT_ELEMENT_SHADOWS);
    }
    return settings.elementShadows;
  }

  function resetShadowKey(settings, key) {
    const map = ensureElementShadows(settings);
    if (!map || !DEFAULT_ELEMENT_SHADOWS[key]) return;
    map[key] = clone(DEFAULT_ELEMENT_SHADOWS[key]);
  }

  function buildShadowControl(shadowKey, displayName, settings, nested = false) {
    const map = ensureElementShadows(settings);
    if (!map || !DEFAULT_ELEMENT_SHADOWS[shadowKey]) return document.createDocumentFragment();
    if (!map[shadowKey]) {
      map[shadowKey] = clone(DEFAULT_ELEMENT_SHADOWS[shadowKey]);
    }
    const sh = map[shadowKey];
    const isExpanded = expandedShadowKeys.has(shadowKey);

    const wrap = document.createElement('div');
    wrap.className = 'shadow-control-wrap';
    if (nested) wrap.classList.add('is-nested');
    wrap.dataset.shadowKey = shadowKey;

    const header = document.createElement('div');
    header.className = 'shadow-control-header';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'shadow-toggle-btn';
    toggleBtn.setAttribute('aria-expanded', String(isExpanded));
    toggleBtn.setAttribute('aria-label', `${displayName} shadow options`);

    const chev = document.createElement('span');
    chev.className = 'card-chevron';
    chev.setAttribute('aria-hidden', 'true');

    const title = document.createElement('span');
    title.textContent = 'Shadow';

    toggleBtn.appendChild(chev);
    toggleBtn.appendChild(title);
    toggleBtn.addEventListener('click', () => {
      if (expandedShadowKeys.has(shadowKey)) expandedShadowKeys.delete(shadowKey);
      else expandedShadowKeys.add(shadowKey);
      renderSidePanel();
    });

    const sw = document.createElement('label');
    sw.className = 'toggle-switch';
    sw.title = `Enable or disable ${displayName} shadow`;
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(sh.enabled);
    cb.setAttribute('aria-label', `${displayName} shadow`);
    const tr = document.createElement('span');
    tr.className = 'toggle-track';
    cb.addEventListener('change', () => {
      sh.enabled = cb.checked;
      layout.applyShadows(settings);
      if (cb.checked) expandedShadowKeys.add(shadowKey);
      renderSidePanel();
    });
    sw.appendChild(cb);
    sw.appendChild(tr);

    header.appendChild(toggleBtn);
    header.appendChild(sw);
    wrap.appendChild(header);

    if (isExpanded && sh.enabled) {
      const body = document.createElement('div');
      body.className = 'shadow-controls-body';

      // Colour + Reset
      const cRow = document.createElement('div');
      cRow.className = 'color-row';
      const cp = document.createElement('input');
      cp.type = 'color';
      cp.className = 'color-picker';
      cp.value = sh.color || '#000000';
      cp.setAttribute('aria-label', `${displayName} shadow colour`);

      const hx = document.createElement('input');
      hx.type = 'text';
      hx.className = 'panel-input';
      hx.maxLength = 7;
      hx.value = sh.color || '#000000';
      hx.setAttribute('aria-label', `${displayName} shadow hex colour`);

      const rstBtn = document.createElement('button');
      rstBtn.type = 'button';
      rstBtn.className = 'mini-reset-btn';
      rstBtn.textContent = 'Reset';
      rstBtn.title = `Reset ${displayName} shadow`;
      rstBtn.setAttribute('aria-label', `Reset ${displayName} shadow`);
      rstBtn.addEventListener('click', () => {
        resetShadowKey(settings, shadowKey);
        layout.applyShadows(settings);
        renderSidePanel();
      });

      cp.addEventListener('input', () => {
        sh.color = cp.value;
        hx.value = cp.value;
        layout.applyShadows(settings);
      });
      hx.addEventListener('input', () => {
        const raw = hx.value.trim();
        if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
          sh.color = raw;
          cp.value = raw;
          layout.applyShadows(settings);
        }
      });

      cRow.appendChild(cp);
      cRow.appendChild(hx);
      cRow.appendChild(rstBtn);
      body.appendChild(cRow);

      const addSlider = (lbl, key, min, max, suffix) => {
        const row = document.createElement('div');
        row.className = 'shadow-slider-row';
        const lb = document.createElement('span');
        lb.className = 'shadow-slider-label';
        lb.textContent = lbl;
        const sl = document.createElement('input');
        sl.type = 'range';
        sl.className = 'element-slider';
        sl.min = String(min);
        sl.max = String(max);
        sl.step = '1';
        sl.value = String(sh[key]);
        sl.setAttribute('aria-label', `${displayName} shadow ${lbl}`);
        const out = document.createElement('span');
        out.className = 'shadow-slider-value';
        out.textContent = `${sh[key]}${suffix}`;
        sl.addEventListener('input', () => {
          sh[key] = Number(sl.value);
          out.textContent = `${sh[key]}${suffix}`;
          layout.applyShadows(settings);
        });
        row.appendChild(lb);
        row.appendChild(sl);
        row.appendChild(out);
        body.appendChild(row);
      };

      addSlider('Opacity', 'opacity', 0, 100, '%');
      addSlider('Blur', 'blur', 0, 48, 'px');
      addSlider('Shift X', 'x', -24, 24, 'px');
      addSlider('Shift Y', 'y', -24, 24, 'px');

      wrap.appendChild(body);
    }

    return wrap;
  }

  function resetTopBarAll(state) {
    if (!state) return;
    state.layout.elements.topLinks = clone(DEFAULT_LAYOUT.elements.topLinks);
    state.layout.freeTopBar = clone(DEFAULT_LAYOUT.freeTopBar);
    ['gmail', 'images', 'apps', 'profile'].forEach((k) => resetShadowKey(state.settings, k));
    Object.assign(state.settings, {
      topBarMode: DEFAULT_SETTINGS.topBarMode,
      topBarGap: DEFAULT_SETTINGS.topBarGap,
      showGmail: DEFAULT_SETTINGS.showGmail,
      showImages: DEFAULT_SETTINGS.showImages,
      showApps: DEFAULT_SETTINGS.showApps,
      showProfile: DEFAULT_SETTINGS.showProfile,
      profileTextColor: DEFAULT_SETTINGS.profileTextColor,
      profileAvatarColor: DEFAULT_SETTINGS.profileAvatarColor,
      popoverStyle: DEFAULT_SETTINGS.popoverStyle,
      popoverColor: DEFAULT_SETTINGS.popoverColor,
      popoverOpacity: DEFAULT_SETTINGS.popoverOpacity,
      popoverBlur: DEFAULT_SETTINGS.popoverBlur,
      popoverTintEnabled: DEFAULT_SETTINGS.popoverTintEnabled,
      popoverRadius: DEFAULT_SETTINGS.popoverRadius,
      popoverBorderVisible: DEFAULT_SETTINGS.popoverBorderVisible,
      appsPopoverWidth: DEFAULT_SETTINGS.appsPopoverWidth,
      appsPopoverMaxHeight: DEFAULT_SETTINGS.appsPopoverMaxHeight,
      profilePopoverWidth: DEFAULT_SETTINGS.profilePopoverWidth,
    });
    topbar.renderTopBar(state);
    topbar.applyPopoverStyles(state.settings);
    layout.applyLayout(state);
    renderSidePanel();
    setSelectedElement('topLinks');
    hooks.showToast('Top-right bar reset (profile kept) — click Save to keep');
  }

  function createElementCard(id, label, cfg) {
    const isExpanded = expandedCardIds.has(id);
    const card = document.createElement('div');
    card.className = 'element-card';
    if (selectedId === id) card.classList.add('is-selected');
    if (isExpanded) card.classList.add('is-expanded');
    card.dataset.cardId = id;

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
    titleSpan.textContent = label;

    nameBtn.appendChild(chevron);
    nameBtn.appendChild(titleSpan);
    nameBtn.addEventListener('click', () => {
      if (!isExpanded && !cfg.visible) {
        cfg.visible = true;
        layout.applyLayout(draftState);
      }
      toggleCardExpanded(id);
    });

    const toggleWrap = document.createElement('label');
    toggleWrap.className = 'toggle-switch';
    toggleWrap.title = `Show or hide ${label}`;

    const toggleInput = document.createElement('input');
    toggleInput.type = 'checkbox';
    toggleInput.checked = Boolean(cfg.visible);
    toggleInput.setAttribute('aria-label', `Show ${label}`);

    const track = document.createElement('span');
    track.className = 'toggle-track';

    toggleInput.addEventListener('change', () => {
      cfg.visible = toggleInput.checked;
      layout.applyLayout(draftState);
      if (cfg.visible) {
        setSelectedElement(id);
      } else if (selectedId === id) {
        setSelectedElement(null);
      }
    });

    toggleWrap.appendChild(toggleInput);
    toggleWrap.appendChild(track);
    top.appendChild(nameBtn);
    top.appendChild(toggleWrap);
    card.appendChild(top);

    if (isExpanded) {
      const sliderRow = document.createElement('div');
      sliderRow.className = 'element-slider-row';

      const sliderLabel = document.createElement('span');
      sliderLabel.className = 'element-slider-label';
      sliderLabel.textContent = 'Size';

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = 'element-slider';
      slider.min = String(MIN_SCALE);
      slider.max = String(MAX_SCALE);
      slider.step = '0.05';
      slider.value = String(cfg.scale);
      slider.setAttribute('aria-label', `${label} size`);

      const val = document.createElement('span');
      val.className = 'element-slider-value';
      val.textContent = `${Math.round(cfg.scale * 100)}%`;

      slider.addEventListener('input', () => {
        const nextScale = clampNumber(Number(slider.value), MIN_SCALE, MAX_SCALE);
        cfg.scale = nextScale;
        val.textContent = `${Math.round(nextScale * 100)}%`;
        layout.applyLayout(draftState);
      });

      sliderRow.appendChild(sliderLabel);
      sliderRow.appendChild(slider);
      sliderRow.appendChild(val);

      const resetElemBtn = document.createElement('button');
      resetElemBtn.type = 'button';
      resetElemBtn.className = 'mini-reset-btn';
      resetElemBtn.textContent = 'Reset';
      resetElemBtn.title = `Reset ${label} to default`;
      resetElemBtn.setAttribute('aria-label', `Reset ${label}`);
      resetElemBtn.addEventListener('click', () => {
        if (!draftState) return;
        if (id === 'topLinks') {
          resetTopBarAll(draftState);
          return;
        }
        if (id.startsWith('free:')) {
          const scId = id.slice(5);
          const defFree = createDefaultFreePositions(draftState.shortcuts)[scId];
          if (defFree) {
            cfg.xPct = defFree.xPct;
            cfg.yPct = defFree.yPct;
          }
          cfg.scale = 1;
          cfg.visible = true;
        } else if (DEFAULT_LAYOUT.elements[id]) {
          const def = DEFAULT_LAYOUT.elements[id];
          cfg.xPct = def.xPct;
          cfg.yPct = def.yPct;
          cfg.scale = def.scale;
          cfg.visible = def.visible;
          if (id === 'logo' || id === 'search' || id === 'shortcuts') {
            resetShadowKey(draftState.settings, id);
          }
        }
        layout.applyLayout(draftState);
        renderSidePanel();
        setSelectedElement(id);
        hooks.showToast(`${label} reset — click Save to keep`);
      });
      sliderRow.appendChild(resetElemBtn);

      card.appendChild(sliderRow);

      // Shadow controls for Logo, Search bar, and Shortcuts (Group mode)
      if ((id === 'logo' || id === 'search' || id === 'shortcuts') && draftState) {
        card.appendChild(buildShadowControl(id, label, draftState.settings, false));
      }

      // Extra controls inside the Top-right bar card
      if (id === 'topLinks' && draftState) {
        const sub = document.createElement('div');
        sub.className = 'topbar-sub-controls';

        // Group / Free position mode toggle
        const modeSeg = document.createElement('div');
        modeSeg.className = 'segmented';
        [
          ['group', 'Group'],
          ['free', 'Free'],
        ].forEach(([mode, text]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'segmented-btn';
          if (draftState.settings.topBarMode === mode) btn.classList.add('is-active');
          btn.textContent = text;
          btn.addEventListener('click', () => {
            if (draftState.settings.topBarMode === mode) return;
            if (mode === 'free') {
              topbar.captureGroupPositionsToFree(draftState);
            }
            draftState.settings.topBarMode = mode;
            topbar.renderTopBar(draftState);
            layout.applyLayout(draftState);
            renderSidePanel();
            setSelectedElement(mode === 'free' ? 'top:gmail' : 'topLinks');
          });
          modeSeg.appendChild(btn);
        });
        sub.appendChild(modeSeg);

        // Spacing slider when in Group mode
        if (draftState.settings.topBarMode !== 'free') {
          const gapRow = document.createElement('div');
          gapRow.className = 'element-slider-row';
          const gapLabel = document.createElement('span');
          gapLabel.className = 'element-slider-label';
          gapLabel.textContent = 'Gap';
          const gapSlider = document.createElement('input');
          gapSlider.type = 'range';
          gapSlider.className = 'element-slider';
          gapSlider.min = '4';
          gapSlider.max = '48';
          gapSlider.step = '1';
          gapSlider.value = String(draftState.settings.topBarGap ?? 18);
          gapSlider.setAttribute('aria-label', 'Top bar spacing');
          const gapVal = document.createElement('span');
          gapVal.className = 'element-slider-value';
          gapVal.textContent = `${draftState.settings.topBarGap ?? 18}px`;
          gapSlider.addEventListener('input', () => {
            const nextGap = Number(gapSlider.value);
            draftState.settings.topBarGap = nextGap;
            gapVal.textContent = `${nextGap}px`;
            const grp = document.getElementById('el-topLinks');
            if (grp) grp.style.setProperty('--topbar-gap', `${nextGap}px`);
            layout.applyLayout(draftState);
          });
          gapRow.appendChild(gapLabel);
          gapRow.appendChild(gapSlider);
          gapRow.appendChild(gapVal);
          sub.appendChild(gapRow);
        }

        // Individual On/Off toggles for Gmail, Images, Google Apps (9 dots), Profile avatar
        const keyMap = {
          gmail: 'showGmail',
          images: 'showImages',
          apps: 'showApps',
          profile: 'showProfile',
        };
        TOP_BAR_ITEMS.forEach((itemMeta) => {
          const settingKey = keyMap[itemMeta.id];
          const row = document.createElement('div');
          row.className = 'topbar-item-toggle';
          const span = document.createElement('span');
          span.textContent = itemMeta.label;

          const sw = document.createElement('label');
          sw.className = 'toggle-switch';
          sw.title = `Show or hide ${itemMeta.label}`;
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = Boolean(draftState.settings[settingKey]);
          cb.setAttribute('aria-label', `Show ${itemMeta.label}`);
          const tr = document.createElement('span');
          tr.className = 'toggle-track';
          cb.addEventListener('change', () => {
            draftState.settings[settingKey] = cb.checked;
            if (draftState.layout.freeTopBar?.[itemMeta.id]) {
              draftState.layout.freeTopBar[itemMeta.id].visible = cb.checked;
            }
            topbar.renderTopBar(draftState);
            layout.applyLayout(draftState);
            if (draftState.settings.topBarMode === 'free') {
              renderSidePanel();
            }
          });
          sw.appendChild(cb);
          sw.appendChild(tr);
          row.appendChild(span);
          row.appendChild(sw);
          sub.appendChild(row);

          if (draftState.settings.topBarMode === 'free' && draftState.settings[settingKey]) {
            const freeCfg = draftState.layout.freeTopBar[itemMeta.id];
            if (freeCfg) {
              const sRow = document.createElement('div');
              sRow.className = 'topbar-free-size-row';
              const sLbl = document.createElement('span');
              sLbl.className = 'element-slider-label';
              sLbl.textContent = 'Size';
              const sInp = document.createElement('input');
              sInp.type = 'range';
              sInp.className = 'element-slider';
              sInp.min = String(MIN_SCALE);
              sInp.max = String(MAX_SCALE);
              sInp.step = '0.05';
              sInp.value = String(freeCfg.scale);
              sInp.setAttribute('aria-label', `${itemMeta.label} size`);
              const sOut = document.createElement('span');
              sOut.className = 'element-slider-value';
              sOut.textContent = `${Math.round(freeCfg.scale * 100)}%`;
              sInp.addEventListener('input', () => {
                freeCfg.scale = clampNumber(Number(sInp.value), MIN_SCALE, MAX_SCALE);
                sOut.textContent = `${Math.round(freeCfg.scale * 100)}%`;
                layout.applyLayout(draftState);
              });
              sRow.appendChild(sLbl);
              sRow.appendChild(sInp);
              sRow.appendChild(sOut);

              const fReset = document.createElement('button');
              fReset.type = 'button';
              fReset.className = 'mini-reset-btn';
              fReset.textContent = 'Reset';
              fReset.title = `Reset ${itemMeta.label} to default size and position`;
              fReset.setAttribute('aria-label', `Reset ${itemMeta.label}`);
              fReset.addEventListener('click', () => {
                draftState.settings[settingKey] = true;
                resetShadowKey(draftState.settings, itemMeta.id);
                const def = DEFAULT_LAYOUT.freeTopBar[itemMeta.id];
                if (def) {
                  freeCfg.xPct = def.xPct;
                  freeCfg.yPct = def.yPct;
                  freeCfg.scale = def.scale;
                  freeCfg.visible = def.visible;
                } else {
                  freeCfg.scale = 1;
                  freeCfg.visible = true;
                }
                topbar.renderTopBar(draftState);
                layout.applyLayout(draftState);
                renderSidePanel();
                hooks.showToast(`${itemMeta.label} reset — click Save to keep`);
              });
              sRow.appendChild(fReset);

              sub.appendChild(sRow);
            }
          }

          if (draftState.settings[settingKey]) {
            sub.appendChild(buildShadowControl(itemMeta.id, itemMeta.label, draftState.settings, true));
          }
        });

        // Avatar photo upload for the Google Account button (optional, stored locally)
        const avatarField = document.createElement('div');
        avatarField.className = 'panel-field';
        avatarField.style.paddingTop = '6px';
        avatarField.style.borderTop = '1px solid rgba(255, 255, 255, 0.08)';
        const avLabel = document.createElement('span');
        avLabel.className = 'panel-label';
        avLabel.textContent = 'Profile avatar photo';
        avatarField.appendChild(avLabel);

        const avBtns = document.createElement('div');
        avBtns.className = 'btn-row';
        const upPhotoBtn = document.createElement('button');
        upPhotoBtn.type = 'button';
        upPhotoBtn.className = 'btn';
        upPhotoBtn.style.flex = '1';
        upPhotoBtn.style.height = '30px';
        upPhotoBtn.style.fontSize = '12px';
        upPhotoBtn.textContent = 'Upload photo';
        upPhotoBtn.addEventListener('click', () => {
          const input = document.getElementById('avatar-file-input');
          if (input) input.click();
        });

        const clrPhotoBtn = document.createElement('button');
        clrPhotoBtn.type = 'button';
        clrPhotoBtn.className = 'btn btn-danger';
        clrPhotoBtn.style.height = '30px';
        clrPhotoBtn.style.fontSize = '12px';
        clrPhotoBtn.textContent = 'Clear';
        clrPhotoBtn.disabled = !media.hasAvatarPreview();
        clrPhotoBtn.addEventListener('click', () => {
          media.stageAvatarClear();
          draftState.settings.hasProfileAvatar = false;
          topbar.renderTopBar(draftState);
          layout.applyLayout(draftState);
          renderSidePanel();
        });

        avBtns.appendChild(upPhotoBtn);
        avBtns.appendChild(clrPhotoBtn);
        avatarField.appendChild(avBtns);

        sub.appendChild(avatarField);

        // Popover (Apps & Profile) dimensions & Glass / Colour / Clear styling
        const popSection = document.createElement('div');
        popSection.className = 'panel-field';
        popSection.style.paddingTop = '8px';
        popSection.style.borderTop = '1px solid rgba(255, 255, 255, 0.08)';

        const popTitle = document.createElement('span');
        popTitle.className = 'panel-label';
        popTitle.textContent = 'Apps & Profile popup style';
        popSection.appendChild(popTitle);

        const prevRow = document.createElement('div');
        prevRow.className = 'btn-row';
        const prevAppsBtn = document.createElement('button');
        prevAppsBtn.type = 'button';
        prevAppsBtn.className = 'btn';
        prevAppsBtn.style.flex = '1';
        prevAppsBtn.style.height = '28px';
        prevAppsBtn.style.fontSize = '11px';
        prevAppsBtn.textContent = 'Preview Apps';
        prevAppsBtn.addEventListener('click', () => topbar.previewPopover('apps'));
        const prevProfBtn = document.createElement('button');
        prevProfBtn.type = 'button';
        prevProfBtn.className = 'btn';
        prevProfBtn.style.flex = '1';
        prevProfBtn.style.height = '28px';
        prevProfBtn.style.fontSize = '11px';
        prevProfBtn.textContent = 'Preview Profile';
        prevProfBtn.addEventListener('click', () => topbar.previewPopover('profile'));
        prevRow.appendChild(prevAppsBtn);
        prevRow.appendChild(prevProfBtn);
        popSection.appendChild(prevRow);

        const s = draftState.settings;
        const popStyleSeg = document.createElement('div');
        popStyleSeg.className = 'segmented-3';
        [
          ['glass', 'Glass'],
          ['solid', 'Colour'],
          ['clear', 'Clear'],
        ].forEach(([mode, label]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'segmented-btn';
          if (s.popoverStyle === mode) b.classList.add('is-active');
          b.textContent = label;
          b.addEventListener('click', () => {
            s.popoverStyle = mode;
            if (mode === 'solid' && s.popoverOpacity < 20) s.popoverOpacity = 96;
            if (mode === 'glass' && !s.popoverTintEnabled) s.popoverOpacity = 0;
            topbar.applyPopoverStyles(s);
            renderSidePanel();
          });
          popStyleSeg.appendChild(b);
        });
        popSection.appendChild(popStyleSeg);

        const addPopSlider = (lbl, min, max, step, val, suffix, onChange) => {
          const r = document.createElement('div');
          r.className = 'element-slider-row';
          const lb = document.createElement('span');
          lb.className = 'box-slider-label';
          lb.textContent = lbl;
          const sl = document.createElement('input');
          sl.type = 'range';
          sl.className = 'element-slider';
          sl.min = String(min);
          sl.max = String(max);
          sl.step = String(step);
          sl.value = String(val);
          sl.setAttribute('aria-label', `Popup ${lbl}`);
          const out = document.createElement('span');
          out.className = 'element-slider-value';
          out.textContent = `${val}${suffix}`;
          sl.addEventListener('input', () => {
            const nv = Number(sl.value);
            out.textContent = `${nv}${suffix}`;
            onChange(nv);
            topbar.applyPopoverStyles(s);
          });
          r.appendChild(lb);
          r.appendChild(sl);
          r.appendChild(out);
          popSection.appendChild(r);
        };

        addPopSlider('Apps W', 260, 460, 4, s.appsPopoverWidth ?? 340, 'px', (v) => { s.appsPopoverWidth = v; });
        addPopSlider('Apps H', 260, 640, 4, s.appsPopoverMaxHeight ?? 490, 'px', (v) => { s.appsPopoverMaxHeight = v; });
        addPopSlider('Prof W', 260, 460, 4, s.profilePopoverWidth ?? 348, 'px', (v) => { s.profilePopoverWidth = v; });
        addPopSlider('Radius', 8, 40, 1, s.popoverRadius ?? 28, 'px', (v) => { s.popoverRadius = v; });

        if (s.popoverStyle === 'glass') {
          addPopSlider('Blur', 0, 32, 1, s.popoverBlur ?? 18, 'px', (v) => { s.popoverBlur = v; });
        }

        if (s.popoverStyle !== 'clear') {
          const cRow = document.createElement('div');
          cRow.className = 'color-row';
          const cp = document.createElement('input');
          cp.type = 'color';
          cp.className = 'color-picker';
          cp.value = s.popoverColor || '#28292c';
          cp.setAttribute('aria-label', 'Popup colour');
          const hx = document.createElement('input');
          hx.type = 'text';
          hx.className = 'panel-input';
          hx.maxLength = 7;
          hx.value = s.popoverStyle === 'glass' && !s.popoverTintEnabled ? '' : (s.popoverColor || '#28292c');
          hx.placeholder = s.popoverStyle === 'glass' ? 'No tint' : '#28292c';
          hx.setAttribute('aria-label', 'Popup hex colour');

          const rstBtn = document.createElement('button');
          rstBtn.type = 'button';
          rstBtn.className = 'btn link-clear-btn';
          rstBtn.textContent = 'Reset';
          rstBtn.classList.toggle('hidden', s.popoverStyle !== 'glass');
          rstBtn.disabled = !s.popoverTintEnabled;
          rstBtn.addEventListener('click', () => {
            s.popoverTintEnabled = false;
            s.popoverOpacity = 0;
            topbar.applyPopoverStyles(s);
            renderSidePanel();
          });

          const applyPopColor = (hexVal) => {
            s.popoverColor = hexVal;
            if (s.popoverStyle === 'glass') {
              s.popoverTintEnabled = true;
              if (s.popoverOpacity <= 0) s.popoverOpacity = 32;
            }
            rstBtn.disabled = false;
            topbar.applyPopoverStyles(s);
          };
          cp.addEventListener('input', () => {
            hx.value = cp.value;
            applyPopColor(cp.value);
          });
          hx.addEventListener('input', () => {
            const raw = hx.value.trim();
            if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
              cp.value = raw;
              applyPopColor(raw);
            }
          });
          cRow.appendChild(cp);
          cRow.appendChild(hx);
          cRow.appendChild(rstBtn);
          popSection.appendChild(cRow);

          if (s.popoverStyle === 'solid' || s.popoverTintEnabled) {
            addPopSlider('Opacity', 0, 100, 1, s.popoverOpacity ?? 96, '%', (v) => { s.popoverOpacity = v; });
          }
        }

        const pbRow = document.createElement('label');
        pbRow.className = 'box-toggle-row';
        pbRow.textContent = 'Show popup border';
        const pbChk = document.createElement('input');
        pbChk.type = 'checkbox';
        pbChk.checked = Boolean(s.popoverBorderVisible);
        pbChk.addEventListener('change', () => {
          s.popoverBorderVisible = pbChk.checked;
          topbar.applyPopoverStyles(s);
        });
        pbRow.appendChild(pbChk);
        popSection.appendChild(pbRow);

        const resetPopBtn = document.createElement('button');
        resetPopBtn.type = 'button';
        resetPopBtn.className = 'btn btn-full btn-subtle-reset';
        resetPopBtn.textContent = 'Reset popup style';
        resetPopBtn.addEventListener('click', () => {
          Object.assign(s, {
            popoverStyle: DEFAULT_SETTINGS.popoverStyle,
            popoverColor: DEFAULT_SETTINGS.popoverColor,
            popoverOpacity: DEFAULT_SETTINGS.popoverOpacity,
            popoverBlur: DEFAULT_SETTINGS.popoverBlur,
            popoverTintEnabled: DEFAULT_SETTINGS.popoverTintEnabled,
            popoverRadius: DEFAULT_SETTINGS.popoverRadius,
            popoverBorderVisible: DEFAULT_SETTINGS.popoverBorderVisible,
            appsPopoverWidth: DEFAULT_SETTINGS.appsPopoverWidth,
            appsPopoverMaxHeight: DEFAULT_SETTINGS.appsPopoverMaxHeight,
            profilePopoverWidth: DEFAULT_SETTINGS.profilePopoverWidth,
          });
          topbar.applyPopoverStyles(s);
          renderSidePanel();
          hooks.showToast('Popup style reset — click Save to keep');
        });
        popSection.appendChild(resetPopBtn);

        sub.appendChild(popSection);

        const resetTopBarBtn = document.createElement('button');
        resetTopBarBtn.type = 'button';
        resetTopBarBtn.className = 'btn btn-full btn-subtle-reset';
        resetTopBarBtn.textContent = 'Reset Top-right bar';
        resetTopBarBtn.addEventListener('click', () => resetTopBarAll(draftState));
        sub.appendChild(resetTopBarBtn);

        card.appendChild(sub);
      }
    }

    return card;
  }

  function makeCopyName(name, fallback = 'Item') {
    const base = String(name || fallback).trim().replace(/\s+Copy(?:\s+\d+)?$/i, '').trim() || fallback;
    return `${base} Copy`.slice(0, 32);
  }

  function offsetCopyPct(val) {
    const next = Number(val ?? 50) + 3;
    return next > 90 ? clampNumber(Number(val ?? 50) - 3, 10, 90) : Number(next.toFixed(2));
  }

  async function duplicateBox(boxId) {
    if (!draftState || !Array.isArray(draftState.boxes)) return;
    const idx = draftState.boxes.findIndex((b) => b.id === boxId);
    if (idx === -1) return;
    const src = draftState.boxes[idx];
    const copy = clone(src);
    copy.id = makeId('box');
    copy.name = makeCopyName(src.name, 'Shape');
    copy.xPct = offsetCopyPct(src.xPct);
    copy.yPct = offsetCopyPct(src.yPct);

    const newEntries = [];
    const srcEntries = Array.isArray(src.mediaEntries) ? src.mediaEntries : [];
    for (const entry of srcEntries) {
      const newEntryId = makeId('bm');
      const copied = await media.cloneBoxMediaEntry(src.id, entry.id, copy.id, newEntryId);
      if (copied) {
        newEntries.push({ ...clone(entry), id: newEntryId });
      }
    }
    copy.mediaEntries = newEntries;
    copy.hasMedia = newEntries.length > 0;
    copy.mediaType = newEntries.length > 0 ? newEntries[0].type : 'none';

    draftState.boxes.splice(idx + 1, 0, copy);
    selectedId = `box:${copy.id}`;
    expandedCardIds.add(selectedId);
    boxes.renderBoxes(draftState, selectedId);
    layout.applyLayout(draftState);
    renderSidePanel();
    updateDragBadge();
    setStatusMessage('box-status', 'Shape duplicated with all settings — click Save to keep', true);
  }

  async function duplicateMediaItem(itemId) {
    if (!draftState || !Array.isArray(draftState.mediaItems)) return;
    const idx = draftState.mediaItems.findIndex((m) => m.id === itemId);
    if (idx === -1) return;
    const src = draftState.mediaItems[idx];
    const copy = clone(src);
    copy.id = makeId('media');
    copy.name = makeCopyName(src.name, 'Media');
    copy.xPct = offsetCopyPct(src.xPct);
    copy.yPct = offsetCopyPct(src.yPct);

    const copied = await media.cloneStandaloneMedia(src.id, copy.id);
    copy.hasMedia = copied;
    if (!copied) copy.mediaType = 'none';

    draftState.mediaItems.splice(idx + 1, 0, copy);
    selectedId = `media:${copy.id}`;
    expandedCardIds.add(selectedId);
    items.renderMediaItems(draftState, selectedId);
    layout.applyLayout(draftState);
    renderSidePanel();
    updateDragBadge();
    setStatusMessage('media-items-status', 'Media duplicated with all settings — click Save to keep', true);
  }

  function duplicateTextItem(itemId) {
    if (!draftState || !Array.isArray(draftState.textItems)) return;
    const idx = draftState.textItems.findIndex((t) => t.id === itemId);
    if (idx === -1) return;
    const src = draftState.textItems[idx];
    const copy = clone(src);
    copy.id = makeId('text');
    copy.name = makeCopyName(src.name, 'Text');
    copy.xPct = offsetCopyPct(src.xPct);
    copy.yPct = offsetCopyPct(src.yPct);

    draftState.textItems.splice(idx + 1, 0, copy);
    selectedId = `text:${copy.id}`;
    expandedCardIds.add(selectedId);
    items.renderTextItems(draftState, selectedId);
    layout.applyLayout(draftState);
    renderSidePanel();
    updateDragBadge();
    hooks.showToast('Text duplicated — click Save to keep');
  }

  function renderSidePanel() {
    if (!draftState) return;

    const elementsList = document.getElementById('panel-elements-list');
    const freeList = document.getElementById('panel-free-shortcuts-list');
    const groupBtn = document.getElementById('shortcut-mode-group');
    const freeBtn = document.getElementById('shortcut-mode-free');
    const logoTextBtn = document.getElementById('logo-mode-text');
    const logoImgBtn = document.getElementById('logo-mode-image');
    const logoTextControls = document.getElementById('logo-text-controls');
    const logoImgControls = document.getElementById('logo-image-controls');
    const logoTextInput = document.getElementById('logo-text-input');
    const logoColorInput = document.getElementById('logo-color-input');
    const logoColorHex = document.getElementById('logo-color-hex');
    const logoClearBtn = document.getElementById('logo-clear-btn');
    const bgClearBtn = document.getElementById('bg-clear-btn');
    const resetAllMediaBtn = document.getElementById('reset-all-media-btn');
    const resetAllTextBtn = document.getElementById('reset-all-text-btn');

    if (resetAllMediaBtn) {
      resetAllMediaBtn.classList.toggle('hidden', (draftState.mediaItems || []).length === 0);
    }
    if (resetAllTextBtn) {
      resetAllTextBtn.classList.toggle('hidden', (draftState.textItems || []).length === 0);
    }

    const isFree = draftState.settings.shortcutMode === 'free';

    if (elementsList) {
      elementsList.textContent = '';
      ELEMENT_META.forEach(({ id, label }) => {
        if (id === 'shortcuts' && isFree) return;
        const cfg = draftState.layout.elements[id];
        elementsList.appendChild(createElementCard(id, label, cfg));
      });
    }

    if (groupBtn) groupBtn.classList.toggle('is-active', !isFree);
    if (freeBtn) freeBtn.classList.toggle('is-active', isFree);

    if (freeList) {
      freeList.textContent = '';
      freeList.classList.toggle('hidden', !isFree);
      if (isFree) {
        draftState.shortcuts.forEach((sc) => {
          if (!draftState.layout.freeShortcuts[sc.id]) {
            draftState.layout.freeShortcuts[sc.id] = { xPct: 50, yPct: 60, scale: 1, visible: true };
          }
          freeList.appendChild(
            createElementCard(`free:${sc.id}`, sc.name, draftState.layout.freeShortcuts[sc.id])
          );
        });
      }
    }

    const scShadowSlot = document.getElementById('panel-shortcuts-shadow-slot');
    if (scShadowSlot) {
      scShadowSlot.textContent = '';
      scShadowSlot.classList.toggle('hidden', !isFree);
      if (isFree) {
        scShadowSlot.appendChild(buildShadowControl('shortcuts', 'Shortcuts', draftState.settings, false));
      }
    }

    const isLogoImage = draftState.settings.logoMode === 'image';
    if (logoTextBtn) logoTextBtn.classList.toggle('is-active', !isLogoImage);
    if (logoImgBtn) logoImgBtn.classList.toggle('is-active', isLogoImage);
    if (logoTextControls) logoTextControls.classList.toggle('hidden', isLogoImage);
    if (logoImgControls) logoImgControls.classList.toggle('hidden', !isLogoImage);

    if (logoTextInput) logoTextInput.value = draftState.settings.logoText;
    if (logoColorInput) logoColorInput.value = draftState.settings.logoColor;
    if (logoColorHex) logoColorHex.value = draftState.settings.logoColor;
    if (logoClearBtn) logoClearBtn.disabled = !media.hasCustomLogoPreview();
    if (bgClearBtn) bgClearBtn.disabled = !media.hasCustomBgPreview();

    boxes.renderBoxesPanel(draftState, selectedId, expandedCardIds, {
      onSelect: (id) => setSelectedElement(id, true),
      onToggleExpand: (id) => toggleCardExpanded(id),
      onLayoutChange: (box) => {
        const el = layout.getElementDom(`box:${box.id}`);
        if (el) {
          el.style.width = `${box.width}px`;
          el.style.height = `${box.height}px`;
        }
        layout.applySingleElement(el, box);
        updateDragBadge();
      },
      onDelete: (boxId) => {
        const target = (draftState.boxes || []).find((b) => b.id === boxId);
        media.stageBoxDeleteAll(target);
        draftState.boxes = (draftState.boxes || []).filter((b) => b.id !== boxId);
        expandedCardIds.delete(`box:${boxId}`);
        if (selectedId === `box:${boxId}`) {
          selectedId = null;
        }
        boxes.renderBoxes(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
        updateDragBadge();
      },
      onUploadMedia: (boxId) => {
        pendingBoxUploadId = boxId;
        pendingBoxReplaceEntryId = null;
        const input = document.getElementById('box-file-input');
        if (input) {
          input.multiple = true;
          input.click();
        }
      },
      onReplaceMediaEntry: (boxId, entryId) => {
        pendingBoxUploadId = boxId;
        pendingBoxReplaceEntryId = entryId;
        const input = document.getElementById('box-file-input');
        if (input) {
          input.multiple = false;
          input.click();
        }
      },
      onDuplicate: (boxId) => {
        duplicateBox(boxId).catch((err) => {
          console.error('Failed to duplicate shape:', err);
          setStatusMessage('box-status', 'Could not duplicate shape', false);
        });
      },
      onClearMedia: (boxId) => {
        const box = (draftState.boxes || []).find((b) => b.id === boxId);
        if (box) {
          media.stageBoxDeleteAll(box);
          box.mediaEntries = [];
          box.hasMedia = false;
          box.mediaType = 'none';
        }
        boxes.renderBoxes(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
        setStatusMessage('box-status', 'Shape media cleared — click Save to keep', true);
      },
      onRemoveMediaEntry: (boxId, entryId) => {
        const box = (draftState.boxes || []).find((b) => b.id === boxId);
        if (!box) return;
        media.stageBoxMediaEntryDelete(boxId, entryId);
        box.mediaEntries = (box.mediaEntries || []).filter((e) => e.id !== entryId);
        box.hasMedia = box.mediaEntries.length > 0;
        box.mediaType = box.mediaEntries.length > 0 ? box.mediaEntries[0].type : 'none';
        boxes.renderBoxes(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
        setStatusMessage('box-status', 'Media item removed — click Save to keep', true);
      },
      onMoveMediaEntry: (boxId, index, delta) => {
        const box = (draftState.boxes || []).find((b) => b.id === boxId);
        if (!box || !Array.isArray(box.mediaEntries)) return;
        const nextIdx = index + delta;
        if (nextIdx < 0 || nextIdx >= box.mediaEntries.length) return;
        const [moved] = box.mediaEntries.splice(index, 1);
        box.mediaEntries.splice(nextIdx, 0, moved);
        boxes.renderBoxes(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
      },
      onResetBox: (boxId) => {
        const box = (draftState.boxes || []).find((b) => b.id === boxId);
        if (!box) return;
        boxes.resetBoxToDefault(box);
        boxes.renderBoxes(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
        updateDragBadge();
        setStatusMessage('box-status', 'Shape reset (content corner & border length kept)', true);
      },
      onRerenderPanel: () => renderSidePanel(),
      onBadgeUpdate: () => updateDragBadge(),
    });

    items.renderMediaItemsPanel(draftState, selectedId, expandedCardIds, {
      onSelect: (id) => setSelectedElement(id, true),
      onToggleExpand: (id) => toggleCardExpanded(id),
      onLayoutChange: (item) => {
        const el = layout.getElementDom(`media:${item.id}`);
        layout.applySingleElement(el, item);
        updateDragBadge();
      },
      onDelete: (itemId) => {
        draftState.mediaItems = (draftState.mediaItems || []).filter((m) => m.id !== itemId);
        media.stageStandaloneMediaClear(itemId);
        expandedCardIds.delete(`media:${itemId}`);
        if (selectedId === `media:${itemId}`) selectedId = null;
        items.renderMediaItems(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
        updateDragBadge();
      },
      onReplaceMedia: (itemId) => {
        pendingStandaloneUploadId = itemId;
        const input = document.getElementById('standalone-media-file-input');
        if (input) input.click();
      },
      onDuplicate: (itemId) => {
        duplicateMediaItem(itemId).catch((err) => {
          console.error('Failed to duplicate media:', err);
          setStatusMessage('media-items-status', 'Could not duplicate media', false);
        });
      },
      onStatus: (statusId, msg) => setStatusMessage(statusId, msg, true),
      onRerenderPanel: () => renderSidePanel(),
      onBadgeUpdate: () => updateDragBadge(),
    });

    items.renderTextItemsPanel(draftState, selectedId, expandedCardIds, {
      onSelect: (id) => setSelectedElement(id, true),
      onToggleExpand: (id) => toggleCardExpanded(id),
      onLayoutChange: (item) => {
        const el = layout.getElementDom(`text:${item.id}`);
        layout.applySingleElement(el, item);
        updateDragBadge();
      },
      onDelete: (itemId) => {
        draftState.textItems = (draftState.textItems || []).filter((t) => t.id !== itemId);
        expandedCardIds.delete(`text:${itemId}`);
        if (selectedId === `text:${itemId}`) selectedId = null;
        items.renderTextItems(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
        updateDragBadge();
      },
      onDuplicate: (itemId) => duplicateTextItem(itemId),
      onRerenderPanel: () => renderSidePanel(),
    });
  }

  function setStatusMessage(id, text, isInfo = false) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!text) {
      el.textContent = '';
      el.classList.add('hidden');
      return;
    }
    el.textContent = text;
    el.classList.toggle('is-info', Boolean(isInfo));
    el.classList.remove('hidden');
  }

  function enterEditMode() {
    if (editMode) return;
    editMode = true;
    draftState = clone(hooks.getSavedState());

    document.body.classList.add('edit-mode');
    const panel = document.getElementById('editor-panel');
    if (panel) panel.setAttribute('aria-hidden', 'false');
    applyPanelPos();

    setStatusMessage('logo-status', '');
    setStatusMessage('bg-status', '');
    setStatusMessage('box-status', '');
    setStatusMessage('media-items-status', '');

    topbar.closePopovers();
    shortcuts.renderShortcuts(draftState);
    topbar.renderTopBar(draftState);
    boxes.renderBoxes(draftState, null);
    items.renderMediaItems(draftState, null);
    items.renderTextItems(draftState, null);
    layout.applyLayout(draftState);
    renderSidePanel();

    const firstVisible = layout.getActiveElementIds(draftState).find((id) => {
      const cfg = layout.getElementConfig(draftState, id);
      return cfg && cfg.visible;
    });
    expandedCardIds.clear();
    setSelectedElement(firstVisible || null, false);
  }

  function exitEditMode() {
    editMode = false;
    draftState = null;
    dragState = null;
    resizeState = null;
    cropState = null;
    cornerScaleState = null;
    panelDragState = null;
    pendingBoxUploadId = null;
    pendingBoxReplaceEntryId = null;
    pendingStandaloneUploadId = null;
    expandedCardIds.clear();
    topbar.closePopovers();
    layout.setGuides(false, false);

    document.body.classList.remove('edit-mode');
    const panel = document.getElementById('editor-panel');
    if (panel) {
      panel.classList.remove('is-dragging-panel');
      panel.setAttribute('aria-hidden', 'true');
    }

    setSelectedElement(null);
    updateDragBadge();
  }

  async function saveEditChanges() {
    if (!editMode || !draftState) return;
    const saveBtn = document.getElementById('editor-save-btn');
    if (saveBtn) saveBtn.disabled = true;

    try {
      await media.commitPending(draftState.settings, draftState.boxes, draftState.mediaItems);
      await hooks.commitSavedState(draftState);
      exitEditMode();
      const saved = hooks.getSavedState();
      shortcuts.renderShortcuts(saved);
      topbar.renderTopBar(saved);
      boxes.renderBoxes(saved, null);
      items.renderMediaItems(saved, null);
      items.renderTextItems(saved, null);
      media.renderLogo(saved.settings);
      layout.applyLayout(saved);
      hooks.showToast('Layout saved');
    } catch (err) {
      console.error('Failed to save changes:', err);
      hooks.showToast('Could not save changes');
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  function cancelEditChanges() {
    if (!editMode) return;
    const saved = hooks.getSavedState();
    media.discardPending(saved.settings);
    exitEditMode();
    shortcuts.renderShortcuts(saved);
    topbar.renderTopBar(saved);
    boxes.renderBoxes(saved, null);
    items.renderMediaItems(saved, null);
    items.renderTextItems(saved, null);
    media.renderLogo(saved.settings);
    layout.applyLayout(saved);
    hooks.showToast('Changes discarded');
  }

  function resetDraftLayout() {
    if (!editMode || !draftState) return;
    const defaults = createDefaultState();
    draftState.layout.elements = clone(defaults.layout.elements);
    draftState.layout.freeShortcuts = createDefaultFreePositions(draftState.shortcuts);
    draftState.layout.freeTopBar = clone(defaults.layout.freeTopBar);
    topbar.renderTopBar(draftState);
    layout.applyLayout(draftState);
    renderSidePanel();
    updateDragBadge();
    hooks.showToast('Layout reset — click Save to keep');
  }

  function onShortcutsMutated() {
    const state = getActiveState();
    if (!state) return;
    shortcuts.renderShortcuts(state);
    layout.applyLayout(state);
    if (editMode) {
      renderSidePanel();
      if (selectedId && !layout.getElementConfig(draftState, selectedId)) {
        setSelectedElement(null);
      } else if (selectedId) {
        setSelectedElement(selectedId);
      }
    }
  }

  function handlePointerDown(event) {
    if (!editMode || !draftState || event.button !== 0) return;

    // Middle-edge crop bar for Media (no box)
    const cropHandleEl = event.target.closest('.media-crop-handle');
    if (cropHandleEl) {
      const targetEl = cropHandleEl.closest('.custom-media-item');
      const elementId = targetEl?.dataset.elementId;
      const edge = cropHandleEl.dataset.cropEdge;
      if (!targetEl || !elementId || !edge) return;

      const targetCfg = layout.getElementConfig(draftState, elementId);
      const baseW = Number(targetEl.dataset.baseW) || 0;
      const baseH = Number(targetEl.dataset.baseH) || 0;
      if (!targetCfg || baseW <= 0 || baseH <= 0) return;

      event.preventDefault();
      event.stopPropagation();

      setSelectedElement(elementId, true);
      const rect = targetEl.getBoundingClientRect();
      cropState = {
        target: targetCfg,
        el: targetEl,
        edge,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startLeft: rect.left,
        startRight: rect.right,
        startTop: rect.top,
        startBottom: rect.bottom,
        baseW,
        baseH,
        startCropTop: Number(targetCfg.cropTop || 0),
        startCropRight: Number(targetCfg.cropRight || 0),
        startCropBottom: Number(targetCfg.cropBottom || 0),
        startCropLeft: Number(targetCfg.cropLeft || 0),
      };
      targetEl.classList.add('is-cropping');
      try {
        cropHandleEl.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      return;
    }

    // Corner resize handle for Media (no box) — scales whole content proportionally from opposite corner
    const cornerHandleEl = event.target.closest('.media-corner-handle');
    if (cornerHandleEl) {
      const targetEl = cornerHandleEl.closest('.custom-media-item');
      const elementId = targetEl?.dataset.elementId;
      const corner = cornerHandleEl.dataset.scaleCorner;
      if (!targetEl || !elementId || !corner) return;

      const targetCfg = layout.getElementConfig(draftState, elementId);
      if (!targetCfg) return;

      event.preventDefault();
      event.stopPropagation();

      setSelectedElement(elementId, true);
      const rect = targetEl.getBoundingClientRect();
      const startScale = Number(targetCfg.scale || 1);
      const anchorX = corner === 'nw' || corner === 'sw' ? rect.right : rect.left;
      const anchorY = corner === 'nw' || corner === 'ne' ? rect.bottom : rect.top;
      const startCornerX = corner === 'nw' || corner === 'sw' ? rect.left : rect.right;
      const startCornerY = corner === 'nw' || corner === 'ne' ? rect.top : rect.bottom;
      const dx = startCornerX - anchorX;
      const dy = startCornerY - anchorY;
      const startDist = Math.max(1, Math.hypot(dx, dy));

      cornerScaleState = {
        target: targetCfg,
        el: targetEl,
        corner,
        pointerId: event.pointerId,
        startScale,
        anchorX,
        anchorY,
        ux: dx / startDist,
        uy: dy / startDist,
        startDist,
        unscaledW: rect.width / startScale,
        unscaledH: rect.height / startScale,
      };
      targetEl.classList.add('is-resizing');
      try {
        cornerHandleEl.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      return;
    }

    // Edge resize handle for custom boxes and standalone media items (left/right/top/bottom)
    const handleEl = event.target.closest('.box-resize-handle');
    if (handleEl) {
      const targetEl = handleEl.closest('.custom-box, .custom-media-item');
      const elementId = targetEl?.dataset.elementId;
      const edge = handleEl.dataset.resizeEdge;
      if (!targetEl || !elementId || !edge) return;

      const isMediaItem = elementId.startsWith('media:');
      const targetCfg = layout.getElementConfig(draftState, elementId);
      if (!targetCfg) return;

      event.preventDefault();
      event.stopPropagation();

      setSelectedElement(elementId, true);
      const rect = targetEl.getBoundingClientRect();
      resizeState = {
        target: targetCfg,
        isMediaItem,
        el: targetEl,
        edge,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startLeft: rect.left,
        startRight: rect.right,
        startTop: rect.top,
        startBottom: rect.bottom,
        minW: isMediaItem ? MIN_MEDIA_WIDTH : MIN_BOX_WIDTH,
        maxW: isMediaItem ? MAX_MEDIA_WIDTH : MAX_BOX_WIDTH,
        minH: isMediaItem ? MIN_MEDIA_HEIGHT : MIN_BOX_HEIGHT,
        maxH: isMediaItem ? MAX_MEDIA_HEIGHT : MAX_BOX_HEIGHT,
      };
      targetEl.classList.add('is-resizing');
      try {
        handleEl.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      return;
    }

    const itemEl = event.target.closest('.layout-item');
    if (!itemEl) return;

    const id = itemEl.dataset.elementId;
    const cfg = id ? layout.getElementConfig(draftState, id) : null;
    if (!id || !cfg || !cfg.visible) return;

    event.preventDefault();
    event.stopPropagation();

    setSelectedElement(id, true);

    const rect = itemEl.getBoundingClientRect();
    const currentCenterX = rect.left + rect.width / 2;
    const currentCenterY = rect.top + rect.height / 2;

    dragState = {
      id,
      el: itemEl,
      cfg,
      pointerId: event.pointerId,
      offsetX: event.clientX - currentCenterX,
      offsetY: event.clientY - currentCenterY,
    };

    itemEl.classList.add('is-dragging');
    try {
      itemEl.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  }

  function handlePointerMove(event) {
    if (cropState && event.pointerId === cropState.pointerId) {
      event.preventDefault();
      const {
        target,
        el,
        edge,
        startX,
        startY,
        startLeft,
        startRight,
        startTop,
        startBottom,
        baseW,
        baseH,
        startCropTop,
        startCropRight,
        startCropBottom,
        startCropLeft,
      } = cropState;
      const scale = Number(target.scale || 1);
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;

      let centerX = (startLeft + startRight) / 2;
      let centerY = (startTop + startBottom) / 2;

      if (edge === 'left') {
        const deltaPct = (dx / Math.max(1, baseW * scale)) * 100;
        const maxCrop = Math.max(0, 90 - Number(target.cropRight || 0));
        target.cropLeft = Number(clampNumber(startCropLeft + deltaPct, 0, Math.min(85, maxCrop)).toFixed(2));
        const visW = baseW * (1 - (target.cropLeft + Number(target.cropRight || 0)) / 100);
        centerX = startRight - (visW * scale) / 2;
      } else if (edge === 'right') {
        const deltaPct = (-dx / Math.max(1, baseW * scale)) * 100;
        const maxCrop = Math.max(0, 90 - Number(target.cropLeft || 0));
        target.cropRight = Number(clampNumber(startCropRight + deltaPct, 0, Math.min(85, maxCrop)).toFixed(2));
        const visW = baseW * (1 - (Number(target.cropLeft || 0) + target.cropRight) / 100);
        centerX = startLeft + (visW * scale) / 2;
      } else if (edge === 'top') {
        const deltaPct = (dy / Math.max(1, baseH * scale)) * 100;
        const maxCrop = Math.max(0, 90 - Number(target.cropBottom || 0));
        target.cropTop = Number(clampNumber(startCropTop + deltaPct, 0, Math.min(85, maxCrop)).toFixed(2));
        const visH = baseH * (1 - (target.cropTop + Number(target.cropBottom || 0)) / 100);
        centerY = startBottom - (visH * scale) / 2;
      } else if (edge === 'bottom') {
        const deltaPct = (-dy / Math.max(1, baseH * scale)) * 100;
        const maxCrop = Math.max(0, 90 - Number(target.cropTop || 0));
        target.cropBottom = Number(clampNumber(startCropBottom + deltaPct, 0, Math.min(85, maxCrop)).toFixed(2));
        const visH = baseH * (1 - (Number(target.cropTop || 0) + target.cropBottom) / 100);
        centerY = startTop + (visH * scale) / 2;
      }

      items.applyMediaCropGeometry(el, target);
      el.style.left = `${centerX}px`;
      el.style.top = `${centerY}px`;
      const pct = layout.pxToPct(centerX, centerY);
      target.xPct = pct.xPct;
      target.yPct = pct.yPct;
      updateDragBadge();
      return;
    }

    if (cornerScaleState && event.pointerId === cornerScaleState.pointerId) {
      event.preventDefault();
      const {
        target,
        el,
        corner,
        startScale,
        anchorX,
        anchorY,
        ux,
        uy,
        startDist,
        unscaledW,
        unscaledH,
      } = cornerScaleState;
      const proj = (event.clientX - anchorX) * ux + (event.clientY - anchorY) * uy;
      const ratio = proj / startDist;
      const nextScale = clampNumber(Number((startScale * ratio).toFixed(3)), MIN_BOX_SCALE, MAX_SCALE);
      target.scale = nextScale;

      const newW = unscaledW * nextScale;
      const newH = unscaledH * nextScale;
      const centerX = corner === 'nw' || corner === 'sw' ? anchorX - newW / 2 : anchorX + newW / 2;
      const centerY = corner === 'nw' || corner === 'ne' ? anchorY - newH / 2 : anchorY + newH / 2;

      el.style.setProperty('--item-scale', String(nextScale));
      el.style.left = `${centerX}px`;
      el.style.top = `${centerY}px`;
      const pct = layout.pxToPct(centerX, centerY);
      target.xPct = pct.xPct;
      target.yPct = pct.yPct;
      items.syncMediaSizeSlider(target);
      updateDragBadge();
      return;
    }

    if (resizeState && event.pointerId === resizeState.pointerId) {
      event.preventDefault();
      const {
        target,
        isMediaItem,
        el,
        edge,
        startX,
        startY,
        startLeft,
        startRight,
        startTop,
        startBottom,
        minW,
        maxW,
        minH,
        maxH,
      } = resizeState;
      const { width: vw, height: vh } = layout.getViewportSize();
      const scale = target.scale || 1;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;

      let centerX = (startLeft + startRight) / 2;
      let centerY = (startTop + startBottom) / 2;

      if (edge === 'left') {
        const minLeft = Math.max(VIEWPORT_MARGIN_PX, startRight - maxW * scale);
        const maxLeft = startRight - minW * scale;
        const nextLeft = clampNumber(startLeft + dx, minLeft, maxLeft);
        target.width = Math.round((startRight - nextLeft) / scale);
        centerX = (nextLeft + startRight) / 2;
      } else if (edge === 'right') {
        const minRight = startLeft + minW * scale;
        const maxRight = Math.min(vw - VIEWPORT_MARGIN_PX, startLeft + maxW * scale);
        const nextRight = clampNumber(startRight + dx, minRight, maxRight);
        target.width = Math.round((nextRight - startLeft) / scale);
        centerX = (startLeft + nextRight) / 2;
      } else if (edge === 'top') {
        const minTop = Math.max(VIEWPORT_MARGIN_PX, startBottom - maxH * scale);
        const maxTop = startBottom - minH * scale;
        const nextTop = clampNumber(startTop + dy, minTop, maxTop);
        target.height = Math.round((startBottom - nextTop) / scale);
        centerY = (nextTop + startBottom) / 2;
      } else if (edge === 'bottom') {
        const minBottom = startTop + minH * scale;
        const maxBottom = Math.min(vh - VIEWPORT_MARGIN_PX, startTop + maxH * scale);
        const nextBottom = clampNumber(startBottom + dy, minBottom, maxBottom);
        target.height = Math.round((nextBottom - startTop) / scale);
        centerY = (startTop + nextBottom) / 2;
      }

      el.style.width = `${target.width}px`;
      el.style.height = `${target.height}px`;
      el.style.left = `${centerX}px`;
      el.style.top = `${centerY}px`;

      const pct = layout.pxToPct(centerX, centerY);
      target.xPct = pct.xPct;
      target.yPct = pct.yPct;

      if (isMediaItem) items.syncMediaDimensionSliders(target);
      else boxes.syncBoxDimensionSliders(target);
      updateDragBadge();
      return;
    }

    if (!dragState || event.pointerId !== dragState.pointerId) return;

    event.preventDefault();
    const rawX = event.clientX - dragState.offsetX;
    const rawY = event.clientY - dragState.offsetY;

    const snapped = layout.snapCenterPx(rawX, rawY);
    const clamped = layout.clampCenterPx(dragState.el, snapped.x, snapped.y, dragState.cfg.scale);

    dragState.el.style.left = `${clamped.x}px`;
    dragState.el.style.top = `${clamped.y}px`;

    const pct = layout.pxToPct(clamped.x, clamped.y);
    dragState.cfg.xPct = pct.xPct;
    dragState.cfg.yPct = pct.yPct;

    layout.setGuides(
      snapped.snappedX && Math.abs(clamped.x - snapped.x) < 1,
      snapped.snappedY && Math.abs(clamped.y - snapped.y) < 1
    );
    updateDragBadge();
  }

  function handlePointerEnd(event) {
    if (cropState && event.pointerId === cropState.pointerId) {
      cropState.el.classList.remove('is-cropping');
      cropState = null;
      renderSidePanel();
      return;
    }

    if (cornerScaleState && event.pointerId === cornerScaleState.pointerId) {
      cornerScaleState.el.classList.remove('is-resizing');
      cornerScaleState = null;
      return;
    }

    if (resizeState && event.pointerId === resizeState.pointerId) {
      resizeState.el.classList.remove('is-resizing');
      resizeState = null;
      return;
    }

    if (!dragState || event.pointerId !== dragState.pointerId) return;

    dragState.el.classList.remove('is-dragging');
    try {
      if (dragState.el.hasPointerCapture(event.pointerId)) {
        dragState.el.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    dragState = null;
    layout.setGuides(false, false);
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape' && shortcuts.isDialogOpen()) {
      shortcuts.closeDialog();
      return;
    }

    if (!editMode || !draftState || !selectedId || shortcuts.isDialogOpen()) return;

    const tag = event.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target?.isContentEditable) {
      return;
    }

    let dx = 0;
    let dy = 0;
    const step = event.shiftKey ? NUDGE_SHIFT_STEP_PX : NUDGE_STEP_PX;

    if (event.key === 'ArrowLeft') dx = -step;
    else if (event.key === 'ArrowRight') dx = step;
    else if (event.key === 'ArrowUp') dy = -step;
    else if (event.key === 'ArrowDown') dy = step;
    else return;

    const el = layout.getElementDom(selectedId);
    const cfg = layout.getElementConfig(draftState, selectedId);
    if (!el || !cfg || !cfg.visible) return;

    event.preventDefault();
    const curPx = layout.pctToPx(cfg.xPct, cfg.yPct);
    const curClamped = layout.clampCenterPx(el, curPx.x, curPx.y, cfg.scale);
    const nextClamped = layout.clampCenterPx(el, curClamped.x + dx, curClamped.y + dy, cfg.scale);
    const pct = layout.pxToPct(nextClamped.x, nextClamped.y);

    cfg.xPct = pct.xPct;
    cfg.yPct = pct.yPct;
    layout.applySingleElement(el, cfg);
    updateDragBadge();
  }

  function getPanelBounds(panel) {
    const { width: vw, height: vh } = layout.getViewportSize();
    const margin = VIEWPORT_MARGIN_PX;
    const rect = panel.getBoundingClientRect();
    const pw = Math.min(rect.width || 312, Math.max(200, vw - margin * 2));
    const maxFloatingH = Math.min(760, Math.max(200, vh - margin * 2));
    const ph = panel.classList.contains('is-floating')
      ? Math.min(rect.height || maxFloatingH, maxFloatingH)
      : maxFloatingH;
    const maxLeft = Math.max(margin, vw - pw - margin);
    const maxTop = Math.max(margin, vh - ph - margin);
    return { vw, vh, margin, pw, ph, maxLeft, maxTop };
  }

  function applyPanelPos() {
    const panel = document.getElementById('editor-panel');
    if (!panel) return;
    const dockLeftBtn = document.getElementById('panel-dock-left');
    const dockRightBtn = document.getElementById('panel-dock-right');

    const mode = panelPos?.mode || 'dock-right';
    panel.classList.toggle('is-dock-left', mode === 'dock-left');
    panel.classList.toggle('is-floating', mode === 'floating');

    let isOnLeft = mode === 'dock-left';
    if (mode === 'floating') {
      const { vw, margin, pw, maxLeft, maxTop } = getPanelBounds(panel);
      const availX = Math.max(0, maxLeft - margin);
      const availY = Math.max(0, maxTop - margin);
      const left = clampNumber(margin + availX * clampNumber(panelPos.xPct ?? 1, 0, 1), margin, maxLeft);
      const top = clampNumber(margin + availY * clampNumber(panelPos.yPct ?? 0, 0, 1), margin, maxTop);
      panel.style.setProperty('--panel-x', `${Math.round(left)}px`);
      panel.style.setProperty('--panel-y', `${Math.round(top)}px`);
      isOnLeft = left + pw / 2 < vw / 2;
    } else {
      panel.style.removeProperty('--panel-x');
      panel.style.removeProperty('--panel-y');
    }

    document.body.classList.toggle('panel-on-left', isOnLeft);
    if (dockLeftBtn) dockLeftBtn.classList.toggle('is-active', mode === 'dock-left');
    if (dockRightBtn) dockRightBtn.classList.toggle('is-active', mode === 'dock-right');
  }

  function savePanelPos() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.set({ [PANEL_POS_KEY]: panelPos });
      }
    } catch {
      // Ignore storage errors
    }
  }

  function loadPanelPos() {
    try {
      if (typeof chrome === 'undefined' || !chrome.storage?.local) {
        applyPanelPos();
        return;
      }
      chrome.storage.local.get(PANEL_POS_KEY, (res) => {
        const saved = res?.[PANEL_POS_KEY];
        if (saved && typeof saved === 'object') {
          if (saved.mode === 'dock-left' || saved.mode === 'dock-right') {
            panelPos = { mode: saved.mode, xPct: saved.mode === 'dock-left' ? 0 : 1, yPct: 0 };
          } else if (saved.mode === 'floating') {
            panelPos = {
              mode: 'floating',
              xPct: clampNumber(Number(saved.xPct), 0, 1),
              yPct: clampNumber(Number(saved.yPct), 0, 1),
            };
          }
        }
        applyPanelPos();
      });
    } catch {
      applyPanelPos();
    }
  }

  function setPanelDock(mode) {
    panelPos = { mode, xPct: mode === 'dock-left' ? 0 : 1, yPct: 0 };
    applyPanelPos();
    savePanelPos();
  }

  function handlePanelHeaderPointerDown(event) {
    if (!editMode || event.button !== 0) return;
    if (event.target.closest('button')) return;
    const panel = document.getElementById('editor-panel');
    const header = document.getElementById('panel-header');
    if (!panel || !header) return;

    event.preventDefault();
    event.stopPropagation();

    const rect = panel.getBoundingClientRect();
    const startLeft = rect.left;
    const startTop = rect.top;

    // Switch immediately to floating at current coordinates so drag tracks seamlessly
    panel.classList.remove('is-dock-left');
    panel.classList.add('is-floating', 'is-dragging-panel');
    panel.style.setProperty('--panel-x', `${Math.round(startLeft)}px`);
    panel.style.setProperty('--panel-y', `${Math.round(startTop)}px`);

    const dockLeftBtn = document.getElementById('panel-dock-left');
    const dockRightBtn = document.getElementById('panel-dock-right');
    if (dockLeftBtn) dockLeftBtn.classList.remove('is-active');
    if (dockRightBtn) dockRightBtn.classList.remove('is-active');

    panelDragState = {
      panel,
      header,
      pointerId: event.pointerId,
      offsetX: event.clientX - startLeft,
      offsetY: event.clientY - startTop,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      prevPos: clone(panelPos),
    };

    try {
      header.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  }

  function handlePanelHeaderPointerMove(event) {
    if (!panelDragState || event.pointerId !== panelDragState.pointerId) return;
    event.preventDefault();

    const { panel, offsetX, offsetY, startX, startY } = panelDragState;
    if (!panelDragState.moved && Math.hypot(event.clientX - startX, event.clientY - startY) < 3) {
      return;
    }
    panelDragState.moved = true;

    const { vw, margin, pw, maxLeft, maxTop } = getPanelBounds(panel);
    const nextLeft = clampNumber(event.clientX - offsetX, margin, maxLeft);
    const nextTop = clampNumber(event.clientY - offsetY, margin, maxTop);

    panel.style.setProperty('--panel-x', `${Math.round(nextLeft)}px`);
    panel.style.setProperty('--panel-y', `${Math.round(nextTop)}px`);

    const availX = maxLeft - margin;
    const availY = maxTop - margin;
    panelPos = {
      mode: 'floating',
      xPct: availX > 0 ? (nextLeft - margin) / availX : 0,
      yPct: availY > 0 ? (nextTop - margin) / availY : 0,
    };
    document.body.classList.toggle('panel-on-left', nextLeft + pw / 2 < vw / 2);
  }

  function handlePanelHeaderPointerEnd(event) {
    if (!panelDragState || event.pointerId !== panelDragState.pointerId) return;
    const { panel, header, moved, prevPos } = panelDragState;
    panel.classList.remove('is-dragging-panel');
    try {
      if (header.hasPointerCapture(event.pointerId)) {
        header.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    panelDragState = null;

    if (!moved) {
      // Simple click on header without dragging keeps previous dock/float mode
      panelPos = prevPos;
      applyPanelPos();
      return;
    }
    savePanelPos();
  }

  function hexToRgba(hex, alpha) {
    const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#14171d';
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${clampNumber(alpha, 0, 1).toFixed(3)})`;
  }

  function applyPanelStyle() {
    const panel = document.getElementById('editor-panel');
    if (!panel) return;

    const isGlass = panelStyle.mode === 'glass';
    panel.classList.toggle('is-glass-panel', isGlass);

    if (isGlass) {
      const blur = clampNumber(Math.round(Number(panelStyle.blur ?? 18)), 0, 32);
      const opacity = panelStyle.tintEnabled
        ? clampNumber(Number(panelStyle.opacity ?? 0), 0, 100) / 100
        : 0;
      panel.style.setProperty('--editor-panel-blur', `${blur}px`);
      panel.style.setProperty('--editor-panel-bg', hexToRgba(panelStyle.color, opacity));
    } else {
      const opacity = clampNumber(Number(panelStyle.opacity ?? 94), 0, 100) / 100;
      panel.style.setProperty('--editor-panel-blur', '18px');
      panel.style.setProperty('--editor-panel-bg', hexToRgba(panelStyle.color, opacity));
    }
  }

  function renderPanelStyleControls() {
    const glassBtn = document.getElementById('panel-style-glass');
    const colourBtn = document.getElementById('panel-style-colour');
    const blurRow = document.getElementById('panel-blur-row');
    const blurSlider = document.getElementById('panel-blur-slider');
    const blurVal = document.getElementById('panel-blur-value');
    const colorInput = document.getElementById('panel-color-input');
    const colorHex = document.getElementById('panel-color-hex');
    const colorResetBtn = document.getElementById('panel-color-reset-btn');
    const opacityRow = document.getElementById('panel-opacity-row');
    const opacitySlider = document.getElementById('panel-opacity-slider');
    const opacityVal = document.getElementById('panel-opacity-value');

    const isGlass = panelStyle.mode === 'glass';
    if (glassBtn) glassBtn.classList.toggle('is-active', isGlass);
    if (colourBtn) colourBtn.classList.toggle('is-active', !isGlass);
    if (blurRow) blurRow.classList.toggle('hidden', !isGlass);
    if (blurSlider) blurSlider.value = String(panelStyle.blur);
    if (blurVal) blurVal.textContent = `${panelStyle.blur}px`;

    if (colorInput) colorInput.value = panelStyle.color;
    if (colorHex) {
      colorHex.value = isGlass && !panelStyle.tintEnabled ? '' : panelStyle.color;
      colorHex.placeholder = isGlass ? 'No tint' : '#14171d';
    }
    if (colorResetBtn) {
      colorResetBtn.classList.toggle('hidden', !isGlass);
      colorResetBtn.disabled = !panelStyle.tintEnabled;
    }

    const showOpacity = !isGlass || panelStyle.tintEnabled;
    if (opacityRow) opacityRow.classList.toggle('hidden', !showOpacity);
    if (opacitySlider) opacitySlider.value = String(panelStyle.opacity);
    if (opacityVal) opacityVal.textContent = `${panelStyle.opacity}%`;
  }

  function savePanelStyle() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.set({ [PANEL_STYLE_KEY]: panelStyle });
      }
    } catch {
      // Ignore storage errors
    }
  }

  function loadPanelStyle() {
    try {
      if (typeof chrome === 'undefined' || !chrome.storage?.local) {
        applyPanelStyle();
        renderPanelStyleControls();
        return;
      }
      chrome.storage.local.get(PANEL_STYLE_KEY, (res) => {
        const saved = res?.[PANEL_STYLE_KEY];
        if (saved && typeof saved === 'object') {
          panelStyle = {
            mode: saved.mode === 'glass' ? 'glass' : 'solid',
            color: /^#[0-9a-fA-F]{6}$/.test(saved.color) ? saved.color : DEFAULT_PANEL_STYLE.color,
            opacity: clampNumber(Math.round(Number(saved.opacity ?? DEFAULT_PANEL_STYLE.opacity)), 0, 100),
            blur: clampNumber(Math.round(Number(saved.blur ?? DEFAULT_PANEL_STYLE.blur)), 0, 32),
            tintEnabled: Boolean(saved.tintEnabled),
          };
        }
        applyPanelStyle();
        renderPanelStyleControls();
      });
    } catch {
      applyPanelStyle();
      renderPanelStyleControls();
    }
  }

  function initEditor(opts) {
    hooks = { ...hooks, ...opts };

    const editBtn = document.getElementById('edit-toggle-btn');
    const stage = document.getElementById('stage');
    const panelHeader = document.getElementById('panel-header');
    const dockLeftBtn = document.getElementById('panel-dock-left');
    const dockRightBtn = document.getElementById('panel-dock-right');
    const saveBtn = document.getElementById('editor-save-btn');
    const cancelBtn = document.getElementById('editor-cancel-btn');
    const resetBtn = document.getElementById('editor-reset-btn');
    const groupBtn = document.getElementById('shortcut-mode-group');
    const freeBtn = document.getElementById('shortcut-mode-free');
    const manageShortcutsBtn = document.getElementById('manage-shortcuts-btn');
    const logoTextBtn = document.getElementById('logo-mode-text');
    const logoImgBtn = document.getElementById('logo-mode-image');
    const logoTextInput = document.getElementById('logo-text-input');
    const logoColorInput = document.getElementById('logo-color-input');
    const logoColorHex = document.getElementById('logo-color-hex');
    const logoUploadBtn = document.getElementById('logo-upload-btn');
    const logoFileInput = document.getElementById('logo-file-input');
    const logoClearBtn = document.getElementById('logo-clear-btn');
    const bgUploadBtn = document.getElementById('bg-upload-btn');
    const bgFileInput = document.getElementById('bg-file-input');
    const bgClearBtn = document.getElementById('bg-clear-btn');
    const addBoxBtn = document.getElementById('add-box-btn');
    const boxFileInput = document.getElementById('box-file-input');
    const addMediaBtn = document.getElementById('add-media-btn');
    const standaloneMediaFileInput = document.getElementById('standalone-media-file-input');
    const addTextBtn = document.getElementById('add-text-btn');

    if (editBtn) editBtn.addEventListener('click', enterEditMode);
    if (saveBtn) saveBtn.addEventListener('click', saveEditChanges);
    if (cancelBtn) cancelBtn.addEventListener('click', cancelEditChanges);
    if (resetBtn) resetBtn.addEventListener('click', resetDraftLayout);

    // Movable editor panel (drag header anywhere + quick Dock Left / Dock Right)
    if (dockLeftBtn) dockLeftBtn.addEventListener('click', () => setPanelDock('dock-left'));
    if (dockRightBtn) dockRightBtn.addEventListener('click', () => setPanelDock('dock-right'));
    if (panelHeader) {
      panelHeader.addEventListener('pointerdown', handlePanelHeaderPointerDown);
      panelHeader.addEventListener('dblclick', (event) => {
        if (event.target.closest('button')) return;
        const nextMode = panelPos.mode === 'dock-left' ? 'dock-right' : 'dock-left';
        setPanelDock(nextMode);
      });
      window.addEventListener('pointermove', handlePanelHeaderPointerMove);
      window.addEventListener('pointerup', handlePanelHeaderPointerEnd);
      window.addEventListener('pointercancel', handlePanelHeaderPointerEnd);
    }
    window.addEventListener('resize', applyPanelPos);
    loadPanelPos();
    loadPanelStyle();

    // Panel style controls (Glass or Colour only)
    const panelGlassBtn = document.getElementById('panel-style-glass');
    const panelColourBtn = document.getElementById('panel-style-colour');
    const panelBlurSlider = document.getElementById('panel-blur-slider');
    const panelBlurVal = document.getElementById('panel-blur-value');
    const panelColorInput = document.getElementById('panel-color-input');
    const panelColorHex = document.getElementById('panel-color-hex');
    const panelColorResetBtn = document.getElementById('panel-color-reset-btn');
    const panelOpacitySlider = document.getElementById('panel-opacity-slider');
    const panelOpacityVal = document.getElementById('panel-opacity-value');
    const resetPanelStyleBtn = document.getElementById('reset-panel-style-btn');

    if (panelGlassBtn) {
      panelGlassBtn.addEventListener('click', () => {
        panelStyle.mode = 'glass';
        if (!panelStyle.tintEnabled) {
          panelStyle.opacity = 0;
        }
        applyPanelStyle();
        renderPanelStyleControls();
        savePanelStyle();
      });
    }
    if (panelColourBtn) {
      panelColourBtn.addEventListener('click', () => {
        panelStyle.mode = 'solid';
        if (panelStyle.opacity < 20) panelStyle.opacity = DEFAULT_PANEL_STYLE.opacity;
        applyPanelStyle();
        renderPanelStyleControls();
        savePanelStyle();
      });
    }
    if (panelBlurSlider) {
      panelBlurSlider.addEventListener('input', () => {
        panelStyle.blur = Number(panelBlurSlider.value);
        if (panelBlurVal) panelBlurVal.textContent = `${panelStyle.blur}px`;
        applyPanelStyle();
        savePanelStyle();
      });
    }
    const applyPanelHex = (hexVal) => {
      panelStyle.color = hexVal;
      if (panelStyle.mode === 'glass') {
        panelStyle.tintEnabled = true;
        if (panelStyle.opacity <= 0) panelStyle.opacity = 28;
      }
      applyPanelStyle();
      renderPanelStyleControls();
      savePanelStyle();
    };
    if (panelColorInput) {
      panelColorInput.addEventListener('input', () => {
        applyPanelHex(panelColorInput.value);
      });
    }
    if (panelColorHex) {
      panelColorHex.addEventListener('input', () => {
        const raw = panelColorHex.value.trim();
        if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
          applyPanelHex(raw);
        }
      });
    }
    if (panelColorResetBtn) {
      panelColorResetBtn.addEventListener('click', () => {
        panelStyle.tintEnabled = false;
        panelStyle.opacity = 0;
        applyPanelStyle();
        renderPanelStyleControls();
        savePanelStyle();
      });
    }
    if (panelOpacitySlider) {
      panelOpacitySlider.addEventListener('input', () => {
        panelStyle.opacity = Number(panelOpacitySlider.value);
        if (panelOpacityVal) panelOpacityVal.textContent = `${panelStyle.opacity}%`;
        applyPanelStyle();
        savePanelStyle();
      });
    }
    if (resetPanelStyleBtn) {
      resetPanelStyleBtn.addEventListener('click', () => {
        panelStyle = clone(DEFAULT_PANEL_STYLE);
        applyPanelStyle();
        renderPanelStyleControls();
        savePanelStyle();
        hooks.showToast('Panel style reset');
      });
    }

    if (addBoxBtn) {
      addBoxBtn.addEventListener('click', () => {
        if (!draftState) return;
        draftState.boxes = Array.isArray(draftState.boxes) ? draftState.boxes : [];
        const newBox = createBox(draftState.boxes.length);
        draftState.boxes.push(newBox);
        selectedId = `box:${newBox.id}`;
        expandedCardIds.add(selectedId);
        setPanelTab('add', false);
        setSectionExpanded(addBoxBtn, true);
        boxes.renderBoxes(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
        updateDragBadge();
      });
    }

    if (addMediaBtn && standaloneMediaFileInput) {
      addMediaBtn.addEventListener('click', () => {
        pendingStandaloneUploadId = null;
        standaloneMediaFileInput.click();
      });

      standaloneMediaFileInput.addEventListener('change', async () => {
        const file = standaloneMediaFileInput.files?.[0];
        const replaceId = pendingStandaloneUploadId;
        pendingStandaloneUploadId = null;
        standaloneMediaFileInput.value = '';
        if (!file || !draftState) return;

        draftState.mediaItems = Array.isArray(draftState.mediaItems) ? draftState.mediaItems : [];
        let targetItem = replaceId
          ? draftState.mediaItems.find((m) => m.id === replaceId)
          : createMediaItem(draftState.mediaItems.length);
        if (!targetItem) return;

        try {
          const info = await media.stageStandaloneMediaFile(targetItem.id, file);
          targetItem.hasMedia = true;
          targetItem.mediaType = info.kind;
          if (!replaceId) {
            const cleanName = String(file.name || '').replace(/\.[^.]+$/, '').slice(0, 24);
            if (cleanName) targetItem.name = cleanName;
            draftState.mediaItems.push(targetItem);
          }
          selectedId = `media:${targetItem.id}`;
          expandedCardIds.add(selectedId);
          setPanelTab('add', false);
          setSectionExpanded(addMediaBtn, true);
          items.renderMediaItems(draftState, selectedId);
          layout.applyLayout(draftState);
          renderSidePanel();
          updateDragBadge();
          setStatusMessage('media-items-status', `Previewing ${info.kind} (${info.name}) — click Save to keep`, true);
        } catch (err) {
          setStatusMessage('media-items-status', err.message, false);
        }
      });
    }

    if (addTextBtn) {
      addTextBtn.addEventListener('click', () => {
        if (!draftState) return;
        draftState.textItems = Array.isArray(draftState.textItems) ? draftState.textItems : [];
        const newText = createTextItem(draftState.textItems.length);
        draftState.textItems.push(newText);
        selectedId = `text:${newText.id}`;
        expandedCardIds.add(selectedId);
        setPanelTab('add', false);
        setSectionExpanded(addTextBtn, true);
        items.renderTextItems(draftState, selectedId);
        layout.applyLayout(draftState);
        renderSidePanel();
        updateDragBadge();
      });
    }

    const resetAllMediaBtn = document.getElementById('reset-all-media-btn');
    if (resetAllMediaBtn) {
      resetAllMediaBtn.addEventListener('click', () => {
        if (!draftState || !Array.isArray(draftState.mediaItems) || draftState.mediaItems.length === 0) return;
        draftState.mediaItems.forEach((m) => items.resetMediaItemDefaults(m));
        layout.applyLayout(draftState);
        renderSidePanel();
        setStatusMessage('media-items-status', 'All media reset to default (files kept)', true);
      });
    }

    const resetAllTextBtn = document.getElementById('reset-all-text-btn');
    if (resetAllTextBtn) {
      resetAllTextBtn.addEventListener('click', () => {
        if (!draftState || !Array.isArray(draftState.textItems) || draftState.textItems.length === 0) return;
        draftState.textItems.forEach((t) => items.resetTextItemDefaults(t));
        layout.applyLayout(draftState);
        renderSidePanel();
        hooks.showToast('All text reset to default — click Save to keep');
      });
    }

    // 3-tab switcher (Layout / Add / Style)
    document.querySelectorAll('.panel-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        setPanelTab(btn.dataset.panelTab, true);
      });
    });

    // Collapsible top-level panel sections (Elements, Boxes, Media, Text, Shortcuts, Logo, Background)
    document.querySelectorAll('.panel-section-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const section = btn.closest('.panel-section');
        if (!section) return;
        const willCollapse = !section.classList.contains('is-collapsed');
        section.classList.toggle('is-collapsed', willCollapse);
        btn.setAttribute('aria-expanded', String(!willCollapse));
      });
    });

    if (boxFileInput) {
      boxFileInput.addEventListener('change', async () => {
        const files = Array.from(boxFileInput.files || []);
        const targetId = pendingBoxUploadId;
        const replaceEntryId = pendingBoxReplaceEntryId;
        pendingBoxReplaceEntryId = null;
        boxFileInput.multiple = true;
        boxFileInput.value = '';
        if (files.length === 0 || !targetId || !draftState) return;
        const box = (draftState.boxes || []).find((b) => b.id === targetId);
        if (!box) return;
        if (!Array.isArray(box.mediaEntries)) box.mediaEntries = [];

        if (replaceEntryId) {
          const entry = box.mediaEntries.find((e) => e.id === replaceEntryId);
          if (!entry) return;
          const file = files[0];
          try {
            const info = await media.stageBoxMediaEntry(targetId, replaceEntryId, file);
            entry.type = info.kind;
            entry.name = String(file.name || entry.name || 'Media').slice(0, 48);
            box.hasMedia = true;
            box.mediaType = box.mediaEntries[0]?.type || info.kind;
            boxes.renderBoxes(draftState, selectedId);
            layout.applyLayout(draftState);
            renderSidePanel();
            setStatusMessage('box-status', `Replaced with ${entry.name} — click Save to keep`, true);
          } catch (err) {
            setStatusMessage('box-status', `${file.name}: ${err.message}`, false);
          }
          return;
        }

        let added = 0;
        const errors = [];
        for (const file of files) {
          const entryId = makeId('bm');
          try {
            const info = await media.stageBoxMediaEntry(targetId, entryId, file);
            box.mediaEntries.push({
              id: entryId,
              type: info.kind,
              name: String(file.name || 'Media').slice(0, 48),
            });
            added += 1;
          } catch (err) {
            errors.push(`${file.name}: ${err.message}`);
          }
        }

        if (added > 0) {
          box.hasMedia = true;
          box.mediaType = box.mediaEntries[0]?.type || 'image';
          boxes.renderBoxes(draftState, selectedId);
          layout.applyLayout(draftState);
          renderSidePanel();
        }

        if (errors.length > 0) {
          setStatusMessage('box-status', errors[0], false);
        } else if (added > 0) {
          setStatusMessage(
            'box-status',
            `Added ${added} item${added > 1 ? 's' : ''} — click Save to keep`,
            true
          );
        }
      });
    }

    if (stage) {
      stage.addEventListener('pointerdown', handlePointerDown);
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerEnd);
      window.addEventListener('pointercancel', handlePointerEnd);

      // Block normal clicks inside draggable items during edit mode
      stage.addEventListener(
        'click',
        (event) => {
          if (!editMode) return;
          if (event.target.closest('.layout-item')) {
            event.preventDefault();
            event.stopPropagation();
          }
        },
        true
      );
    }

    document.addEventListener('keydown', handleKeyDown);

    // Shortcut mode toggles
    if (groupBtn) {
      groupBtn.addEventListener('click', () => {
        if (!draftState || draftState.settings.shortcutMode === 'group') return;
        draftState.settings.shortcutMode = 'group';
        shortcuts.renderShortcuts(draftState);
        layout.applyLayout(draftState);
        renderSidePanel();
        setSelectedElement('shortcuts');
      });
    }

    if (freeBtn) {
      freeBtn.addEventListener('click', () => {
        if (!draftState || draftState.settings.shortcutMode === 'free') return;
        shortcuts.captureGroupPositionsToFree(draftState);
        draftState.settings.shortcutMode = 'free';
        shortcuts.renderShortcuts(draftState);
        layout.applyLayout(draftState);
        renderSidePanel();
        const firstSc = draftState.shortcuts[0];
        setSelectedElement(firstSc ? `free:${firstSc.id}` : null);
      });
    }

    if (manageShortcutsBtn) {
      manageShortcutsBtn.addEventListener('click', () => {
        shortcuts.openManageDialog();
      });
    }

    const resetShortcutsBtn = document.getElementById('reset-shortcuts-btn');
    if (resetShortcutsBtn) {
      resetShortcutsBtn.addEventListener('click', () => {
        if (!draftState) return;
        draftState.shortcuts = clone(DEFAULT_SHORTCUTS);
        draftState.settings.shortcutMode = 'group';
        resetShadowKey(draftState.settings, 'shortcuts');
        draftState.layout.elements.shortcuts = clone(DEFAULT_LAYOUT.elements.shortcuts);
        draftState.layout.freeShortcuts = createDefaultFreePositions(draftState.shortcuts);
        shortcuts.renderShortcuts(draftState);
        layout.applyLayout(draftState);
        renderSidePanel();
        setSelectedElement('shortcuts');
        hooks.showToast('Shortcuts reset — click Save to keep');
      });
    }

    const resetLogoBtn = document.getElementById('reset-logo-btn');
    if (resetLogoBtn) {
      resetLogoBtn.addEventListener('click', () => {
        if (!draftState) return;
        media.stageLogoClear();
        draftState.settings.logoMode = DEFAULT_SETTINGS.logoMode;
        draftState.settings.logoText = DEFAULT_SETTINGS.logoText;
        draftState.settings.logoColor = DEFAULT_SETTINGS.logoColor;
        resetShadowKey(draftState.settings, 'logo');
        draftState.layout.elements.logo = clone(DEFAULT_LAYOUT.elements.logo);
        media.renderLogo(draftState.settings);
        layout.applyLayout(draftState);
        renderSidePanel();
        setStatusMessage('logo-status', 'Logo reset to default — click Save to keep', true);
      });
    }

    // Logo customisation
    if (logoTextBtn) {
      logoTextBtn.addEventListener('click', () => {
        if (!draftState) return;
        draftState.settings.logoMode = 'text';
        media.renderLogo(draftState.settings);
        layout.applyLayout(draftState);
        renderSidePanel();
      });
    }

    if (logoImgBtn) {
      logoImgBtn.addEventListener('click', () => {
        if (!draftState) return;
        draftState.settings.logoMode = 'image';
        media.renderLogo(draftState.settings);
        layout.applyLayout(draftState);
        renderSidePanel();
      });
    }

    if (logoTextInput) {
      logoTextInput.addEventListener('input', () => {
        if (!draftState) return;
        draftState.settings.logoText = logoTextInput.value.slice(0, 40);
        media.renderLogo(draftState.settings);
        layout.applyLayout(draftState);
      });
    }

    if (logoColorInput && logoColorHex) {
      logoColorInput.addEventListener('input', () => {
        if (!draftState) return;
        draftState.settings.logoColor = logoColorInput.value;
        logoColorHex.value = logoColorInput.value;
        media.renderLogo(draftState.settings);
      });

      logoColorHex.addEventListener('input', () => {
        if (!draftState) return;
        const raw = logoColorHex.value.trim();
        if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
          draftState.settings.logoColor = raw;
          logoColorInput.value = raw;
          media.renderLogo(draftState.settings);
        }
      });
    }

    if (logoUploadBtn && logoFileInput) {
      logoUploadBtn.addEventListener('click', () => logoFileInput.click());
      logoFileInput.addEventListener('change', () => {
        const file = logoFileInput.files?.[0];
        logoFileInput.value = '';
        if (!file || !draftState) return;
        try {
          const info = media.stageLogoFile(file);
          draftState.settings.logoMode = 'image';
          media.renderLogo(draftState.settings);
          layout.applyLayout(draftState);
          renderSidePanel();
          setStatusMessage('logo-status', `Previewing ${info.name} — click Save to keep`, true);
        } catch (err) {
          setStatusMessage('logo-status', err.message, false);
        }
      });
    }

    if (logoClearBtn) {
      logoClearBtn.addEventListener('click', () => {
        if (!draftState) return;
        media.stageLogoClear();
        draftState.settings.logoMode = 'text';
        media.renderLogo(draftState.settings);
        layout.applyLayout(draftState);
        renderSidePanel();
        setStatusMessage('logo-status', 'Logo image removed — click Save to keep', true);
      });
    }

    // Background customisation
    if (bgUploadBtn && bgFileInput) {
      bgUploadBtn.addEventListener('click', () => bgFileInput.click());
      bgFileInput.addEventListener('change', () => {
        const file = bgFileInput.files?.[0];
        bgFileInput.value = '';
        if (!file || !draftState) return;
        try {
          const info = media.stageBackgroundFile(file);
          renderSidePanel();
          setStatusMessage(
            'bg-status',
            `Previewing ${info.kind} (${info.name}) — click Save to keep`,
            true
          );
        } catch (err) {
          setStatusMessage('bg-status', err.message, false);
        }
      });
    }

    if (bgClearBtn) {
      bgClearBtn.addEventListener('click', () => {
        if (!draftState) return;
        media.stageBackgroundClear();
        renderSidePanel();
        setStatusMessage('bg-status', 'Background reset — click Save to keep', true);
      });
    }

    const avatarFileInput = document.getElementById('avatar-file-input');
    if (avatarFileInput) {
      avatarFileInput.addEventListener('change', async () => {
        const file = avatarFileInput.files?.[0];
        avatarFileInput.value = '';
        if (!file) return;
        const active = getActiveState();
        if (!active) return;
        try {
          media.stageAvatarFile(file);
          active.settings.hasProfileAvatar = true;
          if (!editMode) {
            await media.commitPending(active.settings, active.boxes, active.mediaItems);
            await hooks.commitSavedState(active);
            hooks.showToast('Profile photo saved');
          } else {
            hooks.showToast('Avatar preview updated — click Save');
          }
          topbar.renderTopBar(active);
          layout.applyLayout(active);
          if (editMode) renderSidePanel();
        } catch (err) {
          hooks.showToast(err.message);
        }
      });
    }
  }

  window.NT = window.NT || {};
  window.NT.editor = {
    initEditor,
    isEditMode,
    getActiveState,
    onShortcutsMutated,
  };
})();
