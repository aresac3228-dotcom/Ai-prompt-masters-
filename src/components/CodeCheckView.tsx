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
import { CheckAttemptResponse, NotebookEntry } from '../types';
import { MeaningMeter } from './MeaningMeter';

interface CodeCheckViewProps {
  initialMeaning?: string;
  initialAttempt?: string;
  onSaveEntry: (entry: Omit<NotebookEntry, 'id' | 'createdAt'>) => void;
  onRecordScore: (score: number) => void;
}

export function CodeCheckView({
  initialMeaning = '',
  initialAttempt = '',
  onSaveEntry,
  onRecordScore,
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          intendedMeaning: intendedMeaning.trim(),
          userAttempt: userAttempt.trim(),
        }),
      });
      const data = await response.json();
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
    <div className="space-y-8">
      <section className="max-w-3xl space-y-3">
        <p className="text-sm font-medium text-[#0B5CAB]">Fair, practical coaching</p>
        <h1 className="font-display text-4xl font-semibold leading-tight text-[#0F172A]">
          Check your code or wording by meaning
        </h1>
        <p className="text-base leading-relaxed text-[#475569]">
          You do not need to get everything 100% right on your first try. If your meaning is{' '}
          <span className="font-semibold text-[#0F172A]">60% to 70% correct or higher</span>, we count it
          as workable — and still gently show you the clearer version so you learn the right way
          practically.
        </p>
      </section>

      <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
        {/* Interactive segmented control */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-6">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'code'}
              onClick={() => {
                setMode('code');
                setResult(null);
              }}
              className={`min-h-[38px] rounded-md px-4 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'code' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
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
              className={`min-h-[38px] rounded-md px-4 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'prompt' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Prompt wording
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadStarter(mode)}
            className="text-sm font-medium text-[#0B5CAB] hover:underline whitespace-nowrap shrink-0"
          >
            Load a beginner example
          </button>
        </div>

        <form onSubmit={handleCheck} className="mt-6 space-y-6">
          <div className="space-y-2">
            <label htmlFor="intended-meaning" className="block text-base font-semibold text-[#0F172A]">
              1. What did you mean it to do?
            </label>
            <p className="text-sm text-[#64748B]">Explain your goal in plain everyday English.</p>
            <input
              id="intended-meaning"
              type="text"
              value={intendedMeaning}
              onChange={(e) => setIntendedMeaning(e.target.value)}
              placeholder={
                mode === 'code'
                  ? 'Example: Add two numbers and show the total on the screen'
                  : 'Example: Write a polite short note asking to reschedule tomorrow’s meeting'
              }
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-base text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B5CAB] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="user-attempt" className="block text-base font-semibold text-[#0F172A]">
              2. Paste or type what you wrote
            </label>
            <p className="text-sm text-[#64748B]">
              {mode === 'code'
                ? 'Simple code, rough notes, or half-finished attempts are welcome.'
                : 'Type the exact prompt you plan to send to an AI.'}
            </p>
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
              className={`w-full resize-y rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-base text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B5CAB] focus:bg-white focus:outline-none ${
                mode === 'code' ? 'font-mono text-sm leading-relaxed' : 'leading-relaxed'
              }`}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-5 py-3.5 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setIntendedMeaning('');
                setUserAttempt('');
                setResult(null);
                setError(null);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Clear boxes
            </button>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B5CAB] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#094A8C] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Checking your meaning...
                </>
              ) : (
                'Check meaning & coach me'
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Evaluation results */}
      {result && (
        <section className="space-y-6 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
          <MeaningMeter score={result.meaningScore} status={result.status} label={result.verdictTitle} />

          <div className="space-y-2">
            <p className="text-base leading-relaxed text-[#0F172A]">{result.patientMessage}</p>
            <p className="text-sm text-[#475569]">
              {result.acceptsAsWorking
                ? 'Practical verdict: Accepted as workable, and we still recommend learning the corrected version below.'
                : 'Practical verdict: Close — try updating the parts below so the AI clearly understands your meaning.'}
            </p>
          </div>

          {/* Side-by-side comparison */}
          <div className="grid grid-cols-1 gap-5 border-t border-[#E2E8F0] pt-6 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#475569]">What you wrote</p>
              <pre
                className={`overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#334155] ${
                  mode === 'code' ? 'font-mono' : 'font-sans text-base'
                }`}
              >
                {userAttempt}
              </pre>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#0B5CAB]">Recommended clearer version</p>
                <button
                  type="button"
                  onClick={handleCopyCorrected}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B5CAB] hover:underline whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy version
                    </>
                  )}
                </button>
              </div>
              <pre
                className={`overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#EFF6FF] p-4 text-sm leading-relaxed text-[#0F172A] ${
                  mode === 'code' ? 'font-mono' : 'font-sans text-base'
                }`}
              >
                {result.correctedVersion}
              </pre>
            </div>
          </div>

          {/* Plain-English breakdown of differences */}
          {result.keyDifferences.length > 0 && (
            <div className="border-t border-[#E2E8F0] pt-6">
              <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                What we polished and why
              </h3>
              <div className="mt-3 divide-y divide-[#E2E8F0]">
                {result.keyDifferences.map((diff, idx) => (
                  <div key={`${diff.area}-${idx}`} className="grid grid-cols-1 gap-3 py-4 md:grid-cols-12">
                    <p className="text-sm font-semibold text-[#0F172A] md:col-span-3">{diff.area}</p>
                    <div className="space-y-1.5 md:col-span-9">
                      <p className="text-sm text-[#64748B]">
                        Before: <span className="font-mono text-[#334155]">{diff.whatYouHad}</span>
                      </p>
                      <p className="text-sm font-medium text-[#0B5CAB]">
                        Better: <span className="font-mono">{diff.betterWay}</span>
                      </p>
                      <p className="text-sm text-[#475569]">{diff.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#0B5CAB]">Keep in mind next time</p>
              <p className="mt-1 text-base text-[#0F172A]">{result.encouragementTip}</p>
              <p className="mt-1 text-sm text-[#64748B]">{result.previewNote}</p>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saved}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:text-[#047857] whitespace-nowrap shrink-0"
            >
              {saved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                  Saved to Notebook
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                  Save lesson note
                </>
              )}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
