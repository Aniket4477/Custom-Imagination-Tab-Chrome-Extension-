# Custom Imagination Tab

**Your New Tab page is a blank canvas — shaped entirely by your imagination.**

Custom Imagination Tab is a fully customisable Chrome New Tab extension built with modern frosted-glass aesthetics, fluid drag-and-drop editing, custom shapes, true edge cropping, live shadows, and rich local media support. Whether you want a calm minimal dashboard, a glassmorphic showcase filled with looping clips and artwork, or a pixel-perfect workspace tailored to your workflow — **if you can picture it, you can build it right inside your browser.**

Built with **plain HTML, CSS, and JavaScript**: no frameworks, no build step, no remote code, no inline scripts, no `eval`, and **100% local storage** (nothing ever leaves your computer).

---

## Quick Start — Load Unpacked in Chrome

1. Open Google Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select this folder: `c:\Project\Extension\Custom Imagination Tab 1.0.0` (the folder containing `manifest.json`).
5. Open a new tab (`Ctrl+T`).
6. If Chrome asks *"Change back to Google?"*, click **Keep it**.

> **Updating:** After any code changes, click the **Reload** icon on the **Custom Imagination Tab** card in `chrome://extensions`, then open a new tab.

---

## Default Look

Out of the box, your new tab starts clean and balanced:
- Full-screen backdrop with subtle scrim
- Customisable **`Orbit`** wordmark (editable to any text, colour, or uploaded logo image)
- Rounded search bar (*"Search the web or enter a URL"*)
- Single row of dark circular shortcut icons with automatic favicons
- Top-right bar with **Gmail**, **Images**, **Apps (9 dots)** launcher, and **Profile avatar**
- Subtle **Edit (pencil)** button in the bottom-right corner

---

## Complete Feature Guide & How to Use Every Feature

### 1. Edit Mode & Drag-and-Drop Canvas
Turn your New Tab into an interactive layout studio.
- **How to use:**
  1. Click the **pencil button** in the bottom-right corner to enter Edit Mode (all items get dashed outlines and normal link/button clicks are locked so you never trigger them by accident).
  2. **Drag** any element anywhere using your mouse or trackpad. Blue **snap guide lines** appear near the horizontal and vertical centre of the screen.
  3. **Nudge** the selected element with the **Arrow keys** (hold **Shift** for larger steps).
  4. Click **Save** to keep your changes, **Cancel** to undo every unsaved layout/media/shape/text/shortcut/profile change made during that session, or **Reset layout** to return core elements to their default positions.
  - All positions are saved as **viewport percentages** and automatically clamped on window resize so nothing ever drifts off screen.

---

### 2. Movable & Glass-Customisable Editor Panel
Never let the editor hide what you are working on.
- **3-Tab Organisation:** Divided into **Layout**, **Add**, and **Style** tabs so you never have to scroll endlessly. Clicking any item on the page automatically switches to the tab containing its controls.
- **Collapsible Sections & Cards:** Tap any section heading or item card to expand its settings; tap it again to collapse.
- **Move the Panel Anywhere:**
  - **Drag the header** (grip icon) to float the panel anywhere on the tab.
  - Click the **Dock Left / Dock Right** icons in the panel header to snap it cleanly to either side.
  - **Double-click the header** to quickly switch between left and right.
  - When placed on the left side, the status pill automatically moves to the bottom-right so the top-right bar stays unobstructed.
- **Panel Style (`Style → Panel style`):**
  - **Glass:** Pure frosted blur by default (`Blur` `0–32px`), optional tint colour + hex + **Reset** button (clears tint back to pure blur), and `Opacity` slider when tinted.
  - **Colour:** Solid or translucent background (`Colour` picker + hex + `Opacity` `0–100%`).
  - **Reset panel style:** Restores the default dark panel style.
  - *Note:* Panel position and style are saved separately in `chrome.storage.local`, so they persist across reloads, browser restarts, and clicking **Cancel**.

---

