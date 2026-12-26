# FolioPress — Code Index

A quick, plain-English map of every script in this project so you can jump straight to the right file for any feature, layout rule, or fix.

---

## Quick Map: "Where Do I Edit...?"

| Task / Feature | Main File(s) |
| --- | --- |
| **Page margins, page-number clearance & bounding boxes** | `src/lib/bookModel.ts` (`PAGE_NUMBER_RESERVE_IN`, `computePageBoxIn`) |
| **KDP trim sizes, bleed, spine, cover & barcode geometry** | `src/lib/kdpSpecs.ts` (`computeKdpMetrics`, `computeCoverGeometry`) |
| **Live proof preview (every page type & caption)** | `src/components/PageSheet.tsx` |
| **300 DPI PDF export (interior + cover)** | `src/lib/pdfExport.ts` |
| **PDF manuscript import & sentence-aware pagination** | `src/lib/pdfImport.ts`, `src/components/ImportPdfModal.tsx` |
| **Rich inline text formatting (bold, italic, size, color, spacing)** | `src/lib/inlineText.ts`, `src/components/RichStoryEditor.tsx`, `src/components/StoryEditorModal.tsx` |
| **Chapter picker, Contents/Index & page inspector controls** | `src/components/InspectorSidebar.tsx`, `src/lib/bookModel.ts` |
| **Book Specs, full-wrap cover preview & barcode box** | `src/components/CoverAndSpecsView.tsx`, `src/components/KdpBarcodePreview.tsx` |
| **Proof Studio canvas, zoom, spreads & dimension guides** | `src/components/ProofCanvas.tsx`, `src/components/FullscreenBookViewer.tsx` |
| **Page strip, reordering, paired Words + Picture spreads** | `src/components/TearOutGallery.tsx` |
| **New book wizard modal** | `src/components/NewStoryModal.tsx` |
| **Saved books library & browser/IndexedDB persistence** | `src/lib/deviceStorage.ts`, `src/components/DraftsView.tsx` |
| **KDP pre-flight checklist** | `src/components/ChecklistView.tsx` |
| **Image prompt studio (100 Jesus & Faith + 100M+ Kids/Adult Learning + Event Planners)** | `src/components/PromptStudioView.tsx`, `src/lib/promptGenerator.ts`, `src/lib/faithPrompts.ts`, `src/lib/learningPrompts.ts` |
| **Ambient 3D Sakura blossom petals & aurora theme** | `src/components/SakuraAmbientLayer.tsx`, `src/index.css` |
| **KDP Research Lab, 7-Box Keywords & Royalty Calculator** | `src/components/ResearchLabView.tsx`, `src/lib/kdpResearch.ts` |

---

## Core Entry & Styling (`src/`)

| File | What It Does |
| --- | --- |
| `src/main.tsx` | Bootstraps the React app and registers the PWA service worker. |
| `src/App.tsx` | Top-level workspace state, active draft management, tab switching, undo/add/delete/split/import handlers, and PDF export triggers. |
| `src/index.css` | Tailwind CSS v4 import and shared global utility styles (bleed hatches, scrollbars, typography defaults). |
| `src/assets/` | Bundled static app artwork referenced by Vite. |

---

## Core Logic & Engines (`src/lib/` — 10 scripts)

