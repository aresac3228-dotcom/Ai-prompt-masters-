import { useEffect, useState } from 'react';
import {
  BookOpen,
  Code2,
  FileText,
  HelpCircle,
  Loader2,
  LogOut,
  Menu,
  MessageSquarePlus,
  PanelLeft,
  PauseCircle,
  Shield,
  X,
} from 'lucide-react';
import { AppTab, AuthStatusResponse, NotebookEntry, UsageInfo } from './types';
import {
  addNotebookEntry,
  clearAllUserData,
  loadCompletedTutorials,
  loadNotebook,
  loadScores,
  markTutorialComplete,
  recordScore,
  removeNotebookEntry,
} from './lib/storage';
import { stopSpeaking } from './lib/speech';
import { TranslatorView } from './components/TranslatorView';
import { CodeCheckView } from './components/CodeCheckView';
import { TutorialsView } from './components/TutorialsView';
import { NotebookView } from './components/NotebookView';
import { AuthGate } from './components/AuthGate';
import { AiNoticeModal } from './components/AiNoticeModal';
import { HowToGuideModal } from './components/HowToGuideModal';
import { BrandMark } from './components/BrandMark';
import {
  formatLocal24hWithSeconds,
  formatResetCountdown,
  formatResetLocal24h,
} from './lib/clock';

