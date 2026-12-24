import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Loader2 } from 'lucide-react';
import { TUTORIAL_LESSONS } from '../data/tutorials';
import { CheckAttemptResponse, NotebookEntry, TutorialLesson, UsageInfo } from '../types';
import { MeaningMeter } from './MeaningMeter';

interface TutorialsViewProps {
  authToken: string;
  completedIds: string[];
  onCompleteTutorial: (lessonId: string) => void;
  onSaveEntry: (entry: Omit<NotebookEntry, 'id' | 'createdAt'>) => void;
  onRecordScore: (score: number) => void;
  onUsageUpdate: (usage: UsageInfo) => void;
  onAuthExpired: () => void;
}

export function TutorialsView({
  authToken,
  completedIds,
  onCompleteTutorial,
  onSaveEntry,
  onRecordScore,
  onUsageUpdate,
  onAuthExpired,
}: TutorialsViewProps) {
  const [activeLesson, setActiveLesson] = useState<TutorialLesson | null>(null);
  const [lessonStep, setLessonStep] = useState<1 | 2 | 3>(1);
  const [practiceText, setPracticeText] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<CheckAttemptResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openLesson(lesson: TutorialLesson) {
    setActiveLesson(lesson);
    setLessonStep(1);
    setPracticeText(lesson.starterDraft);
    setShowHint(false);
    setResult(null);
    setError(null);
  }

  async function handleCheckPractice() {
    if (!activeLesson || !practiceText.trim()) {
      setError('Please write a short attempt first — it does not need to be perfect.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const response = await fetch('/api/check-attempt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          mode: activeLesson.practiceMode,
          intendedMeaning: activeLesson.intendedMeaning,
          userAttempt: practiceText.trim(),
          contextLabel: activeLesson.title,
        }),
      });
      const data = await response.json();
      if (data.usage) onUsageUpdate(data.usage);
      if (response.status === 401) {
        onAuthExpired();
        return;
      }
      if (!response.ok) {
        throw new Error(data.error || 'Could not check your exercise right now.');
      }
      const checked = data as CheckAttemptResponse;
      setResult(checked);
      onRecordScore(checked.meaningScore);
      setLessonStep(3);
      if (checked.meaningScore >= 60) {
        onCompleteTutorial(activeLesson.id);
        onSaveEntry({
          kind: 'tutorial',
          title: `Lesson ${activeLesson.number}: ${activeLesson.title}`,
          originalText: practiceText.trim(),
          polishedText: checked.correctedVersion,
          tip: checked.encouragementTip,
          score: checked.meaningScore,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (activeLesson) {
    const isCompleted = completedIds.includes(activeLesson.id);

    return (
      <div className="animate-fade-up space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setActiveLesson(null)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-[#444746] transition-colors hover:bg-[#F0F4F9] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All tutorials
            </button>
            <span className="text-xs text-[#5F6368] tabular-nums">
              Lesson {activeLesson.number} · Step {lessonStep} of 3
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
            <div
              className="h-full origin-left rounded-full bg-[#0B57D0] transition-transform duration-300"
              style={{ transform: `scaleX(${lessonStep / 3})` }}
            />
          </div>
        </div>

        <div className="space-y-2 border-b border-[#E8EAED] pb-5">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#1F1F1F]">
            {activeLesson.title}
          </h1>
          <p className="text-sm leading-relaxed text-[#5F6368]">{activeLesson.summary}</p>
        </div>

        {lessonStep === 1 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-[#F8F9FA] p-5">
                <p className="text-xs font-medium text-[#5F6368]">Before (too vague)</p>
                <p className="mt-2 text-sm text-[#444746]">“{activeLesson.badExample}”</p>
              </div>
              <div className="rounded-2xl bg-[#E8F0FE]/60 p-5">
                <p className="text-xs font-medium text-[#0B57D0]">After (clear and helpful)</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-[#1F1F1F]">
                  “{activeLesson.goodExample}”
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#444746]">
              <strong className="text-[#1F1F1F]">Why it works: </strong>
              {activeLesson.whyItWorks}
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setLessonStep(2)}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0B57D0] px-6 text-sm font-medium text-white hover:bg-[#0842A0] whitespace-nowrap shrink-0"
              >
                Try it yourself
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {lessonStep === 2 && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#F0F4F9] p-4">
              <p className="text-xs font-medium text-[#5F6368]">Your goal</p>
              <p className="mt-1 text-sm font-medium text-[#1F1F1F]">{activeLesson.intendedMeaning}</p>
            </div>

            <div className="space-y-2">
              <label htmlFor="lesson-practice" className="block text-sm font-medium text-[#1F1F1F]">
                {activeLesson.practicePromptLabel}
              </label>
              <textarea
                id="lesson-practice"
                rows={5}
                value={practiceText}
                onChange={(e) => setPracticeText(e.target.value)}
                className={`w-full rounded-2xl bg-[#F0F4F9] p-4 text-sm text-[#1F1F1F] focus:bg-white focus:ring-1 focus:ring-[#0B57D0] focus:outline-none ${
                  activeLesson.practiceMode === 'code' ? 'font-mono leading-relaxed' : 'leading-relaxed'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowHint((prev) => !prev)}
                className="text-xs font-medium text-[#0B57D0] hover:underline whitespace-nowrap shrink-0"
              >
                {showHint ? 'Hide hint' : 'Need a hint?'}
              </button>
              <span className="text-xs text-[#747775]">60%–70%+ meaning passes</span>
            </div>

            {showHint && (
              <p className="rounded-xl bg-[#E8F0FE]/60 px-4 py-3 text-xs text-[#0842A0]">
                {activeLesson.hint}
              </p>
            )}

            {error && (
              <p className="rounded-xl bg-[#FCE8E6] px-4 py-3 text-xs text-[#B3261E]" role="alert">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setLessonStep(1)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-medium text-[#444746] hover:bg-[#F0F4F9] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleCheckPractice()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0B57D0] px-6 text-sm font-medium text-white hover:bg-[#0842A0] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Checking...
                  </>
                ) : (
                  'Check my answer'
                )}
              </button>
            </div>
          </div>
        )}

        {lessonStep === 3 && result && (
          <div className="space-y-6">
            <MeaningMeter score={result.meaningScore} status={result.status} label={result.verdictTitle} />
            <p className="text-sm leading-relaxed text-[#1F1F1F]">{result.patientMessage}</p>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#5F6368]">Your attempt</p>
                <pre
                  className={`overflow-x-auto whitespace-pre-wrap rounded-2xl bg-[#F8F9FA] p-4 text-sm text-[#444746] ${
                    activeLesson.practiceMode === 'code' ? 'font-mono' : 'font-sans'
                  }`}
                >
                  {practiceText}
                </pre>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#0B57D0]">Clearer version</p>
                <pre
                  className={`overflow-x-auto whitespace-pre-wrap rounded-2xl bg-[#F0F4F9] p-4 text-sm text-[#1F1F1F] ${
                    activeLesson.practiceMode === 'code' ? 'font-mono' : 'font-sans'
                  }`}
                >
                  {result.correctedVersion}
                </pre>
              </div>
            </div>

            <p className="rounded-xl bg-[#E8F0FE]/60 px-4 py-3 text-xs text-[#0842A0]">
              <strong>Takeaway:</strong> {result.encouragementTip}
            </p>

            <p className="text-[11px] text-[#747775]">
              PlainAsk is developing and will keep improving. AI can make mistakes — double-check
              important details.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setLessonStep(2)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-medium text-[#444746] hover:bg-[#F0F4F9] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Practice again
              </button>
              <div className="flex items-center gap-3">
                {isCompleted && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#047857]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Saved
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setActiveLesson(null)}
                  className="inline-flex h-10 items-center rounded-full bg-[#0B57D0] px-6 text-sm font-medium text-white hover:bg-[#0842A0] whitespace-nowrap shrink-0"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const progressRatio =
    TUTORIAL_LESSONS.length > 0 ? Math.min(1, completedIds.length / TUTORIAL_LESSONS.length) : 0;

  return (
    <div className="animate-fade-up space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[#1F1F1F]">Tutorials</h1>
        <p className="text-sm text-[#5F6368] tabular-nums">
          {completedIds.length} of {TUTORIAL_LESSONS.length} completed · Short 3–5 minute lessons you
          can try right now.
        </p>
        <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-[#EEF1F5]">
          <div
            className="h-full origin-left rounded-full bg-[#0B57D0] transition-transform duration-300"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
      </div>

      <div className="space-y-2.5">
        {TUTORIAL_LESSONS.map((lesson) => {
          const done = completedIds.includes(lesson.id);
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => openLesson(lesson)}
              className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-[#E6EAF0] bg-[#FFFFFF] p-5 text-left transition-[background-color,border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-[#CFD7E3] hover:bg-[#F7F9FC]"
            >
              <div className="space-y-1">
                <p className="text-xs text-[#5F6368]">
                  <span className="font-mono text-[#0B57D0] tabular-nums">Lesson {lesson.number}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{lesson.focus}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{lesson.duration}</span>
                  {done && (
                    <>
                      <span className="mx-2" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#047857]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Done
                      </span>
                    </>
                  )}
                </p>
                <h2 className="text-base font-medium text-[#1F1F1F]">{lesson.title}</h2>
                <p className="text-xs leading-relaxed text-[#5F6368]">{lesson.summary}</p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#5F6368]" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
