import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { TUTORIAL_LESSONS } from '../data/tutorials';
import { CheckAttemptResponse, NotebookEntry, TutorialLesson } from '../types';
import { MeaningMeter } from './MeaningMeter';

interface TutorialsViewProps {
  completedIds: string[];
  onCompleteTutorial: (lessonId: string) => void;
  onSaveEntry: (entry: Omit<NotebookEntry, 'id' | 'createdAt'>) => void;
  onRecordScore: (score: number) => void;
}

const GUIDE_IMAGE = '/src/assets/images/tutorial_step_guide_1798096003428.jpg';

export function TutorialsView({
  completedIds,
  onCompleteTutorial,
  onSaveEntry,
  onRecordScore,
}: TutorialsViewProps) {
  const [activeLesson, setActiveLesson] = useState<TutorialLesson | null>(null);
  const [lessonStep, setLessonStep] = useState<1 | 2 | 3>(1);
  const [practiceText, setPracticeText] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<CheckAttemptResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: activeLesson.practiceMode,
          intendedMeaning: activeLesson.intendedMeaning,
          userAttempt: practiceText.trim(),
          contextLabel: activeLesson.title,
        }),
      });
      const data = await response.json();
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
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveLesson(null)}
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All tutorials
          </button>

          <p className="text-sm text-[#64748B]">
            Lesson {activeLesson.number} · {activeLesson.duration} · Step {lessonStep} of 3
          </p>
        </div>

        <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8">
          <div className="border-b border-[#E2E8F0] pb-6">
            <h1 className="font-display text-3xl font-semibold text-[#0F172A]">{activeLesson.title}</h1>
            <p className="mt-2 max-w-2xl text-base text-[#475569]">{activeLesson.summary}</p>
          </div>

          {lessonStep === 1 && (
            <div className="mt-6 space-y-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="space-y-2 rounded-xl bg-[#F8FAFC] p-5">
                  <p className="text-sm font-semibold text-[#64748B]">Before (hard for AI to guess)</p>
                  <p className="text-base text-[#334155]">“{activeLesson.badExample}”</p>
                </div>
                <div className="space-y-2 rounded-xl bg-[#EFF6FF] p-5">
                  <p className="text-sm font-semibold text-[#0B5CAB]">After (clear and helpful)</p>
                  <p className="whitespace-pre-wrap text-base text-[#0F172A]">“{activeLesson.goodExample}”</p>
                </div>
              </div>

              <p className="max-w-2xl text-base leading-relaxed text-[#334155]">
                <span className="font-semibold text-[#0F172A]">Why this works: </span>
                {activeLesson.whyItWorks}
              </p>

              <div className="flex justify-end border-t border-[#E2E8F0] pt-6">
                <button
                  type="button"
                  onClick={() => setLessonStep(2)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B5CAB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#094A8C] whitespace-nowrap shrink-0"
                >
                  Try it yourself
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {lessonStep === 2 && (
            <div className="mt-6 space-y-5">
              <div className="rounded-xl bg-[#F8FAFC] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Your goal in plain words</p>
                <p className="mt-1 text-base font-medium text-[#0F172A]">{activeLesson.intendedMeaning}</p>
              </div>

              <div className="space-y-2">
                <label htmlFor="lesson-practice" className="block text-base font-semibold text-[#0F172A]">
                  {activeLesson.practicePromptLabel}
                </label>
                <textarea
                  id="lesson-practice"
                  rows={5}
                  value={practiceText}
                  onChange={(e) => setPracticeText(e.target.value)}
                  className={`w-full rounded-xl border border-[#CBD5E1] bg-white p-4 text-base text-[#0F172A] focus:border-[#0B5CAB] focus:outline-none ${
                    activeLesson.practiceMode === 'code' ? 'font-mono text-sm leading-relaxed' : 'leading-relaxed'
                  }`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowHint((prev) => !prev)}
                  className="text-sm font-medium text-[#0B5CAB] hover:underline whitespace-nowrap shrink-0"
                >
                  {showHint ? 'Hide hint' : 'Need a gentle hint?'}
                </button>
                <span className="text-xs text-[#64748B]">60%–70%+ meaning passes — we will polish it with you.</span>
              </div>

              {showHint && (
                <p className="rounded-lg bg-[#EFF6FF] px-4 py-3 text-sm text-[#1E3A8A]">
                  Hint: {activeLesson.hint}
                </p>
              )}

              {error && (
                <p className="rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]" role="alert">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6">
                <button
                  type="button"
                  onClick={() => setLessonStep(1)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Read example again
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleCheckPractice}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B5CAB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#094A8C] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Checking your answer...
                    </>
                  ) : (
                    'Check my answer'
                  )}
                </button>
              </div>
            </div>
          )}

          {lessonStep === 3 && result && (
            <div className="mt-6 space-y-6">
              <MeaningMeter score={result.meaningScore} status={result.status} label={result.verdictTitle} />

              <p className="text-base leading-relaxed text-[#0F172A]">{result.patientMessage}</p>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#475569]">Your attempt</p>
                  <pre
                    className={`overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#334155] ${
                      activeLesson.practiceMode === 'code' ? 'font-mono' : 'font-sans text-base'
                    }`}
                  >
                    {practiceText}
                  </pre>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#0B5CAB]">Clearer recommended version</p>
                  <pre
                    className={`overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#EFF6FF] p-4 text-sm text-[#0F172A] ${
                      activeLesson.practiceMode === 'code' ? 'font-mono' : 'font-sans text-base'
                    }`}
                  >
                    {result.correctedVersion}
                  </pre>
                </div>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] p-5">
                <p className="text-xs font-semibold text-[#0B5CAB]">Lesson takeaway</p>
                <p className="mt-1 text-base text-[#0F172A]">{result.encouragementTip}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6">
                <button
                  type="button"
                  onClick={() => setLessonStep(2)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Try practicing again
                </button>

                <div className="flex items-center gap-3">
                  {isCompleted && (
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#047857]">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Lesson saved
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveLesson(null)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B5CAB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#094A8C] whitespace-nowrap shrink-0"
                  >
                    Back to tutorials
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-4 lg:col-span-7">
          <p className="text-sm font-medium text-[#0B5CAB]">
            Guided practice · <span className="tabular-nums">{completedIds.length}</span> of{' '}
            <span className="tabular-nums">{TUTORIAL_LESSONS.length}</span> completed
          </p>
          <h1 className="font-display text-4xl font-semibold leading-tight text-[#0F172A]">
            Short, calm tutorials you can try right now
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-[#475569]">
            Each lesson takes 3 to 5 minutes. You will see one simple before-and-after example, then
            practice in your own words with patient coaching.
          </p>
        </div>

        <div className="lg:col-span-5">
          {!imageFailed ? (
            <div className="h-full min-h-[200px] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF]">
              <img
                src={GUIDE_IMAGE}
                alt="Index cards, a wooden pencil, and reading glasses resting on a calm light desk beside a blue linen folder."
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#EFF6FF] p-8 text-center">
              <BookOpen className="mb-3 h-8 w-8 text-[#0B5CAB]" aria-hidden="true" />
              <p className="font-display text-lg font-medium text-[#0F172A]">Step-by-step lessons</p>
            </div>
          )}
        </div>
      </section>

      <section className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF]">
        {TUTORIAL_LESSONS.map((lesson) => {
          const done = completedIds.includes(lesson.id);
          return (
            <div
              key={lesson.id}
              className="flex flex-col justify-between gap-4 p-6 transition-colors hover:bg-[#F8FAFC] sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                  <span className="font-mono font-medium text-[#0B5CAB] tabular-nums">
                    Lesson {lesson.number}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{lesson.focus}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lesson.duration}</span>
                  {done && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#047857]">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Completed
                      </span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-xl font-semibold text-[#0F172A]">{lesson.title}</h2>
                <p className="max-w-2xl text-sm leading-relaxed text-[#475569]">{lesson.summary}</p>
              </div>

              <button
                type="button"
                onClick={() => openLesson(lesson)}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-5 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:border-[#0B5CAB] hover:text-[#0B5CAB] whitespace-nowrap shrink-0"
              >
                {done ? 'Practice again' : 'Start lesson'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}