| File | Responsibility | Key Exports |
| --- | --- | --- |
| `src/lib/bookModel.ts` | **Single source of truth** for book pages, chapters, Contents/Index rows, typography defaults, running chapter headers, cutout line rules, and safe page-number reserves (`PAGE_NUMBER_RESERVE_IN = 0.34"`). | `BookPageItem`, `RenderedSpreadPage`, `PAGE_NUMBER_RESERVE_IN`, `computePageBoxIn`, `buildPrintedSequence`, `computeIndexEntries`, `computeAllIndexRows`, `resolvePageTypography`, `formatPageRangeLabel` |
| `src/lib/kdpSpecs.ts` | Official Amazon KDP paperback & hardcover math: trim sizes, paper thickness, inside gutter margins, bleed, cover wrap dimensions, and exact barcode placement (`0.25"` from spine/hinge and `0.25"` above bottom edge). | `BookConfig`, `KdpMetrics`, `PageTypography`, `computeKdpMetrics`, `computeCoverGeometry`, `TRIM_SIZES` |
| `src/lib/inlineText.ts` | XSS-free pure helpers for per-word / per-range inline text styles (bold, italic, font size, color, letter spacing) and keeping ranges synced when text is edited or split across pages. | `TextStyleRange`, `InlineTextStyle`, `normalizeStyleRanges`, `applyInlineStyleToRange`, `clearInlineStylesInRange`, `buildStyledSegments`, `sliceStyleRanges`, `shiftRangesForTextEdit`, `getSelectionStyleState` |
| `src/lib/pdfExport.ts` | 300 DPI print-ready PDF exporter using `jsPDF` + Canvas 2D. Bakes text, rich inline runs, images, cutout lines, hang-frames, captions, running chapter headers, and page numbers strictly inside safe bounds (zero live PDF fonts, zero runtime transparency/GState). | `exportInteriorPdf`, `exportCoverPdf` |
| `src/lib/pdfImport.ts` | Client-side PDF text extractor (`pdfjs-dist`) that detects bold headings vs body text, respects sentence & dialogue boundaries, paginates comfortably inside safe margins using `PAGE_NUMBER_RESERVE_IN`, and optionally creates paired Words + Illustration pages. | `parsePdfManuscript`, `paginateTextBlocks`, `buildImportedBookPages`, `ImportedTextBlock` |
| `src/lib/deviceStorage.ts` | Local persistence layer storing drafts, images, and preferences on the user's device via IndexedDB / `localStorage` with safe fallbacks. | `loadDrafts`, `saveDrafts`, `clearDrafts` |
| `src/lib/faithPrompts.ts` | 100 completely unique Jesus & Holy Faith prompt subjects paired 1-to-1 with 100 unique Bible verse references (zero duplicates, zero holiday/magic motifs). | `FAITH_PROMPT_ENTRIES`, `FaithPromptEntry` |
| `src/lib/learningPrompts.ts` | Combinatorial 100M+ prompt universe covering Kids Learning & Adult Learning across Beginner, Intermediate, and Advanced tiers (shapes, math, phonics, coding, finance, calculus, stats, systems thinking). | `LEARNING_TOPICS`, `composeLearningPrompt`, `getLearningCombinationCount`, `LEARNING_DIFFICULTIES` |
| `src/lib/promptGenerator.ts` | Generates unique 100+ page prompt packs across Color & Cutout (exact 0–100% mix), Kids Story, Regular Story / Devotional, Event Planner, Kids Learning, and Adult Learning modes with anti-repeat tracking. | `generateUniquePromptPack`, `PROMPT_BOOK_MODES`, `PROMPT_THEMES` |
| `src/lib/kdpResearch.ts` | Free, zero-API-key KDP keyword & niche intelligence, deduplicated 7-box backend keywords (`<= 50` chars/box), official Paperback/Hardcover/Kindle eBook royalty calculator, and live Open Library catalog lookup. | `RESEARCH_NICHES`, `generateKeywordOpportunities`, `generateSevenKdpKeywordBoxes`, `calculateKdpRoyalties`, `fetchPublicCatalogResearch` |

---

## UI Components (`src/components/` — 19 scripts)

