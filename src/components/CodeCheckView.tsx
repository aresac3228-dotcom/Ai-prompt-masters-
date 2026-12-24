import { useEffect, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { CHECKER_STARTERS } from '../data/tutorials';
import { CheckAttemptResponse, NotebookEntry, UsageInfo } from '../types';
import { MeaningMeter } from './MeaningMeter';

interface CodeCheckViewProps {
  authToken: string;
  initialMeaning?: string;
  initialAttempt?: string;
  onSaveEntry: (entry: Omit<NotebookEntry, 'id' | 'createdAt'>) => void;
  onRecordScore: (score: number) => void;
  onUsageUpdate: (usage: UsageInfo) => void;
  onAuthExpired: () => void;
}

export function CodeCheckView({
  authToken,
  initialMeaning = '',
  initialAttempt = '',
  onSaveEntry,
  onRecordScore,
  onUsageUpdate,
  onAuthExpired,
}: CodeCheckViewProps) {
  const [mode, setMode] = useState<'code' | 'prompt'>('code');
  const [intendedMeaning, setIntendedMeaning] = useState(initialMeaning);
  const [userAttempt, setUserAttempt] = useState(initialAttempt);
  const [result, setResult] = useState<CheckAttemptResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (initialMeaning || initialAttempt) {
      setMode('code');
      setIntendedMeaning(initialMeaning);
      setUserAttempt(initialAttempt);
      setResult(null);
      setSaved(false);
    }
  }, [initialMeaning, initialAttempt]);

  function loadStarter(targetMode: 'code' | 'prompt') {
    const starter = CHECKER_STARTERS[targetMode];
    setMode(targetMode);
    setIntendedMeaning(starter.intendedMeaning);
    setUserAttempt(starter.userAttempt);
    setResult(null);
    setError(null);
    setSaved(false);
  }

  async function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!intendedMeaning.trim() || !userAttempt.trim()) {
      setError('Please fill in both boxes: what you meant to do, and what you wrote.');
      return;
    }

    setError(null);
    setLoading(true);
    setSaved(false);
    setCopied(false);

    try {
      const response = await fetch('/api/check-attempt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          mode,
          intendedMeaning: intendedMeaning.trim(),
          userAttempt: userAttempt.trim(),
        }),
      });
      const data = await response.json();
      if (data.usage) onUsageUpdate(data.usage);
      if (response.status === 401) {
        onAuthExpired();
        return;
      }
      if (!response.ok) {
        throw new Error(data.error || 'Could not review your attempt right now.');
      }
      const checked = data as CheckAttemptResponse;
      setResult(checked);
      onRecordScore(checked.meaningScore);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyCorrected() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.correctedVersion);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy automatically. You can select the corrected text manually.');
    }
  }

  function handleSave() {
    if (!result || saved) return;
    onSaveEntry({
      kind: 'code_check',
      title: mode === 'code' ? 'Code meaning check' : 'Prompt meaning check',
      originalText: userAttempt.trim(),
      polishedText: result.correctedVersion,
      tip: result.encouragementTip,
      score: result.meaningScore,
    });
    setSaved(true);
  }

  return (
    <div className="animate-fade-up space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[#1F1F1F]">Code Check</h1>
        <p className="text-sm leading-relaxed text-[#5F6368]">
          If your meaning is <strong className="font-medium text-[#1F1F1F]">60% to 70% right or higher</strong>,
          it counts as workable — and we still show the clearer version so you learn practically.
        </p>
      </div>

      <form onSubmit={handleCheck} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-[#F0F4F9] p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'code'}
              onClick={() => {
                setMode('code');
                setResult(null);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'code'
                  ? 'bg-white text-[#1F1F1F] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[#5F6368] hover:text-[#1F1F1F]'
              }`}
            >
              Code with meaning
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'prompt'}
              onClick={() => {
                setMode('prompt');
                setResult(null);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'prompt'
                  ? 'bg-white text-[#1F1F1F] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[#5F6368] hover:text-[#1F1F1F]'
              }`}
            >
              Prompt wording
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadStarter(mode)}
            className="text-xs font-medium text-[#0B57D0] hover:underline whitespace-nowrap shrink-0"
          >
            Try example
          </button>
        </div>

        <div className="space-y-2">
          <label htmlFor="intended-meaning" className="block text-sm font-medium text-[#1F1F1F]">
            What did you mean it to do?
          </label>
          <input
            id="intended-meaning"
            type="text"
            value={intendedMeaning}
            onChange={(e) => setIntendedMeaning(e.target.value)}
            placeholder={
              mode === 'code'
                ? 'e.g. Add two numbers and show the total on screen'
                : 'e.g. Write a polite short note asking to move tomorrow’s meeting'
            }
            className="w-full rounded-2xl bg-[#F0F4F9] px-4 py-3 text-sm text-[#1F1F1F] placeholder:text-[#747775] focus:bg-white focus:ring-1 focus:ring-[#0B57D0] focus:outline-none"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="user-attempt" className="block text-sm font-medium text-[#1F1F1F]">
            What you wrote
          </label>
          <textarea
            id="user-attempt"
            rows={6}
            value={userAttempt}
            onChange={(e) => setUserAttempt(e.target.value)}
            placeholder={
              mode === 'code'
                ? 'a = 5\nb = 3\nprint("total is", a + b'
                : 'reschedule meeting tomorrow sorry busy'
            }
            className={`w-full resize-y rounded-2xl bg-[#F0F4F9] p-4 text-sm text-[#1F1F1F] placeholder:text-[#747775] focus:bg-white focus:ring-1 focus:ring-[#0B57D0] focus:outline-none ${
              mode === 'code' ? 'font-mono leading-relaxed' : 'leading-relaxed'
            }`}
          />
        </div>

        {error && (
          <div role="alert" className="rounded-2xl bg-[#FCE8E6] px-4 py-3 text-sm text-[#B3261E]">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setIntendedMeaning('');
              setUserAttempt('');
              setResult(null);
              setError(null);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#5F6368] hover:bg-[#F0F4F9] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0B57D0] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0842A0] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Checking...
              </>
            ) : (
              'Check meaning'
            )}
          </button>
        </div>
      </form>

      {result && (
        <div className="space-y-6 border-t border-[#E8EAED] pt-8">
          <MeaningMeter score={result.meaningScore} status={result.status} label={result.verdictTitle} />

          <p className="text-[15px] leading-relaxed text-[#1F1F1F]">{result.patientMessage}</p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#5F6368]">Your attempt</p>
              <pre
                className={`overflow-x-auto whitespace-pre-wrap rounded-2xl bg-[#F8F9FA] p-4 text-sm text-[#444746] ${
                  mode === 'code' ? 'font-mono' : 'font-sans'
                }`}
              >
                {userAttempt}
              </pre>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#0B57D0]">Clearer version</p>
                <button
                  type="button"
                  onClick={() => void handleCopyCorrected()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0B57D0] hover:underline whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre
                className={`overflow-x-auto whitespace-pre-wrap rounded-2xl bg-[#F0F4F9] p-4 text-sm text-[#1F1F1F] ${
                  mode === 'code' ? 'font-mono' : 'font-sans'
                }`}
              >
                {result.correctedVersion}
              </pre>
            </div>
          </div>

          {result.keyDifferences.length > 0 && (
            <div className="divide-y divide-[#F0F4F9]">
              {result.keyDifferences.map((diff, idx) => (
                <div key={`${diff.area}-${idx}`} className="py-3 text-sm">
                  <p className="font-medium text-[#1F1F1F]">
                    {diff.area}:{' '}
                    <span className="font-mono text-xs text-[#5F6368]">{diff.whatYouHad}</span> →{' '}
                    <span className="font-mono text-xs font-medium text-[#0B57D0]">{diff.betterWay}</span>
                  </p>
                  <p className="mt-1 text-xs text-[#5F6368]">{diff.reason}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#E8F0FE]/60 p-4">
            <p className="text-xs leading-relaxed text-[#0842A0]">
              <strong>Tip:</strong> {result.encouragementTip}
            </p>
            <button
              type="button"
              onClick={handleSave}
              disabled={saved}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-[#1F1F1F] hover:bg-[#F0F4F9] disabled:text-[#047857] whitespace-nowrap shrink-0"
            >
              {saved ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Saved
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Save note
                </>
              )}
            </button>
          </div>

          <p className="text-[11px] text-[#747775]">
            PlainAsk is developing and will keep improving. AI can make mistakes — always test
            corrected code and review wording before using it.
          </p>
        </div>
      )}
    </div>
  );
}
