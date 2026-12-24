type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceInputSupported(): boolean {
  return getSpeechRecognition() !== null;
}

export function startVoiceInput(
  onTranscript: (text: string) => void,
  onError: (msg: string) => void,
  onEnd: () => void,
): (() => void) | null {
  const Ctor = getSpeechRecognition();
  if (!Ctor) {
    onError('Voice typing is not supported in this browser. You can simply type instead.');
    onEnd();
    return null;
  }

  try {
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const first = event.results?.[0]?.[0]?.transcript;
      if (first) onTranscript(first);
    };

    recognition.onerror = () => {
      onError('We could not hear clearly. Please try again or type your words.');
    };

    recognition.onend = onEnd;
    recognition.start();

    return () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if already ended.
      }
    };
  } catch {
    onError('Voice typing could not start. Please type your words instead.');
    onEnd();
    return null;
  }
}

export function isReadAloudSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakText(text: string, onEnd?: () => void): void {
  if (!isReadAloudSupported()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.94;
    utterance.pitch = 1;
    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

export function stopSpeaking(): void {
  if (!isReadAloudSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore errors.
  }
}
