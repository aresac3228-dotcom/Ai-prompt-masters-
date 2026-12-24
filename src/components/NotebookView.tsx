import { useState } from 'react';
import { Check, Copy, Trash2, Volume2, BookOpen } from 'lucide-react';
import { NotebookEntry } from '../types';
import { TUTORIAL_LESSONS } from '../data/tutorials';
import { isReadAloudSupported, speakText } from '../lib/speech';

interface NotebookViewProps {
  entries: NotebookEntry[];
  completedTutorialIds: string[];
  scores: number[];
  onDeleteEntry: (id: string) => void;
  onStartTranslator: () => void;
}

export function NotebookView({
  entries,
  completedTutorialIds,
  scores,
  onDeleteEntry,
  onStartTranslator,
}: NotebookViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'prompt' | 'code_check' | 'tutorial'>('all');

  const avgScore =
    scores.length > 0 ? Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length) : null;

  const filteredEntries =
    filter === 'all' ? entries : entries.filter((item) => item.kind === filter);

  async function handleCopy(entry: NotebookEntry) {
    try {
      await navigator.clipboard.writeText(entry.polishedText);
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures.
    }
  }

  function formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(
        new Date(iso),
      );
    } catch {
      return '';
    }
  }

  function kindLabel(kind: NotebookEntry['kind']): string {
    if (kind === 'code_check') return 'Meaning check';
    if (kind === 'tutorial') return 'Tutorial';
    return 'Prompt';
  }

  return (
    <div className="space-y-8">
      <section className="max-w-2xl space-y-2">
        <p className="text-sm font-medium text-[#0B5CAB]">Saved on this device</p>
        <h1 className="font-display text-4xl font-semibold text-[#0F172A]">My Notebook</h1>
        <p className="text-base text-[#475569]">
          Your saved prompts, corrected code notes, and small habits to remember — ready to copy anytime.
        </p>
      </section>

      {/* Clean 4-column unboxed progress strip */}
      <section className="grid grid-cols-2 gap-6 border-y border-[#E2E8F0] py-6 sm:grid-cols-4">
        <div>
          <p className="text-xs text-[#64748B]">Saved notes</p>
          <p className="mt-1 font-mono text-3xl font-medium text-[#0F172A] tabular-nums">
            {entries.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#64748B]">Tutorials finished</p>
          <p className="mt-1 font-mono text-3xl font-medium text-[#0F172A] tabular-nums">
            {completedTutorialIds.length}
            <span className="text-base text-[#94A3B8]">/{TUTORIAL_LESSONS.length}</span>
          </p>
        </div>
        <div>
          <p className="text-xs text-[#64748B]">Practice checks</p>
          <p className="mt-1 font-mono text-3xl font-medium text-[#0F172A] tabular-nums">
            {scores.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#64748B]">Average meaning</p>
          <p className="mt-1 font-mono text-3xl font-medium text-[#0F172A] tabular-nums">
            {avgScore !== null ? `${avgScore}%` : '—'}
          </p>
        </div>
      </section>

      {entries.length > 0 && (
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#E2E8F0]/60 p-1" role="tablist">
          {[
            { id: 'all' as const, label: 'All notes' },
            { id: 'prompt' as const, label: 'Prompts' },
            { id: 'code_check' as const, label: 'Meaning checks' },
            { id: 'tutorial' as const, label: 'Tutorials' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {filteredEntries.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] px-6 py-14 text-center">
          <BookOpen className="mb-3 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            {entries.length === 0 ? 'Your notebook is empty for now' : 'No notes in this section yet'}
          </h2>
          <p className="mt-2 max-w-md text-sm text-[#475569]">
            Translate your everyday words into a clear prompt or finish a tutorial, and click Save to keep it here.
          </p>
          <button
            type="button"
            onClick={onStartTranslator}
            className="mt-6 min-h-[44px] rounded-lg bg-[#0B5CAB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#094A8C] whitespace-nowrap shrink-0"
          >
            Go to Translator
          </button>
        </section>
      ) : (
        <section className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF]">
          {filteredEntries.map((entry) => (
            <article key={entry.id} className="space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-[#64748B]">
                    {kindLabel(entry.kind)}
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    {formatDate(entry.createdAt)}
                    {typeof entry.score === 'number' && (
                      <>
                        <span className="mx-2" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">{entry.score}% meaning</span>
                      </>
                    )}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-[#0F172A]">{entry.title}</h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(entry)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
                  >
                    {copiedId === entry.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                  {isReadAloudSupported() && (
                    <button
                      type="button"
                      onClick={() => speakText(entry.polishedText)}
                      aria-label="Read saved prompt aloud"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label="Remove note"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-[#64748B]">Original</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[#475569]">{entry.originalText}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-4">
                  <p className="text-xs font-medium text-[#0B5CAB]">Clear version</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#0F172A]">
                    {entry.polishedText}
                  </p>
                </div>
              </div>

              {entry.tip && (
                <p className="text-sm text-[#475569]">
                  <span className="font-medium text-[#0F172A]">Tip to remember: </span>
                  {entry.tip}
                </p>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
