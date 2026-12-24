# FolioPress — AI Handoff Prompt

Copy and paste everything below the line into any future AI session so it can immediately resume work on **FolioPress** (`Zayaiken21/Folio-Press`) with zero context loss.

---

## Project Overview
You are continuing engineering on **FolioPress — KDP Book Formatting Studio**, a client-side React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + `jspdf` application that formats print-ready Amazon KDP **Interior Manuscripts** and **Full Cover Wraps** (Back · Spine · Front) for three distinct book formats:

1. **`kids_cutout`** — Cutout, Coloring & Activity books (`8.5×11"` default, single-sided tear-out sheets with optional decorative/note backs, dual-layer cutout + picture hang-frame lines).
2. **`kids_story`** — Illustrated Children's Storybooks (`8.5×8.5"` full bleed default, clean story pages without cutout controls).
3. **`regular`** — Trade Fiction / Non-Fiction / Chapter books (`6×9"` no bleed default, clean chapter/text & lined notes pages without cutout leftovers).

## Architecture & Key Files
- **`src/lib/kdpSpecs.ts`** — Single source of truth for Amazon KDP trim sizes, bindings (`paperback` / `hardcover`), ink & paper specs, gutter tables, min/max page rules, spine formulas, cover wrap geometry (`computeCoverGeometry`, `computeCoverImageBox`), `BookConfig`, and `BOOK_FORMAT_PRESETS` (including `showHangFrame` and `hangFrameMargin`).
- **`src/lib/bookModel.ts`** — Page model, format starter factories (`createStarterPagesForFormat`), `formatAuthorByline()` (prevents duplicate `"By By "`), `computePageBoxIn()` (single source of truth for bleed, trim, safe margins, gutter, continuous outer `cutLineTop → cutLineBottom`, centered `scissorY`, and dual-layer inner `hangFrameX/Y/W/H` + `hangLabelText`), and `shouldShowCutoutLine()`.
- **`src/lib/pdfExport.ts`** — Production PDF generator (`exportKdpPdf`, `exportKdpCoverWrapPdf`). Waits for `document.fonts.ready`, then bakes **ALL text** onto opaque pure-white 300 DPI canvases (zero unembedded PDF fonts, zero `GState` transparencies, zero reflow). Renders continuous outer cut lines with scissors centered directly on the cut axis, inner dashed hang-frame rounded border with top hang-pin circle and bottom dimension readout, and strips proof guides/barcode previews from clean KDP uploads.
- **`src/components/PageSheet.tsx`** — WYSIWYG HTML/SVG sheet renderer consuming the exact same `computePageBoxIn()` coordinates as `pdfExport.ts`. Displays the barcode keep-out preview strictly inside the UI (never exported into PDFs).
- **`src/components/ProofCanvas.tsx`** — Interactive Single/Spread proof canvas with touch swipe navigation, guide toggles, zoom, Undo/Redo toolbar buttons, and mobile-compact fit-inside-margins viewport scaling.
- **`src/components/TearOutGallery.tsx`** — Interior page manager. Dynamically hides Cutout/Coloring/Cut & Color/Templates controls and activity dropdowns when `config.formatType !== 'kids_cutout'`.
- **`src/components/InspectorSidebar.tsx`** — Book Setup & Selected Page inspector, including **Inner hang-frame cutout** toggle and **Hang-frame clearance** slider (`0.14"–0.45"`, default `0.22"`).
- **`src/components/CoverAndSpecsView.tsx`** — Drag-and-drop full Cover Wrap designer with exact inch geometry, snap guides, zoom, `formatAuthorByline()` preview, and paperback/hardcover spec tables.
- **`src/components/ChecklistView.tsx`** — Automated KDP preflight checks, Book Details (`Author / Imprint` auto-fills `"By [Author]"`), and primary download cards.
- **`src/components/TopBar.tsx`** — Sticky 3-zone header (`FolioPress` left, nav center, `Export PDF` dropdown right) with royal blue gradient accents.
- **`src/App.tsx`** — Workspace state, `localStorage` / IndexedDB persistence, coalesced 30-step Undo/Redo stack (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl+Y`), and clean format switching (`handleSwitchFormat` strips stale cutout/activity pages and metadata when switching to `kids_story` or `regular`).

## Non-Negotiable KDP & Design Invariants
1. **Single-source geometry**: Always read coordinates from `computePageBoxIn()` (`bookModel.ts`) and `computeCoverGeometry()` (`kdpSpecs.ts`) in both UI preview and `pdfExport.ts`.
2. **Zero font/transparency rejections**: Never introduce raw `pdf.text(...)` or `GState` transparency into `src/lib/pdfExport.ts`. Keep all exported text baked onto opaque `#FFFFFF` 300 DPI canvases.
3. **Dual-layer cutout + continuous scissors**:
   - Outer cut line runs continuously from `cutLineTop` to `cutLineBottom` with scissors centered dead-on `cutLineX` (no solid white circle halo creating an uncut gap).
   - Inner hang-frame (`hangFrameX/Y/W/H`) stays strictly inside KDP safe margins with measured clearance (`hangFrameMargin`) and `HANG FRAME: W" × H"` dimension readout.
   - Non-cutout formats (`kids_story`, `regular`) must always report `hasHangFrame === false` and `showCutoutFrame === false`.
4. **Author auto-fill**: Always format cover & title-page author lines with `formatAuthorByline(config.author)` so `"Jane Doe"` and `"By Jane Doe"` both render `"By Jane Doe"`.
5. **Barcode privacy**: Keep KDP barcode keep-out previews visible in the app UI, and **never** draw barcodes onto exported PDFs.
6. **Build safety**: Do not rename `metadata.json` and preserve `copy-unbundled-src-assets` in `vite.config.ts`.
7. **Visual polish**: Preserve readable WCAG AA contrast, royal blue gradient primary CTAs, compact mobile margins so the entire page fits comfortably in view without clipping, and clean 3-zone header.

## Recently Completed Milestones
- Fixed stale cutout/activity pages when switching to `kids_story` or `regular` (both in `handleSwitchFormat()` and `TearOutGallery.tsx` / `handleFillToMinimum()`).
- Restored dual-layer cutout + inner picture hang-frame design with measured inch dimensions and adjustable clearance slider in `InspectorSidebar.tsx`.
- Aligned vector scissors directly on the continuous perforation line in both `PageSheet.tsx` and `pdfExport.ts` with zero uncut gap.
- Baked all interior & cover PDF text to 300 DPI opaque canvases (zero live unembedded fonts or `GState` transparencies).
- Auto-filled `"By [Author]"` across Title Page, Cover Wrap preview, and Cover Wrap PDF using `formatAuthorByline()`.
- Added coalesced 30-step Undo/Redo history with toolbar buttons and keyboard shortcuts (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, `Ctrl+Y`).
- Elevated studio aesthetics with royal blue gradients, cool drafting canvas tint, and tighter mobile fit-inside-margins spacing.
- Removed the **Cut Line Edge** (`Gutter / Spine` vs `Outer Edge`) toggle and permanently locked `cutLineSide` to `'spine_edge'` across `kdpSpecs.ts`, `bookModel.ts`, and `ProofCanvas.tsx`.
- Rebuilt `StoryEditorModal.tsx` into a full-height responsive writing studio (`h-dvh` on mobile with Write/Preview tabs, collapsible style & inline-image drawers, live font/ink textarea preview, and generous `pb-28` scroll padding so text never disappears beneath controls).
- Hardened full-bleed formatting end-to-end: auto-enabling `hasBleed` when any page selects `Full Bleed`, resetting `cover_bleed` to `contain` when `hasBleed` turns off, cover-scaling full-bleed SVGs, clamping story captions inside safe margins, adding crisp white backing pills for full-bleed page numbers, and adding a 1-click "Fit all artwork pages edge-to-edge" button under the Bleed toggle.
- Locked mobile viewport against pinch-zoom frame collapse and horizontal swipe screen shifting (`index.html`, `src/index.css`, non-passive `touchmove`/`gesturestart` guards & `overflow-x-hidden` at `zoom <= 1.05` in `ProofCanvas.tsx`).
- Mirrored Front Cover artwork automatically onto interior Title Pages across every book format (`kids_cutout`, `kids_story`, `regular`) using shared `resolveTitlePageArtUrl()`, rendered 1:1 in both `PageSheet.tsx` and 300 DPI baked `pdfExport.ts` with per-page override & hide/show controls.
- Made every page type (`title`, `artwork`, `svg_activity`, `practice`, `story_text`, `backing`) directly editable from both `InspectorSidebar.tsx` and `TearOutGallery.tsx` (with synced Book Title/Subtitle/Author + Title Art upload/override/hide controls and direct jump-to-`Selected Page` editing).
- Softened all dimension readouts (`Safe`, `Gutter`, `HANG FRAME`, `CUT OUT BOOK`, top metrics strip, `KDP Dimensions` sidebar box, Cover Wrap overlays, and Gallery subtitle) while keeping every readout in its exact original position.
- Added auto-calculated **Contents / Index / Glossary** page (`kind: 'index'`, placed automatically on Page 2 right after Title Page for Story & Regular books) computing live rendered PDF page ranges (e.g., `pg 3–9`) in both `PageSheet.tsx` and 300 DPI baked `pdfExport.ts`, controlled by a single **Start a New Chapter on Page** dropdown (no duplicate buttons).
- Added permanent **FolioPress** app icon suite in `/public/` (`favicon.ico`, `favicon-32.png`, `apple-touch-icon.png` 180×180 opaque, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` opaque safe-zone, `icon.svg`, `favicon.svg`), relative-URL `manifest.webmanifest`, lightweight network-first `sw.js`, wordmark icon in `TopBar.tsx`, and `InstallAppBanner.tsx` (top-of-screen Android/installable prompt with Install + Close buttons that auto-hides after 5 seconds).

## Suggested Next Enhancements (Pick Up Here)
- Add optional printable hanging-hole guide mark sizing toggle (round hole punch vs. pin dot) for `kids_cutout` hang frames.
- Add real-time visual preview of live page count & spine width warning inside the `TopBar` Export menu when page count changes significantly.
- Add batch PNG/SVG export option alongside PDFs for individual coloring sheets.
- Run Playwright/visual QA across `390×844` mobile and `1440×900` desktop viewports for all 3 formats (`kids_cutout`, `kids_story`, `regular`).
- Always run `npm run build` + `npm run lint` after edits and keep this `HANDOFF_PROMPT.md` updated at the end of each session.
