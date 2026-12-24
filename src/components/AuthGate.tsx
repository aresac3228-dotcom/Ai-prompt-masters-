import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, PauseCircle, X } from 'lucide-react';
import { UsageInfo } from '../types';
import { BrandMark } from './BrandMark';
import {
  formatLocal24hWithSeconds,
  formatResetCountdown,
  formatResetLocal24h,
} from '../lib/clock';

interface AuthGateProps {
  configured: boolean;
  usage: UsageInfo | null;
  paused?: boolean;
  pauseReason?: 'users' | 'daily_cap' | 'manual' | null;
  pauseMessage?: string;
  signedOut?: boolean;
  onDismissSignedOut?: () => void;
  onAuthenticated: (token: string, userName: string, usage: UsageInfo) => void;
  onOpenTerms: () => void;
  onOpenGuide: () => void;
}

export function AuthGate({
  configured,
  usage,
  paused = false,
  pauseReason = null,
  pauseMessage = '',
  signedOut = false,
  onDismissSignedOut,
  onAuthenticated,
  onOpenTerms,
  onOpenGuide,
}: AuthGateProps) {
  const [authMode, setAuthMode] = useState<'register' | 'login'>(configured ? 'login' : 'register');
  const [displayName, setDisplayName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowDate, setNowDate] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNowDate(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!configured) {
      setAuthMode('register');
    }
  }, [configured]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!acceptedTerms) {
      setError('Please tick the box to accept the Terms, Privacy & AI Notice.');
      return;
    }

    if (displayName.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }

    if (authMode === 'register') {
      if (passcode.trim().length < 6) {
        setError('Please choose a password with at least 6 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('The two passwords do not match yet.');
        return;
      }
    } else if (!passcode.trim()) {
      setError('Please enter your password to sign in.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim(),
          passcode: passcode.trim(),
          acceptedTerms,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not continue right now. Please try again.');
      }
      onAuthenticated(data.token, data.userName, data.usage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const thankYouBanner = signedOut ? (
    <div
      role="status"
      className="animate-fade-up flex items-start justify-between gap-3 rounded-2xl border border-[#D3E3FD] bg-[#EDF4FF] px-4 py-3 text-left text-xs leading-relaxed text-[#041E49]"
    >
      <div className="flex items-start gap-2.5">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B57D0]" aria-hidden="true" />
        <p>
          <span className="font-semibold">Thanks for using PlainAsk!</span> Your session and saved
          data on this browser have been cleared.
        </p>
      </div>
      {onDismissSignedOut && (
        <button
          type="button"
          onClick={onDismissSignedOut}
          aria-label="Close message"
          className="rounded-full p-0.5 text-[#444746] transition-colors hover:bg-[#D3E3FD] hover:text-[#041E49]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  ) : null;

  if (paused && (pauseReason === 'users' || pauseReason === 'manual')) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9FC] px-4 py-10 text-[#1F1F1F]">
        <div className="w-full max-w-[440px] space-y-5">
          {thankYouBanner}
          <div className="animate-fade-up space-y-5 rounded-3xl border border-[#E6EAF0] bg-[#FFFFFF] p-8 text-center shadow-[0_8px_30px_rgba(16,24,40,0.04)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F0F4F9] text-[#444746]">
              <PauseCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-[#1F1F1F]">
                PlainAsk is paused right now
              </h1>
              <p className="text-sm leading-relaxed text-[#5F6368]">
                {pauseMessage ||
                  'PlainAsk automatically stopped itself because usage went beyond its safe free limit. No charges apply — please check back later.'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5F7FA] px-4 py-3 text-xs leading-relaxed text-[#444746]">
              This automatic pause protects both you and the creator so the app stays completely
              free and never exceeds its limits.
            </div>
            <div className="flex items-center justify-center gap-4 pt-1 text-xs text-[#5F6368]">
              <button
                type="button"
                onClick={onOpenGuide}
                className="font-medium text-[#0B57D0] hover:underline whitespace-nowrap shrink-0"
              >
                How to use
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenTerms}
                className="font-medium text-[#0B57D0] hover:underline whitespace-nowrap shrink-0"
              >
                Legal & AI Notice
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9FC] px-4 py-10 text-[#1F1F1F]">
      <div className="w-full max-w-[440px] space-y-5">
        {thankYouBanner}

        <div className="animate-fade-up space-y-6 rounded-3xl border border-[#E6EAF0] bg-[#FFFFFF] p-7 shadow-[0_8px_30px_rgba(16,24,40,0.04)] sm:p-8">
          <div className="space-y-2.5 text-center">
            <div className="flex justify-center">
              <BrandMark size="lg" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#1F1F1F]">
                {authMode === 'register' ? 'Welcome to PlainAsk' : 'Sign in to PlainAsk'}
              </h1>
              <p className="text-sm text-[#5F6368]">
                No email · no cost ·{' '}
                <strong className="font-medium tabular-nums text-[#1F1F1F]">
                  {usage ? `${usage.remaining}/${usage.limit} left today` : '60 free tries/day'}
                </strong>
              </p>
              <p className="font-mono text-[11px] text-[#747775] tabular-nums">
                {formatLocal24hWithSeconds(nowDate)} · resets{' '}
                {formatResetLocal24h(usage?.nextResetIso)} ({formatResetCountdown(usage?.nextResetIso, nowDate)})
              </p>
              {usage && usage.used > 0 && (
                <p className="pt-0.5 text-[11px] text-[#5F6368]">
                  Only your remaining balance is available until{' '}
                  {formatResetLocal24h(usage.nextResetIso)} — new accounts on this device do not
                  reset to {usage.limit}.
                </p>
              )}
            </div>
          </div>

          {paused && pauseReason === 'daily_cap' && (
            <div
              role="status"
              className="rounded-2xl border border-[#F3DFB1] bg-[#FEF7E0] px-4 py-3 text-xs leading-relaxed text-[#7A4F01]"
            >
              {pauseMessage ||
                'Free AI tries are paused for the rest of today to stay within the daily limit. They reset automatically tomorrow.'}
            </div>
          )}

          {/* Clean segmented control between Create account & Sign in */}
          <div className="grid grid-cols-2 rounded-xl bg-[#F0F4F9] p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              onClick={() => {
                setAuthMode('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                authMode === 'register'
                  ? 'bg-white text-[#1F1F1F] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[#5F6368] hover:text-[#1F1F1F]'
              }`}
            >
              Create account
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              onClick={() => {
                setAuthMode('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                authMode === 'login'
                  ? 'bg-white text-[#1F1F1F] shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                  : 'text-[#5F6368] hover:text-[#1F1F1F]'
              }`}
            >
              Sign in
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#3C4043]">
                Your name <span className="font-normal text-[#747775]">· no email needed</span>
              </label>
              <input
                id="auth-name"
                type="text"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Sam"
                autoComplete="username"
                className="h-11 w-full rounded-xl border border-[#DADCE0] bg-[#FFFFFF] px-3.5 text-sm text-[#1F1F1F] placeholder:text-[#9AA0A6] transition-colors focus:border-[#0B57D0] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-passcode" className="block text-xs font-medium text-[#3C4043]">
                {authMode === 'register' ? 'Create password (6+ characters)' : 'Your password'}
              </label>
              <div className="relative">
                <input
                  id="auth-passcode"
                  type={showPassword ? 'text' : 'password'}
                  maxLength={128}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder={authMode === 'register' ? 'Choose a unique password' : 'Enter password'}
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  className="h-11 w-full rounded-xl border border-[#DADCE0] bg-[#FFFFFF] pl-3.5 pr-10 text-sm text-[#1F1F1F] placeholder:text-[#9AA0A6] transition-colors focus:border-[#0B57D0] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#5F6368] transition-colors hover:bg-[#F0F4F9] hover:text-[#1F1F1F]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {authMode === 'register' && (
                <p className="text-[11px] text-[#747775]">
                  Same name as someone else? Just pick a different password.
                </p>
              )}
            </div>

            {authMode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-confirm" className="block text-xs font-medium text-[#3C4043]">
                  Confirm password
                </label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  maxLength={128}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  className="h-11 w-full rounded-xl border border-[#DADCE0] bg-[#FFFFFF] px-3.5 text-sm text-[#1F1F1F] placeholder:text-[#9AA0A6] transition-colors focus:border-[#0B57D0] focus:outline-none"
                />
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#F5F7FA] p-3.5 text-xs leading-relaxed text-[#444746] transition-colors hover:bg-[#EDF1F7]">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0B57D0]"
              />
              <span>
                I agree to the{' '}
                <button
                  type="button"
                  onClick={onOpenTerms}
                  className="font-medium text-[#0B57D0] underline hover:no-underline"
                >
                  Terms, Privacy & AI Notice
                </button>
                . PlainAsk is free and uses AI (can make mistakes); no email is collected, signing
                out clears my data, and neither the creator nor the AI provider is responsible for
                glitches or problems.
              </span>
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FCE8E6] px-4 py-3 text-xs font-medium text-[#B3261E]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0B57D0] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0842A0] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {authMode === 'register' ? 'Creating account...' : 'Signing in...'}
                </>
              ) : authMode === 'register' ? (
                'Create free account & enter'
              ) : (
                'Sign in'
              )}
            </button>
          </form>
        </div>

        <div className="space-y-2 text-center text-xs text-[#5F6368]">
          <p className="text-[11px] text-[#747775]">
            PlainAsk is actively developing and will keep improving.
          </p>
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={onOpenGuide}
              className="font-medium text-[#0B57D0] hover:underline whitespace-nowrap shrink-0"
            >
              How to use
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenTerms}
              className="font-medium text-[#0B57D0] hover:underline whitespace-nowrap shrink-0"
            >
              Legal & AI Notice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
