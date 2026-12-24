import { useEffect, useState } from 'react';
import { AppTab, NotebookEntry } from './types';
import {
  addNotebookEntry,
  loadCompletedTutorials,
  loadNotebook,
  loadScores,
  markTutorialComplete,
  recordScore,
  removeNotebookEntry,
} from './lib/storage';
import { TranslatorView } from './components/TranslatorView';
import { CodeCheckView } from './components/CodeCheckView';
import { TutorialsView } from './components/TutorialsView';
import { NotebookView } from './components/NotebookView';

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'translator', label: 'Translator' },
  { id: 'checker', label: 'Code Check' },
  { id: 'tutorials', label: 'Tutorials' },
  { id: 'notebook', label: 'Notebook' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('translator');
  const [resetSignal, setResetSignal] = useState(0);

  const [notebookEntries, setNotebookEntries] = useState<NotebookEntry[]>([]);
  const [completedTutorialIds, setCompletedTutorialIds] = useState<string[]>([]);
  const [scores, setScores] = useState<number[]>([]);

  const [handoffMeaning, setHandoffMeaning] = useState('');
  const [handoffAttempt, setHandoffAttempt] = useState('');

  useEffect(() => {
    setNotebookEntries(loadNotebook());
    setCompletedTutorialIds(loadCompletedTutorials());
    setScores(loadScores());
  }, []);

  function handleSaveEntry(entry: Omit<NotebookEntry, 'id' | 'createdAt'>) {
    setNotebookEntries(addNotebookEntry(entry));
  }

  function handleDeleteEntry(id: string) {
    setNotebookEntries(removeNotebookEntry(id));
  }

  function handleCompleteTutorial(lessonId: string) {
    setCompletedTutorialIds(markTutorialComplete(lessonId));
  }

  function handleRecordScore(score: number) {
    setScores(recordScore(score));
  }

  function handleStartFresh() {
    setActiveTab('translator');
    setResetSignal((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleJumpToCodeCheck(intendedMeaning: string, draftCode: string) {
    setHandoffMeaning(intendedMeaning);
    setHandoffAttempt(draftCode);
    setActiveTab('checker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function switchTab(tab: AppTab) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F9FB] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => switchTab('translator')}
            className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            PlainAsk
          </button>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#0B5CAB] text-[#0B5CAB]'
                      : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleStartFresh}
              className="min-h-[40px] rounded-lg bg-[#0B5CAB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#094A8C] whitespace-nowrap shrink-0"
            >
              Start fresh
            </button>
          </div>
        </div>
      </header>

      {/* Mobile navigation strip (static, non-sticky, keeping mobile sticky height minimal) */}
      <nav
        aria-label="Mobile navigation"
        className="border-b border-[#E2E8F0] bg-[#FFFFFF] md:hidden"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 overflow-x-auto px-4 py-2">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`min-h-[40px] rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#EFF6FF] text-[#0B5CAB]' : 'text-[#475569]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {activeTab === 'translator' && (
          <TranslatorView
            resetSignal={resetSignal}
            onSaveEntry={handleSaveEntry}
            onRecordScore={handleRecordScore}
            onJumpToCodeCheck={handleJumpToCodeCheck}
          />
        )}

        {activeTab === 'checker' && (
          <CodeCheckView
            initialMeaning={handoffMeaning}
            initialAttempt={handoffAttempt}
            onSaveEntry={handleSaveEntry}
            onRecordScore={handleRecordScore}
          />
        )}

        {activeTab === 'tutorials' && (
          <TutorialsView
            completedIds={completedTutorialIds}
            onCompleteTutorial={handleCompleteTutorial}
            onSaveEntry={handleSaveEntry}
            onRecordScore={handleRecordScore}
          />
        )}

        {activeTab === 'notebook' && (
          <NotebookView
            entries={notebookEntries}
            completedTutorialIds={completedTutorialIds}
            scores={scores}
            onDeleteEntry={handleDeleteEntry}
            onStartTranslator={() => switchTab('translator')}
          />
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="border-t border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-[#64748B] sm:px-6 lg:px-8">
          <p>PlainAsk · Patient step-by-step help for learning AI in everyday language.</p>
          <p>Your saved notes stay private in this browser.</p>
        </div>
      </footer>
    </div>
  );
}
