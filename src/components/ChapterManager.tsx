import { useMemo, useState } from 'react';
import { BookMarked, Check, ChevronDown, ChevronUp, ListPlus, Plus, X } from 'lucide-react';
import type { BookFormatType } from '../lib/kdpSpecs';
import {
  computeIndexEntries,
  getBookFormatGuidance,
  getEligibleChapterPages,
  type BookPageItem,
  type ComputedIndexEntry,
  type CustomIndexEntry,
  type RenderedSpreadPage,
} from '../lib/bookModel';

interface ChapterManagerProps {
  sequence: RenderedSpreadPage[];
  formatType?: BookFormatType;
  indexPage?: BookPageItem | null;
  indexStyle?: 'contents' | 'index' | 'glossary' | null;
  onUpdatePage: (id: string, patch: Partial<BookPageItem>) => void;
  onJumpToPage?: (pageId: string) => void;
}

export function ChapterManager({
  sequence,
  formatType,
  indexPage = null,
  indexStyle,
  onUpdatePage,
  onJumpToPage,
}: ChapterManagerProps) {
  const [showAllPages, setShowAllPages] = useState(false);

  const entries = useMemo(() => computeIndexEntries(sequence), [sequence]);
  const eligiblePages = useMemo(() => getEligibleChapterPages(sequence), [sequence]);

  const entryByPageNumber = useMemo(() => {
    const map = new Map<number, { entry: ComputedIndexEntry; chapterIdx: number }>();
    entries.forEach((entry, idx) => {
      for (let p = entry.startPage; p <= entry.endPage; p++) {
        map.set(p, { entry, chapterIdx: idx });
      }
    });
    return map;
  }, [entries]);

  const isAutoDetected = entries.length > 0 && !entries[0].isExplicit;
  const nonStartPages = eligiblePages.filter((ep) => !ep.isChapterStart);
  const contentPageNumbers = useMemo(
    () => eligiblePages.map((p) => p.pageNumber),
    [eligiblePages]
  );

  const pageIdByNumber = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of eligiblePages) {
      map.set(p.pageNumber, p.pageId);
    }
    return map;
  }, [eligiblePages]);

  const pinAutoDetectedStarts = (excludeId?: string) => {
    if (!isAutoDetected) return;
    for (const existing of entries) {
      if (existing.pageId !== excludeId) {
        onUpdatePage(existing.pageId, { isChapterStart: true });
      }
    }
  };

  const handleToggleChapterStart = (pageId: string, currentlyStart: boolean) => {
    const target = eligiblePages.find((p) => p.pageId === pageId);
    if (!target) return;

    if (!currentlyStart) {
      pinAutoDetectedStarts(pageId);
      const hasCustomTitle =
        Boolean(target.title.trim()) && !/^page\s+\d+$/i.test(target.title.trim());
      if (!hasCustomTitle) {
        const nextNum = entries.length + 1;
        onUpdatePage(pageId, { isChapterStart: true, title: `Chapter ${nextNum}` });
      } else {
        onUpdatePage(pageId, { isChapterStart: true });
      }
    } else {
      onUpdatePage(pageId, { isChapterStart: false });
    }
  };

  const handleMoveChapterStart = (entry: ComputedIndexEntry, newStartPageId: string) => {
    if (!newStartPageId || newStartPageId === entry.pageId) return;
    const target = eligiblePages.find((p) => p.pageId === newStartPageId);
    if (!target) return;
    pinAutoDetectedStarts(entry.pageId);
    onUpdatePage(entry.pageId, { isChapterStart: false });
    const hasCustomTitle =
      Boolean(target.title.trim()) && !/^page\s+\d+$/i.test(target.title.trim());
    onUpdatePage(newStartPageId, {
      isChapterStart: true,
      ...(!hasCustomTitle ? { title: entry.title } : {}),
    });
    onJumpToPage?.(newStartPageId);
  };

  const handleChangeChapterEnd = (
    entry: ComputedIndexEntry,
    chapterIdx: number,
    desiredEndPageNum: number
  ) => {
    if (desiredEndPageNum === entry.endPage) return;
    pinAutoDetectedStarts();

    const nextEntry = entries[chapterIdx + 1];
    const nextPageAfterEnd = eligiblePages.find((p) => p.pageNumber > desiredEndPageNum);

    // Clear any chapter starts absorbed inside the new [startPage+1 .. desiredEndPageNum] range
    for (const ep of eligiblePages) {
      if (ep.pageNumber > entry.startPage && ep.pageNumber <= desiredEndPageNum && ep.isChapterStart) {
        onUpdatePage(ep.pageId, { isChapterStart: false });
      }
    }

    if (nextPageAfterEnd) {
      if (nextEntry && nextEntry.pageId !== nextPageAfterEnd.pageId && desiredEndPageNum < nextEntry.startPage) {
        // Shrinking this chapter shifts the next chapter cleanly to start right after desiredEndPageNum
        onUpdatePage(nextEntry.pageId, { isChapterStart: false });
        const targetIsGeneric =
          !nextPageAfterEnd.title.trim() || /^page\s+\d+$/i.test(nextPageAfterEnd.title.trim());
        onUpdatePage(nextPageAfterEnd.pageId, {
          isChapterStart: true,
          ...(targetIsGeneric ? { title: nextEntry.title } : {}),
        });
      } else if (!nextPageAfterEnd.isChapterStart) {
        const targetIsGeneric =
          !nextPageAfterEnd.title.trim() || /^page\s+\d+$/i.test(nextPageAfterEnd.title.trim());
        onUpdatePage(nextPageAfterEnd.pageId, {
          isChapterStart: true,
          ...(targetIsGeneric ? { title: `Chapter ${chapterIdx + 2}` } : {}),
        });
      }
    }
  };

  const customEntries: CustomIndexEntry[] = indexPage?.customIndexEntries ?? [];
  const includeChapters = indexPage?.includeChaptersInIndex !== false;

  const updateCustomEntries = (next: CustomIndexEntry[]) => {
    if (!indexPage) return;
    onUpdatePage(indexPage.id, { customIndexEntries: next });
  };

  const handleAddCustomEntry = () => {
    if (!indexPage) return;
    const firstContent = eligiblePages[0]?.pageNumber ?? 1;
    const newEntry: CustomIndexEntry = {
      id: `idx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: indexStyle === 'glossary' ? 'New Term' : 'New Index Item',
      startPage: firstContent,
      endPage: firstContent,
      note: '',
    };
    updateCustomEntries([...customEntries, newEntry]);
  };

  const handlePatchCustomEntry = (id: string, patch: Partial<CustomIndexEntry>) => {
    updateCustomEntries(
      customEntries.map((ce) => {
        if (ce.id !== id) return ce;
        const merged = { ...ce, ...patch };
        if (merged.endPage < merged.startPage) {
          merged.endPage = merged.startPage;
        }
        return merged;
      })
    );
  };

  const handleRemoveCustomEntry = (id: string) => {
    updateCustomEntries(customEntries.filter((ce) => ce.id !== id));
  };

  const indexSectionLabel =
    indexStyle === 'glossary'
      ? 'Glossary Terms'
      : indexStyle === 'index'
      ? 'Index Entries'
      : 'Extra Contents Items';

  return (
    <div className="space-y-2.5">
      {/* Smart per-book-type guidance so every format knows exactly what it needs */}
      {formatType && (
        <p className="text-[10.5px] text-slate-600 bg-blue-50/55 border border-blue-200/70 rounded-md px-2 py-1.5 leading-snug">
          {getBookFormatGuidance(formatType)}
        </p>
      )}

      {eligiblePages.length === 0 ? (
        <p className="text-[11px] text-slate-500 italic bg-white border border-dashed border-slate-200 rounded-md px-2.5 py-2">
          Add story or book pages first, then pick which pages belong in each chapter or index entry.
        </p>
      ) : (
        <>
          {/* Header + mode switch */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <BookMarked className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-semibold text-slate-800 truncate">
                Chapters &amp; Page Ranges ({entries.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAllPages((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 rounded transition-colors whitespace-nowrap shrink-0"
            >
              <span>{showAllPages ? 'Hide Pages' : 'Pick by Page'}</span>
              {showAllPages ? (
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          </div>

          {isAutoDetected && (
            <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded px-2 py-1 leading-snug">
              Auto-detected from page titles. Adjust start/end pages or rename below to customize.
            </p>
          )}

          {/* Visual Chapter Cards with Start + End/Page-Count dropdowns, inline rename, and clickable page pills */}
          {entries.length > 0 && (
            <ul className="space-y-2">
              {entries.map((entry, idx) => {
                const pagesInChapter = contentPageNumbers.filter(
                  (n) => n >= entry.startPage && n <= entry.endPage
                );
                const pageCount = Math.max(1, pagesInChapter.length);
                const endOptions = eligiblePages.filter((ep) => ep.pageNumber >= entry.startPage);

                return (
                  <li
                    key={entry.pageId}
                    className="rounded-lg bg-white border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden"
                  >
                    <div className="px-2 py-1.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onJumpToPage?.(entry.pageId)}
                        title={`Jump to page ${entry.startPage}`}
                        className="inline-flex items-center gap-1.5 min-w-0 text-left group"
                      >
                        <span className="font-mono text-[10px] font-bold text-white bg-gradient-to-r from-blue-800 to-indigo-700 px-1.5 py-0.5 rounded shrink-0 tabular-nums">
                          Ch {idx + 1}
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-blue-700 tabular-nums group-hover:underline whitespace-nowrap">
                          {entry.rangeLabel}
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums whitespace-nowrap">
                          ({pageCount} {pageCount === 1 ? 'pg' : 'pp'})
                        </span>
                      </button>

                      {entry.isExplicit && (
                        <button
                          type="button"
                          aria-label={`Remove ${entry.title} as chapter start`}
                          title="Merge back into previous chapter"
                          onClick={() => onUpdatePage(entry.pageId, { isChapterStart: false })}
                          className="p-0.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="p-2 space-y-1.5">
                      <input
                        type="text"
                        aria-label={`Chapter ${idx + 1} title`}
                        value={
                          sequence.find((s) => s.item.id === entry.pageId)?.item.title ?? entry.title
                        }
                        placeholder={`Chapter ${idx + 1} title`}
                        onChange={(e) => {
                          pinAutoDetectedStarts(entry.pageId);
                          onUpdatePage(entry.pageId, {
                            title: e.target.value,
                            isChapterStart: true,
                          });
                        }}
                        className="w-full h-7 px-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                      />

                      {/* Start Page & End Page (with exact page count inside chapter!) dropdowns */}
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="block min-w-0">
                          <span className="block text-[9.5px] font-medium text-slate-500 mb-0.5">
                            Starts on
                          </span>
                          <select
                            aria-label={`Chapter ${idx + 1} start page`}
                            value={entry.pageId}
                            onChange={(e) => handleMoveChapterStart(entry, e.target.value)}
                            className="w-full h-7 px-1.5 text-[10.5px] font-mono bg-white border border-slate-200 rounded text-slate-800"
                          >
                            {eligiblePages.map((ep) => (
                              <option
                                key={ep.pageId}
                                value={ep.pageId}
                                disabled={
                                  ep.pageId !== entry.pageId &&
                                  ep.isChapterStart
                                }
                              >
                                pg {ep.pageNumber}
                                {ep.pageId !== entry.pageId && ep.isChapterStart ? ' (taken)' : ''}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block min-w-0">
                          <span className="block text-[9.5px] font-medium text-slate-500 mb-0.5">
                            Ends on (pages)
                          </span>
                          <select
                            aria-label={`Chapter ${idx + 1} end page`}
                            value={entry.endPage}
                            onChange={(e) =>
                              handleChangeChapterEnd(entry, idx, Number(e.target.value))
                            }
                            className="w-full h-7 px-1.5 text-[10.5px] font-mono bg-white border border-slate-200 rounded text-slate-800"
                          >
                            {endOptions.map((ep, endIdx) => {
                              const count = endIdx + 1;
                              return (
                                <option key={ep.pageId} value={ep.pageNumber}>
                                  pg {ep.pageNumber} ({count} {count === 1 ? 'pg' : 'pp'})
                                </option>
                              );
                            })}
                          </select>
                        </label>
                      </div>

                      {indexStyle === 'glossary' && (
                        <input
                          type="text"
                          aria-label={`Glossary note for ${entry.title}`}
                          value={
                            sequence.find((s) => s.item.id === entry.pageId)?.item.glossaryNote ?? ''
                          }
                          placeholder="Short note / definition for glossary…"
                          onChange={(e) =>
                            onUpdatePage(entry.pageId, { glossaryNote: e.target.value })
                          }
                          className="w-full h-7 px-2 text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                        />
                      )}

                      {/* Exact clickable pages belonging to this chapter */}
                      {pagesInChapter.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          <span className="text-[10px] text-slate-400 mr-0.5">Pages:</span>
                          {pagesInChapter.slice(0, 12).map((pNum) => {
                            const isOpener = pNum === entry.startPage;
                            const pid = pageIdByNumber.get(pNum);
                            return (
                              <button
                                key={pNum}
                                type="button"
                                onClick={() => pid && onJumpToPage?.(pid)}
                                title={
                                  isOpener
                                    ? `Page ${pNum} (chapter opener — big bold title)`
                                    : `Page ${pNum} (small running header at top)`
                                }
                                className={`font-mono text-[10px] px-1.5 py-0.5 rounded tabular-nums transition-colors ${
                                  isOpener
                                    ? 'bg-blue-100 text-blue-800 font-bold border border-blue-200'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200/80'
                                }`}
                              >
                                {pNum}
                              </button>
                            );
                          })}
                          {pagesInChapter.length > 12 && (
                            <span className="text-[10px] text-slate-400">
                              +{pagesInChapter.length - 12} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Clean single dropdown to add any non-chapter page as a new chapter */}
          <div>
            {nonStartPages.length > 0 ? (
              <select
                aria-label="Add chapter start page"
                value=""
                onChange={(e) => {
                  const pageId = e.target.value;
                  if (!pageId) return;
                  handleToggleChapterStart(pageId, false);
                  onJumpToPage?.(pageId);
                }}
                className="w-full h-8 pl-2.5 pr-7 text-xs font-medium bg-white border border-blue-300 rounded-md text-blue-800 hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="">+ Make a page start a new chapter…</option>
                {nonStartPages.map((ep) => {
                  const parent = entryByPageNumber.get(ep.pageNumber);
                  const parentTag = parent ? ` · in Ch ${parent.chapterIdx + 1}` : '';
                  return (
                    <option key={ep.pageId} value={ep.pageId}>
                      pg {ep.pageNumber} — {ep.title}
                      {parentTag}
                    </option>
                  );
                })}
              </select>
            ) : (
              <p className="text-[10.5px] text-slate-500 text-center py-1">
                Every content page starts its own chapter.
              </p>
            )}
          </div>

          {/* Expandable full page-by-page checklist */}
          {showAllPages && (
            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-2.5 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="text-[10.5px] font-semibold text-slate-700">
                  All Book Pages — Tap to set chapter starts
                </span>
                <span className="text-[10px] text-slate-400 tabular-nums">
                  {eligiblePages.length} total
                </span>
              </div>
              <ul className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                {eligiblePages.map((ep) => {
                  const info = entryByPageNumber.get(ep.pageNumber);
                  const isStart = ep.isChapterStart;
                  return (
                    <li
                      key={ep.pageId}
                      className={`px-2 py-1.5 flex items-center justify-between gap-2 ${
                        isStart ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onJumpToPage?.(ep.pageId)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      >
                        <span className="font-mono text-[10px] font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded tabular-nums shrink-0">
                          p.{ep.pageNumber}
                        </span>
                        <span className="text-[11px] text-slate-800 truncate">{ep.title}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleChapterStart(ep.pageId, isStart)}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 ${
                          isStart
                            ? 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                            : 'bg-white text-slate-600 border-slate-300 hover:border-blue-500 hover:text-blue-700'
                        }`}
                      >
                        {isStart ? (
                          <>
                            <Check className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>Ch {info ? info.chapterIdx + 1 : ''}</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>{info ? `In Ch ${info.chapterIdx + 1}` : 'Chapter'}</span>
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Custom Index / Glossary / Contents Entries with Start & End (Page Count) dropdowns */}
          {indexPage && (
            <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ListPlus className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                  <span className="text-[11px] font-semibold text-slate-800 truncate">
                    {indexSectionLabel} ({customEntries.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomEntry}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-300 rounded whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  Add
                </button>
              </div>

              <label className="flex items-center justify-between gap-2 text-[11px] text-slate-700 bg-slate-50 border border-slate-200/80 rounded px-2 py-1.5">
                <span>Include chapters automatically</span>
                <input
                  type="checkbox"
                  checked={includeChapters}
                  onChange={(e) =>
                    onUpdatePage(indexPage.id, { includeChaptersInIndex: e.target.checked })
                  }
                  className="w-3.5 h-3.5 accent-blue-700 rounded"
                />
              </label>

              {customEntries.length > 0 && (
                <ul className="space-y-1.5">
                  {customEntries.map((ce) => {
                    const endOpts = eligiblePages.filter((ep) => ep.pageNumber >= ce.startPage);
                    const startPid = pageIdByNumber.get(ce.startPage);
                    return (
                      <li
                        key={ce.id}
                        className="rounded-md bg-white border border-slate-200 p-2 space-y-1.5"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            aria-label="Index entry title"
                            value={ce.title}
                            onChange={(e) =>
                              handlePatchCustomEntry(ce.id, { title: e.target.value })
                            }
                            placeholder={indexStyle === 'glossary' ? 'Term name' : 'Topic / label'}
                            className="flex-1 min-w-0 h-7 px-2 text-xs font-medium bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomEntry(ce.id)}
                            aria-label={`Remove ${ce.title}`}
                            className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 shrink-0"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="block min-w-0">
                            <span className="block text-[9.5px] text-slate-500 mb-0.5">
                              Start page
                            </span>
                            <select
                              aria-label="Entry start page"
                              value={ce.startPage}
                              onChange={(e) => {
                                const nextStart = Number(e.target.value);
                                handlePatchCustomEntry(ce.id, {
                                  startPage: nextStart,
                                  endPage: Math.max(nextStart, ce.endPage),
                                });
                                const pid = pageIdByNumber.get(nextStart);
                                if (pid) onJumpToPage?.(pid);
                              }}
                              className="w-full h-7 px-1.5 text-[10.5px] font-mono bg-white border border-slate-200 rounded text-slate-800"
                            >
                              {eligiblePages.map((ep) => (
                                <option key={ep.pageId} value={ep.pageNumber}>
                                  pg {ep.pageNumber}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="block min-w-0">
                            <span className="block text-[9.5px] text-slate-500 mb-0.5">
                              End page (count)
                            </span>
                            <select
                              aria-label="Entry end page"
                              value={Math.max(ce.startPage, ce.endPage)}
                              onChange={(e) =>
                                handlePatchCustomEntry(ce.id, { endPage: Number(e.target.value) })
                              }
                              className="w-full h-7 px-1.5 text-[10.5px] font-mono bg-white border border-slate-200 rounded text-slate-800"
                            >
                              {(endOpts.length > 0 ? endOpts : eligiblePages).map((ep, endIdx) => {
                                const count = endIdx + 1;
                                return (
                                  <option key={ep.pageId} value={ep.pageNumber}>
                                    pg {ep.pageNumber} ({count} {count === 1 ? 'pg' : 'pp'})
                                  </option>
                                );
                              })}
                            </select>
                          </label>
                        </div>

                        {indexStyle === 'glossary' && (
                          <input
                            type="text"
                            aria-label="Entry definition or note"
                            value={ce.note ?? ''}
                            onChange={(e) =>
                              handlePatchCustomEntry(ce.id, { note: e.target.value })
                            }
                            placeholder="Definition or short note…"
                            className="w-full h-7 px-2 text-[11px] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                          />
                        )}

                        {startPid && (
                          <button
                            type="button"
                            onClick={() => onJumpToPage?.(startPid)}
                            className="text-[10px] font-mono text-blue-700 hover:underline"
                          >
                            Preview pg {ce.startPage}
                            {ce.endPage > ce.startPage ? `–${ce.endPage}` : ''} →
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
