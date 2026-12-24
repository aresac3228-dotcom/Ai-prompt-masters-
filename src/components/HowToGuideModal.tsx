import { X } from 'lucide-react';

interface HowToGuideModalProps {
  open: boolean;
  dailyLimit: number;
  onClose: () => void;
}

const STEPS = [
  {
    number: '01',
    title: 'Sign in without an email',
    body: 'Enter an optional first name (no email needed), type the shared access passcode, tick the AI notice box, and click Enter PlainAsk.',
  },
  {
    number: '02',
    title: 'Say it in your own everyday words',
    body: 'In the Translator tab, type whatever you need help with — or click Speak instead to talk. Messy spelling and short notes are completely fine.',
  },
  {
    number: '03',
    title: 'Confirm “Did you mean…?”',
    body: 'Choose the closest interpretation and tap any optional helper choice. If you want extra practice, click Try it myself to write your own prompt first.',
  },
  {
    number: '04',
    title: 'Copy and learn your clear prompt',
    body: 'Click Copy prompt to use it anywhere, Read aloud to listen, or See what AI replies to test it. Read the short breakdown below to learn why each change helps.',
  },
  {
    number: '05',
    title: 'Check simple code or wording by meaning',
    body: 'Open Code Check, write what you meant to do in plain English, and paste your attempt. Scores of 60%–79% are accepted as workable while still showing a clearer corrected version.',
  },
  {
    number: '06',
    title: 'Practice with tutorials, save notes, and sign out safely',
    body: 'Try the 5 short lessons in Tutorials and review saved tips in Notebook. When you are done, click Sign out — your session stops and all saved notes, scores, and progress are cleared from this browser.',
  },
];

export function HowToGuideModal({ open, dailyLimit, onClose }: HowToGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-[#FFFFFF] p-6 shadow-xl ring-1 ring-[#E0E2E7] sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E8EAED] pb-4">
          <div>
            <p className="text-xs font-medium text-[#0B57D0]">Step-by-step beginner guide</p>
            <h2 id="guide-title" className="mt-1 text-xl font-semibold text-[#1F1F1F]">
              How to use PlainAsk
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#444746] hover:bg-[#F0F4F9]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-4 divide-y divide-[#F0F4F9]">
          {STEPS.map((step) => (
            <li key={step.number} className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-12 sm:gap-4">
              <span className="font-mono text-xs font-medium text-[#0B57D0] tabular-nums sm:col-span-2 sm:pt-0.5">
                Step {step.number}
              </span>
              <div className="sm:col-span-10">
                <h3 className="text-sm font-semibold text-[#1F1F1F]">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#5F6368]">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-4 rounded-2xl bg-[#E8F0FE]/60 p-4 text-xs leading-relaxed text-[#0842A0]">
          <strong>Good to know:</strong> PlainAsk is free with up to{' '}
          <span className="tabular-nums">{dailyLimit}</span> AI tries per visitor each day, and it
          is still developing so it will keep improving over time. Always double-check important
          messages or code — AI can make mistakes.
        </div>

        <div className="mt-6 flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full bg-[#0B57D0] px-6 text-sm font-medium text-white hover:bg-[#0842A0] whitespace-nowrap shrink-0"
          >
            Close guide
          </button>
        </div>
      </div>
    </div>
  );
}