### 3. Custom Shapes (`Add → Shapes`)
Build layered cards, avatars, frames, badges, or media collages in 8 geometric forms.
- **8 Shapes:** **Box**, **Circle**, **Triangle**, **Diamond**, **Pentagon**, **Hexagon**, **Octagon**, and **Star** — selectable from a visual 4×2 picker.
- **How to use:**
  1. Go to **Edit → Add → Shapes → Add shape**.
  2. Pick your shape from the 4×2 grid. On non-Box shapes, click **Original shape** to snap width and height equal for perfectly balanced proportions.
  3. **Scale or Resize:**
     - Use the **Size** slider (`5%–200%`, step `1%`) to scale the **entire shape uniformly** from its centre in all directions.
     - Use **Width** / **Height** sliders — or drag the **left, right, top, or bottom edge handles** directly on the page — to resize one direction while keeping the opposite edge anchored.
  4. **Corners & Content Distance:**
     - **Shape corner** (`0–64px`, shown on Box): rounds the outer shape corners.
     - **Content corner** (`0–64px`): rounds the inner media corners.
     - **Content to border** (`0–80px`): sets the exact distance between the content and the shape border. Set to **`0px (Full)`** to fill the entire shape edge-to-edge.
  5. **Surface Styles:**
     - **Glass:** Pure blur-only frosted glass by default (`Blur` `0–32px`), plus optional tint colour, **Opacity**, and **Reset colour** button.
     - **Colour:** Solid or translucent colour fill + `Opacity`.
     - **Clear:** Fully transparent background (great for floating borders or clean cutouts).
     - Toggle **Show border**, **Drop shadow**, and **Behind items / In front** layering.
  6. **Multiple Media Inside a Shape:**
     - Click **Add GIF / video** and select one or multiple **images, GIFs, or videos (≤30 seconds)**. Videos play muted and looped and are stored locally in IndexedDB.
     - For multiple items, choose **Grid**, **Row**, or **Column** layout and adjust **Gap** (`0–40px`).
     - Choose **Centered** or **Fill shape** (plus **Media** size `20–100%` for single centered items).
     - In the media list for each item:
       - **`⇄` Replace:** swap that single image/GIF/video while keeping its list position and link URL.
       - **`↗` Link:** attach a clickable URL so clicking the media opens it outside edit mode.
       - **`↑` / `↓` Reorder** or **`×` Remove** individual entries, or **Clear** all media from the shape.
  7. **Duplicate & Reset:**
     - Click the **Duplicate icon** in the shape header to clone the shape with *every* attribute, link, and independent media copy.
     - Click **`↺`** in the header (or **Reset shape** inside the card) to return to the default Box/Glass form while keeping your added media, **Content corner**, and **Content to border** length intact.

---

### 4. Media (No Box) — Freeform Crop & Corner Scaling (`Add → Media (no box)`)
Place standalone images, GIFs, or videos (≤30s) straight onto the page without any container card.
- **How to use:**
  1. Go to **Edit → Add → Media (no box) → Add image / GIF / video** and choose your file.
  2. **Crop from any edge:** Select the item on the page and drag any of the **4 middle-edge crop bars** (**Top**, **Right**, **Bottom**, **Left**) inward to crop or outward to reveal. The opposite edge stays pinned and your media never stretches.
  3. **Resize from any corner:** Drag any of the **4 corner dots** (**NW**, **NE**, **SE**, **SW**) to scale the whole cropped media proportionally (`5%–200%`), keeping the opposite corner anchored and syncing live with the **Size** slider.
  4. **Style controls:**
     - **Size** (`5%–200%`, step `1%`)
     - **Corner** (`0–120px`)
     - **Opacity** (`10–100%`)
     - **Reset crop** (appears whenever any edge is cropped; clears crop while preserving size, corner, and opacity)
     - **Drop shadow** toggle & **Behind items / In front** layering
     - **Link (opens when clicked)** URL input + Clear button
     - **Replace media** button
  5. **Duplicate & Reset:** Use the header **Duplicate icon** (clones crop, size, corner, opacity, link, and media blob independently), header **`↺`** / **Reset media** (keeps the uploaded file), or **Reset all media**.

---

### 5. Direct Editable Text (`Add → Text`)
Add custom headings, quotes, labels, notes, or clickable text links anywhere on the page.
- **How to use:**
  1. Go to **Edit → Add → Text → Add text**.
  2. Type multiline text and customise:
     - **Font family:** `Modern Sans`, `Classic Serif`, `Monospace`, `Clean Display`, or `Italic Script`
     - **Weight** (`400`–`900`), **Size** (`12–160px`), **Letter spacing**, and **Line height**
     - **Alignment** (`Left` / `Center` / `Right`), **Italic**, and **UPPER**
     - **Text colour** & **Opacity**
     - **Text shadow** toggle + **Shadow colour**, **Blur**, **Shift X**, and **Shift Y**
     - **Behind items / In front** layering
     - **Link (opens when clicked)** URL input + Clear button
  3. **Duplicate & Reset:** Use the header **Duplicate icon** to copy all styling and text, **`↺`** / **Reset text style** to restore default formatting (keeping your text), or **Reset all text**.

