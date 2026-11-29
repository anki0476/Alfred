// Keyless voice: the browser's own speech recognition and synthesis (Chrome, Edge, Safari).
// Used when the server has no Sarvam key. Recognition audio is processed by the browser vendor.
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((event: any) => void) | null; onerror: ((event: any) => void) | null; onend: (() => void) | null;
};

function recognitionClass(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as (new () => Recognition) | null;
}
export const browserRecognitionSupported = () => Boolean(recognitionClass());
export const browserSynthesisSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function startBrowserRecognition(options: {
  lang: string;
  onUtterance: (text: string) => void;
  onInterim?: (text: string) => void;
  onSpeech?: () => void;
  onError?: (message: string) => void;
  ignore?: () => boolean;
}): () => Promise<void> {
  const Class = recognitionClass();
  if (!Class) throw new Error("Speech recognition is not available in this browser.");
  let stopped = false;
  let ended: (() => void) | null = null;
  let recognition: Recognition;
  const begin = () => {
    recognition = new Class();
    recognition.lang = options.lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      if (options.ignore?.()) return;
      options.onSpeech?.();
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = String(result[0]?.transcript || "").trim();
        if (result.isFinal) { if (text) options.onUtterance(text); } else interim += text + " ";
      }
      options.onInterim?.(interim.trim());
    };
    recognition.onerror = (event) => {
      const code = String(event?.error || "");
      if (code === "no-speech" || code === "aborted") return;
      stopped = code === "not-allowed" || code === "service-not-allowed" || stopped;
      options.onError?.(code === "not-allowed" || code === "service-not-allowed"
        ? "Microphone permission was denied. Allow it in the browser, or type instead."
        : code === "network" ? "Browser speech recognition lost its connection. Retry, or type instead." : "Speech recognition stopped. Tap the microphone to continue.");
    };
    // Browsers end recognition after silence; keep listening until we are told to stop.
    recognition.onend = () => { options.onInterim?.(""); if (stopped) ended?.(); else try { begin(); } catch { ended?.(); } };
    recognition.start();
  };
  begin();
  return () => new Promise<void>((resolve) => {
    stopped = true;
    ended = resolve;
    try { recognition.stop(); } catch { resolve(); }
    setTimeout(resolve, 1500);
  });
}

let current: SpeechSynthesisUtterance | null = null;
/** Speak with the browser's voice; resolves when finished or cancelled. */
export function speakWithBrowser(text: string, lang: string): Promise<void> {
  return new Promise((resolve) => {
    if (!browserSynthesisSupported()) return resolve();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    const voices = window.speechSynthesis.getVoices();
    utterance.voice = voices.find((v) => v.lang === lang) || voices.find((v) => v.lang.startsWith(lang.slice(0, 2))) || null;
    utterance.rate = 1;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    current = utterance;
    window.speechSynthesis.speak(utterance);
  });
}
export function stopBrowserSpeech() {
  if (browserSynthesisSupported() && current) window.speechSynthesis.cancel();
  current = null;
}
