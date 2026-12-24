import { NotebookEntry } from '../types';

const NOTEBOOK_KEY = 'plainask_notebook_v1';
const COMPLETED_KEY = 'plainask_completed_tutorials_v1';
const SCORES_KEY = 'plainask_scores_v1';

export function loadNotebook(): NotebookEntry[] {
  try {
    const raw = localStorage.getItem(NOTEBOOK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNotebook(entries: NotebookEntry[]): void {
  try {
    localStorage.setItem(NOTEBOOK_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // Ignore storage quota issues gracefully.
  }
}

export function addNotebookEntry(entry: Omit<NotebookEntry, 'id' | 'createdAt'>): NotebookEntry[] {
  const next: NotebookEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [next, ...loadNotebook()];
  saveNotebook(updated);
  return updated;
}

export function removeNotebookEntry(id: string): NotebookEntry[] {
  const updated = loadNotebook().filter((item) => item.id !== id);
  saveNotebook(updated);
  return updated;
}

export function loadCompletedTutorials(): string[] {
  try {
    const raw = localStorage.getItem(COMPLETED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function markTutorialComplete(lessonId: string): string[] {
  const current = loadCompletedTutorials();
  if (current.includes(lessonId)) return current;
  const updated = [...current, lessonId];
  try {
    localStorage.setItem(COMPLETED_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues gracefully.
  }
  return updated;
}

export function loadScores(): number[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function recordScore(score: number): number[] {
  const updated = [score, ...loadScores()].slice(0, 50);
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues gracefully.
  }
  return updated;
}

export function clearAllUserData(): void {
  try {
    localStorage.removeItem(NOTEBOOK_KEY);
    localStorage.removeItem(COMPLETED_KEY);
    localStorage.removeItem(SCORES_KEY);
    // Remove any other PlainAsk keys if present.
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('plainask_')) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors gracefully.
  }
  try {
    const sessionRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('plainask_')) sessionRemove.push(k);
    }
    sessionRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // Ignore storage access errors gracefully.
  }
}