---

### 6. Shortcuts (`Layout → Shortcuts`)
- **How to use:**
  - Hover any shortcut outside edit mode and use its menu button, or click **Manage shortcuts** inside Edit Mode to **add, edit, delete, and reorder** (drag rows or use `↑` / `↓`) via the in-page dialog.
  - Icons load automatically from Chrome's `_favicon` API with a clean first-letter fallback.
  - Switch between **Group** mode (drag the whole row together) and **Free** mode (drag, show/hide, resize, and individually **Reset** every single shortcut anywhere on the screen).
  - Click **Reset shortcuts** to restore the default shortcuts list, Group mode, positions, and shadow.

---

### 7. Top-Right Bar, Apps Launcher & Profile Menu (`Layout → Elements → Top-right bar`)
- **Individual Toggles:** Turn **Gmail**, **Images**, **Google Apps (9 dots)**, and **Profile avatar** On or Off individually.
- **Group or Free Mode:** Move all items together (with a **Gap** spacing slider `4–48px`), or switch to **Free** to drag, resize, and individually **Reset** each item anywhere on screen.
- **Apps Launcher (9 dots):** Opens a **`Your favourites`** 22-app launcher grid with crisp multi-colour local SVG icons.
- **Profile Menu (Avatar):** Links directly to Google's real account pages while keeping only minimal extension permissions:
  - *Manage your Google Account*, *Switch account*, *Add another account*, *Sign out of all accounts*, *Get a Google AI plan*, and *Privacy policy • Terms of Service*.
- **Edit Profile (Pencil Badge on Avatar):**
  1. Outside or inside edit mode, click your **Profile avatar** in the top-right bar.
  2. Click the small **pencil badge** on the avatar inside the menu.
  3. Edit your **Account name**, **Gmail / Email**, **Name & Gmail colour** (picker + hex + **Reset**), **Avatar colour** swatches (shown with your first initial when no photo is set), and **Profile photo** (**Upload photo** / **Remove**, stored locally in IndexedDB).
  4. Click **Save** — updates sync immediately across the top-right button, the 9-dots **Account** tile, and the Profile menu.
  - *(You can also upload/clear the avatar photo directly from **Layout → Top-right bar → Profile avatar photo**.)*
- **Apps & Profile Popup Style:**
  - Click **Preview Apps** or **Preview Profile** to style either popup live.
  - Adjust **`Apps W`**, **`Apps H`**, **`Prof W`**, **`Radius`**, **Show popup border**, and switch between **Glass** (pure blur + optional tint & **Reset**), **Colour** (picker + hex + opacity), or **Clear**.
  - Click **Reset popup style** to restore default popup styling and dimensions.
- **Top-Right Bar Reset Exception:** Clicking **Reset** on the **Top-right bar** card (or **Reset Top-right bar**) resets everything inside it — layout, mode, spacing gap, visibility toggles, Free item sizes/positions, shadows, colours, and popup styles — **while preserving your profile photo, profile name, and email**.

---

