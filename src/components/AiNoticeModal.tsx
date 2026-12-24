import { useState } from 'react';
import { X } from 'lucide-react';

interface AiNoticeModalProps {
  open: boolean;
  dailyLimit: number;
  onClose: () => void;
}

type LegalTab = 'terms' | 'privacy' | 'ai' | 'rules';

export function AiNoticeModal({ open, dailyLimit, onClose }: AiNoticeModalProps) {
  const [tab, setTab] = useState<LegalTab>('terms');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1F]/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-notice-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-3xl bg-[#FFFFFF] p-6 shadow-xl ring-1 ring-[#E0E2E7] sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E8EAED] pb-4">
          <div>
            <p className="text-xs font-medium text-[#0B57D0]">Updated December 24, 2026 · v1.0</p>
            <h2 id="ai-notice-title" className="mt-1 text-xl font-semibold text-[#1F1F1F]">
              Legal, Privacy & AI Notice
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal notice"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#444746] hover:bg-[#F0F4F9]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Clean segmented tabs */}
        <div className="mt-4 inline-flex flex-wrap rounded-full bg-[#F0F4F9] p-1" role="tablist">
          {[
            { id: 'terms' as const, label: 'Terms' },
            { id: 'privacy' as const, label: 'Privacy' },
            { id: 'ai' as const, label: 'AI Notice' },
            { id: 'rules' as const, label: 'Acceptable Use' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id ? 'bg-white text-[#1F1F1F] shadow-xs' : 'text-[#5F6368] hover:text-[#1F1F1F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-5 flex-1 space-y-4 overflow-y-auto pr-1 text-sm leading-relaxed text-[#444746]">
          {tab === 'terms' && (
            <>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">1. Acceptance of Terms</h3>
                <p className="mt-1 text-[#5F6368]">
                  By ticking the agreement box and entering PlainAsk, you agree to these Terms and
                  Conditions, the Privacy Notice, the AI Notice, and the Acceptable Use rules. Your
                  agreement version and timestamp are recorded with your active session.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">2. Free Educational Service & Development Status</h3>
                <p className="mt-1 text-[#5F6368]">
                  PlainAsk is provided free of charge strictly for learning and practice, with no
                  purchases or paid subscriptions. The app is under active development and may
                  change, pause, or improve over time.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">3. Free-Tier Usage Limits & 24-Hour Clock</h3>
                <p className="mt-1 text-[#5F6368]">
                  PlainAsk uses a standard <strong className="font-medium text-[#1F1F1F]">24-hour UTC clock (00:00–23:59)</strong>.
                  Each user/device receives up to{' '}
                  <strong className="tabular-nums">{dailyLimit}</strong> free AI tries per UTC day
                  (with a daily safety cap across the whole app to keep it completely free). Signing
                  out or creating another account on the same device before 00:00 UTC keeps only the
                  tries remaining for that day — no fresh full balance is given until 00:00 UTC. Two
                  separate users may use the same name as long as their passwords are different.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">4. AI Outputs & User Responsibility</h3>
                <p className="mt-1 text-[#5F6368]">
                  Outputs are generated automatically by AI and are not professional, legal,
                  medical, financial, or security advice. You are responsible for reviewing,
                  verifying, and testing any wording or code before sending, relying on, or running it.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">5. Privacy & Data Deletion</h3>
                <p className="mt-1 text-[#5F6368]">
                  PlainAsk does not collect email addresses, phone numbers, or payment details.
                  Signing out immediately invalidates your session and deletes your name, saved
                  notes, scores, and tutorial progress from your browser. Only an anonymous daily try
                  counter (with no personal info) stays in server memory until 00:00 UTC to prevent
                  duplicate-account limit resets.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">6. Disclaimer of Warranties (“As Is”)</h3>
                <p className="mt-1 text-[#5F6368]">
                  PlainAsk is provided “as is” and “as available,” without express or implied
                  warranties of accuracy, reliability, uninterrupted access, or fitness for a
                  particular purpose.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">7. Limitation of Liability</h3>
                <p className="mt-1 text-[#5F6368]">
                  To the maximum extent permitted by applicable law, neither the app creator nor
                  the AI or hosting provider shall be liable for any glitches, errors, bugs,
                  downtime, lost data, or direct or indirect problems resulting from your use of
                  PlainAsk or its outputs.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">8. Updates to These Terms</h3>
                <p className="mt-1 text-[#5F6368]">
                  These terms may be updated as the app develops. Continued use after an update
                  requires accepting the latest version on sign-in.
                </p>
              </div>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">No email or account database</h3>
                <p className="mt-1 text-[#5F6368]">
                  PlainAsk does not ask for, collect, or store your email address, phone number,
                  or payment details. You only choose an optional first name and enter the shared
                  access passcode.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">How your inputs are processed</h3>
                <p className="mt-1 text-[#5F6368]">
                  When you click send or check an attempt, your text is sent securely through our
                  server to the Gemini AI service to generate a response, with server-side storage
                  turned off (`store: false`). Your IP address is used temporarily in server memory
                  solely to enforce the daily free limit and prevent abuse.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">Complete wipe on sign-out</h3>
                <p className="mt-1 text-[#5F6368]">
                  Your sign-in token stays strictly in memory (never in cookies or browser storage)
                  and is invalidated immediately when you sign out. Clicking{' '}
                  <strong>Sign out & clear data</strong> also immediately deletes your name, saved
                  notes, scores, and tutorial progress from your browser.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">Do not enter private data</h3>
                <p className="mt-1 text-[#5F6368]">
                  Please never enter passwords, bank or card details, government ID numbers, or
                  sensitive personal or medical records into the prompt boxes.
                </p>
              </div>
            </>
          )}

          {tab === 'ai' && (
            <>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">Automated AI disclosure</h3>
                <p className="mt-1 text-[#5F6368]">
                  PlainAsk uses automated generative AI to interpret casual phrasing, suggest
                  prompts, explain concepts, and score practice attempts. Outputs are generated by
                  software, not by a human tutor.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">AI can make mistakes</h3>
                <p className="mt-1 text-[#5F6368]">
                  AI can misunderstand intent, invent details, return imperfect code, or experience
                  glitches. Always review and test any wording or code before sending it to others
                  or running it on your computer.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">Always improving</h3>
                <p className="mt-1 text-[#5F6368]">
                  PlainAsk is under active development. Features, wording, and limits may be
                  adjusted over time to make learning easier and safer.
                </p>
              </div>
            </>
          )}

          {tab === 'rules' && (
            <>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">Respectful, lawful use</h3>
                <p className="mt-1 text-[#5F6368]">
                  Do not use PlainAsk to break the law, generate harmful or abusive content,
                  bypass the daily free limits, attempt unauthorized access, or submit other
                  people’s private information without permission.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">Age suitability</h3>
                <p className="mt-1 text-[#5F6368]">
                  If used by younger learners or students, a parent, teacher, or guardian should
                  supervise and double-check AI replies.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F1F1F]">Note on formal legal compliance</h3>
                <p className="mt-1 text-[#5F6368]">
                  These policies clearly explain how the app operates and limit expectations, but
                  they are general templates and not legal advice. Laws vary by country.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end border-t border-[#E8EAED] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full bg-[#0B57D0] px-6 text-sm font-medium text-white hover:bg-[#0842A0] whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
