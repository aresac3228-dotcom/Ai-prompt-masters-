export type AppTab = 'translator' | 'checker' | 'tutorials' | 'notebook';

export type MeaningStatus = 'needs_work' | 'acceptable' | 'strong';

export interface UsageInfo {
  used: number;
  remaining: number;
  limit: number;
  resetDay: string;
  serverTime24h?: string;
  resetsAtUtc?: string;
  nextResetIso?: string;
}

export interface AuthStatusResponse {
  configured: boolean;
  usingEnvPasscode: boolean;
  authenticated: boolean;
  userName: string;
  usage: UsageInfo;
  paused?: boolean;
  pauseReason?: 'users' | 'daily_cap' | 'manual' | null;
  pauseMessage?: string;
}

export interface PossibleMeaning {
  id: string;
  title: string;
  description: string;
}

export interface ClarifyResponse {
  understoodSummary: string;
  category: string;
  looksLikeCode: boolean;
  possibleMeanings: PossibleMeaning[];
  clarifyingQuestion: string;
  clarifyingOptions: string[];
}

export interface PromptPart {
  label: string;
  fromYourWords: string;
  improvedPart: string;
  whyItHelps: string;
}

export interface CraftPromptResponse {
  craftedPrompt: string;
  simpleExplanation: string;
  parts: PromptPart[];
  oneTipToRemember: string;
  hasPracticeFeedback: boolean;
  practiceScore: number;
  practiceStatus: MeaningStatus;
  practiceVerdict: string;
  practiceSummary: string;
}

export interface KeyDifference {
  area: string;
  whatYouHad: string;
  betterWay: string;
  reason: string;
}

export interface CheckAttemptResponse {
  meaningScore: number;
  status: MeaningStatus;
  acceptsAsWorking: boolean;
  verdictTitle: string;
  patientMessage: string;
  correctedVersion: string;
  keyDifferences: KeyDifference[];
  encouragementTip: string;
  previewNote: string;
}

export interface NotebookEntry {
  id: string;
  createdAt: string;
  kind: 'prompt' | 'code_check' | 'tutorial';
  title: string;
  originalText: string;
  polishedText: string;
  tip: string;
  score?: number;
}

export interface TutorialLesson {
  id: string;
  number: string;
  title: string;
  duration: string;
  focus: string;
  summary: string;
  badExample: string;
  goodExample: string;
  whyItWorks: string;
  practiceMode: 'prompt' | 'code';
  practicePromptLabel: string;
  intendedMeaning: string;
  starterDraft: string;
  hint: string;
}