const NAV_ITEMS: Array<{ id: AppTab; label: string; Icon: typeof MessageSquarePlus }> = [
  { id: 'translator', label: 'Prompt Coach', Icon: MessageSquarePlus },
  { id: 'checker', label: 'Code Check', Icon: Code2 },
  { id: 'tutorials', label: 'Tutorials', Icon: BookOpen },
  { id: 'notebook', label: 'Saved Notes', Icon: FileText },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('translator');
  const [resetSignal, setResetSignal] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Session token is kept strictly in React memory (never localStorage/sessionStorage).
  const [authToken, setAuthToken] = useState<string>('');
  const [authLoading, setAuthLoading] = useState(true);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [userName, setUserName] = useState('');
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [appPaused, setAppPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState<'users' | 'daily_cap' | 'manual' | null>(null);
  const [pauseMessage, setPauseMessage] = useState('');
  const [termsOpen, setTermsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [signedOutNotice, setSignedOutNotice] = useState(false);
  const [nowDate, setNowDate] = useState(() => new Date());

  const [notebookEntries, setNotebookEntries] = useState<NotebookEntry[]>([]);
  const [completedTutorialIds, setCompletedTutorialIds] = useState<string[]>([]);
  const [scores, setScores] = useState<number[]>([]);

  const [handoffMeaning, setHandoffMeaning] = useState('');
  const [handoffAttempt, setHandoffAttempt] = useState('');

  useEffect(() => {
    setNotebookEntries(loadNotebook());
    setCompletedTutorialIds(loadCompletedTutorials());
    setScores(loadScores());
    void checkAuthStatus();
    const timer = window.setInterval(() => setNowDate(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function checkAuthStatus() {
    setAuthLoading(true);
    try {
      const response = await fetch('/api/auth/status');
      if (response.ok) {
        const data = (await response.json()) as AuthStatusResponse;
        setAuthConfigured(data.configured);
        setUsage(data.usage);
        setAppPaused(Boolean(data.paused));
        setPauseReason(data.pauseReason ?? null);
        setPauseMessage(data.pauseMessage || '');
      }
    } catch {
      // Keep sign-in screen accessible if status check fails briefly.
    } finally {
      setAuthLoading(false);
    }
  }

  function handleAuthenticated(token: string, name: string, nextUsage: UsageInfo) {
    setAuthToken(token);
    setUserName(name || 'Learner');
    setAuthConfigured(true);
    setUsage(nextUsage);
    setSignedOutNotice(false);
    setActiveTab('translator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function clearSessionAndData() {
    stopSpeaking();
    clearAllUserData();
    setAuthToken('');
    setUserName('');
    setHandoffMeaning('');
    setHandoffAttempt('');
    setNotebookEntries([]);
    setCompletedTutorialIds([]);
    setScores([]);
    setActiveTab('translator');
    setMobileMenuOpen(false);
    setResetSignal((prev) => prev + 1);
  }

  async function handleSignOut() {
    const tokenToClear = authToken;
    clearSessionAndData();
    setSignedOutNotice(true);
    if (tokenToClear) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenToClear}` },
        });
      } catch {
        // Ignore network errors while clearing local session state.
      }
    }
    void checkAuthStatus();
  }

  function handleAuthExpired() {
    clearSessionAndData();
    void checkAuthStatus();
  }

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

  function handleNewChat() {
    setActiveTab('translator');
    setResetSignal((prev) => prev + 1);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleJumpToCodeCheck(intendedMeaning: string, draftCode: string) {
    setHandoffMeaning(intendedMeaning);
    setHandoffAttempt(draftCode);
    setActiveTab('checker');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function switchTab(tab: AppTab) {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] text-[#5F6368]">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-[#0B57D0]" aria-hidden="true" />
          <span>Opening PlainAsk...</span>
        </div>
      </div>
    );
  }

  if (authToken && appPaused && (pauseReason === 'users' || pauseReason === 'manual')) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9FC] px-4 py-10 text-[#1F1F1F]">
        <div className="animate-fade-up w-full max-w-[440px] space-y-5 rounded-3xl border border-[#E6EAF0] bg-[#FFFFFF] p-8 text-center shadow-[0_8px_30px_rgba(16,24,40,0.04)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F0F4F9] text-[#444746]">
            <PauseCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[#1F1F1F]">
              PlainAsk is paused right now
            </h1>
            <p className="text-sm leading-relaxed text-[#5F6368]">
              {pauseMessage ||
                'PlainAsk automatically stopped itself because usage went beyond its safe free limit.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#0B57D0] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0842A0]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out & clear data
          </button>
        </div>
      </div>
    );
  }

  if (!authToken) {
    return (
      <>
        <AuthGate
          configured={authConfigured}
          usage={usage}
          paused={appPaused}
          pauseReason={pauseReason}
          pauseMessage={pauseMessage}
          signedOut={signedOutNotice}
          onDismissSignedOut={() => setSignedOutNotice(false)}
          onAuthenticated={handleAuthenticated}
          onOpenTerms={() => setTermsOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
        />
        <AiNoticeModal
          open={termsOpen}
          dailyLimit={usage?.limit ?? 60}
          onClose={() => setTermsOpen(false)}
        />
        <HowToGuideModal
          open={guideOpen}
          dailyLimit={usage?.limit ?? 60}
          onClose={() => setGuideOpen(false)}
        />
      </>
    );
  }

  const usageRatio =
    usage && usage.limit > 0 ? Math.min(1, Math.max(0, usage.remaining / usage.limit)) : 1;
  const avatarInitial = (userName || 'L').trim().charAt(0).toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-[#E6EAF0] bg-[#F5F7FA] px-3 py-4 text-[#1F1F1F]">
      <div className="space-y-5">
        {/* Brand row in sidebar */}
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <BrandMark size="sm" />
            <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#1F1F1F]">
              PlainAsk
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Hide sidebar"
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#5F6368] transition-colors hover:bg-[#E6EBF2] hover:text-[#1F1F1F] md:inline-flex"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* New chat button */}
        <button
          type="button"
          onClick={handleNewChat}
          className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-[#DCE1E8] bg-[#FFFFFF] px-3.5 text-sm font-medium text-[#1F1F1F] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors hover:bg-[#EDF1F7]"
        >
          <MessageSquarePlus className="h-4 w-4 shrink-0 text-[#0B57D0]" aria-hidden="true" />
          <span>New chat</span>
        </button>

        {/* Primary views */}
        <nav aria-label="Workspace navigation" className="space-y-0.5">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`flex h-9.5 w-full items-center gap-2.5 rounded-xl px-3.5 text-sm transition-colors ${
                  active
                    ? 'bg-[#DCE8FC] font-medium text-[#041E49]'
                    : 'text-[#444746] hover:bg-[#E8EDF4]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Recent saved notes history */}
        {notebookEntries.length > 0 && (
          <div className="space-y-1.5 pt-2">
            <p className="px-3.5 text-xs font-medium text-[#5F6368]">Recent notes</p>
            <div className="space-y-0.5">
              {notebookEntries.slice(0, 6).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => switchTab('notebook')}
                  className="flex h-8.5 w-full items-center rounded-lg px-3.5 text-left text-xs text-[#444746] transition-colors hover:bg-[#E8EDF4]"
                >
                  <span className="truncate">{entry.originalText || entry.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom utility area */}
      <div className="space-y-2 border-t border-[#E2E6EC] pt-3">
        {usage && (
          <div className="space-y-2 rounded-xl bg-[#FFFFFF] p-3 ring-1 ring-[#E6EAF0]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5F6368]">Daily free tries</span>
              <span
                className={`font-medium tabular-nums ${
                  usage.remaining === 0 ? 'text-[#B3261E]' : 'text-[#1F1F1F]'
                }`}
              >
                {usage.remaining}/{usage.limit}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAEFF5]">
              <div
                className={`h-full origin-left rounded-full transition-transform duration-300 ${
                  usage.remaining === 0 ? 'bg-[#B3261E]' : 'bg-[#0B57D0]'
                }`}
                style={{ transform: `scaleX(${usageRatio})` }}
              />
            </div>
            <p className="font-mono text-[11px] text-[#747775] tabular-nums">
              {formatLocal24hWithSeconds(nowDate)} · resets {formatResetLocal24h(usage.nextResetIso)}
            </p>
            <p className="text-[11px] text-[#747775] tabular-nums">
              {formatResetCountdown(usage.nextResetIso, nowDate)} (24-hour cycle)
            </p>
          </div>
        )}

        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => {
              setGuideOpen(true);
              setMobileMenuOpen(false);
            }}
            className="flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-[#444746] transition-colors hover:bg-[#E8EDF4]"
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>How to use</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTermsOpen(true);
              setMobileMenuOpen(false);
            }}
            className="flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-[#444746] transition-colors hover:bg-[#E8EDF4]"
          >
            <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>AI & Terms</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 border-t border-[#E2E6EC] px-2 pt-2.5">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#DCE8FC] text-xs font-semibold text-[#041E49]"
            aria-hidden="true"
          >
            {avatarInitial}
          </span>
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#1F1F1F]">
            {userName || 'Learner'}
          </span>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title="Sign out & clear data"
            aria-label="Sign out & clear data"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5F6368] transition-colors hover:bg-[#FCE8E6] hover:text-[#B3261E]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FFFFFF] text-[#1F1F1F]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 md:sticky md:top-0 md:block md:h-screen ${
          sidebarOpen ? 'md:w-[260px]' : 'md:w-0 md:overflow-hidden'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="w-[270px] max-w-[82vw] shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
            className="flex flex-1 items-start justify-end bg-[#1F1F1F]/35 p-4"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F]">
              <X className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#FFFFFF]">
        {/* Minimal top header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#F0F2F5] bg-[#FFFFFF]/95 px-4 backdrop-blur-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#444746] hover:bg-[#F0F4F9] md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Show sidebar"
                className="hidden h-9 w-9 items-center justify-center rounded-lg text-[#444746] hover:bg-[#F0F4F9] md:inline-flex"
              >
                <PanelLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={handleNewChat}
              className={`flex items-center gap-2 rounded-lg px-1.5 py-1 text-[15px] font-semibold tracking-[-0.015em] text-[#1F1F1F] hover:bg-[#F0F4F9] whitespace-nowrap shrink-0 ${
                sidebarOpen ? 'md:hidden' : ''
              }`}
            >
              <BrandMark size="sm" />
              <span>PlainAsk</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {usage && (
              <span className="hidden text-xs text-[#5F6368] tabular-nums sm:inline whitespace-nowrap shrink-0">
                {usage.remaining} free left today
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#444746] transition-colors hover:bg-[#FCE8E6] hover:text-[#B3261E] whitespace-nowrap shrink-0 sm:hidden"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </header>

        <main className="flex-1">
          {activeTab === 'translator' && (
            <TranslatorView
              authToken={authToken}
              userName={userName}
              resetSignal={resetSignal}
              onSaveEntry={handleSaveEntry}
              onRecordScore={handleRecordScore}
              onJumpToCodeCheck={handleJumpToCodeCheck}
              onUsageUpdate={setUsage}
              onAuthExpired={handleAuthExpired}
              onOpenTerms={() => setTermsOpen(true)}
            />
          )}

          {activeTab === 'checker' && (
            <div className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
              <CodeCheckView
                authToken={authToken}
                initialMeaning={handoffMeaning}
                initialAttempt={handoffAttempt}
                onSaveEntry={handleSaveEntry}
                onRecordScore={handleRecordScore}
                onUsageUpdate={setUsage}
                onAuthExpired={handleAuthExpired}
              />
            </div>
          )}

          {activeTab === 'tutorials' && (
            <div className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
              <TutorialsView
                authToken={authToken}
                completedIds={completedTutorialIds}
                onCompleteTutorial={handleCompleteTutorial}
                onSaveEntry={handleSaveEntry}
                onRecordScore={handleRecordScore}
                onUsageUpdate={setUsage}
                onAuthExpired={handleAuthExpired}
              />
            </div>
          )}

          {activeTab === 'notebook' && (
            <div className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
              <NotebookView
                entries={notebookEntries}
                completedTutorialIds={completedTutorialIds}
                scores={scores}
                onDeleteEntry={handleDeleteEntry}
                onStartTranslator={() => switchTab('translator')}
              />
            </div>
          )}
        </main>
      </div>

      <AiNoticeModal
        open={termsOpen}
        dailyLimit={usage?.limit ?? 60}
        onClose={() => setTermsOpen(false)}
      />
      <HowToGuideModal
        open={guideOpen}
        dailyLimit={usage?.limit ?? 60}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}
