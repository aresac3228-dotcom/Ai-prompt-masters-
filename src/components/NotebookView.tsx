import { useState } from 'react';
import { Check, Copy, Trash2, Volume2 } from 'lucide-react';
import { NotebookEntry } from '../types';
import { TUTORIAL_LESSONS } from '../data/tutorials';
import { isReadAloudSupported, speakText } from '../lib/speech';
import { formatDateTime24h } from '../lib/clock';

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
    return formatDateTime24h(iso);
  }

  function kindLabel(kind: NotebookEntry['kind']): string {
    if (kind === 'code_check') return 'Code Check';
    if (kind === 'tutorial') return 'Tutorial';
    return 'Prompt';
  }

  return (
    <div className="animate-fade-up space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[#1F1F1F]">Saved Notes</h1>
        <p className="text-sm text-[#5F6368]">
          Kept only during this session — signing out clears all saved notes and progress.
        </p>
      </div>

      {/* Compact clean stats row */}
      <div className="grid grid-cols-2 gap-4 rounded-2xl border border-[#E6EAF0] bg-[#F7F9FC] p-5 sm:grid-cols-4">
        <div>
          <p className="text-xs text-[#5F6368]">Saved</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1F1F1F] tabular-nums">
            {entries.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5F6368]">Lessons done</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1F1F1F] tabular-nums">
            {completedTutorialIds.length}/{TUTORIAL_LESSONS.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5F6368]">Checks</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1F1F1F] tabular-nums">
            {scores.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5F6368]">Avg meaning</p>
          <p className="mt-1 font-mono text-2xl font-medium text-[#1F1F1F] tabular-nums">
            {avgScore !== null ? `${avgScore}%` : '—'}
          </p>
        </div>
      </div>

      {entries.length > 0 && (
        <div className="inline-flex flex-wrap rounded-xl bg-[#F0F4F9] p-1" role="tablist">
          {[
            { id: 'all' as const, label: 'All' },
            { id: 'prompt' as const, label: 'Prompts' },
            { id: 'code_check' as const, label: 'Code Check' },
            { id: 'tutorial' as const, label: 'Tutorials' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-[#1F1F1F] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[#5F6368] hover:text-[#1F1F1F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl bg-[#F8F9FA] px-6 py-12 text-center">
          <h2 className="text-base font-medium text-[#1F1F1F]">
            {entries.length === 0 ? 'No saved notes yet' : 'Nothing in this filter yet'}
          </h2>
          <p className="mt-1 text-sm text-[#5F6368]">
            Save a clear prompt or finish a tutorial to see it here.
          </p>
          <button
            type="button"
            onClick={onStartTranslator}
            className="mt-5 h-10 rounded-full bg-[#0B57D0] px-5 text-sm font-medium text-white hover:bg-[#0842A0] whitespace-nowrap shrink-0"
          >
            Start a new chat
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E8EAED]">
          {filteredEntries.map((entry) => (
            <article key={entry.id} className="space-y-3 py-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#5F6368]">
                    {kindLabel(entry.kind)} · {formatDate(entry.createdAt)}
                    {typeof entry.score === 'number' && (
                      <span className="font-mono tabular-nums"> · {entry.score}%</span>
                    )}
                  </p>
                  <h2 className="mt-0.5 text-base font-medium text-[#1F1F1F]">{entry.title}</h2>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy(entry)}
                    className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium text-[#444746] hover:bg-[#F0F4F9] whitespace-nowrap shrink-0"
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
                      aria-label="Read saved note aloud"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#F0F4F9]"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label="Remove note"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#5F6368] hover:bg-[#FCE8E6] hover:text-[#B3261E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#F0F4F9] p-4 text-sm leading-relaxed text-[#1F1F1F]">
                <p className="whitespace-pre-wrap">{entry.polishedText}</p>
              </div>
              {entry.tip && (
                <p className="text-xs text-[#5F6368]">
                  <strong className="text-[#1F1F1F]">Tip:</strong> {entry.tip}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