### 8. Per-Element Shadows (Logo, Search Bar, Shortcuts & Top-Right Bar)
Give every core element its own subtle depth or vibrant neon glow.
- **Available on:** **Logo** (wordmark text shadow / image drop-shadow), **Search bar**, **Shortcuts** (icon circles + labels in both Group and Free modes), **Gmail**, **Images**, **Google Apps (9 dots)**, and **Profile avatar**.
- **How to use:**
  1. Open **Edit → Layout → Elements** and expand any element (or expand **Top-right bar** for Gmail / Images / Apps / Profile; in **Free** shortcuts mode, the Shortcuts shadow sits inside **Layout → Shortcuts**).
  2. Toggle the **Shadow** switch On/Off, and tap **Shadow** to expand controls:
     - **Colour** picker + hex + **Reset** (resets just that element's shadow)
     - **Opacity** (`0–100%`)
     - **Blur** (`0–48px`)
     - **Shift X** (`-24–24px`) & **Shift Y** (`-24–24px`)

---

### 9. Search Bar (Respects Your Chrome Search Settings)
- Uses Chrome's **`chrome.search.query`** API so searches always follow **your configured default search engine** in Chrome settings.
- Automatically detects and opens valid direct URLs (including `https://...`, `domain.tld`, `localhost`, and IPv4 addresses) without searching.

---

### 10. Logo & Background (`Style` Tab)
- **Logo (`Style → Logo`):**
  - **Text mode:** Type any custom text (max 40 characters) and pick any colour (default: `Orbit`, `#ffffff`).
  - **Image mode:** Upload your own PNG, JPEG, WebP, SVG, or GIF logo (stored locally in IndexedDB) or click **Clear**.
  - **Reset logo:** Restores `Orbit`, `#ffffff`, default position/size/shadow, and removes any custom logo image.
- **Background (`Style → Background`):**
  - Upload an **image, GIF, MP4, or WebM** file (stored locally in IndexedDB). Videos automatically play muted and looped.
  - Click **Reset** to return to the default deep-blue backdrop.

---

## Reset Options at a Glance

| Reset Control | What It Resets | What It Keeps |
| --- | --- | --- |
| **Element `Reset`** (Logo, Search bar, Shortcuts) | Position, size (`100%`), visibility, and shadow | Custom logo image/text (use **Reset logo** for that) |
| **Top-right bar `Reset`** / **Reset Top-right bar** | Group mode, gap, visibility, Free sizes/positions, shadows, colours, and popup styles | **Profile photo, profile name, and email** |
| **Individual top-bar `Reset`** (Gmail, Images, 9 dots, Profile) | That single item's position, size (`100%`), visibility, and shadow | All other items and profile info |
| **Reset popup style** | Popup dimensions, border, radius, and Glass/Colour/Clear style | Bar layout, toggles, and profile info |
| **Reset shortcuts** | Default shortcuts list, Group mode, positions, and shadow | Everything else |
| **Reset logo** | `Orbit` text, `#ffffff`, default position/size/shadow, clears uploaded logo | Everything else |
| **Reset shape** / **`↺`** | Default Box shape, pure Glass (no tint), size, border, shadow | Added media, **Content corner**, **Content to border** |
| **Reset crop** (Media no box) | All 4 crop edges back to `0%` | Size, corner, opacity, link, and media file |
| **Reset media** / **`↺`** / **Reset all media** | Size, corner, opacity, crop, shadow, layer, link, position | Uploaded media file(s) |
| **Reset text style** / **`↺`** / **Reset all text** | Font, size, weight, spacing, alignment, colour, shadow, layer, link, position | Your text content |
| **Reset panel style** | Default dark editor panel appearance | Panel position and tab layout |
| **Reset layout** (footer) | Positions/sizes of core elements, Free shortcuts, and Free top bar | Shapes, media, text, background, logo, profile |

---

## Permissions & Privacy

Only the 4 minimal permissions are requested in `manifest.json`:

| Permission | Purpose |
| --- | --- |
| `storage` | Save layouts, sizes, visibility, shadows, panel position/style, shortcuts, and settings in `chrome.storage.local`. |
| `search` | Run searches through `chrome.search.query` using your default Chrome search engine. |
| `favicon` | Load website icons for shortcuts via Chrome's built-in `_favicon` API. |
| `unlimitedStorage` | Store uploaded wallpapers, logos, avatars, shape media, and standalone media locally in IndexedDB. |

No analytics, no tracking, no external servers, no remote scripts.

---

## Project Structure

```text
├── manifest.json          # Extension manifest ("Custom Imagination Tab")
├── newtab.html            # New Tab markup, movable editor panel & dialogs
├── README.md              # Documentation & usage guide
├── icons/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── css/
│   ├── base.css           # Variables, reset & shared utilities
│   ├── stage.css          # Background, Orbit logo, search, shortcuts, top bar, shapes & crop handles
│   ├── editor.css         # Edit outlines, snap guides, movable Glass/Colour panel & controls
│   └── dialogs.css        # Shortcuts, Edit profile dialogs & toast notifications
└── js/
    ├── config.js          # Defaults, shapes, fonts, shadows, URL checks & sanitizers
    ├── storage.js         # chrome.storage.local wrapper
    ├── db.js              # IndexedDB wrapper for all local media blobs
    ├── layout.js          # Percentage positioning, clamping, snapping & CSS shadows
    ├── search.js          # Direct URL detection & chrome.search.query handler
    ├── media.js           # Staged previews, IndexedDB persistence, ≤30s video check & blob cloning
    ├── boxes.js           # 8 shapes, glass/colour/clear, multi-media, replace & content-to-border
    ├── items.js           # Standalone media (crop bars + corner scaling) & editable text items
    ├── topbar.js          # Gmail, Images, 9-dots Apps launcher, Profile menu & Edit profile dialog
    ├── shortcuts.js       # _favicon rendering, Group/Free layout & CRUD/reorder dialog
    ├── editor.js          # Drag/nudge/crop/scale/duplicate, panel move/style, shadows & resets
    └── main.js            # App bootstrap, resize clamping & toast notifications
```
