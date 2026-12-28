/* Application entry point */
(() => {
  'use strict';

  const { clone } = window.NT.config;
  const { storage, layout, search, media, topbar, boxes, items, shortcuts, editor } = window.NT;

  let savedState = null;
  let toastTimer = null;

  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 2400);
  }

  async function commitSavedState(nextState) {
    savedState = await storage.saveState(clone(nextState));
  }

  async function handleOutsideShortcutMutation() {
    if (editor.isEditMode()) {
      editor.onShortcutsMutated();
      return;
    }
    try {
      await commitSavedState(savedState);
      shortcuts.renderShortcuts(savedState);
      layout.applyLayout(savedState);
    } catch (err) {
      console.error('Failed to save shortcuts:', err);
      showToast('Could not save shortcut');
    }
  }

  function handleResize() {
    const active = editor.getActiveState();
    if (!active) return;
    layout.applyLayout(active);
  }

  async function bootstrap() {
    savedState = await storage.loadState();

    // Initialize modules
    search.initSearch(() => editor.isEditMode());
    topbar.initTopBar({
      getState: () => editor.getActiveState(),
      isEditMode: () => editor.isEditMode(),
      onShowToast: showToast,
      onSaveProfile: async (state) => {
        if (editor.isEditMode()) {
          layout.applyLayout(state);
          showToast('Profile updated — click Save');
          return;
        }
        try {
          await media.commitPending(savedState.settings, savedState.boxes, savedState.mediaItems);
          await commitSavedState(savedState);
          layout.applyLayout(savedState);
          showToast('Profile saved');
        } catch (err) {
          console.error('Failed to save profile:', err);
          showToast('Could not save profile');
        }
      },
    });
    shortcuts.initShortcuts({
      getState: () => editor.getActiveState(),
      isEditMode: () => editor.isEditMode(),
      onMutate: handleOutsideShortcutMutation,
    });
    editor.initEditor({
      getSavedState: () => savedState,
      commitSavedState,
      showToast,
    });

    // Initial render
    shortcuts.renderShortcuts(savedState);
    topbar.renderTopBar(savedState);
    boxes.renderBoxes(savedState, null);
    items.renderMediaItems(savedState, null);
    items.renderTextItems(savedState, null);
    media.renderLogo(savedState.settings);
    layout.applyLayout(savedState);

    // Load binary media (background, custom logo, avatar, boxes, and standalone media) from IndexedDB
    await media.loadSavedMedia(savedState.settings, savedState.boxes, savedState.mediaItems);
    topbar.renderTopBar(savedState);
    boxes.renderBoxes(savedState, null);
    items.renderMediaItems(savedState, null);
    layout.applyLayout(savedState);

    // Re-clamp on window resize and once web fonts/images finish laying out
    window.addEventListener('resize', handleResize);
    const logoImg = document.getElementById('logo-image');
    if (logoImg) {
      logoImg.addEventListener('load', handleResize);
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
