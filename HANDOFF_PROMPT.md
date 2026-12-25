# FolioPress — AI Handoff Prompt

Copy and paste everything below the line into any future AI session so it can immediately resume work on **FolioPress** (`Zayaiken21/Folio-Press`) with zero context loss.

---

## Project Overview
You are continuing engineering on **FolioPress — KDP Book Formatting Studio**, a client-side **PWA-enabled** React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + `jspdf` application that formats print-ready Amazon KDP **Interior Manuscripts** and **Full Cover Wraps** (Back · Spine · Front) for three distinct book formats:

1. **`kids_cutout`** — Cutout, Coloring & Activity books (`8.5×11"` default, Title Page on Page 1 mirroring Front Cover art, single-sided tear-out sheets with optional decorative/note backs, dual-layer cutout + picture hang-frame lines).
2. **`kids_story`** — Illustrated Children's Storybooks (`8.5×8.5"` full bleed default, Title Page on Page 1, auto **Contents / Index / Glossary** on Page 2, clean story pages without cutout controls).
3. **`regular`** — Trade Fiction / Non-Fiction / Chapter books (`6×9"` no bleed default, Title Page on Page 1, auto **Contents / Index / Glossary** on Page 2, clean chapter/text & lined notes pages without cutout leftovers).

## Deployment & PWA System
- **Relative base path**: `vite.config.ts` uses `base: './'` so the app works identically on AI Studio preview URLs and **GitHub Pages** (`Zayaiken21/Folio-Press`, with `public/.nojekyll` and `.github/workflows/deploy.yml`).
- **Permanent icon suite (`/public/`)**:
  - `favicon.ico` (16/32/48 multi-size), `favicon-32.png`, `icon-192.png` (rounded PNG, `purpose: "any"`), `icon-512.png` (rounded PNG, `purpose: "any"`), `icon-maskable-512.png` (opaque full-bleed 512×512 with emblem inside safe zone, `purpose: "maskable"`), `apple-touch-icon.png` (opaque 180×180 for iOS Safari), plus matching `icon.svg` and `favicon.svg`.
  - Keep all bookmark/tab `<link>` tags in `index.html` using relative `./` URLs pointing to the permanent PNG/ICO assets so icons stay visually identical everywhere across devices.
