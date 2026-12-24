import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Code2,
  Copy,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TRANSLATOR_STARTERS } from '../data/tutorials';
import { ClarifyResponse, CraftPromptResponse, NotebookEntry, UsageInfo } from '../types';
import {
  isReadAloudSupported,
  isVoiceInputSupported,
  speakText,
  startVoiceInput,
  stopSpeaking,
} from '../lib/speech';
import { MeaningMeter } from './MeaningMeter';
import { BrandMark } from './BrandMark';

interface TranslatorViewProps {
  authToken: string;
  userName: string;
  resetSignal: number;
  onSaveEntry: (entry: Omit<NotebookEntry, 'id' | 'createdAt'>) => void;
  onRecordScore: (score: number) => void;
  onJumpToCodeCheck: (intendedMeaning: string, draftCode: string) => void;
  onUsageUpdate: (usage: UsageInfo) => void;
  onAuthExpired: () => void;
  onOpenTerms: () => void;
}

export function TranslatorView({
  authToken,
  userName,
  resetSignal,
  onSaveEntry,
  onRecordScore,
  onJumpToCodeCheck,
  onUsageUpdate,
  onAuthExpired,
  onOpenTerms,
}: TranslatorViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [casualInput, setCasualInput] = useState('');
  const [submittedText, setSubmittedText] = useState('');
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

  const stopVoiceRef = useRef<(() => void) | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const voiceSupported = isVoiceInputSupported();
  const readAloudSupported = isReadAloudSupported();

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [casualInput, step]);

  useEffect(() => {
    if (resetSignal > 0) {
      handleStartOver();
    }
    return () => {
      stopVoiceRef.current?.();
      stopSpeaking();
    };
  }, [resetSignal]);

  useEffect(() => {
    if (step > 1 || aiPreview) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [step, aiPreview, loadingClarify, loadingCraft]);

  function handleStartOver() {
    stopVoiceRef.current?.();
    stopSpeaking();
    setSpeaking(false);
    setListening(false);
    setStep(1);
    setCasualInput('');
    setSubmittedText('');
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

  async function submitText(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setError('Type or speak a few words about what you need help with first.');
      return;
    }

    setError(null);
    setLoadingClarify(true);
    setSubmittedText(trimmed);
    setCraftedData(null);
    setAiPreview(null);
    setSaved(false);
    setCopied(false);

    try {
      const response = await fetch('/api/clarify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ casualInput: trimmed }),
      });
      const data = await response.json();
      if (data.usage) onUsageUpdate(data.usage);
      if (response.status === 401) {
        onAuthExpired();
        return;
      }
      if (!response.ok) {
        throw new Error(data.error || 'Could not understand your request right now.');
      }
      const clarify = data as ClarifyResponse;
      setClarifyData(clarify);
      setSelectedMeaningId(clarify.possibleMeanings?.[0]?.id ?? 'custom');
      setSelectedOption('');
      setCustomMeaning('');
      setCasualInput('');
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoadingClarify(false);
    }
  }

  function handleClarifySubmit(e?: React.FormEvent) {
    e?.preventDefault();
    void submitText(casualInput);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!loadingClarify && casualInput.trim()) {
        void submitText(casualInput);
      }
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
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          casualInput: submittedText,
          chosenMeaning,
          clarifyingAnswer: selectedOption,
          userDraft: showPracticeBox ? userDraft.trim() : '',
        }),
      });
      const data = await response.json();
      if (data.usage) onUsageUpdate(data.usage);
      if (response.status === 401) {
        onAuthExpired();
        return;
      }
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
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ prompt: craftedData.craftedPrompt }),
      });
      const data = await response.json();
      if (data.usage) onUsageUpdate(data.usage);
      if (response.status === 401) {
        onAuthExpired();
        return;
      }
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
      originalText: submittedText,
      polishedText: craftedData.craftedPrompt,
      tip: craftedData.oneTipToRemember,
      score: craftedData.hasPracticeFeedback ? craftedData.practiceScore : undefined,
    });
    setSaved(true);
  }

  const greetingName = userName && userName !== 'Learner' ? userName : '';

  const composer = (
    <form
      onSubmit={handleClarifySubmit}
      className="rounded-[24px] border border-[#DCE1E8] bg-[#FFFFFF] px-4 py-3 shadow-[0_2px_12px_rgba(16,24,40,0.05)] transition-[border-color,box-shadow] duration-150 focus-within:border-[#0B57D0]/60 focus-within:shadow-[0_4px_20px_rgba(11,87,208,0.10)] sm:px-5 sm:py-3.5"
    >
      <label htmlFor="casual-prompt-input" className="sr-only">
        Ask PlainAsk in your own everyday words
      </label>
      <textarea
        ref={textareaRef}
        id="casual-prompt-input"
        rows={step === 1 ? 2 : 1}
        value={casualInput}
        onChange={(e) => setCasualInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={
          step === 1
            ? 'Say it in your own words — spelling does not matter...'
            : 'Ask a new question in everyday words...'
        }
        className="max-h-[160px] w-full resize-none overflow-y-auto bg-transparent text-[15px] leading-relaxed text-[#1F1F1F] placeholder:text-[#5F6368] focus:outline-none"
      />
      <div className="mt-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {voiceSupported && (
            <button
              type="button"
              onClick={handleToggleVoice}
              title={listening ? 'Stop voice typing' : 'Speak instead'}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
                listening
                  ? 'bg-[#FCE8E6] text-[#B3261E]'
                  : 'text-[#444746] hover:bg-[#E4E9F1]'
              }`}
            >
              {listening ? (
                <>
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Speak</span>
                </>
              )}
            </button>
          )}
          <span className="hidden text-xs text-[#747775] sm:inline">
            {listening ? 'Listening...' : 'Enter to send · Shift+Enter for new line'}
          </span>
        </div>

        <button
          type="submit"
          disabled={loadingClarify || !casualInput.trim()}
          aria-label="Send message"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B57D0] text-white transition-colors hover:bg-[#0842A0] disabled:bg-[#DADCE0] disabled:text-[#747775]"
        >
          {loadingClarify ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </form>
  );

  // Google / ChatGPT centered empty home state
  if (step === 1 && !loadingClarify) {
    return (
      <div className="flex min-h-[calc(100vh-5rem)] flex-col items-center justify-center px-4 py-10">
        <div className="animate-fade-up w-full max-w-[720px] space-y-8">
          <div className="space-y-3 text-center">
            <div className="flex justify-center">
              <BrandMark size="lg" />
            </div>
            <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.025em] text-[#1F1F1F] sm:text-[2.35rem]">
              {greetingName ? `Hello, ${greetingName}` : 'What can I help you ask?'}
            </h1>
            <p className="mx-auto max-w-lg text-[15px] leading-relaxed text-[#5F6368]">
              Write in plain everyday words. I will ask “Did you mean…?” first, then build and
              explain your clear prompt.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FCE8E6] px-4 py-3 text-center text-sm text-[#B3261E]"
            >
              {error}
            </div>
          )}

          {composer}

          {/* Balanced 2x2 starter cards */}
          <div className="space-y-2.5">
            <p className="px-1 text-xs font-medium text-[#5F6368]">Try a beginner example</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {TRANSLATOR_STARTERS.map((starter) => (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => {
                    setCasualInput(starter.text);
                    setError(null);
                  }}
                  className="group flex flex-col items-start justify-between rounded-2xl border border-[#E6EAF0] bg-[#FFFFFF] p-4 text-left transition-[background-color,border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-[#CFD7E3] hover:bg-[#F7F9FC]"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#1F1F1F]">{starter.label}</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 text-[#9AA0A6] transition-colors group-hover:text-[#0B57D0]"
                      aria-hidden="true"
                    />
                  </div>
                  <span className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5F6368]">
                    “{starter.text}”
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="pt-1 text-center text-xs text-[#747775]">
            PlainAsk is developing and uses AI — AI can make mistakes. Do not enter passwords or
            private IDs.{' '}
            <button type="button" onClick={onOpenTerms} className="underline hover:text-[#1F1F1F]">
              Legal & AI Notice
            </button>
          </p>
        </div>
      </div>
    );
  }

  // Active ChatGPT / Gemini conversation thread
  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col">
      <div className="mx-auto w-full max-w-[740px] flex-1 space-y-7 px-4 py-8">
        {/* Quiet unboxed step indicator */}
        <div className="flex items-center justify-center gap-2 text-xs text-[#747775]">
          <span className="font-medium text-[#1F1F1F]">1. Your words</span>
          <span aria-hidden="true">·</span>
          <span className={step >= 2 ? 'font-medium text-[#0B57D0]' : ''}>2. Confirm meaning</span>
          <span aria-hidden="true">·</span>
          <span className={step === 3 ? 'font-medium text-[#0B57D0]' : ''}>3. Clear prompt</span>
        </div>

        {/* User's casual message bubble on right */}
        {submittedText && (
          <div className="animate-fade-up flex justify-end">
            <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#F0F4F9] px-5 py-3 text-[15px] leading-relaxed text-[#1F1F1F]">
              {submittedText}
            </div>
          </div>
        )}

        {/* Loading state for Step 1 -> 2 */}
        {loadingClarify && (
          <div className="animate-fade-up flex items-start gap-3.5">
            <BrandMark size="md" />
            <div className="flex items-center gap-2 pt-1.5 text-sm text-[#5F6368]">
              <Loader2 className="h-4 w-4 animate-spin text-[#0B57D0]" aria-hidden="true" />
              <span>Reading what you meant...</span>
            </div>
          </div>
        )}

        {/* Assistant Step 2: Did you mean...? */}
        {clarifyData && !loadingClarify && (
          <div className="animate-fade-up flex items-start gap-3.5">
            <BrandMark size="md" />
            <div className="min-w-0 flex-1 space-y-5">
              <div className="space-y-1">
                <p className="text-[15px] font-semibold text-[#1F1F1F]">
                  Just to be sure — did you mean one of these?
                </p>
                <p className="text-sm leading-relaxed text-[#5F6368]">
                  {clarifyData.understoodSummary}
                </p>
              </div>

              {step === 2 ? (
                <div className="space-y-5">
                  <div className="space-y-2" role="radiogroup" aria-label="Choose what you meant">
                    {clarifyData.possibleMeanings.map((option) => {
                      const selected = selectedMeaningId === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setSelectedMeaningId(option.id)}
                          className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                            selected
                              ? 'border-[#0B57D0] bg-[#E8F0FE]/60'
                              : 'border-[#E8EAED] bg-[#FFFFFF] hover:bg-[#F8F9FA]'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? 'border-[#0B57D0] bg-[#0B57D0] text-white'
                                : 'border-[#9AA0A6] bg-white'
                            }`}
                            aria-hidden="true"
                          >
                            {selected && <Check className="h-2.5 w-2.5" />}
                          </span>
                          <span>
                            <span className="block text-sm font-medium text-[#1F1F1F]">
                              {option.title}
                            </span>
                            <span className="mt-0.5 block text-xs text-[#5F6368]">
                              {option.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      role="radio"
                      aria-checked={selectedMeaningId === 'custom'}
                      onClick={() => setSelectedMeaningId('custom')}
                      className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
                        selectedMeaningId === 'custom'
                          ? 'border-[#0B57D0] bg-[#E8F0FE]/60'
                          : 'border-[#E8EAED] bg-[#FFFFFF] hover:bg-[#F8F9FA]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          selectedMeaningId === 'custom'
                            ? 'border-[#0B57D0] bg-[#0B57D0] text-white'
                            : 'border-[#9AA0A6] bg-white'
                        }`}
                        aria-hidden="true"
                      >
                        {selectedMeaningId === 'custom' && <Check className="h-2.5 w-2.5" />}
                      </span>
                      <span className="w-full">
                        <span className="block text-sm font-medium text-[#1F1F1F]">
                          Something else — let me explain briefly
                        </span>
                        {selectedMeaningId === 'custom' && (
                          <textarea
                            rows={2}
                            value={customMeaning}
                            onChange={(e) => setCustomMeaning(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            placeholder="Write what you meant in simple words..."
                            className="mt-2.5 w-full rounded-xl border border-[#DADCE0] bg-white p-3 text-sm text-[#1F1F1F] focus:border-[#0B57D0] focus:outline-none"
                          />
                        )}
                      </span>
                    </button>
                  </div>

                  {clarifyData.clarifyingOptions.length > 0 && (
                    <div className="space-y-2.5">
                      <p className="text-sm font-medium text-[#1F1F1F]">
                        {clarifyData.clarifyingQuestion}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {clarifyData.clarifyingOptions.map((choice) => {
                          const active = selectedOption === choice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              onClick={() => setSelectedOption(active ? '' : choice)}
                              className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                active
                                  ? 'border-[#0B57D0] bg-[#0B57D0] text-white'
                                  : 'border-[#DADCE0] bg-white text-[#444746] hover:bg-[#F0F4F9]'
                              }`}
                            >
                              {choice}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Optional practice toggle */}
                  <div className="space-y-2.5 rounded-2xl bg-[#F8F9FA] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#444746]">
                        Optional: try writing the prompt yourself first (60%–70%+ is okay).
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowPracticeBox((prev) => !prev)}
                        className="text-xs font-medium text-[#0B57D0] hover:underline whitespace-nowrap shrink-0"
                      >
                        {showPracticeBox ? 'Skip practice' : 'Try it myself'}
                      </button>
                    </div>
                    {showPracticeBox && (
                      <textarea
                        rows={3}
                        value={userDraft}
                        onChange={(e) => setUserDraft(e.target.value)}
                        placeholder="Write your own best attempt here..."
                        className="w-full rounded-xl border border-[#DADCE0] bg-white p-3 text-sm text-[#1F1F1F] focus:border-[#0B57D0] focus:outline-none"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={loadingCraft}
                      onClick={() => void handleCraftSubmit()}
                      className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0B57D0] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0842A0] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {loadingCraft ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          Building prompt...
                        </>
                      ) : showPracticeBox && userDraft.trim() ? (
                        'Check my attempt & craft prompt'
                      ) : (
                        'Build my clear prompt'
                      )}
                    </button>

                    {clarifyData.looksLikeCode && (
                      <button
                        type="button"
                        onClick={() => onJumpToCodeCheck(clarifyData.understoodSummary, submittedText)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-medium text-[#0B57D0] hover:bg-[#E8F0FE] whitespace-nowrap shrink-0"
                      >
                        <Code2 className="h-4 w-4" aria-hidden="true" />
                        Open in Code Check
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#5F6368]">
                  Confirmed:{' '}
                  <span className="font-medium text-[#1F1F1F]">
                    {selectedMeaningId === 'custom'
                      ? customMeaning
                      : clarifyData.possibleMeanings.find((m) => m.id === selectedMeaningId)?.title}
                  </span>
                </p>
              )}
            </div>
          </div>
        )}

        {/* Assistant Step 3: Clear crafted prompt + teaching breakdown */}
        {step === 3 && craftedData && (
          <div className="animate-fade-up flex items-start gap-3.5">
            <BrandMark size="md" />
            <div className="min-w-0 flex-1 space-y-6">
              {craftedData.hasPracticeFeedback && userDraft.trim() && (
                <div className="space-y-2.5">
                  <MeaningMeter
                    score={craftedData.practiceScore}
                    status={craftedData.practiceStatus}
                    label={craftedData.practiceVerdict}
                  />
                  <p className="text-sm leading-relaxed text-[#444746]">
                    {craftedData.practiceSummary}
                  </p>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-[15px] leading-relaxed text-[#1F1F1F]">
                  {craftedData.simpleExplanation}
                </p>

                {/* ChatGPT-style integrated header card for ready-to-copy prompt */}
                <div className="overflow-hidden rounded-2xl border border-[#DCE1E8] bg-[#FFFFFF]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EAF0] bg-[#F5F7FA] px-4 py-2">
                    <span className="text-xs font-medium text-[#444746]">
                      Clear prompt (ready to copy)
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleCopyPrompt()}
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#444746] transition-colors hover:bg-[#E6EBF2] hover:text-[#1F1F1F] whitespace-nowrap shrink-0"
                      >
                        {copied ? (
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

                      {readAloudSupported && (
                        <button
                          type="button"
                          onClick={() => handleReadAloud(craftedData.craftedPrompt)}
                          className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#444746] transition-colors hover:bg-[#E6EBF2] hover:text-[#1F1F1F] whitespace-nowrap shrink-0"
                        >
                          {speaking ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Listen
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleSaveToNotebook}
                        disabled={saved}
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#444746] transition-colors hover:bg-[#E6EBF2] hover:text-[#1F1F1F] disabled:text-[#047857] whitespace-nowrap shrink-0"
                      >
                        {saved ? (
                          <>
                            <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Saved
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            Save
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap p-5 text-[15px] leading-relaxed text-[#1F1F1F]">
                    {craftedData.craftedPrompt}
                  </p>
                </div>

                {/* Secondary quick actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePreviewAiReply()}
                    disabled={loadingPreview}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#EDF4FF] px-4 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#DCE8FC] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {loadingPreview ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        Previewing...
                      </>
                    ) : (
                      'Test with AI'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleStartOver}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-[#5F6368] transition-colors hover:bg-[#F0F4F9] hover:text-[#1F1F1F] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Start new
                  </button>
                </div>
              </div>

              {aiPreview && (
                <div className="animate-fade-up space-y-1.5 border-t border-[#E8EAED] pt-4">
                  <p className="text-xs font-medium text-[#5F6368]">Sample AI reply</p>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1F1F1F]">
                    {aiPreview}
                  </p>
                </div>
              )}

              {/* Compact open teaching breakdown */}
              <div className="space-y-3 border-t border-[#E8EAED] pt-5">
                <p className="text-sm font-semibold text-[#1F1F1F]">Why this prompt works better</p>
                <div className="divide-y divide-[#F0F4F9]">
                  {craftedData.parts.map((part, idx) => (
                    <div key={`${part.label}-${idx}`} className="py-3 text-sm">
                      <p className="font-medium text-[#1F1F1F]">
                        {part.label}
                        <span className="ml-2 font-normal text-[#5F6368]">
                          “{part.fromYourWords}” →{' '}
                          <span className="font-medium text-[#0B57D0]">“{part.improvedPart}”</span>
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#5F6368]">{part.whyItHelps}</p>
                    </div>
                  ))}
                </div>
                <p className="rounded-xl bg-[#E8F0FE]/60 px-4 py-3 text-xs text-[#0842A0]">
                  <strong>Tip to remember:</strong> {craftedData.oneTipToRemember}
                </p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-2xl bg-[#FCE8E6] px-4 py-3 text-sm text-[#B3261E]">
            {error}
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* Pinned bottom composer like ChatGPT / Gemini */}
      <div className="sticky bottom-0 bg-gradient-to-t from-[#FFFFFF] via-[#FFFFFF] to-[#FFFFFF]/80 px-4 pb-4 pt-3">
        <div className="mx-auto max-w-3xl space-y-2">
          {composer}
          <p className="text-center text-[11px] text-[#747775]">
            PlainAsk is developing and uses AI (can make mistakes). Do not enter passwords or
            private IDs.
          </p>
        </div>
      </div>
    </div>
  );
}
