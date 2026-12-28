/* Shortcuts rendering (_favicon + first-letter fallback) and in-page Add/Edit/Delete/Reorder dialog */
(() => {
  'use strict';

  const { normalizeUrl, makeId } = window.NT.config;

  let callbacks = {
    getState: () => null,
    isEditMode: () => false,
    onMutate: () => {},
  };

  let dialogOpen = false;
  let dialogDragIndex = null;

  function getFaviconUrl(pageUrl) {
    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
      return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=64`);
    }
    return '';
  }

  function getFallbackLetter(shortcut) {
    const name = String(shortcut.name || '').trim();
    if (name) return name.charAt(0).toUpperCase();
    try {
      return new URL(shortcut.url).hostname.replace(/^www\./, '').charAt(0).toUpperCase() || '?';
    } catch {
      return '?';
    }
  }

  function createIconContent(shortcut, imgClass, fallbackClass) {
    const frag = document.createDocumentFragment();
    const fallback = document.createElement('span');
    fallback.className = fallbackClass;
    fallback.textContent = getFallbackLetter(shortcut);

    const faviconUrl = getFaviconUrl(shortcut.url);
    if (!faviconUrl) {
      frag.appendChild(fallback);
      return frag;
    }

    const img = document.createElement('img');
    img.className = imgClass;
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    img.src = faviconUrl;

    fallback.classList.add('hidden');
    img.addEventListener('error', () => {
      img.classList.add('hidden');
      fallback.classList.remove('hidden');
    });
    img.addEventListener('load', () => {
      if (img.naturalWidth === 0) {
        img.classList.add('hidden');
        fallback.classList.remove('hidden');
      }
    });

    frag.appendChild(img);
    frag.appendChild(fallback);
    return frag;
  }

  function createShortcutTile(shortcut, isFreeMode) {
    const tile = document.createElement('div');
    tile.className = isFreeMode ? 'shortcut-tile layout-item' : 'shortcut-tile';
    if (isFreeMode) {
      tile.dataset.elementId = `free:${shortcut.id}`;
    } else {
      tile.dataset.shortcutId = shortcut.id;
    }

    const link = document.createElement('a');
    link.className = 'shortcut-link';
    link.href = shortcut.url;
    link.title = `${shortcut.name} — ${shortcut.url}`;

    const circle = document.createElement('div');
    circle.className = 'shortcut-circle';
    circle.appendChild(createIconContent(shortcut, 'shortcut-favicon', 'shortcut-fallback'));

    const label = document.createElement('span');
    label.className = 'shortcut-label';
    label.textContent = shortcut.name;

    link.appendChild(circle);
    link.appendChild(label);

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'shortcut-menu-btn';
    menuBtn.setAttribute('aria-label', `Edit ${shortcut.name}`);
    menuBtn.title = `Edit ${shortcut.name}`;
    menuBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">' +
      '<circle cx="12" cy="5" r="2"></circle>' +
      '<circle cx="12" cy="12" r="2"></circle>' +
      '<circle cx="12" cy="19" r="2"></circle>' +
      '</svg>';

    menuBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (callbacks.isEditMode()) return;
      openFormDialog(shortcut.id, false);
    });

    tile.appendChild(link);
    tile.appendChild(menuBtn);
    return tile;
  }

  function createAddTile() {
    const tile = document.createElement('div');
    tile.className = 'shortcut-tile';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shortcut-link';
    btn.setAttribute('aria-label', 'Add shortcut');

    const circle = document.createElement('div');
    circle.className = 'shortcut-circle shortcut-add-circle';
    circle.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<line x1="12" y1="5" x2="12" y2="19"></line>' +
      '<line x1="5" y1="12" x2="19" y2="12"></line>' +
      '</svg>';

    const label = document.createElement('span');
    label.className = 'shortcut-label';
    label.textContent = 'Add shortcut';

    btn.appendChild(circle);
    btn.appendChild(label);
    btn.addEventListener('click', () => {
      if (callbacks.isEditMode()) return;
      openFormDialog(null, false);
    });

    tile.appendChild(btn);
    return tile;
  }

  function renderShortcuts(state) {
    const groupContainer = document.getElementById('el-shortcuts');
    const freeLayer = document.getElementById('free-shortcuts-layer');
    if (!groupContainer || !freeLayer) return;

    const isFreeMode = state.settings.shortcutMode === 'free';
    groupContainer.textContent = '';
    freeLayer.textContent = '';

    if (isFreeMode) {
      state.shortcuts.forEach((sc) => {
        freeLayer.appendChild(createShortcutTile(sc, true));
      });
      return;
    }

    state.shortcuts.forEach((sc) => {
      groupContainer.appendChild(createShortcutTile(sc, false));
    });
    groupContainer.appendChild(createAddTile());
  }

  function seedFreePositionForNewShortcut(state) {
    const existing = state.shortcuts.length;
    const offsetIndex = existing % 7;
    const xPct = 50 + (offsetIndex - 3) * 8;
    const yPct = 60 + Math.floor(existing / 7) * 12;
    return {
      xPct: Math.min(92, Math.max(8, xPct)),
      yPct: Math.min(88, Math.max(12, yPct)),
      scale: 1,
      visible: true,
    };
  }

  function captureGroupPositionsToFree(state) {
    const groupEl = document.getElementById('el-shortcuts');
    if (!groupEl || groupEl.classList.contains('is-hidden')) return;

    const vw = Math.max(window.innerWidth || 1, 1);
    const vh = Math.max(window.innerHeight || 1, 1);
    const scale = state.layout.elements.shortcuts?.scale || 1;

    state.shortcuts.forEach((sc) => {
      const tile = groupEl.querySelector(`[data-shortcut-id="${CSS.escape(sc.id)}"]`);
      if (!tile) return;
      const rect = tile.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      state.layout.freeShortcuts[sc.id] = {
        xPct: Number(((cx / vw) * 100).toFixed(3)),
        yPct: Number(((cy / vh) * 100).toFixed(3)),
        scale,
        visible: true,
      };
    });
  }

  function getDialogElements() {
    return {
      backdrop: document.getElementById('shortcut-dialog-backdrop'),
      title: document.getElementById('shortcut-dialog-title'),
      body: document.getElementById('shortcut-dialog-body'),
    };
  }

  function openDialogFrame(titleText) {
    const { backdrop, title, body } = getDialogElements();
    if (!backdrop || !title || !body) return null;
    title.textContent = titleText;
    body.textContent = '';
    backdrop.classList.remove('hidden');
    dialogOpen = true;
    return body;
  }

  function closeDialog() {
    const { backdrop } = getDialogElements();
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    dialogOpen = false;
  }

  function isDialogOpen() {
    return dialogOpen;
  }

  function moveShortcut(index, delta) {
    const state = callbacks.getState();
    const target = index + delta;
    if (target < 0 || target >= state.shortcuts.length) return;
    const [moved] = state.shortcuts.splice(index, 1);
    state.shortcuts.splice(target, 0, moved);
    callbacks.onMutate('reorder');
    openManageDialog();
  }

  function deleteShortcut(id, returnToManage) {
    const state = callbacks.getState();
    state.shortcuts = state.shortcuts.filter((item) => item.id !== id);
    delete state.layout.freeShortcuts[id];
    callbacks.onMutate('delete');
    if (returnToManage) {
      openManageDialog();
    } else {
      closeDialog();
    }
  }

  function openManageDialog() {
    const body = openDialogFrame('Manage shortcuts');
    if (!body) return;
    const state = callbacks.getState();

    if (state.shortcuts.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No shortcuts yet. Add one below.';
      body.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'shortcut-manage-list';

      state.shortcuts.forEach((sc, index) => {
        const row = document.createElement('div');
        row.className = 'shortcut-manage-row';
        row.draggable = true;
        row.dataset.index = String(index);

        row.addEventListener('dragstart', () => {
          dialogDragIndex = index;
        });
        row.addEventListener('dragover', (event) => {
          event.preventDefault();
          row.classList.add('is-drag-over');
        });
        row.addEventListener('dragleave', () => {
          row.classList.remove('is-drag-over');
        });
        row.addEventListener('drop', (event) => {
          event.preventDefault();
          row.classList.remove('is-drag-over');
          if (dialogDragIndex === null || dialogDragIndex === index) return;
          const [moved] = state.shortcuts.splice(dialogDragIndex, 1);
          state.shortcuts.splice(index, 0, moved);
          dialogDragIndex = null;
          callbacks.onMutate('reorder');
          openManageDialog();
        });
        row.addEventListener('dragend', () => {
          dialogDragIndex = null;
        });

        const iconWrap = document.createElement('div');
        iconWrap.className = 'shortcut-manage-icon';
        iconWrap.appendChild(createIconContent(sc, '', ''));

        const meta = document.createElement('div');
        meta.className = 'shortcut-manage-meta';

        const nameEl = document.createElement('div');
        nameEl.className = 'shortcut-manage-name';
        nameEl.textContent = sc.name;

        const urlEl = document.createElement('div');
        urlEl.className = 'shortcut-manage-url';
        urlEl.textContent = sc.url;

        meta.appendChild(nameEl);
        meta.appendChild(urlEl);

        const btns = document.createElement('div');
        btns.className = 'shortcut-manage-btns';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'icon-btn';
        upBtn.textContent = '↑';
        upBtn.title = 'Move up';
        upBtn.setAttribute('aria-label', `Move ${sc.name} up`);
        upBtn.disabled = index === 0;
        upBtn.addEventListener('click', () => moveShortcut(index, -1));

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'icon-btn';
        downBtn.textContent = '↓';
        downBtn.title = 'Move down';
        downBtn.setAttribute('aria-label', `Move ${sc.name} down`);
        downBtn.disabled = index === state.shortcuts.length - 1;
        downBtn.addEventListener('click', () => moveShortcut(index, 1));

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'icon-btn';
        editBtn.textContent = '✎';
        editBtn.title = 'Edit shortcut';
        editBtn.setAttribute('aria-label', `Edit ${sc.name}`);
        editBtn.addEventListener('click', () => openFormDialog(sc.id, true));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'icon-btn is-danger';
        delBtn.textContent = '×';
        delBtn.title = 'Delete shortcut';
        delBtn.setAttribute('aria-label', `Delete ${sc.name}`);
        delBtn.addEventListener('click', () => deleteShortcut(sc.id, true));

        btns.appendChild(upBtn);
        btns.appendChild(downBtn);
        btns.appendChild(editBtn);
        btns.appendChild(delBtn);

        row.appendChild(iconWrap);
        row.appendChild(meta);
        row.appendChild(btns);
        list.appendChild(row);
      });

      body.appendChild(list);
    }

    const actions = document.createElement('div');
    actions.className = 'dialog-actions';

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn-primary';
    addBtn.textContent = 'Add shortcut';
    addBtn.addEventListener('click', () => openFormDialog(null, true));

    const rightBtns = document.createElement('div');
    rightBtns.className = 'dialog-actions-right';

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'btn';
    doneBtn.textContent = 'Done';
    doneBtn.addEventListener('click', closeDialog);

    rightBtns.appendChild(doneBtn);
    actions.appendChild(addBtn);
    actions.appendChild(rightBtns);
    body.appendChild(actions);
  }

  function openFormDialog(shortcutId, returnToManage) {
    const state = callbacks.getState();
    const existing = shortcutId ? state.shortcuts.find((s) => s.id === shortcutId) : null;
    const isEditing = Boolean(existing);

    const body = openDialogFrame(isEditing ? 'Edit shortcut' : 'Add shortcut');
    if (!body) return;

    const form = document.createElement('form');
    form.className = 'dialog-form';
    form.noValidate = true;

    const nameField = document.createElement('div');
    nameField.className = 'dialog-field';
    const nameLabel = document.createElement('label');
    nameLabel.className = 'dialog-label';
    nameLabel.htmlFor = 'shortcut-name-input';
    nameLabel.textContent = 'Name';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'shortcut-name-input';
    nameInput.className = 'dialog-input';
    nameInput.maxLength = 40;
    nameInput.placeholder = 'e.g. GitHub';
    nameInput.value = existing ? existing.name : '';
    nameField.appendChild(nameLabel);
    nameField.appendChild(nameInput);

    const urlField = document.createElement('div');
    urlField.className = 'dialog-field';
    const urlLabel = document.createElement('label');
    urlLabel.className = 'dialog-label';
    urlLabel.htmlFor = 'shortcut-url-input';
    urlLabel.textContent = 'URL';
    const urlInput = document.createElement('input');
    urlInput.type = 'url';
    urlInput.id = 'shortcut-url-input';
    urlInput.className = 'dialog-input';
    urlInput.placeholder = 'https://github.com';
    urlInput.value = existing ? existing.url : '';
    urlField.appendChild(urlLabel);
    urlField.appendChild(urlInput);

    const errorEl = document.createElement('p');
    errorEl.className = 'dialog-error hidden';

    const actions = document.createElement('div');
    actions.className = 'dialog-actions';

    if (isEditing) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => deleteShortcut(existing.id, returnToManage));
      actions.appendChild(delBtn);
    }

    const rightBtns = document.createElement('div');
    rightBtns.className = 'dialog-actions-right';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      if (returnToManage) {
        openManageDialog();
      } else {
        closeDialog();
      }
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'btn btn-primary';
    saveBtn.textContent = isEditing ? 'Save' : 'Add';

    rightBtns.appendChild(cancelBtn);
    rightBtns.appendChild(saveBtn);
    actions.appendChild(rightBtns);

    form.appendChild(nameField);
    form.appendChild(urlField);
    form.appendChild(errorEl);
    form.appendChild(actions);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = nameInput.value.trim();
      const normalizedUrl = normalizeUrl(urlInput.value);

      if (!name) {
        errorEl.textContent = 'Please enter a shortcut name.';
        errorEl.classList.remove('hidden');
        nameInput.focus();
        return;
      }

      if (!normalizedUrl) {
        errorEl.textContent = 'Please enter a valid http:// or https:// URL.';
        errorEl.classList.remove('hidden');
        urlInput.focus();
        return;
      }

      if (isEditing) {
        existing.name = name;
        existing.url = normalizedUrl;
      } else {
        const id = makeId('sc');
        state.layout.freeShortcuts[id] = seedFreePositionForNewShortcut(state);
        state.shortcuts.push({ id, name, url: normalizedUrl });
      }

      callbacks.onMutate(isEditing ? 'edit' : 'add');
      if (returnToManage) {
        openManageDialog();
      } else {
        closeDialog();
      }
    });

    body.appendChild(form);
    nameInput.focus();
  }

  function initShortcuts(opts) {
    callbacks = { ...callbacks, ...opts };

    const backdrop = document.getElementById('shortcut-dialog-backdrop');
    const closeBtn = document.getElementById('shortcut-dialog-close');

    if (closeBtn) {
      closeBtn.addEventListener('click', closeDialog);
    }

    if (backdrop) {
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) {
          closeDialog();
        }
      });
    }
  }

  window.NT = window.NT || {};
  window.NT.shortcuts = {
    initShortcuts,
    renderShortcuts,
    openManageDialog,
    openFormDialog,
    closeDialog,
    isDialogOpen,
    captureGroupPositionsToFree,
  };
})();