- **Web App Manifest (`/public/manifest.webmanifest`)**: `id: "./"`, `start_url: "./"`, `scope: "./"`, `display: "standalone"`, `short_name: "FolioPress"`, `theme_color: "#1d4ed8"`, separate `"any"` and `"maskable"` icon entries.
- **Service Worker (`/public/sw.js`)**: Registered safely on `window` `load` in `src/main.tsx` using `${import.meta.env.BASE_URL}sw.js`. Uses `skipWaiting()` + `clients.claim()` and a **network-first** fetch handler with cache fallback so updates always land immediately without trapping users on stale JS bundles.
- **Top-of-screen Install Banner (`src/components/InstallAppBanner.tsx`)**:
  - Displays a sleek banner pinned at the top of the screen (`top-[max(0.5rem,env(safe-area-inset-top))]`) on Android devices and whenever `beforeinstallprompt` fires.
  - Hides automatically when already running in `standalone` mode or after closing (`sessionStorage` dismissal flag).
  - Features the permanent FolioPress icon, **Install** button (triggers native `deferredPrompt.prompt()`, or brief Android menu hint when prompt isn't ready yet), **Close (`X`)** button, and a 5-second progress bar that auto-dismisses the banner after **5000ms**.

## Architecture & Key Files
- **`src/lib/kdpSpecs.ts`** — Single source of truth for Amazon KDP trim sizes, bindings (`paperback` / `hardcover`), ink & paper specs, gutter tables, min/max page rules, spine formulas, cover wrap geometry (`computeCoverGeometry`, `computeCoverImageBox`), `BookConfig`, `IndexStyle` (`'contents' | 'index' | 'glossary'`), and `BOOK_FORMAT_PRESETS` (including `showHangFrame`, `hangFrameMargin`, and default `indexStyle`). `cutLineSide` is permanently locked to `'spine_edge'`.
- **`src/lib/bookModel.ts`** — Page model, format starter factories (`createStarterPagesForFormat` including Page 1 Title Page across all formats and Page 2 Index/Contents for `kids_story`/`regular`), `formatAuthorByline()` (prevents duplicate `"By By "`), `resolveTitlePageArtUrl()` (mirrors Front Cover art onto Page 1 with per-page override & hide/show support), `computeIndexEntries()` / `insertOrUpdateIndexPage()` (live rendered PDF page ranges like `pg 3–9` with auto-detection fallback), `computePageBoxIn()` (single source of truth for bleed, trim, safe margins, gutter, continuous outer `cutLineTop → cutLineBottom`, centered `scissorY`, and dual-layer inner `hangFrameX/Y/W/H` + `hangLabelText`), and `shouldShowCutoutLine()`.
- **`src/lib/pdfExport.ts`** — Production PDF generator (`exportKdpPdf`, `exportKdpCoverWrapPdf`). Waits for `document.fonts.ready`, then bakes **ALL text, Title/Cover art, and Index/Glossary pages** onto opaque pure-white 300 DPI canvases (zero unembedded live `pdf.text(...)` calls, zero runtime `GState` transparencies, zero reflow). Renders continuous outer cut lines with scissors centered directly on the cut axis, inner dashed hang-frame rounded border with top hang-pin circle and bottom dimension readout, cover-scaled full-bleed SVGs, white backing pills behind full-bleed page numbers, and strips proof guides/barcode previews from clean KDP uploads.
- **`src/components/PageSheet.tsx`** — WYSIWYG HTML/SVG sheet renderer consuming the exact same `computePageBoxIn()` coordinates, `resolveTitlePageArtUrl()`, and `computeIndexEntries()` as `pdfExport.ts`. Displays softened in-place dimension badges and barcode keep-out previews strictly inside the UI (never exported into PDFs).
- **`src/components/ProofCanvas.tsx`** — Interactive Single/Spread proof canvas with touch swipe navigation, non-passive `touchmove`/`gesturestart`/`gesturechange` pinch-collapse guards, `overflow-x-hidden` at `zoom <= 1.05`, guide toggles, zoom, Undo/Redo toolbar buttons, `Edit This Page` shortcut, softened top metrics strip, and `Contents`/`Index`/`Glossary` badges.
- **`src/components/TearOutGallery.tsx`** — Interior page manager. Dynamically hides Cutout/Coloring/Cut & Color/Templates controls and activity dropdowns when `config.formatType !== 'kids_cutout'`, adds single `Index / Glossary` action button beside `Title`, shows Title Page cover art thumbnails, `Chapter Start` badges, and direct `Edit` / `Title Art` actions on every row.
- **`src/components/InspectorSidebar.tsx`** — Book Setup & Selected Page inspector (`tabOverride` supported). Includes full editing for every page type (`title`, `index`, `artwork`, `svg_activity`, `practice`, `story_text`, `backing`), **Index / Glossary (Page 2)** selector, single **Start a New Chapter on Page** dropdown (with removable live range chips — no duplicate buttons), `Starts a new chapter in Index` toggle + glossary note input, synced Title Page Book Title/Subtitle/Author + Title Art upload/override/hide/restore controls, **Inner hang-frame cutout** toggle, **Hang-frame clearance** slider (`0.14"–0.45"`, default `0.22"`), and 1-click "Fit all artwork pages edge-to-edge" bleed helper.
- **`src/components/StoryEditorModal.tsx`** — Full-height responsive writing studio (`h-dvh` on mobile with Write/Preview tabs, collapsible formatting & inline-image drawers, live font/ink textarea preview, and generous bottom scroll padding so text never hides behind controls).
- **`src/components/NewStoryModal.tsx`** — Portal-mounted (`document.body`) compact **New Book** popup that dynamically tracks `window.visualViewport` (`top` + `height`) with generous top/bottom `safe-area-inset-*` breathing room and `0.78×` viewport height cap on normal screens so the entire card (Header, 3 compact style choices, side-by-side Title/Author with `16px` mobile font to avoid iOS zoom, Edition toggle, blank-first-page checkbox, and pinned `Cancel` + `Create Fresh Canvas` footer) stays centered well inside the screen on every device, with smooth internal scrolling when the soft keyboard opens, body scroll lock, and Escape close.
- **`src/components/CoverAndSpecsView.tsx`** — Drag-and-drop full Cover Wrap designer with exact inch geometry, snap guides, zoom, `formatAuthorByline()` preview, softened in-place dimension badges, and paperback/hardcover spec tables.
- **`src/components/ChecklistView.tsx`** — Automated KDP preflight checks, Book Details (`Author / Imprint` auto-fills `"By [Author]"`), and primary download cards.
- **`src/components/TopBar.tsx`** — Sticky 3-zone header (permanent 24×24 `icon-192.png` + `FolioPress` wordmark left, nav center, royal-blue gradient `Export PDF` dropdown right).
- **`src/components/InstallAppBanner.tsx`** — Top-of-screen Android/PWA install prompt with permanent icon, **Install** + **Close** buttons, and 5-second auto-dismiss timer.
- **`src/App.tsx`** — Root shell (`min-h-dvh w-full max-w-full overflow-x-hidden`), `<InstallAppBanner />`, `localStorage`/IndexedDB persistence, coalesced 30-step Undo/Redo stack (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl+Y`), clean format switching (`handleSwitchFormat`), `handleToggleIndexPage`, and smooth mobile jump-to-editor flow (`sidebarTabOverride` + `studioTopRef`).

## Non-Negotiable KDP, Mobile & Build Invariants
1. **Single-source geometry**: Always read coordinates from `computePageBoxIn()` (`bookModel.ts`) and `computeCoverGeometry()` (`kdpSpecs.ts`) in both UI preview and `pdfExport.ts`.
2. **Zero font/transparency rejections**: Never introduce live `pdf.text(...)` or runtime `new pdf.GState(...)` / `setGState(...)` calls into `src/lib/pdfExport.ts`. Keep all exported text, artwork, and index pages baked onto opaque `#FFFFFF` 300 DPI canvases.
3. **Dual-layer cutout + locked spine-edge scissors**:
   - `cutLineSide` stays permanently locked to `'spine_edge'`.
   - Outer cut line runs continuously from `cutLineTop` to `cutLineBottom` with scissors centered dead-on `cutLineX` (no uncut gap).
   - Inner hang-frame (`hangFrameX/Y/W/H`) stays strictly inside KDP safe margins with measured clearance (`hangFrameMargin`) and `HANG FRAME: W" × H"` dimension readout.
   - Non-cutout formats (`kids_story`, `regular`) must always report `hasHangFrame === false` and `showCutoutFrame === false`.
4. **Author & Title Page consistency**: Always format cover & title-page author lines with `formatAuthorByline(config.author)` (prevents `"By By "`). Mirror Front Cover art onto Title Page via `resolveTitlePageArtUrl()`.
5. **Index/Glossary consistency**: Compute live rendered PDF page ranges via `computeIndexEntries()` on both preview and export; keep chapter assignment to the single **Start a New Chapter on Page** dropdown (no duplicate buttons).
6. **Barcode privacy**: Keep KDP barcode keep-out previews visible in the app UI, and **never** draw barcodes onto exported PDFs.
7. **Relative asset paths & build safety**: Preserve `base: './'` and `copy-unbundled-src-assets` in `vite.config.ts`. Never rename `metadata.json`. Use relative `./` or `${import.meta.env.BASE_URL}` paths for all icons, manifest, and service worker URLs.
8. **Mobile stability & viewport fit**: Keep `overflow-x: hidden` / `overscroll-behavior-x: none` / `touch-action: pan-y` on root shell and keep `NewStoryModal` portaled + `visualViewport`-fitted with generous top/bottom margins and `16px` mobile inputs.
9. **Visual polish**: Preserve readable WCAG AA contrast, royal blue gradient primary CTAs, softened in-place dimension badges, and the clean 3-zone header.

## Recently Completed Milestones
- Fixed stale cutout/activity pages when switching to `kids_story` or `regular` (`handleSwitchFormat()`, `TearOutGallery.tsx`, `handleFillToMinimum()`).
- Restored dual-layer cutout + inner picture hang-frame design with measured inch dimensions and adjustable clearance slider; locked `cutLineSide` permanently to `'spine_edge'`.
- Aligned vector scissors directly on the continuous perforation line in both `PageSheet.tsx` and `pdfExport.ts` with zero uncut gap.
- Baked all interior, title, index, & cover PDF content to 300 DPI opaque canvases (zero live unembedded fonts or runtime `GState` transparencies).
- Auto-filled `"By [Author]"` across Title Page, Cover Wrap preview, and Cover Wrap PDF using `formatAuthorByline()`.
- Added coalesced 30-step Undo/Redo history with toolbar buttons and keyboard shortcuts.
- Rebuilt `StoryEditorModal.tsx` into a full-height responsive writing studio (`h-dvh`, Write/Preview tabs, collapsible drawers, generous bottom scroll padding).
- Hardened full-bleed formatting end-to-end (auto-enabling `hasBleed`, resetting `cover_bleed` when off, cover-scaled full-bleed SVGs, safe-margin captions, white backing pills for page numbers, 1-click "Fit all artwork pages edge-to-edge").
- Locked mobile viewport against pinch-zoom frame collapse and horizontal swipe screen shifting (`index.html`, `src/index.css`, non-passive touch/gesture guards in `ProofCanvas.tsx`).
- Mirrored Front Cover art onto Page 1 Title Pages across all formats, made every page type directly editable from both `InspectorSidebar.tsx` and `TearOutGallery.tsx`, and softened all dimension badges in place.
- Added auto-calculated **Contents / Index / Glossary** Page 2 with live rendered page ranges (`pg 3–9`) and a single **Start a New Chapter on Page** dropdown.
- Added permanent **FolioPress** app icon suite in `/public/`, relative-URL `manifest.webmanifest`, network-first `sw.js`, wordmark icon in `TopBar.tsx`, and `InstallAppBanner.tsx` (top-of-screen Android/installable banner with Install + Close buttons that auto-hides after 5 seconds).
- Rebuilt **`NewStoryModal.tsx`** as a compact, portal-mounted dialog dynamically sized to `window.visualViewport` with generous top/bottom safe-area breathing room (`0.78×` viewport height cap on normal screens, `max-w-[440px]`), `16px` mobile inputs to avoid iOS zoom, pinned **Cancel** + **Create Fresh Canvas** footer, smooth internal scrolling for open keyboards, body scroll lock, and Escape-to-close.

## Suggested Next Enhancements (Pick Up Here)
- Add optional printable hanging-hole guide mark sizing toggle (round hole punch vs. pin dot) for `kids_cutout` hang frames.
- Add real-time visual warning inside the `TopBar` Export menu when page count changes affect spine width.
- Add batch PNG/SVG export option alongside PDFs for individual coloring sheets.
- Run Playwright/visual QA across `390×844` mobile, `375×667` compact phone, and `1440×900` desktop viewports for all 3 formats, `NewStoryModal` (closed & keyboard-open), and `InstallAppBanner`.
- Always run `npm run build` (`compile_applet`) + `npm run lint` (`lint_applet`) after edits and keep this `HANDOFF_PROMPT.md` updated at the end of each session.
