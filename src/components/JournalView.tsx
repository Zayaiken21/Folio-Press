import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bold,
  BookOpen,
  Check,
  CheckSquare,
  Clock,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Maximize2,
  MessageSquareQuote,
  Minimize2,
  Minus,
  NotebookPen,
  PanelLeft,
  PanelRight,
  Pin,
  Plus,
  Quote,
  Search,
  Send,
  ShieldCheck,
  Square,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { BookConfig } from '../lib/kdpSpecs';
import type {
  JournalCategory,
  JournalChecklistItem,
  JournalEntry,
  JournalFactStatus,
  JournalStatus,
} from '../lib/bookModel';

interface JournalViewProps {
  bookTitle: string;
  config: BookConfig;
  entries: JournalEntry[];
  scratchpad: string;
  dailyGoal: number;
  onUpdateEntries: (next: JournalEntry[], opts?: { coalesce?: boolean }) => void;
  onUpdateScratchpad: (next: string) => void;
  onUpdateDailyGoal: (next: number) => void;
  onSendEntryToBook: (title: string, plainBody: string) => void;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const CATEGORY_META: Record<
  JournalCategory,
  { label: string; dot: string; badge: string; hint: string }
> = {
  story: {
    label: 'Story',
    dot: 'bg-blue-600',
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
    hint: 'Scene, chapter draft, or narrative piece',
  },
  note: {
    label: 'Note',
    dot: 'bg-slate-600',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    hint: 'Quick observations, memos & ideas',
  },
  interview: {
    label: 'Interview',
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    hint: 'Q&A transcripts, sources & quotes',
  },
  outline: {
    label: 'Outline',
    dot: 'bg-indigo-600',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    hint: 'Arc beats, chapter plans & structure',
  },
  research: {
    label: 'Research',
    dot: 'bg-emerald-600',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    hint: 'Verified facts, dates & citations',
  },
  quote: {
    label: 'Quote',
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    hint: 'Standout lines & attributed excerpts',
  },
};

const STATUS_META: Record<JournalStatus, { label: string; cls: string }> = {
  idea: { label: 'Idea', cls: 'text-slate-600 bg-slate-100' },
  drafting: { label: 'Drafting', cls: 'text-blue-800 bg-blue-50' },
  verified: { label: 'Verified', cls: 'text-emerald-800 bg-emerald-50' },
  final: { label: 'Final', cls: 'text-indigo-900 bg-indigo-100' },
};

const FACT_STATUS_OPTIONS: Array<{ id: JournalFactStatus; label: string }> = [
  { id: 'none', label: 'No check set' },
  { id: 'needs_check', label: 'Needs fact-check' },
  { id: 'verified', label: 'Fact-checked' },
  { id: 'on_record', label: 'On the record' },
  { id: 'background', label: 'Background only' },
];

type WriterFont = 'serif' | 'sans' | 'mono';
type EditorMode = 'write' | 'split' | 'read';
type FilterMode = 'all' | 'pinned' | JournalCategory;

const FONT_STACK: Record<WriterFont, { label: string; css: string }> = {
  serif: { label: 'Serif', css: '"Georgia", "Times New Roman", Cambria, serif' },
  sans: { label: 'Sans', css: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif' },
  mono: { label: 'Typewriter', css: '"JetBrains Mono", "Courier New", monospace' },
};

function makeId(prefix = 'jr'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeTemplateEntry(category: JournalCategory): JournalEntry {
  const now = Date.now();
  const dateLabel = new Date(now).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const base: JournalEntry = {
    id: makeId('entry'),
    title: '',
    content: '',
    category,
    status: 'drafting',
    tags: [],
    pinned: false,
    createdAt: now,
    updatedAt: now,
    source: '',
    byline: '',
    location: '',
    factStatus: 'none',
    referenceUrl: '',
    checklist: [],
  };

  switch (category) {
    case 'story':
      return {
        ...base,
        title: 'Untitled Story Scene',
        content: `## Opening Image\nSet the mood, time of day, and sensory detail that pulls the reader inside.\n\n## The Moment That Shifts\nWhat happens here that cannot be undone?\n\n> "Write the line you never want the reader to forget."\n\n## Next Beat\nWhere does this lead in the next scene?`,
      };
    case 'interview':
      return {
        ...base,
        title: `Interview Notes — ${dateLabel}`,
        factStatus: 'on_record',
        content: `## Context\nWho we spoke with, why their voice matters, and setting details.\n\n## Key Exchanges\n**Q:** What brought you to this turning point?\n**A:** \n\n**Q:** What do most people get wrong about this story?\n**A:** \n\n## Pull Quotes\n> ""\n\n## Follow-Up Needed\n- [ ] Verify exact dates & spelling of names\n- [ ] Request photo / supporting document`,
        checklist: [
          { id: makeId('chk'), text: 'Verify spelling of interviewee name & title', done: false },
          { id: makeId('chk'), text: 'Confirm quote accuracy before publishing', done: false },
        ],
      };
    case 'outline':
      return {
        ...base,
        title: 'Chapter / Story Outline',
        status: 'idea',
        content: `## Core Promise\nIn one clear sentence, what will the reader walk away feeling or knowing?\n\n## Act I — Setup & Hook\n- Opening scene\n- Central question\n\n## Act II — Tension & Discovery\n- Turning point\n- Evidence, emotion, or conflict\n\n## Act III — Resolution & Takeaway\n- Climax / realization\n- Final lingering line`,
      };
    case 'research':
      return {
        ...base,
        title: 'Research Brief',
        factStatus: 'needs_check',
        content: `## Key Finding\nSummarize the verified fact in plain English.\n\n## Supporting Evidence\n- Fact or statistic:\n- Primary source:\n- Date published:\n\n## Notes for the Draft\nHow this detail strengthens your story.`,
        checklist: [
          { id: makeId('chk'), text: 'Cross-check with primary source', done: false },
        ],
      };
    case 'quote':
      return {
        ...base,
        title: 'Saved Quote',
        status: 'verified',
        content: `> ""\n\n— Attribution, context, and date.`,
      };
    case 'note':
    default:
      return {
        ...base,
        title: `Quick Note — ${dateLabel}`,
        status: 'idea',
        content: '',
      };
  }
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function countParagraphs(text: string): number {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean).length;
}

function stripMarkdownForBook(md: string): string {
  return md
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-*]\s+\[[ xX]\]\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^---$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatRelTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function sanitizeSafeUrl(raw?: string): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

/**
 * Safe inline markdown renderer (React nodes only — zero raw HTML injection).
 */
function renderInline(line: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-bold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="font-mono text-[0.9em] bg-slate-100 text-slate-800 px-1 py-0.5 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = pattern.lastIndex;
    idx += 1;
  }
  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

function SafeMarkdownPreview({
  content,
  fontCss,
}: {
  content: string;
  fontCss: string;
}) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-5 border-slate-200" />);
      i += 1;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className="text-base font-bold text-slate-900 mt-5 mb-2 tracking-tight"
        >
          {renderInline(trimmed.slice(4), `h3-${i}`)}
        </h3>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="text-xl font-bold text-slate-900 mt-6 mb-2.5 tracking-tight border-b border-slate-100 pb-1"
        >
          {renderInline(trimmed.slice(3), `h2-${i}`)}
        </h2>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      blocks.push(
        <h1
          key={`h1-${i}`}
          className="text-2xl font-bold text-slate-900 mt-6 mb-3 tracking-tight"
        >
          {renderInline(trimmed.slice(2), `h1-${i}`)}
        </h1>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-4 pl-4 border-l-[3px] border-blue-600/70 italic text-slate-700 bg-blue-50/35 py-2 pr-3 rounded-r"
        >
          {quoteLines.map((ql, qi) => (
            <p key={qi} className={qi > 0 ? 'mt-1.5' : ''}>
              {renderInline(ql, `bq-${i}-${qi}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    if (/^[-*]\s+\[[ xX]\]\s+/.test(trimmed)) {
      const tasks: Array<{ done: boolean; text: string }> = [];
      while (i < lines.length && /^[-*]\s+\[[ xX]\]\s+/.test(lines[i].trim())) {
        const t = lines[i].trim();
        tasks.push({
          done: /^[-*]\s+\[[xX]\]/.test(t),
          text: t.replace(/^[-*]\s+\[[ xX]\]\s+/, ''),
        });
        i += 1;
      }
      blocks.push(
        <ul key={`tl-${i}`} className="my-3 space-y-1.5">
          {tasks.map((task, ti) => (
            <li key={ti} className="flex items-start gap-2 text-slate-800">
              {task.done ? (
                <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-1" aria-hidden="true" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 shrink-0 mt-1" aria-hidden="true" />
              )}
              <span className={task.done ? 'line-through text-slate-400' : ''}>
                {renderInline(task.text, `tl-${i}-${ti}`)}
              </span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-3 list-disc pl-6 space-y-1 text-slate-800">
          {items.map((item, ii) => (
            <li key={ii}>{renderInline(item, `ul-${i}-${ii}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-3 list-decimal pl-6 space-y-1 text-slate-800">
          {items.map((item, ii) => (
            <li key={ii}>{renderInline(item, `ol-${i}-${ii}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="my-3 text-slate-800 leading-[1.8]">
        {renderInline(line, `p-${i}`)}
      </p>
    );
    i += 1;
  }

  if (blocks.length === 0) {
    return (
      <p className="text-sm italic text-slate-400 py-8 text-center">
        Start writing to see your live typeset story preview here.
      </p>
    );
  }

  return (
    <article
      style={{ fontFamily: fontCss }}
      className="text-[15.5px] leading-[1.78] text-slate-800 max-w-none"
    >
      {blocks}
    </article>
  );
}

export function JournalView({
  bookTitle,
  config,
  entries,
  scratchpad,
  dailyGoal,
  onUpdateEntries,
  onUpdateScratchpad,
  onUpdateDailyGoal,
  onSendEntryToBook,
  onNotify,
}: JournalViewProps) {
  const [selectedId, setSelectedId] = useState<string>(() => entries[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [writerFont, setWriterFont] = useState<WriterFont>('serif');
  const [editorMode, setEditorMode] = useState<EditorMode>('write');
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'none' | 'list' | 'tools'>('none');
  const [showDossier, setShowDossier] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [newCheckText, setNewCheckText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (entries.length > 0 && !entries.some((e) => e.id === selectedId)) {
      setSelectedId(entries[0].id);
    } else if (entries.length === 0 && selectedId !== '') {
      setSelectedId('');
    }
  }, [entries, selectedId]);

  const activeEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? null,
    [entries, selectedId]
  );

  useEffect(() => {
    if (!activeEntry) return;
    if (
      activeEntry.category === 'interview' ||
      activeEntry.category === 'research' ||
      activeEntry.category === 'quote' ||
      Boolean(activeEntry.source || activeEntry.referenceUrl)
    ) {
      setShowDossier(true);
    }
  }, [activeEntry?.id]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...entries]
      .filter((e) => {
        if (filter === 'pinned' && !e.pinned) return false;
        if (filter !== 'all' && filter !== 'pinned' && e.category !== filter) return false;
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.content.toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q)) ||
          (e.source ?? '').toLowerCase().includes(q) ||
          (e.location ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [entries, filter, search]);

  const totalJournalWords = useMemo(
    () => entries.reduce((sum, e) => sum + countWords(e.content), 0),
    [entries]
  );

  const activeWords = activeEntry ? countWords(activeEntry.content) : 0;
  const activeChars = activeEntry ? activeEntry.content.length : 0;
  const activeParas = activeEntry ? countParagraphs(activeEntry.content) : 0;
  const readMins = Math.max(activeWords > 0 ? 1 : 0, Math.ceil(activeWords / 225));
  const bookPagesEst = activeWords > 0 ? Math.max(0.2, activeWords / 250) : 0;
  const goalPct = Math.min(100, Math.round((totalJournalWords / Math.max(50, dailyGoal)) * 100));

  const outlineHeadings = useMemo(() => {
    if (!activeEntry) return [];
    const lines = activeEntry.content.split('\n');
    const out: Array<{ level: number; text: string; lineIndex: number }> = [];
    lines.forEach((line, idx) => {
      const m = /^(#{1,3})\s+(.+)/.exec(line.trim());
      if (m) {
        out.push({ level: m[1].length, text: m[2].trim(), lineIndex: idx });
      }
    });
    return out;
  }, [activeEntry]);

  const patchActiveEntry = (patch: Partial<JournalEntry>, coalesce = false) => {
    if (!activeEntry) return;
    const now = Date.now();
    const next = entries.map((e) =>
      e.id === activeEntry.id ? { ...e, ...patch, updatedAt: now } : e
    );
    onUpdateEntries(next, { coalesce });
  };

  const handleCreateEntry = (category: JournalCategory) => {
    const created = makeTemplateEntry(category);
    onUpdateEntries([created, ...entries]);
    setSelectedId(created.id);
    setFilter('all');
    setMobilePanel('none');
    setShowDossier(category === 'interview' || category === 'research' || category === 'quote');
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 40);
  };

  const handleDuplicateEntry = () => {
    if (!activeEntry) return;
    const now = Date.now();
    const copy: JournalEntry = {
      ...activeEntry,
      id: makeId('entry'),
      title: `${activeEntry.title || 'Untitled'} (Copy)`,
      pinned: false,
      createdAt: now,
      updatedAt: now,
      checklist: activeEntry.checklist?.map((c) => ({ ...c, id: makeId('chk') })),
    };
    onUpdateEntries([copy, ...entries]);
    setSelectedId(copy.id);
    onNotify('success', 'Duplicated journal entry.');
  };

  const handleDeleteEntry = (id: string) => {
    const remaining = entries.filter((e) => e.id !== id);
    onUpdateEntries(remaining);
    if (selectedId === id) {
      setSelectedId(remaining[0]?.id ?? '');
    }
    onNotify('success', 'Removed entry (click Undo to restore).');
  };

  const insertSnippet = (snippet: string, wrapPair?: [string, string]) => {
    if (!activeEntry) return;
    const el = textareaRef.current;
    if (!el) {
      patchActiveEntry({ content: `${activeEntry.content}${activeEntry.content ? '\n' : ''}${snippet}` });
      return;
    }
    const start = el.selectionStart ?? activeEntry.content.length;
    const end = el.selectionEnd ?? activeEntry.content.length;
    const selected = activeEntry.content.slice(start, end);
    const replacement = wrapPair
      ? `${wrapPair[0]}${selected || snippet}${wrapPair[1]}`
      : snippet;
    const nextContent =
      activeEntry.content.slice(0, start) + replacement + activeEntry.content.slice(end);
    patchActiveEntry({ content: nextContent });
    window.setTimeout(() => {
      el.focus();
      const cursor = start + replacement.length;
      el.setSelectionRange(cursor, cursor);
    }, 10);
  };

  const handleJumpToHeading = (lineIndex: number) => {
    if (!activeEntry || !textareaRef.current) return;
    const lines = activeEntry.content.split('\n');
    const pos = lines.slice(0, lineIndex).reduce((acc, l) => acc + l.length + 1, 0);
    setEditorMode((m) => (m === 'read' ? 'write' : m));
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(pos, pos);
      const approxLineHeight = 26;
      el.scrollTop = Math.max(0, lineIndex * approxLineHeight - 40);
    }, 20);
  };

  const handleAddTag = () => {
    if (!activeEntry) return;
    const clean = newTag.trim().replace(/^#/, '');
    if (!clean) return;
    if (activeEntry.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setNewTag('');
      return;
    }
    patchActiveEntry({ tags: [...activeEntry.tags, clean] });
    setNewTag('');
  };

  const handleAddChecklistItem = () => {
    if (!activeEntry) return;
    const clean = newCheckText.trim();
    if (!clean) return;
    const next: JournalChecklistItem[] = [
      ...(activeEntry.checklist ?? []),
      { id: makeId('chk'), text: clean, done: false },
    ];
    patchActiveEntry({ checklist: next });
    setNewCheckText('');
  };

  const handleCopy = (key: string, text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(key);
    window.setTimeout(() => setCopiedId(null), 1500);
    onNotify('success', label);
  };

  const buildFullMarkdown = (entry: JournalEntry) => {
    const metaLines: string[] = [];
    metaLines.push(`# ${entry.title || 'Untitled'}`);
    metaLines.push(
      `> ${CATEGORY_META[entry.category].label} · ${STATUS_META[entry.status].label}${
        entry.byline ? ` · By ${entry.byline}` : ''
      }${entry.location ? ` · ${entry.location}` : ''}`
    );
    if (entry.source) metaLines.push(`> Source: ${entry.source}`);
    if (entry.tags.length > 0) metaLines.push(`> Tags: ${entry.tags.map((t) => `#${t}`).join(' ')}`);
    return `${metaLines.join('\n')}\n\n${entry.content}`;
  };

  const handleDownloadFile = (ext: 'md' | 'txt') => {
    if (!activeEntry) return;
    const safeSlug = (activeEntry.title || 'journal-entry')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'journal-entry';
    const body =
      ext === 'md'
        ? buildFullMarkdown(activeEntry)
        : `${activeEntry.title || 'Untitled'}\n\n${stripMarkdownForBook(activeEntry.content)}`;
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSlug}.${ext}`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('success', `Downloaded ${safeSlug}.${ext}`);
  };

  const handleSendToBookClick = () => {
    if (!activeEntry) return;
    const plain = stripMarkdownForBook(activeEntry.content);
    if (!plain) {
      onNotify('error', 'Write some story text first before sending to your book.');
      return;
    }
    onSendEntryToBook(activeEntry.title.trim() || 'Journal Story', plain);
  };

  const safeRefUrl = sanitizeSafeUrl(activeEntry?.referenceUrl);
  const effectiveLeftOpen = !focusMode && showLeftPanel;
  const effectiveRightOpen = !focusMode && showRightPanel;

  return (
    <div className="flex-1 min-h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-3.5rem)] flex flex-col bg-[#f7f6f9]">
      {/* Compact Studio Sub-Header */}
      <div className="bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) setMobilePanel((v) => (v === 'list' ? 'none' : 'list'));
              else {
                setFocusMode(false);
                setShowLeftPanel((v) => !v);
              }
            }}
            title="Toggle entries sidebar"
            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <PanelLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-slate-900 tracking-tight truncate flex items-center gap-1.5">
              <NotebookPen className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
              <span>Writer&apos;s Journal</span>
              <span className="hidden sm:inline text-slate-400 font-normal">·</span>
              <span className="hidden sm:inline font-medium text-slate-500 truncate max-w-[180px]">
                {bookTitle || 'Untitled Book'}
              </span>
            </h1>
          </div>
        </div>

        {/* Center Mode Switcher */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md">
            {(
              [
                { id: 'write', label: 'Write', Icon: FileText },
                { id: 'split', label: 'Split', Icon: Columns2 },
                { id: 'read', label: 'Read', Icon: Eye },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setEditorMode(id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                  id === 'split' ? 'hidden md:inline-flex' : ''
                } ${
                  editorMode === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          <div className="hidden sm:inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md">
            {(['serif', 'sans', 'mono'] as WriterFont[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setWriterFont(f)}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  writerFont === f
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {FONT_STACK[f].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            title={focusMode ? 'Exit Focus Mode' : 'Distraction-free Focus Mode'}
            className={`hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border whitespace-nowrap ${
              focusMode
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {focusMode ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {focusMode ? 'Exit Focus' : 'Focus'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) setMobilePanel((v) => (v === 'tools' ? 'none' : 'tools'));
              else {
                setFocusMode(false);
                setShowRightPanel((v) => !v);
              }
            }}
            title="Toggle scratchpad & outline"
            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <PanelRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main 3-Pane Editorial Desk */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Mobile Backdrop */}
        {mobilePanel !== 'none' && (
          <div
            onClick={() => setMobilePanel('none')}
            className="lg:hidden fixed inset-0 bg-slate-950/35 z-30"
          />
        )}

        {/* LEFT PANEL: Story & Notes Library */}
        <aside
          className={`${
            mobilePanel === 'list'
              ? 'fixed inset-y-0 left-0 z-40 w-[84vw] max-w-xs flex'
              : 'hidden'
          } ${
            effectiveLeftOpen ? 'lg:flex lg:static lg:w-72 lg:z-auto' : 'lg:hidden'
          } flex-col bg-white border-r border-slate-200 shrink-0 min-h-0`}
        >
          <div className="p-3 border-b border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Notebook ({entries.length})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleCreateEntry('story')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-md whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  New Story
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePanel('none')}
                  aria-label="Close entries sidebar"
                  className="lg:hidden p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Template Strip */}
            <div className="grid grid-cols-3 gap-1">
              {(['note', 'interview', 'outline', 'research', 'quote', 'story'] as JournalCategory[]).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCreateEntry(cat)}
                    title={CATEGORY_META[cat].hint}
                    className="inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded transition-colors truncate"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${CATEGORY_META[cat].dot}`} />
                    +{CATEGORY_META[cat].label}
                  </button>
                )
              )}
            </div>

            {/* Search */}
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search stories, quotes, tags…"
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:bg-white"
              />
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pinned', label: 'Pinned' },
                  { id: 'story', label: 'Story' },
                  { id: 'note', label: 'Notes' },
                  { id: 'interview', label: 'Interview' },
                  { id: 'outline', label: 'Outline' },
                  { id: 'research', label: 'Research' },
                  { id: 'quote', label: 'Quotes' },
                ] as Array<{ id: FilterMode; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`px-2 py-0.5 text-[10.5px] font-semibold rounded whitespace-nowrap transition-colors ${
                    filter === item.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Entry List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredEntries.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <NotebookPen className="w-6 h-6 text-slate-300 mx-auto" aria-hidden="true" />
                <p className="text-xs text-slate-500">
                  {entries.length === 0
                    ? 'Your journal is fresh and ready. Start your first story, interview, or note above.'
                    : 'No entries match your search.'}
                </p>
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const active = entry.id === activeEntry?.id;
                const meta = CATEGORY_META[entry.category];
                const words = countWords(entry.content);
                const snippet = stripMarkdownForBook(entry.content).slice(0, 88);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(entry.id);
                      setMobilePanel('none');
                    }}
                    className={`w-full text-left px-3.5 py-3 transition-colors space-y-1 ${
                      active
                        ? 'bg-blue-50/75 border-l-[3px] border-l-blue-700'
                        : 'hover:bg-slate-50 border-l-[3px] border-l-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                      <div className="flex items-center gap-1 text-[10px] text-slate-400 tabular-nums">
                        {entry.pinned && (
                          <Pin className="w-3 h-3 text-amber-500 fill-amber-500" aria-hidden="true" />
                        )}
                        <span>{formatRelTime(entry.updatedAt)}</span>
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {entry.title || 'Untitled'}
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug">
                      {snippet || 'Empty note — click to begin writing…'}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] text-slate-400">
                      <span className="font-mono tabular-nums">{words} words</span>
                      <span className={`px-1.5 py-0.5 rounded font-semibold ${STATUS_META[entry.status].cls}`}>
                        {STATUS_META[entry.status].label}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* CENTER PANEL: Distraction-Free Editorial Writing Desk */}
        <main className="flex-1 min-w-0 flex flex-col bg-[#f7f6f9] overflow-hidden">
          {!activeEntry ? (
            <div className="flex-1 overflow-y-auto flex items-center justify-center p-6">
              <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 text-center shadow-xs space-y-5">
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
                  <NotebookPen className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Your Journalist &amp; Story Writer&apos;s Desk
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
                    Draft full stories, log interviews with source tracking, capture research citations, outline chapters, and send any finished draft straight into your book as a formatted page.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(['story', 'interview', 'note', 'outline', 'research', 'quote'] as JournalCategory[]).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleCreateEntry(cat)}
                        className="p-3 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 text-left transition-colors space-y-1"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${CATEGORY_META[cat].dot}`} />
                          <span className="text-xs font-semibold text-slate-900">
                            {CATEGORY_META[cat].label}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-500 leading-snug">
                          {CATEGORY_META[cat].hint}
                        </p>
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Formatting & Entry Action Toolbar */}
              <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-0.5 flex-wrap">
                  {[
                    { title: 'Heading 1', Icon: Heading1, action: () => insertSnippet('# ') },
                    { title: 'Heading 2', Icon: Heading2, action: () => insertSnippet('## ') },
                    { title: 'Bold', Icon: Bold, action: () => insertSnippet('bold text', ['**', '**']) },
                    { title: 'Italic', Icon: Italic, action: () => insertSnippet('italic text', ['*', '*']) },
                    { title: 'Quote', Icon: Quote, action: () => insertSnippet('> ""') },
                    { title: 'Bullet list', Icon: List, action: () => insertSnippet('\n- ') },
                    { title: 'Numbered list', Icon: ListOrdered, action: () => insertSnippet('\n1. ') },
                    { title: 'Task / fact check', Icon: CheckSquare, action: () => insertSnippet('\n- [ ] ') },
                    { title: 'Section divider', Icon: Minus, action: () => insertSnippet('\n\n---\n\n') },
                  ].map(({ title, Icon, action }) => (
                    <button
                      key={title}
                      type="button"
                      title={title}
                      onClick={action}
                      className="p-1.5 rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  ))}

                  <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" aria-hidden="true" />

                  <button
                    type="button"
                    title="Insert interview Q/A exchange"
                    onClick={() => insertSnippet('\n\n**Q:** \n**A:** ')}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100 rounded whitespace-nowrap"
                  >
                    <MessageSquareQuote className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
                    Q/A
                  </button>
                  <button
                    type="button"
                    title="Insert current timestamp"
                    onClick={() => {
                      const stamp = new Date().toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      });
                      insertSnippet(`\n[${stamp}] `);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100 rounded whitespace-nowrap"
                  >
                    <Clock className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                    Stamp
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title={activeEntry.pinned ? 'Unpin entry' : 'Pin entry to top'}
                    onClick={() => patchActiveEntry({ pinned: !activeEntry.pinned })}
                    className={`p-1.5 rounded transition-colors ${
                      activeEntry.pinned
                        ? 'text-amber-600 bg-amber-50'
                        : 'text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate entry"
                    onClick={handleDuplicateEntry}
                    className="p-1.5 rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    title="Delete entry"
                    onClick={() => handleDeleteEntry(activeEntry.id)}
                    className="p-1.5 rounded text-slate-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Paper Sheet Writing Area */}
              <div className="flex-1 overflow-y-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7">
                <div
                  className={`mx-auto bg-white border border-slate-200/90 rounded-lg shadow-[0_8px_30px_rgba(15,23,42,0.04)] overflow-hidden ${
                    editorMode === 'split' ? 'max-w-6xl' : 'max-w-3xl'
                  }`}
                >
                  {/* Entry Metadata Header */}
                  <div className="px-5 sm:px-8 pt-6 pb-4 border-b border-slate-100 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Entry category"
                          value={activeEntry.category}
                          onChange={(e) =>
                            patchActiveEntry({ category: e.target.value as JournalCategory })
                          }
                          className={`text-[11px] font-semibold px-2 py-1 rounded border ${CATEGORY_META[activeEntry.category].badge}`}
                        >
                          {(Object.keys(CATEGORY_META) as JournalCategory[]).map((cat) => (
                            <option key={cat} value={cat}>
                              {CATEGORY_META[cat].label}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Entry status"
                          value={activeEntry.status}
                          onChange={(e) =>
                            patchActiveEntry({ status: e.target.value as JournalStatus })
                          }
                          className="text-[11px] font-semibold px-2 py-1 rounded border border-slate-200 bg-white text-slate-700"
                        >
                          {(Object.keys(STATUS_META) as JournalStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {STATUS_META[st].label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => setShowDossier((v) => !v)}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                            showDossier
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          Source Details
                        </button>
                      </div>

                      <span className="text-[10.5px] font-mono text-slate-400 tabular-nums">
                        Updated {formatRelTime(activeEntry.updatedAt)}
                      </span>
                    </div>

                    <input
                      type="text"
                      value={activeEntry.title}
                      onChange={(e) => patchActiveEntry({ title: e.target.value }, true)}
                      placeholder="Headline or story title…"
                      style={{ fontFamily: FONT_STACK[writerFont].css }}
                      className="w-full text-2xl sm:text-3xl font-bold text-slate-900 placeholder:text-slate-300 bg-transparent focus:outline-none tracking-tight"
                    />

                    {/* Optional Journalist Source Dossier */}
                    {showDossier && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-md p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <label className="space-y-1">
                          <span className="text-[10.5px] font-semibold text-slate-500">
                            Source / Interviewee
                          </span>
                          <input
                            type="text"
                            value={activeEntry.source ?? ''}
                            onChange={(e) => patchActiveEntry({ source: e.target.value }, true)}
                            placeholder="Name, title, or publication"
                            className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[10.5px] font-semibold text-slate-500">
                            Location / Dateline
                          </span>
                          <input
                            type="text"
                            value={activeEntry.location ?? ''}
                            onChange={(e) => patchActiveEntry({ location: e.target.value }, true)}
                            placeholder="City, venue, or date"
                            className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[10.5px] font-semibold text-slate-500">
                            Fact-Check Status
                          </span>
                          <select
                            value={activeEntry.factStatus ?? 'none'}
                            onChange={(e) =>
                              patchActiveEntry({
                                factStatus: e.target.value as JournalFactStatus,
                              })
                            }
                            className="w-full h-8 px-2 bg-white border border-slate-200 rounded"
                          >
                            {FACT_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[10.5px] font-semibold text-slate-500 flex items-center justify-between">
                            <span>Reference URL</span>
                            {safeRefUrl && (
                              <a
                                href={safeRefUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 text-blue-700 hover:underline"
                              >
                                Open
                                <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                              </a>
                            )}
                          </span>
                          <input
                            type="url"
                            value={activeEntry.referenceUrl ?? ''}
                            onChange={(e) =>
                              patchActiveEntry({ referenceUrl: e.target.value }, true)
                            }
                            placeholder="https://…"
                            className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                          />
                        </label>
                      </div>
                    )}

                    {/* Tags */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <Tag className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                      {activeEntry.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium bg-slate-100 text-slate-700 rounded"
                        >
                          #{tag}
                          <button
                            type="button"
                            aria-label={`Remove tag ${tag}`}
                            onClick={() =>
                              patchActiveEntry({
                                tags: activeEntry.tags.filter((t) => t !== tag),
                              })
                            }
                            className="text-slate-400 hover:text-slate-800"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </span>
                      ))}
                      <input
                        type="text"
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            handleAddTag();
                          }
                        }}
                        placeholder="Add tag + Enter"
                        className="text-[11px] bg-transparent px-1 py-0.5 text-slate-700 placeholder:text-slate-400 focus:outline-none w-28"
                      />
                    </div>
                  </div>

                  {/* Writing Surface / Live Preview */}
                  <div
                    className={
                      editorMode === 'split'
                        ? 'grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200'
                        : ''
                    }
                  >
                    {editorMode !== 'read' && (
                      <textarea
                        ref={textareaRef}
                        value={activeEntry.content}
                        onChange={(e) => patchActiveEntry({ content: e.target.value }, true)}
                        placeholder="Begin your story, scene, interview notes, or research here…&#10;&#10;Tips: Use # / ## for headings, > for quotes, - [ ] for fact-check boxes, and **bold** for emphasis."
                        style={{ fontFamily: FONT_STACK[writerFont].css }}
                        className="w-full min-h-[420px] sm:min-h-[520px] px-5 sm:px-8 py-6 text-[15.5px] leading-[1.8] text-slate-800 placeholder:text-slate-350 bg-white resize-y focus:outline-none"
                      />
                    )}

                    {editorMode !== 'write' && (
                      <div className="px-5 sm:px-8 py-6 min-h-[420px] sm:min-h-[520px] bg-slate-50/35">
                        <SafeMarkdownPreview
                          content={activeEntry.content}
                          fontCss={FONT_STACK[writerFont].css}
                        />
                      </div>
                    )}
                  </div>

                  {/* Fact-Check / Revision Checklist inside Entry */}
                  <div className="border-t border-slate-100 px-5 sm:px-8 py-4 bg-slate-50/50 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Fact-Check &amp; Revision List (
                        {(activeEntry.checklist ?? []).filter((c) => c.done).length}/
                        {(activeEntry.checklist ?? []).length})
                      </span>
                    </div>

                    {(activeEntry.checklist ?? []).length > 0 && (
                      <ul className="space-y-1.5">
                        {(activeEntry.checklist ?? []).map((item) => (
                          <li key={item.id} className="flex items-center gap-2 text-xs">
                            <input
                              type="checkbox"
                              checked={item.done}
                              onChange={() =>
                                patchActiveEntry({
                                  checklist: (activeEntry.checklist ?? []).map((c) =>
                                    c.id === item.id ? { ...c, done: !c.done } : c
                                  ),
                                })
                              }
                              className="w-3.5 h-3.5 accent-blue-700 rounded"
                            />
                            <span
                              className={`flex-1 ${
                                item.done ? 'line-through text-slate-400' : 'text-slate-700'
                              }`}
                            >
                              {item.text}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove checklist item"
                              onClick={() =>
                                patchActiveEntry({
                                  checklist: (activeEntry.checklist ?? []).filter(
                                    (c) => c.id !== item.id
                                  ),
                                })
                              }
                              className="text-slate-300 hover:text-red-600"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newCheckText}
                        onChange={(e) => setNewCheckText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddChecklistItem();
                          }
                        }}
                        placeholder="Add a fact to verify or follow-up task…"
                        className="flex-1 h-8 px-2.5 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                      />
                      <button
                        type="button"
                        onClick={handleAddChecklistItem}
                        className="px-3 h-8 text-xs font-semibold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded whitespace-nowrap"
                      >
                        Add Task
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Writer Telemetry Footer */}
              <div className="bg-white border-t border-slate-200 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600 shrink-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
                  <span className="font-semibold text-slate-900">{activeWords.toLocaleString()} words</span>
                  <span>{activeChars.toLocaleString()} chars</span>
                  <span className="hidden sm:inline">{activeParas} ¶</span>
                  <span>~{readMins} min read</span>
                  <span className="hidden md:inline text-slate-400">
                    ≈ {bookPagesEst.toFixed(1)} book pp ({config.trimId})
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="hidden sm:flex items-center gap-2">
                    <span className="text-[10.5px] text-slate-500">Goal</span>
                    <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-pink-500 transition-all"
                        style={{ width: `${goalPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10.5px] tabular-nums text-slate-700">
                      {totalJournalWords.toLocaleString()}/
                      <input
                        type="number"
                        min={50}
                        step={50}
                        aria-label="Daily writing word goal"
                        value={dailyGoal}
                        onChange={(e) =>
                          onUpdateDailyGoal(Math.max(50, Number(e.target.value) || 500))
                        }
                        className="w-12 text-right bg-transparent border-b border-dashed border-slate-300 focus:outline-none focus:border-blue-600"
                      />
                    </span>
                  </div>
                  <span className="text-[10.5px] text-emerald-700 font-semibold">Saved</span>
                </div>
              </div>
            </>
          )}
        </main>

        {/* RIGHT PANEL: Story Outline, Scratchpad & Publish-to-Book Tools */}
        <aside
          className={`${
            mobilePanel === 'tools'
              ? 'fixed inset-y-0 right-0 z-40 w-[84vw] max-w-xs flex'
              : 'hidden'
          } ${
            effectiveRightOpen ? 'lg:flex lg:static lg:w-72 lg:z-auto' : 'lg:hidden'
          } flex-col bg-white border-l border-slate-200 shrink-0 min-h-0 overflow-y-auto`}
        >
          <div className="p-3 border-b border-slate-100 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Story Desk &amp; Tools
            </span>
            <button
              type="button"
              onClick={() => setMobilePanel('none')}
              aria-label="Close tools panel"
              className="lg:hidden p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 space-y-5 flex-1">
            {/* One-Click Publish / Export Actions */}
            {activeEntry && (
              <div className="space-y-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  Send &amp; Export
                </span>
                <button
                  type="button"
                  onClick={handleSendToBookClick}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-md shadow-xs transition-colors"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  Send to Book as Story Page
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('md', buildFullMarkdown(activeEntry), 'Copied Markdown.')
                    }
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded"
                  >
                    {copiedId === 'md' ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    Copy .md
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        'txt',
                        `${activeEntry.title}\n\n${stripMarkdownForBook(activeEntry.content)}`,
                        'Copied plain text.'
                      )
                    }
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded"
                  >
                    {copiedId === 'txt' ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    Copy Text
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadFile('md')}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded"
                  >
                    <Download className="w-3 h-3" />
                    Save .md
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadFile('txt')}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded"
                  >
                    <Download className="w-3 h-3" />
                    Save .txt
                  </button>
                </div>
              </div>
            )}

            {/* Live Story Outline */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Live Outline ({outlineHeadings.length})
              </span>
              {outlineHeadings.length === 0 ? (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Type <code className="font-mono text-slate-600">## Heading</code> in your draft to build a clickable jump outline automatically.
                </p>
              ) : (
                <ul className="space-y-1">
                  {outlineHeadings.map((h, i) => (
                    <li key={`${h.lineIndex}-${i}`}>
                      <button
                        type="button"
                        onClick={() => {
                          handleJumpToHeading(h.lineIndex);
                          setMobilePanel('none');
                        }}
                        className={`w-full text-left text-[11.5px] py-1 px-2 rounded hover:bg-blue-50 hover:text-blue-800 truncate transition-colors ${
                          h.level === 1
                            ? 'font-bold text-slate-900'
                            : h.level === 2
                            ? 'font-medium text-slate-700 pl-3'
                            : 'text-slate-500 pl-5'
                        }`}
                      >
                        {h.text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Always-On Book Scratchpad */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Scratchpad
                </span>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                  {countWords(scratchpad)} w
                </span>
              </div>
              <textarea
                value={scratchpad}
                onChange={(e) => onUpdateScratchpad(e.target.value)}
                rows={8}
                placeholder="Sticky notes shared across this whole book — names, phone numbers, plot twists, deadlines, reminders…"
                className="w-full p-2.5 text-xs leading-relaxed bg-amber-50/45 border border-amber-200/80 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40 resize-y"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
