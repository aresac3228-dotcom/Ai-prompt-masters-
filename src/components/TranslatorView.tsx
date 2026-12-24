import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  VolumeX,
  Code2,
  BookOpen,
} from 'lucide-react';
import { TRANSLATOR_STARTERS } from '../data/tutorials';
import { ClarifyResponse, CraftPromptResponse, NotebookEntry } from '../types';
import {
  isReadAloudSupported,
  isVoiceInputSupported,
  speakText,
  startVoiceInput,
  stopSpeaking,
} from '../lib/speech';
import { MeaningMeter } from './MeaningMeter';

interface TranslatorViewProps {
  resetSignal: number;
  onSaveEntry: (entry: Omit<NotebookEntry, 'id' | 'createdAt'>) => void;
  onRecordScore: (score: number) => void;
  onJumpToCodeCheck: (intendedMeaning: string, draftCode: string) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_calm_learning_1798096001878.jpg';

export function TranslatorView({
  resetSignal,
  onSaveEntry,
  onRecordScore,
  onJumpToCodeCheck,
}: TranslatorViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [casualInput, setCasualInput] = useState('');
  const [clarifyData, setClarifyData] = useState<ClarifyResponse | null>(null);
  const [selectedMeaningId, setSelectedMeaningId] = useState<string>('');
  const [customMeaning, setCustomMeaning] = useState('');
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [showPracticeBox, setShowPracticeBox] = useState(false);
  const [userDraft, setUserDraft] = useState('');
  const [craftedData, setCraftedData] = useState<CraftPromptResponse | null>(null);

  const [aiPreview, setAiPreview] = useState<string | null>(null);
  const [loadingClarify, setLoadingClarify] = useState(false);
  const [loadingCraft, setLoadingCraft] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const stopVoiceRef = useRef<(() => void) | null>(null);
  const voiceSupported = isVoiceInputSupported();
  const readAloudSupported = isReadAloudSupported();

  useEffect(() => {
    if (resetSignal > 0) {
      handleStartOver();
    }
    return () => {
      stopVoiceRef.current?.();
      stopSpeaking();
    };
  }, [resetSignal]);

  function handleStartOver() {
    stopVoiceRef.current?.();
    stopSpeaking();
    setSpeaking(false);
    setListening(false);
    setStep(1);
    setCasualInput('');
    setClarifyData(null);
    setSelectedMeaningId('');
    setCustomMeaning('');
    setSelectedOption('');
    setShowPracticeBox(false);
    setUserDraft('');
    setCraftedData(null);
    setAiPreview(null);
    setError(null);
    setCopied(false);
    setSaved(false);
  }

  function handleToggleVoice() {
    if (listening) {
      stopVoiceRef.current?.();
      setListening(false);
      return;
    }
    setError(null);
    setListening(true);
    stopVoiceRef.current = startVoiceInput(
      (transcript) => {
        setCasualInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
      },
      (msg) => setError(msg),
      () => setListening(false),
    );
  }

  function handleReadAloud(text: string) {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speakText(text, () => setSpeaking(false));
  }

  async function handleClarifySubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = casualInput.trim();
    if (!trimmed) {
      setError('Type a few words about what you need help with first — spelling does not need to be perfect.');
      return;
    }

    setError(null);
    setLoadingClarify(true);
    try {
      const response = await fetch('/api/clarify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ casualInput: trimmed }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not understand your request right now.');
      }
      const clarify = data as ClarifyResponse;
      setClarifyData(clarify);
      setSelectedMeaningId(clarify.possibleMeanings?.[0]?.id ?? 'custom');
      setSelectedOption('');
      setCustomMeaning('');
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoadingClarify(false);
    }
  }

  async function handleCraftSubmit() {
    if (!clarifyData) return;

    let chosenMeaning = customMeaning.trim();
    if (selectedMeaningId !== 'custom') {
      const found = clarifyData.possibleMeanings.find((m) => m.id === selectedMeaningId);
      chosenMeaning = found ? `${found.title} — ${found.description}` : clarifyData.understoodSummary;
    }
    if (!chosenMeaning) {
      setError('Please pick the option closest to what you meant, or type a quick explanation.');
      return;
    }

    setError(null);
    setLoadingCraft(true);
    setAiPreview(null);
    setSaved(false);
    setCopied(false);

    try {
      const response = await fetch('/api/craft-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          casualInput: casualInput.trim(),
          chosenMeaning,
          clarifyingAnswer: selectedOption,
          userDraft: showPracticeBox ? userDraft.trim() : '',
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not build your prompt right now.');
      }
      const crafted = data as CraftPromptResponse;
      setCraftedData(crafted);
      if (crafted.hasPracticeFeedback && userDraft.trim()) {
        onRecordScore(crafted.practiceScore);
      }
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoadingCraft(false);
    }
  }

  async function handlePreviewAiReply() {
    if (!craftedData?.craftedPrompt) return;
    setError(null);
    setLoadingPreview(true);
    try {
      const response = await fetch('/api/preview-ai-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: craftedData.craftedPrompt }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate a sample reply.');
      }
      setAiPreview(data.reply);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleCopyPrompt() {
    if (!craftedData) return;
    try {
      await navigator.clipboard.writeText(craftedData.craftedPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy automatically. You can select the text and press Copy.');
    }
  }

  function handleSaveToNotebook() {
    if (!craftedData || saved) return;
    onSaveEntry({
      kind: 'prompt',
      title: clarifyData?.category ? `${clarifyData.category} prompt` : 'Everyday prompt',
      originalText: casualInput.trim(),
      polishedText: craftedData.craftedPrompt,
      tip: craftedData.oneTipToRemember,
      score: craftedData.hasPracticeFeedback ? craftedData.practiceScore : undefined,
    });
    setSaved(true);
  }

  return (
    <div className="space-y-8">
      {/* Editorial calm hero split shown on Step 1 */}
      {step === 1 && (
        <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-center space-y-5 lg:col-span-7">
            <p className="text-sm font-medium text-[#0B5CAB]">Patient, step-by-step AI guide</p>
            <h1 className="font-display text-4xl font-semibold leading-[1.12] tracking-tight text-[#0F172A] sm:text-5xl">
              Say it your way. Learn how to ask clearly.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#475569] sm:text-lg">
              Not sure what to type into an AI? Write or speak in everyday words. First we check{' '}
              <span className="font-medium text-[#0F172A]">“Did you mean...?”</span>, then we turn it
              into a clear prompt and gently show you why it works.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-sm text-[#64748B]">
              <span>No technical terms</span>
              <span aria-hidden="true">·</span>
              <span>Practice at your own pace</span>
              <span aria-hidden="true">·</span>
              <span>Copy to any AI</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            {!imageFailed ? (
              <div className="h-full min-h-[220px] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF]">
                <img
                  src={HERO_IMAGE}
                  alt="A sunlit wooden study table with an open linen notebook, pen, ceramic mug of tea, and laptop representing calm learning."
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#EFF6FF] p-8 text-center">
                <BookOpen className="mb-3 h-8 w-8 text-[#0B5CAB]" aria-hidden="true" />
                <p className="font-display text-lg font-medium text-[#0F172A]">A calm place to learn</p>
                <p className="mt-1 text-sm text-[#475569]">One clear step at a time.</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Calm step progress text strip */}
      <nav aria-label="Progress steps" className="border-b border-[#E2E8F0] pb-4">
        <ol className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {[
            { num: 1 as const, label: '1. Share your words' },
            { num: 2 as const, label: '2. Confirm what you meant' },
            { num: 3 as const, label: '3. Learn your clear prompt' },
          ].map((item, idx) => {
            const active = step === item.num;
            const done = step > item.num;
            return (
              <li key={item.num} className="flex items-center gap-4">
                {idx > 0 && (
                  <span className="text-[#CBD5E1]" aria-hidden="true">
                    /
                  </span>
                )}
                <button
                  type="button"
                  disabled={item.num > step && !(item.num === 2 && clarifyData) && !(item.num === 3 && craftedData)}
                  onClick={() => {
                    if (item.num === 1) setStep(1);
                    if (item.num === 2 && clarifyData) setStep(2);
                    if (item.num === 3 && craftedData) setStep(3);
                  }}
                  className={`whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'font-semibold text-[#0B5CAB]'
                      : done
                        ? 'text-[#0F172A] hover:text-[#0B5CAB]'
                        : 'cursor-default text-[#94A3B8]'
                  }`}
                >
                  {done && <Check className="mr-1 inline h-4 w-4 text-[#047857]" aria-hidden="true" />}
                  {item.label}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-5 py-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* STEP 1: Share casual words */}
      {step === 1 && (
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
          <form onSubmit={handleClarifySubmit} className="space-y-6">
            <div>
              <label
                htmlFor="casual-prompt-input"
                className="font-display text-2xl font-semibold text-[#0F172A]"
              >
                What would you like help with today?
              </label>
              <p className="mt-2 text-base text-[#475569]">
                Write it just like you would text a friend. Messy grammar or short notes are completely fine.
              </p>
            </div>

            <div className="relative">
              <textarea
                id="casual-prompt-input"
                rows={4}
                value={casualInput}
                onChange={(e) => setCasualInput(e.target.value)}
                placeholder="For example: tell my boss i sick today cant come work sorry maybe tomorrow"
                className="w-full resize-y rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-base leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#0B5CAB] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {voiceSupported && (
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      listening
                        ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]'
                        : 'border-[#CBD5E1] bg-[#FFFFFF] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {listening ? (
                      <>
                        <MicOff className="h-4 w-4" aria-hidden="true" />
                        Stop listening
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4" aria-hidden="true" />
                        Speak instead
                      </>
                    )}
                  </button>
                )}
                <span className="text-xs text-[#64748B]">
                  {listening ? 'Listening — speak calmly and clearly.' : 'Spelling and grammar do not matter here.'}
                </span>
              </div>

              <button
                type="submit"
                disabled={loadingClarify}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0B5CAB] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#094A8C] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {loadingClarify ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Reading your words...
                  </>
                ) : (
                  <>
                    Check what I meant
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Gentle starter examples */}
          <div className="mt-8 border-t border-[#E2E8F0] pt-6">
            <p className="text-sm font-medium text-[#475569]">Or try a simple example:</p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TRANSLATOR_STARTERS.map((starter) => (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => {
                    setCasualInput(starter.text);
                    setError(null);
                  }}
                  className="group rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-left transition-colors hover:border-[#0B5CAB]/50 hover:bg-[#EFF6FF]/60"
                >
                  <p className="text-sm font-semibold text-[#0F172A] group-hover:text-[#0B5CAB]">
                    {starter.label}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#64748B]">“{starter.text}”</p>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* STEP 2: Did you mean...? */}
      {step === 2 && clarifyData && (
        <section className="space-y-6 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#64748B]">
                {clarifyData.category} · Checking understanding
              </p>
              <h2 className="font-display text-3xl font-semibold text-[#0F172A]">
                Just to be sure — did you mean one of these?
              </h2>
              <p className="max-w-2xl text-base text-[#475569]">{clarifyData.understoodSummary}</p>
            </div>

            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Edit my words
            </button>
          </div>

          {/* Meaning options */}
          <div className="space-y-3" role="radiogroup" aria-label="Choose what you meant">
            {clarifyData.possibleMeanings.map((option) => {
              const selected = selectedMeaningId === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSelectedMeaningId(option.id)}
                  className={`flex w-full items-start gap-4 rounded-xl border p-4 text-left transition-colors sm:p-5 ${
                    selected
                      ? 'border-[#0B5CAB] bg-[#EFF6FF]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected ? 'border-[#0B5CAB] bg-[#0B5CAB] text-white' : 'border-[#94A3B8] bg-white'
                    }`}
                    aria-hidden="true"
                  >
                    {selected && <Check className="h-3 w-3" />}
                  </span>
                  <span>
                    <span className="block text-base font-semibold text-[#0F172A]">{option.title}</span>
                    <span className="mt-1 block text-sm text-[#475569]">{option.description}</span>
                  </span>
                </button>
              );
            })}

            {/* Custom clarification option */}
            <button
              type="button"
              role="radio"
              aria-checked={selectedMeaningId === 'custom'}
              onClick={() => setSelectedMeaningId('custom')}
              className={`flex w-full items-start gap-4 rounded-xl border p-4 text-left transition-colors sm:p-5 ${
                selectedMeaningId === 'custom'
                  ? 'border-[#0B5CAB] bg-[#EFF6FF]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]'
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  selectedMeaningId === 'custom'
                    ? 'border-[#0B5CAB] bg-[#0B5CAB] text-white'
                    : 'border-[#94A3B8] bg-white'
                }`}
                aria-hidden="true"
              >
                {selectedMeaningId === 'custom' && <Check className="h-3 w-3" />}
              </span>
              <span className="w-full">
                <span className="block text-base font-semibold text-[#0F172A]">
                  Not quite — let me explain in my own words
                </span>
                {selectedMeaningId === 'custom' && (
                  <textarea
                    rows={2}
                    value={customMeaning}
                    onChange={(e) => setCustomMeaning(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    placeholder="Tell me briefly what you really wanted..."
                    className="mt-3 w-full rounded-lg border border-[#CBD5E1] bg-white p-3 text-sm text-[#0F172A] focus:border-[#0B5CAB] focus:outline-none"
                  />
                )}
              </span>
            </button>
          </div>

          {/* One gentle clarifying question */}
          {clarifyData.clarifyingOptions.length > 0 && (
            <div className="border-t border-[#E2E8F0] pt-6">
              <p className="text-base font-semibold text-[#0F172A]">{clarifyData.clarifyingQuestion}</p>
              <p className="mt-1 text-sm text-[#64748B]">Optional — tap one choice to make the prompt fit you better.</p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {clarifyData.clarifyingOptions.map((choice) => {
                  const active = selectedOption === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setSelectedOption(active ? '' : choice)}
                      className={`min-h-[40px] rounded-lg border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#0B5CAB] bg-[#0B5CAB] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional practice box for hands-on learning */}
          <div className="border-t border-[#E2E8F0] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-[#0F172A]">
                  Want to try writing the prompt yourself first?
                </p>
                <p className="mt-0.5 text-sm text-[#64748B]">
                  Optional practice. Even 60%–70% clear is okay — we will gently polish it with you.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPracticeBox((prev) => !prev)}
                className="min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
              >
                {showPracticeBox ? 'Skip practice' : 'Try it myself'}
              </button>
            </div>

            {showPracticeBox && (
              <div className="mt-4">
                <label htmlFor="practice-draft" className="sr-only">
                  Your practice prompt attempt
                </label>
                <textarea
                  id="practice-draft"
                  rows={3}
                  value={userDraft}
                  onChange={(e) => setUserDraft(e.target.value)}
                  placeholder="Write your own best attempt at asking clearly..."
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-sm text-[#0F172A] focus:border-[#0B5CAB] focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6">
            {clarifyData.looksLikeCode ? (
              <button
                type="button"
                onClick={() => onJumpToCodeCheck(clarifyData.understoodSummary, casualInput)}
                className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#0B5CAB] hover:underline whitespace-nowrap shrink-0"
              >
                <Code2 className="h-4 w-4" aria-hidden="true" />
                Open in Code Check instead
              </button>
            ) : (
              <span className="text-sm text-[#64748B]">Step 2 of 3</span>
            )}

            <button
              type="button"
              disabled={loadingCraft}
              onClick={handleCraftSubmit}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0B5CAB] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#094A8C] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {loadingCraft ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Writing your clear prompt...
                </>
              ) : (
                <>
                  {showPracticeBox && userDraft.trim() ? 'Check my attempt & show guide' : 'Show my clear prompt'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: Clear prompt + Lesson Breakdown */}
      {step === 3 && craftedData && (
        <div className="space-y-6">
          {/* Practice feedback meter if the user tried writing it themselves */}
          {craftedData.hasPracticeFeedback && userDraft.trim() && (
            <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                How your practice attempt did
              </h2>
              <MeaningMeter
                score={craftedData.practiceScore}
                status={craftedData.practiceStatus}
                label={craftedData.practiceVerdict}
              />
              <p className="text-base leading-relaxed text-[#334155]">{craftedData.practiceSummary}</p>
            </section>
          )}

          {/* Primary polished prompt result */}
          <section className="space-y-6 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#0B5CAB]">Ready to copy into any AI</p>
                <h2 className="mt-1 font-display text-3xl font-semibold text-[#0F172A]">
                  Your clear prompt
                </h2>
                <p className="mt-2 max-w-2xl text-base text-[#475569]">{craftedData.simpleExplanation}</p>
              </div>
              <button
                type="button"
                onClick={handleStartOver}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Try another
              </button>
            </div>

            <div className="rounded-xl bg-[#F1F5F9] p-5 sm:p-6">
              <p className="whitespace-pre-wrap text-lg leading-relaxed text-[#0F172A]">
                {craftedData.craftedPrompt}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B5CAB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#094A8C] whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Copy prompt
                  </>
                )}
              </button>

              {readAloudSupported && (
                <button
                  type="button"
                  onClick={() => handleReadAloud(craftedData.craftedPrompt)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
                >
                  {speaking ? (
                    <>
                      <VolumeX className="h-4 w-4" aria-hidden="true" />
                      Stop reading
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      Read aloud
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveToNotebook}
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
                    Save to Notebook
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handlePreviewAiReply}
                disabled={loadingPreview}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0B5CAB] hover:bg-[#EFF6FF] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {loadingPreview ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Previewing reply...
                  </>
                ) : (
                  'See what AI replies'
                )}
              </button>
            </div>

            {aiPreview && (
              <div className="border-t border-[#E2E8F0] pt-6">
                <p className="text-sm font-semibold text-[#0F172A]">Example AI reply to your new prompt</p>
                <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-[#334155]">
                  {aiPreview}
                </p>
              </div>
            )}
          </section>

          {/* How we improved it: side-by-side learning breakdown */}
          <section className="space-y-6 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#0F172A]">
                How your words became a clear prompt
              </h3>
              <p className="mt-1 text-base text-[#475569]">
                Read these quick notes to see the pattern you can reuse anytime.
              </p>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {craftedData.parts.map((part, idx) => (
                <div key={`${part.label}-${idx}`} className="grid grid-cols-1 gap-4 py-5 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {String(idx + 1).padStart(2, '0')}. {part.label}
                    </p>
                  </div>
                  <div className="space-y-2 md:col-span-9">
                    <p className="text-sm text-[#64748B]">
                      From your words: <span className="text-[#334155]">“{part.fromYourWords}”</span>
                    </p>
                    <p className="text-base font-medium text-[#0B5CAB]">“{part.improvedPart}”</p>
                    <p className="text-sm text-[#475569]">{part.whyItHelps}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#EFF6FF] p-5">
              <p className="text-xs font-semibold text-[#0B5CAB]">One habit to remember next time</p>
              <p className="mt-1.5 text-base font-medium text-[#0F172A]">{craftedData.oneTipToRemember}</p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
