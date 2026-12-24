import { useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  FileJson,
  FolderOpen,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BOOK_FORMAT_PRESETS, computeKdpMetrics } from '../lib/kdpSpecs';
import { buildRenderedSequence, downloadDraftAsJson, type BookDraft } from '../lib/bookModel';
import { InfoTip } from './InfoTip';

interface DraftsViewProps {
  drafts: BookDraft[];
  activeDraftId: string;
  onOpenDraft: (id: string) => void;
  onNewStory: () => void;
  onRenameDraft: (id: string, title: string) => void;
  onDuplicateDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onDeleteAllDrafts: () => void;
  onImportJsonDraft: (draft: BookDraft) => void;
  onDownloadDraftPdf: (draft: BookDraft) => void;
  isExporting: boolean;
}

export function DraftsView({
  drafts,
  activeDraftId,
  onOpenDraft,
  onNewStory,
  onRenameDraft,
  onDuplicateDraft,
  onDeleteDraft,
  onDeleteAllDrafts,
  onImportJsonDraft,
  onDownloadDraftPdf,
  isExporting,
}: DraftsViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const startRename = (draft: BookDraft) => {
    setEditingId(draft.id);
    setEditingTitle(draft.config.title || '');
  };

  const commitRename = () => {
    if (!editingId) return;
    const cleaned = editingTitle.trim();
    if (cleaned) {
      onRenameDraft(editingId, cleaned);
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const handleJsonImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BookDraft;
      if (!parsed.config || !Array.isArray(parsed.pages)) {
        throw new Error('This JSON file does not match a FolioPress book draft.');
      }
      const imported: BookDraft = {
        ...parsed,
        id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        updatedAt: Date.now(),
        createdAt: parsed.createdAt || Date.now(),
      };
      onImportJsonDraft(imported);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not read JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-5 md:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 tracking-tight flex items-center">
            Your Saved Drafts
            <InfoTip
              title="Private Browser Storage (JSON)"
              description="Every book you make is stored as JSON inside this browser on your device. Anyone else visiting on a different device or browser only sees their own separate drafts. Deleting a draft permanently removes it from this browser."
            />
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Saved locally on this device only. Open, rename, duplicate, download as PDF or JSON, or delete any draft.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {drafts.length > 0 && (
            confirmDeleteAll ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAllDrafts();
                    setConfirmDeleteAll(false);
                  }}
                  className="px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap"
                >
                  Confirm Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAll(false)}
                  className="px-2 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteAll(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Delete All
              </button>
            )
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleJsonImport}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={onNewStory}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Story
          </button>
        </div>
      </div>

      {importError && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-md px-4 py-3">
          {importError}
        </div>
      )}

      {drafts.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-lg p-12 text-center">
          <p className="text-sm font-semibold text-slate-900">No drafts saved on this browser</p>
          <p className="text-xs text-slate-500 mt-1">
            All drafts have been removed. Click New Story to name and start a fresh Kids Cutout, Kids Story, or Regular book.
          </p>
          <button
            type="button"
            onClick={onNewStory}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
          >
            <Plus className="w-3.5 h-3.5" />
            Start New Story
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-200">
          {drafts.map((draft) => {
            const isActive = draft.id === activeDraftId;
            const isEditing = editingId === draft.id;
            const seq = buildRenderedSequence(
              draft.pages,
              draft.config.singleSidedTearOut,
              draft.config.readingDirection
            );
            const metrics = computeKdpMetrics(draft.config, seq.length);
            const formatLabel = BOOK_FORMAT_PRESETS[draft.config.formatType]?.label ?? 'Book';
            const updatedStr = new Date(draft.updatedAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            });

            return (
              <div
                key={draft.id}
                className={`p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isActive ? 'bg-blue-50/40' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex items-center gap-2 max-w-md">
                      <input
                        type="text"
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') cancelRename();
                        }}
                        aria-label="Rename book draft"
                        className="flex-1 h-8 px-2.5 text-sm font-semibold text-slate-900 bg-white border border-blue-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                      <button
                        type="button"
                        onClick={commitRename}
                        aria-label="Save name"
                        className="p-1.5 text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelRename}
                        aria-label="Cancel rename"
                        className="p-1.5 text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h2 className="text-sm font-semibold text-slate-900 truncate">
                        {draft.config.title || 'Untitled Book'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => startRename(draft)}
                        aria-label={`Rename ${draft.config.title || 'book'}`}
                        title="Rename book"
                        className="p-1 text-slate-400 hover:text-blue-700 rounded"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      {isActive && (
                        <span className="text-[11px] font-semibold text-blue-700">
                          · Open now
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    <span>{formatLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{draft.config.binding}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {metrics.trimWidth}×{metrics.trimHeight}&quot;
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{draft.pages.length} sheets ({seq.length} pp)</span>
                    <span aria-hidden="true">·</span>
                    <span>Saved {updatedStr}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenDraft(draft.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    Open
                  </button>

                  <button
                    type="button"
                    disabled={isExporting || draft.pages.length === 0}
                    onClick={() => onDownloadDraftPdf(draft)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-md whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadDraftAsJson(draft)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                  >
                    <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
                    JSON
                  </button>

                  <button
                    type="button"
                    aria-label="Duplicate draft"
                    onClick={() => onDuplicateDraft(draft.id)}
                    className="p-1.5 text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                    title="Duplicate draft"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  {confirmDeleteId === draft.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDraft(draft.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label="Delete draft"
                      onClick={() => setConfirmDeleteId(draft.id)}
                      className="p-1.5 text-slate-500 bg-white border border-slate-300 hover:text-red-700 hover:border-red-300 rounded-md"
                      title="Delete draft"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