| File | What It Does |
| --- | --- |
| `SakuraAmbientLayer.tsx` | Pure-CSS GPU-accelerated drifting 3D sakura blossom petals and luminous aurora orbs rendered safely behind every view (`pointer-events-none`, honors reduced motion). |
| `TopBar.tsx` | Primary header bar with book title, tab navigation (`Proof Studio`, `Pages`, `Prompt Pack`, `Research`, `Book Specs`, `Drafts`, `Checklist`), and Export PDF buttons. |
| `ProofCanvas.tsx` | Interactive spread/single-page viewer with zoom, navigation, pinned edit action bar, view toggles, Full Screen launch, and overlay guides (`dimensions` guide defaults OFF). |
| `FullscreenBookViewer.tsx` | Responsive full-screen book reader for mobile, tablet, and desktop with auto-fit sizing (no zooming required), touch sideswipe in both Single and Spread modes, scrubber, and clean reading mode (guides OFF by default). |
| `PageSheet.tsx` | Renders a single book page identically to PDF export (`title`, `index`, `story_text`, `artwork`, `svg_activity`, `practice`, `backing`), including rich inline text spans, cutout lines, hang-frames, running chapter headers, and page numbers with strict clearance. |
| `InspectorSidebar.tsx` | Right-side editing panel for the selected page: restored simple chapter picker, typography, captions, image positioning/upload, `Import PDF Manuscript` trigger, and Index/Contents controls. |
| `TearOutGallery.tsx` | Visual page strip / storyboard for selecting, reordering, adding blank/paired Words + Picture pages, duplicating, and deleting interior pages. |
| `StoryEditorModal.tsx` | Full modal editor for story pages with selection formatting toolbar (`Select All`, `Bold`, `Italic`, Size `− / pt / +`, `Spacing`, `Line`, `Reset`), scope badge (`Whole page` vs `Editing N words`), and page-split support. |
| `RichStoryEditor.tsx` | Safe DOM-node-managed rich text editor (zero `innerHTML` / `dangerouslySetInnerHTML`) preserving exact character offsets, clean newline Enter handling, plain-text paste, and `Ctrl/Cmd+B/I/A`. |
| `ImportPdfModal.tsx` | Guided modal for uploading a PDF manuscript, previewing detected chapters/pages, choosing layout mode (`Standard` or `Words + Illustration`), and importing into the book. |
| `CoverAndSpecsView.tsx` | Book format/trim/paper/binding settings plus full-wrap front/spine/back cover preview showing the exact KDP barcode reserve zone. |
| `KdpBarcodePreview.tsx` | UI-only placeholder barcode visual rendered inside the Book Specs cover preview (never baked into exported PDFs). |
| `NewStoryModal.tsx` | Compact fitted modal for creating a new book draft (`kids_cutout`, `kids_story`, `regular`) with sensible defaults. |
| `DraftsView.tsx` | Library view for browsing, switching, duplicating, importing/exporting, and deleting saved books. |
| `ChecklistView.tsx` | Interactive KDP print-readiness checklist highlighting trim, bleed, page count, cover wrap, and margin checks. |
| `PromptStudioView.tsx` | Dedicated view for generating 100+ unique prompts across Color & Cutout, Kids Story, Story/Devotional, and Event Planner modes with unique Bible verse tracking. |
| `ResearchLabView.tsx` | Free, unlimited KDP Research Lab with niche analytics, Paperback/Hardcover/Kindle eBook royalty calculator, 7-box backend keyword generator, long-tail explorer, and Open Library catalog lookup. |
| `InfoTip.tsx` | Small reusable hover/focus tooltip helper for clarifying KDP terminology without cluttering the UI. |
| `InstallAppBanner.tsx` | Non-intrusive PWA install prompt banner when the browser supports installing FolioPress as an app. |

---

## Root Config & PWA Assets

| Path | Purpose |
| --- | --- |
| `index.html` | HTML entry point with page title, metadata, and manifest link. |
| `metadata.json` | App metadata (name, description, capabilities). |
| `vite.config.ts` | Vite build configuration (keeps `base: './'` and copies unbundled `src/assets`). |
| `tsconfig.json` | TypeScript compiler configuration. |
| `package.json` | Scripts and dependencies (`react`, `vite`, `tailwindcss`, `jspdf`, `pdfjs-dist`, `lucide-react`). |
| `public/manifest.webmanifest`, `public/sw.js`, `public/icon*.png`, `public/favicon*` | Progressive Web App manifest, offline service worker, and icon assets. |

---

## Key Layout Invariants (Keep These True)

1. **All content strictly above page numbers**: Every book type (`kids_cutout`, `kids_story`, `regular`) reserves `PAGE_NUMBER_RESERVE_IN` (`0.34"`) above the printed page number in `computePageBoxIn`, `PageSheet.tsx`, `pdfExport.ts`, and `pdfImport.ts`.
2. **1:1 Preview ↔ PDF parity**: Both `PageSheet.tsx` and `pdfExport.ts` read frame/box/cut-line/hang-frame/page-number coordinates directly from `computePageBoxIn`.
3. **Zero live PDF fonts or transparency**: `pdfExport.ts` bakes all text to 300 DPI images (`pdf.text(...)` and runtime `GState` are never used).
4. **Safe rich-text editing**: `RichStoryEditor.tsx` builds DOM nodes directly (never `innerHTML` or `dangerouslySetInnerHTML`).
5. **UI-only barcode**: `KdpBarcodePreview.tsx` only appears inside the app preview and is never drawn onto exported PDFs.
6. **Locked book format**: `formatType` is chosen once in `NewStoryModal.tsx` when creating a draft and cannot be changed afterward (`InspectorSidebar.tsx` displays it as locked, and `handleUpdateConfig` in `App.tsx` ignores any `formatType` patch).
