"use client";
// Study Studio: bring material → say the topic → explain aloud → Alfred checks against the source,
// challenges, guides step by step or brushes you up. Hands-free, with a hint offer after 5 s of silence.
import { lazy, memo, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { BookOpen, Check, FileText, Plus, X, Mic, MicOff, Pause, Play, RotateCcw, Send, Sparkles, Upload, Volume2, VolumeX, Lightbulb, NotebookPen } from "lucide-react";
import { WorkspaceHeader } from "../WorkspaceHeader";
import { AlfredMark } from "../AlfredMark";
import { pomodoroCommand } from "../PomodoroTimer";
import { usePremium } from "../Appearance";
import type { MascotMood } from "../landing/RetroComputer";
import { AlfredLoading } from "../AlfredLoading";
import { VoiceOrb } from "../VoiceOrb";
import { recordVoice } from "../../lib/voice";
import { voiceSound } from "../../lib/voice-sounds";
import { parseVoiceCommand } from "../../lib/voice-commands";
import { splitForSpeech, asksAlready } from "../../lib/speech-chunks";
import { browserRecognitionSupported, startBrowserRecognition, speakWithBrowser, stopBrowserSpeech } from "../../lib/browser-speech";
import { phrases, languageNames } from "../../lib/voice-language";
import { SAMPLES, MAX_FILE_BYTES, findMaterial, loadSample, materialPages, prepareUploads, storedMaterials, type Material } from "../../lib/materials-store";
import { selectExcerpts, type SourceDoc } from "../../lib/retrieve";
import { SESSION_KEY, readSession, type SavedSession } from "../../lib/studio-session";
import { isOpen, nextToRevisit, type NotebookEntry } from "../../lib/notebook";
import type { Exchange, Language, Passage, Stage, TurnResult, Verdict } from "../../lib/tutor";
import { levels, type Level } from "../../lib/levels";
import { audioUrl, keepSpeech, storedSpeech } from "../../lib/tts-cache";
import { notifyNotebookChanged } from "../../lib/study-todo";
import { saveVoiceNote } from "../../lib/voice-notes";
import "./studio.css";

type Phase = "source" | "topic" | "explain" | "done";
type Message = Exchange & { verdict?: Verdict; evidence?: Passage[]; kind?: "hint" | "info" };
const verdictLabel: Record<Verdict, string> = { correct: "Matches your source", partial: "Partly there", incorrect: "Let's look closer", unclear: "Needs clarification" };
const HINT_AFTER_MS = 5000;
// The 3D mascot (three.js) loads after the studio is interactive.
const RetroComputer = lazy(() => import("../landing/RetroComputer").then((m) => ({ default: m.RetroComputer })));

// The conversation re-renders only when messages or speaking state change, not on every mic-level tick.
const Conversation = memo(function Conversation({ messages, speaking, onSay, onStop, endRef }: { messages: Message[]; speaking: boolean; onSay: (text: string) => void; onStop: () => void; endRef: React.RefObject<HTMLDivElement | null> }) {
  return <section className="studio-conversation" aria-live="polite">
    {messages.map((m, i) => m.role === "student"
      ? <p key={i} className="student-quote studio-student">“{m.text}”</p>
      : <article key={i} className={`alfred-response studio-alfred ${m.kind ? "is-" + m.kind : ""}`}>
        <div className="response-avatar" aria-hidden="true"><AlfredMark size={28}/></div>
        <div>
          <div className="response-heading"><strong>Alfred</strong>{m.verdict && <span className={`studio-verdict v-${m.verdict}`}>{verdictLabel[m.verdict]}</span>}{m.kind === "hint" && <span className="studio-verdict v-hint"><Lightbulb size={13} /> Hint</span>}</div>
          <p>{m.text}</p>
          {m.evidence && m.evidence.length > 0 && <details className="studio-evidence"><summary>From your source</summary>{m.evidence.map((e, j) => <blockquote key={j}><p>{e.quote}</p><cite>{e.location}</cite></blockquote>)}</details>}
          <div className="response-controls"><button className="text-button" onClick={() => speaking ? onStop() : onSay(m.text)}>{speaking ? <VolumeX size={15} /> : <Volume2 size={15} />}{speaking ? "Stop" : "Read aloud"}</button></div>
        </div>
      </article>)}
    <div ref={endRef} />
  </section>;
});

const readingLabel = (name: string, done: number, total: number, stage: "text" | "scan") =>
  stage === "scan" ? `Reading your notes in ${name} · page ${done} of ${total} (first time only)` : `Reading ${name} · page ${done} of ${total}`;

/** Short lines Alfred says often: synthesised once per browser and kept. */
function fillerLines(language: Language) {
  const t = phrases[language];
  return [...t.thinking.turn, ...t.thinking.scope, ...t.thinking.hint, ...t.thinking.revisit, t.hintOffer, t.takeYourTime, t.startExplaining, t.topicDone, t.tooShort, t.brushUpIntro(2), t.brushUpIntro(3), t.noMistakes, t.askTopic].flatMap((x) => splitForSpeech(x));
}

async function postJSON<T>(body: unknown): Promise<T> {
  const r = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const v = await r.json() as T & { error?: string };
  if (!r.ok) throw new Error(v.error || "Alfred could not complete this. Please retry.");
  return v;
}
const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

export default function Studio() {
  // Setup
  const [configured, setConfigured] = useState<{ openai: boolean; sarvam: boolean } | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [material, setMaterial] = useState<Material | null>(null);
  const [extras, setExtras] = useState<Material[]>([]);   // more files searched together with the first
  const [adding, setAdding] = useState(false);
  const [readingInfo, setReadingInfo] = useState("");
  const [language, setLanguage] = useState<Language>("en-IN");
  const [level, setLevel] = useState<Level>("school");
  // Session
  const [phase, setPhase] = useState<Phase>("source");
  const [topic, setTopic] = useState("");
  const [topicInput, setTopicInput] = useState("");
  const [passages, setPassages] = useState<Passage[]>([]);
  const [stage, setStage] = useState<Stage>("explain");
  const [question, setQuestion] = useState("");
  const [brushQueue, setBrushQueue] = useState<string[]>([]);
  const [revisitId, setRevisitId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [interim, setInterim] = useState("");
  const [assisted, setAssisted] = useState(false);
  const [saved, setSaved] = useState(0);
  // Status
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(true);
  const [hintOffer, setHintOffer] = useState(false);
  const [audioStuck, setAudioStuck] = useState(false); // a recorded piece is waiting to upload (kept, retryable)
  const p = phrases[language];
  const premium = usePremium();
  const [moodFlash, setMoodFlash] = useState<{ mood: MascotMood; until: number } | null>(null);
  const flash = (mood: MascotMood, ms = 5000) => { setMoodFlash({ mood, until: Date.now() + ms }); setTimeout(() => setMoodFlash((m) => (m && m.until <= Date.now() ? null : m)), ms + 50); };
  const chime = (kind: "correct" | "hint" | "celebrate") => { if (premium) voiceSound(kind); };

  const engine = configured?.sarvam ? "sarvam" : typeof window !== "undefined" && browserRecognitionSupported() ? "browser" : null;
  const stopListeningRef = useRef<null | (() => Promise<void>)>(null);
  const speakingRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechGeneration = useRef(0);
  const lastSpeech = useRef(Date.now());
  const pauseOffered = useRef(false);
  const offerPending = useRef(false);
  const queue = useRef<Blob[]>([]);
  const draining = useRef(false);
  const draftRef = useRef("");
  draftRef.current = draft;
  const lastAlfred = useRef("");
  const handler = useRef<(text: string) => void>(() => {});
  const inFlight = useRef(false);        // one scope/turn request at a time
  const restored = useRef(false);        // saving starts only after the saved session was restored
  const audioStuckRef = useRef(false);
  const turnClips = useRef<Blob[]>([]);        // the recorded pieces whose words are in the current explanation
  const heardClip = useRef<Blob | null>(null);  // the piece being handled right now
  const keepClip = () => { if (heardClip.current) turnClips.current.push(heardClip.current); };
  const revisitHelped = useRef(false);   // a guided revisit doesn't clear the mistake
  const levelShown = useRef(0);
  const audioCache = useRef(new Map<string, string>()); // short phrases → Sarvam audio, so fillers play instantly
  const fillerTurn = useRef(0);
  const sayRef = useRef<(text: string) => Promise<void>>(async () => {});
  const stopRef = useRef<() => void>(() => {});
  // The mic level updates many times a second: it goes straight to a CSS variable and the mascot, not through React state.
  const shellRef = useRef<HTMLDivElement>(null);
  const showLevel = (v: number) => { if (Math.abs(v - levelShown.current) >= 0.04 || (v === 0 && levelShown.current !== 0)) { levelShown.current = v; shellRef.current?.style.setProperty("--voice-level", v.toFixed(2)); } };
  const onSayMessage = useRef((text: string) => void sayRef.current(text)).current;   // stable, so the memoised conversation doesn't re-render
  const onStopSpeech = useRef(() => stopRef.current()).current;
  const pendingSave = useRef<(() => void) | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const conversationEnd = useRef<HTMLDivElement>(null);

  // ---------- startup ----------
  useEffect(() => {
    try { const l = localStorage.getItem("alfred-language"); if (l === "hi-IN" || l === "en-IN") setLanguage(l); const lv = localStorage.getItem("alfred-level"); if (lv && lv in levels) setLevel(lv as Level); } catch {}
    fetch("/api/tutor").then((r) => r.json() as Promise<{ configured: { openai: boolean; sarvam: boolean } }>).then((v) => setConfigured(v.configured)).catch(() => setConfigured({ openai: false, sarvam: false }));
    storedMaterials().then(setMaterials).catch(() => setError("Your saved materials could not open. Check that browser storage is enabled."));
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("material");
    if (wanted) void findMaterial(wanted).then((m) => { if (m) chooseMaterial(m); });
    if (params.get("revisit")) setTimeout(() => void revisit(params.get("revisit") || undefined), 300);
    if (!wanted && !params.get("revisit")) {
      let saved: SavedSession | null = null;
      try { saved = readSession(localStorage.getItem(SESSION_KEY)); } catch {}
      if (saved) void (async () => {
        const found = (await Promise.all(saved!.materialIds.map((id) => findMaterial(id).catch(() => null)))).filter((m): m is Material => Boolean(m));
        const [primary, ...rest] = found;
        if (!primary) { restored.current = true; return; } // the file is gone from this browser: start fresh
        setMaterial(primary); setExtras(rest); found.forEach(prepareMaterial);
        setLevel(saved!.level); setTopic(saved!.topic); setTopicInput(saved!.topicInput); setPassages(saved!.passages);
        setStage(saved!.stage); setQuestion(saved!.question); setBrushQueue(saved!.brushQueue); setRevisitId(saved!.revisitId);
        setMessages(saved!.messages); setDraft(saved!.draft); draftRef.current = saved!.draft;
        setAssisted(Boolean(saved!.assisted)); revisitHelped.current = Boolean(saved!.revisitHelped);
        setPhase(saved!.phase);
        restored.current = true;
      })();
      else restored.current = true;
    } else restored.current = true;
    return () => { void stopListeningRef.current?.(); stopSpeech(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { try { localStorage.setItem("alfred-language", language); localStorage.setItem("alfred-level", level); } catch {} }, [language, level]);
  useEffect(() => { conversationEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages.length]);
  // Saved a moment after changes settle (not on every keystroke), and immediately when the page is hidden or closed.
  useEffect(() => {
    if (!restored.current) return;
    const write = () => {
      pendingSave.current = null;
      try {
        if (phase === "source" || !material) { localStorage.removeItem(SESSION_KEY); return; }
        const session: SavedSession = {
          v: 1, savedAt: Date.now(), materialIds: [material, ...extras].map((m) => m.id),
          phase, level, topic, topicInput, passages, stage, question, brushQueue, revisitId,
          messages: messages.slice(-60), draft, assisted, revisitHelped: revisitHelped.current,
        };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } catch { /* storage full or blocked: the session just won't survive a reload */ }
    };
    pendingSave.current = write;
    const timer = setTimeout(write, 400);
    return () => clearTimeout(timer);
  }, [material, extras, phase, level, topic, topicInput, passages, stage, question, brushQueue, revisitId, messages, draft, assisted]);
  useEffect(() => {
    const flush = () => pendingSave.current?.();
    const onVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush); document.addEventListener("visibilitychange", onVisibility);
    return () => { window.removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", onVisibility); flush(); };
  }, []);

  // ---------- speaking ----------
  function stopSpeech() {
    speechGeneration.current++;
    audioRef.current?.pause(); audioRef.current = null;
    stopBrowserSpeech();
    speakingRef.current = false; setSpeaking(false);
  }
  async function speechAudio(text: string, lang: Language) {
    const key = `${lang}|${text}`;
    const cached = audioCache.current.get(key);
    if (cached) return cached;
    const keep = text.length <= 160 && fillerLines(lang).includes(text);
    if (keep) { const stored = await storedSpeech(key); if (stored) { audioCache.current.set(key, stored); return stored; } }
    const r = await fetch("/api/speech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 2400), language: lang }) });
    const v = await r.json() as { audio?: string; error?: string };
    if (!r.ok || !v.audio) throw new Error(v.error || "Spoken reply failed.");
    if (text.length <= 160) audioCache.current.set(key, v.audio);
    if (keep) void keepSpeech(key, v.audio);
    return v.audio;
  }
  async function say(content: string | string[], filler = false) {
    const parts = (Array.isArray(content) ? content : [content]).map((x) => x.trim()).filter(Boolean);
    const text = parts.join(" ");
    if (!filler) lastAlfred.current = text;
    if (!voiceReplies || !text.trim()) { lastSpeech.current = Date.now(); return; }
    stopSpeech();
    const generation = speechGeneration.current;
    speakingRef.current = true; setSpeaking(true);
    // Stream: speak sentence 1 as soon as it is synthesised, preparing the next while it plays.
    const chunks = configured?.sarvam ? parts.flatMap((x) => splitForSpeech(x)) : [text];
    let spoken = 0;
    try {
      if (configured?.sarvam) {
        const lang = language;
        let next = speechAudio(chunks[0], lang);
        for (let i = 0; i < chunks.length; i++) {
          const audio = await next;
          if (generation !== speechGeneration.current) return;
          if (i + 1 < chunks.length) { next = speechAudio(chunks[i + 1], lang); next.catch(() => {}); }
          await new Promise<void>((resolve) => {
            const player = new Audio(audioUrl(audio));
            audioRef.current = player;
            player.onended = () => resolve(); player.onerror = () => resolve(); player.onpause = () => resolve();
            player.play().catch(() => resolve());
          });
          spoken = i + 1;
          if (generation !== speechGeneration.current) return;
        }
      } else await speakWithBrowser(text, language);
    } catch { if (generation === speechGeneration.current) await speakWithBrowser(chunks.slice(spoken).join(" "), language); }
    finally {
      if (generation === speechGeneration.current) {
        // Short tail so the microphone does not pick up the end of Alfred's voice.
        await new Promise((r) => setTimeout(r, 350));
        speakingRef.current = false; setSpeaking(false);
      }
      lastSpeech.current = Date.now();
    }
  }
  /** Say a short, natural filler while Alfred waits on the model, so the wait never feels silent. */
  function think(kind: "scope" | "turn" | "hint" | "revisit") {
    const options = phrases[language].thinking[kind];
    const phrase = options[fillerTurn.current++ % options.length];
    setBusy(phrase);
    return say(phrase, true);
  }
  /** Release the request lock once (the reply is on screen); a later cleanup can't unlock a newer request. */
  function lock(onRelease?: () => void) {
    let held = true;
    return () => { if (!held) return; held = false; onRelease?.(); setBusy(""); inFlight.current = false; };
  }
  function alfred(text: string, extra: Partial<Message> = {}) {
    setMessages((m) => [...m, { role: "alfred", text, ...extra }]);
  }

  // ---------- listening ----------
  function heard() { lastSpeech.current = Date.now(); pauseOffered.current = false; }
  /** Transcribe recorded pieces in order. A piece leaves the queue only once it is transcribed, so audio is never lost. */
  async function drain() {
    if (draining.current) return;
    draining.current = true;
    setAudioStuck(false);
    try {
      while (queue.current.length) {
        const blob = queue.current[0];
        let transcript: string | null = null, problem = "";
        for (let attempt = 0; attempt < 3 && transcript === null; attempt++) {
          if (attempt) await new Promise((r) => setTimeout(r, 900 * attempt));
          try {
            const form = new FormData(); form.set("file", blob, "speech.wav");
            const r = await fetch("/api/speech", { method: "POST", body: form });
            const v = await r.json().catch(() => ({})) as { transcript?: string; error?: string };
            if (r.ok) transcript = v.transcript ?? "";
            else { problem = v.error || `Transcription failed (HTTP ${r.status}).`; if (r.status < 500 && r.status !== 429) break; }
          } catch { problem = "Alfred's server couldn't be reached."; }
        }
        if (transcript === null) {
          setAudioStuck(true);
          setError(`Part of your explanation hasn't been transcribed yet. ${problem} Your recording is kept, so tap Retry.`);
          return;
        }
        queue.current.shift();
        if (transcript.trim()) { heardClip.current = blob; try { handler.current(transcript.trim()); } finally { heardClip.current = null; } }
      }
    } finally { draining.current = false; }
  }
  /** Wait until every recorded piece has been transcribed (used before submitting with the button). */
  async function settleTranscription() {
    const started = Date.now();
    if (stopListeningRef.current && engine === "sarvam") await new Promise((r) => setTimeout(r, 800)); // let a just-finished phrase close
    while ((draining.current || queue.current.length) && !audioStuckRef.current && Date.now() - started < 20000) await new Promise((r) => setTimeout(r, 150));
  }
  async function startListening() {
    if (stopListeningRef.current || !engine) {
      if (!engine) setError("Voice isn't available in this browser. Type below, or open Alfred in Chrome or Edge.");
      return;
    }
    setError(""); setPaused(false); voiceSound("start");
    lastSpeech.current = Date.now(); pauseOffered.current = false;
    try {
      if (engine === "sarvam") {
        stopListeningRef.current = await recordVoice(
          (blob) => { queue.current.push(blob); void drain(); },
          showLevel,
          () => { setError("Microphone disconnected. Your words so far are kept."); void stopListening(); },
          { pauseMs: 900, ignore: () => speakingRef.current, onSpeech: heard },
        );
      } else {
        stopListeningRef.current = startBrowserRecognition({
          lang: language, onUtterance: (t) => handler.current(t), onInterim: setInterim,
          onSpeech: () => { heard(); showLevel(0.6); setTimeout(() => showLevel(0), 250); },
          onError: (m) => { setError(m); void stopListening(); }, ignore: () => speakingRef.current,
        });
      }
      setListening(true);
    } catch {
      stopListeningRef.current = null;
      setError("The microphone could not start. Allow microphone access, or type below.");
    }
  }
  async function stopListening() {
    const stop = stopListeningRef.current;
    stopListeningRef.current = null;
    setListening(false); showLevel(0); setInterim(""); setHintOffer(false); offerPending.current = false;
    if (stop) { voiceSound("end"); await stop().catch(() => {}); }
  }

  // ---------- 5-second hint offer ----------
  useEffect(() => {
    if (!listening || phase !== "explain" || paused) return;
    const timer = setInterval(() => {
      if (busy || speakingRef.current || draining.current || queue.current.length || pauseOffered.current) return;
      if (Date.now() - lastSpeech.current > HINT_AFTER_MS) {
        pauseOffered.current = true; offerPending.current = true; setHintOffer(true); flash("hint", 6000); chime("hint");
        void say(p.hintOffer);
      }
    }, 400);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening, phase, paused, busy, language, voiceReplies, configured]);

  // ---------- Pomodoro: Alfred announces breaks while you study ----------
  useEffect(() => {
    const onTimer = (e: Event) => {
      const d = (e as CustomEvent<{ event: string; breakMinutes?: number }>).detail;
      if (d?.event === "focus-end") { const line = phrases[language].breakTime(d.breakMinutes ?? 5); alfred(line, { kind: "info" }); void sayRef.current(line); }
      if (d?.event === "break-end") { const line = phrases[language].backToFocus; alfred(line, { kind: "info" }); void sayRef.current(line); }
    };
    window.addEventListener("alfred:pomodoro", onTimer);
    return () => window.removeEventListener("alfred:pomodoro", onTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  // ---------- prefetch filler audio so it plays instantly ----------
  useEffect(() => {
    if (!configured?.sarvam || !material || !voiceReplies) return;
    let cancelled = false;
    const lines = fillerLines(language);
    // Start after the page settles; lines already kept in this browser cost no request.
    const start = setTimeout(() => void (async () => { for (const line of lines) { if (cancelled) return; try { await speechAudio(line, language); } catch { return; } } })(), 1500);
    return () => { cancelled = true; clearTimeout(start); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured?.sarvam, material?.id, language, voiceReplies]);

  // ---------- story steps ----------
  /** Start reading a PDF's text in the background as soon as it is chosen (once; cached afterwards). */
  function prepareMaterial(m: Material) {
    if (m.type === "text/plain" || m.pages) return;
    const short = m.name.length > 40 ? m.name.slice(0, 37) + "…" : m.name;
    void materialPages(m, (done, total, stage) => setReadingInfo(done < total ? readingLabel(short, done, total, stage) : ""))
      .then((pages) => setReadingInfo(pages ? "" : `Alfred couldn't find readable text in ${short}; it will look at the file directly (slower).`))
      .catch(() => setReadingInfo(""));
  }
  function chooseMaterial(m: Material) {
    if (adding && material) {
      if (m.id !== material.id && !extras.some((x) => x.id === m.id)) setExtras((list) => [...list, m]);
      setAdding(false); prepareMaterial(m);
      return;
    }
    const sample = SAMPLES.find((s) => s.id === m.id);
    if (sample) setLevel(sample.level);
    setMaterial(m); setExtras([]); setAdding(false); setPhase("topic"); setMessages([]); setTopic(""); setTopicInput(""); setPassages([]); setError("");
    lastAlfred.current = phrases[language].askTopic;
    prepareMaterial(m);
  }
  function removeMaterial(id: string) {
    if (material?.id === id) { const [next, ...rest] = extras; setExtras(rest); if (next) setMaterial(next); else { setMaterial(null); setPhase("source"); setMessages([]); } }
    else setExtras((list) => list.filter((x) => x.id !== id));
  }
  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;
    try { const incoming = await prepareUploads(files); const all = await storedMaterials(incoming); setMaterials(all); incoming.forEach((m, i) => { if (i === 0) chooseMaterial(m); else { setExtras((list) => list.some((x) => x.id === m.id) ? list : [...list, m]); prepareMaterial(m); } }); }
    catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { if (upload.current) upload.current.value = ""; }
  }
  async function scope(spokenTopic: string) {
    const wanted = spokenTopic.trim();
    if (!material) { setError(p.noSource); void say(p.noSource); return; }
    if (wanted.length < 2 || inFlight.current) return;
    inFlight.current = true;
    const filler = think("scope"); setError(""); setTopicInput(wanted);
    const slow = [setTimeout(() => setBusy("Still working: matching your topic to the exact passages"), 9000),
      setTimeout(() => setBusy("Almost there"), 20000)];
    const release = lock(() => slow.forEach(clearTimeout));
    setMessages([{ role: "student", text: wanted }]);
    try {
      // 1. Text of every chosen file (read once, cached). Images and scanned PDFs have no text layer.
      const docs: SourceDoc[] = [];
      let fileOnly: Material | null = null;
      for (const m of [material, ...extras]) {
        const short = m.name.length > 40 ? m.name.slice(0, 37) + "…" : m.name;
        let pages: string[] | null = null;
        try { pages = await materialPages(m, (done, total, stage) => { if (done < total) setBusy(readingLabel(short, done, total, stage)); }); }
        catch { pages = null; } // reading failed: fall back to the file itself
        if (pages) docs.push({ name: m.subtitle || m.name, pages }); else fileOnly ??= m;
      }
      let r: Response;
      if (docs.length) {
        // 2. Fast path: local search picks the relevant pages; only those excerpts go to the model.
        const { excerpts } = selectExcerpts(docs, wanted);
        r = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "scope_text", topic: wanted, level, language, material: docs.map((d) => d.name).join(", ").slice(0, 255), excerpts }) });
      } else {
        // 3. Images and scanned PDFs: the model reads the file itself (slower).
        const file = fileOnly!;
        if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} looks like a scanned PDF and is over 20 MB, too large to read as images. Upload the chapter you need, or a PDF with selectable text.`);
        const form = new FormData();
        form.set("operation", "scope"); form.set("topic", wanted); form.set("level", level); form.set("language", language);
        form.set("file", file.file, file.name);
        r = await fetch("/api/tutor", { method: "POST", body: form });
      }
      const v = await r.json() as { status: string; topic: string; summary: string; passages: Passage[]; error?: string };
      if (!r.ok) throw new Error(v.error || "Alfred could not read your material.");
      if (v.status !== "ready") { alfred(v.summary, { kind: "info" }); setPhase("topic"); release(); await filler; void say(v.summary); return; }
      setSaved(0); turnClips.current = []; setTopic(v.topic || wanted); setPassages(v.passages); setStage("explain"); setQuestion(""); setBrushQueue([]); setRevisitId(null); setDraft(""); setAssisted(false);
      setPhase("explain");
      const line = join(v.summary, p.startExplaining);
      alfred(line, { evidence: v.passages });
      release();
      await filler;
      await say([v.summary, p.startExplaining]);
    } catch (e) { setError(e instanceof Error ? e.message : "Alfred could not read your material."); }
    finally { release(); }
  }
  async function submitTurn(textOverride?: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    if (textOverride === undefined) {
      setBusy("Catching your last words");
      await settleTranscription();
      setBusy("");
      if (audioStuckRef.current || queue.current.length) {
        inFlight.current = false;
        setError("Part of your explanation is still waiting to be transcribed. Tap Retry, then Finished.");
        return;
      }
    }
    const explanation = (textOverride ?? draftRef.current).trim();
    if (explanation.split(/\s+/).length < 3) { inFlight.current = false; void say(p.tooShort); setError(p.tooShort); return; }
    const clips = turnClips.current; turnClips.current = [];
    const filler = think("turn"); setError(""); setHintOffer(false); offerPending.current = false;
    const release = lock();
    const history = messages.filter((m) => m.kind !== "info").slice(-10).map(({ role, text }) => ({ role, text: text.length > 1500 ? text.slice(0, 1500) + "…" : text }));
    setMessages((m) => [...m, { role: "student", text: explanation }]);
    setDraft(""); draftRef.current = "";
    try {
      const result = await postJSON<TurnResult & { savedMistake: string | null; resolved: boolean }>({
        operation: "turn", topic, level, language, material: [material, ...extras].filter(Boolean).map((m) => m!.subtitle || m!.name).join(", ").slice(0, 255), passages, stage, question, history, explanation, assisted: assisted || (stage === "revisit" && revisitHelped.current), ...(revisitId ? { revisitId } : {}),
      });
      setAssisted(false);
      if (result.savedMistake) setSaved((n) => n + 1);
      // The explanation that had the mistake, as the student said it, goes into the notebook with its transcript.
      if (result.savedMistake && clips.length) void saveVoiceNote(result.savedMistake, clips, explanation);
      if (result.savedMistake || result.resolved) notifyNotebookChanged();   // the to-do list and notebook update too
      const parts = [result.reply];
      if (result.verdict === "correct") {
        if (stage === "brush_up") {
          const rest = brushQueue.slice(1);
          setBrushQueue(rest);
          if (rest.length) { setQuestion(rest[0]); parts.push(rest[0]); }
          else { setPhase("done"); parts.push(p.topicDone); }
        } else if (stage === "revisit") {
          setPhase("done"); setRevisitId(null); parts.push(p.topicDone);
        } else if (result.brushUps.length) {
          setStage("brush_up"); setBrushQueue(result.brushUps); setQuestion(result.brushUps[0]);
          parts.push(p.brushUpIntro(result.brushUps.length), result.brushUps[0]);
        } else { setPhase("done"); parts.push(p.topicDone); }
      } else if (result.verdict === "unclear") {
        setQuestion(result.question || question);
        if (result.question && !asksAlready(result.reply, result.question)) parts.push(result.question);
      } else {
        // Challenge, then guide step by step. Revisits stay revisits so a later success can clear the mistake.
        if (stage !== "revisit") setStage("guide"); else revisitHelped.current = true;
        setQuestion(result.question || question);
        if (result.question && !asksAlready(result.reply, result.question)) parts.push(result.question);
      }
      const line = parts.join(" ");
      alfred(line, { verdict: result.verdict, evidence: result.evidence });
      release();
      if (result.verdict === "correct") { flash("happy"); chime(parts.includes(p.topicDone) ? "celebrate" : "correct"); }
      else if (result.verdict !== "unclear") flash("curious");
      await filler;
      await say(parts);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Alfred could not check that.");
      setDraft(explanation); setMessages((m) => m.slice(0, -1)); turnClips.current = [...clips, ...turnClips.current];
    } finally { release(); }
  }
  async function requestHint() {
    setHintOffer(false); offerPending.current = false;
    if (phase !== "explain" || busy || inFlight.current) return;
    inFlight.current = true;
    const filler = think("hint");
    const release = lock();
    try {
      const { hint } = await postJSON<{ hint: string }>({ operation: "hint", topic, level, language, material: material?.name || "", passages, question, partial: draftRef.current });
      setAssisted(true);
      alfred(hint, { kind: "hint" }); flash("hint", 6000);
      release();
      await filler;
      await say(hint);
    } catch { void say(p.hintFailed); }
    finally { release(); lastSpeech.current = Date.now(); }
  }
  async function revisit(id?: string) {
    if (busy || inFlight.current) return;
    inFlight.current = true;
    const filler = think("revisit"); setError("");
    const release = lock();
    try {
      const r = await fetch("/api/notebook"); const v = await r.json() as { entries: NotebookEntry[]; error?: string };
      if (!r.ok) throw new Error(v.error || "Your notebook could not load.");
      const entry = (id && v.entries.find((e) => e.id === id && isOpen(e))) || nextToRevisit(v.entries);
      if (!entry) { release(); alfred(p.noMistakes, { kind: "info" }); await say(p.noMistakes); return; }
      const entryPassages = entry.sources.filter((s) => s.text.length >= 8).slice(0, 5).map((s) => ({ location: s.title.slice(0, 160), quote: s.text.slice(0, 900) }));
      const entryTopic = entry.topic || entry.title.slice(0, 300);
      const { question: q } = await postJSON<{ question: string }>({ operation: "revisit", topic: entryTopic, level: entry.level || level, language, material: entry.material || "", passages: entryPassages, claim: entry.claim || entry.explanation.slice(0, 600), correction: entry.feedback.slice(0, 900) });
      revisitHelped.current = false; setSaved(0); turnClips.current = [];
      setTopic(entryTopic); setPassages(entryPassages); setStage("revisit"); setQuestion(q); setRevisitId(entry.id); setBrushQueue([]); setDraft(""); setAssisted(false);
      setMessages([{ role: "alfred", text: q, evidence: [] }]); setPhase("explain");
      release();
      await filler;
      await say(q);
    } catch (e) { setError(e instanceof Error ? e.message : "Revisit failed."); }
    finally { release(); }
  }
  function newTopic() {
    turnClips.current = [];
    setPhase(material ? "topic" : "source"); setMessages([]); setTopic(""); setTopicInput(""); setPassages([]); setDraft(""); setStage("explain"); setQuestion(""); setBrushQueue([]); setRevisitId(null);
    if (material) void say(p.askTopic);
  }

  sayRef.current = say; stopRef.current = stopSpeech; audioStuckRef.current = audioStuck;

  // ---------- every utterance comes through here ----------
  handler.current = (text: string) => {
    if (paused) { if (parseVoiceCommand(text).command === "resume") { setPaused(false); heard(); } return; }
    const { command, rest } = parseVoiceCommand(text);
    if (offerPending.current) {
      offerPending.current = false; setHintOffer(false);
      if (command === "yes" || command === "hint") { void requestHint(); return; }
      if (command === "no") { void say(p.takeYourTime); return; }
    }
    if (command === "timerStart") { pomodoroCommand("start"); void say(p.timerStarted); return; }
    if (command === "timerPause") { pomodoroCommand("pause"); void say(p.timerPaused); return; }
    if (command === "pause") { setPaused(true); stopSpeech(); return; }
    if (command === "repeat") { void say(lastAlfred.current); return; }
    if (command === "mistakes") { void revisit(); return; }
    if (command === "topic") { newTopic(); return; }
    if (command === "hint" && phase === "explain") { void requestHint(); return; }
    if (busy) return;
    if (phase === "topic" || phase === "done") { if (rest || !command) void scope(rest || text); return; }
    if (phase !== "explain") return;
    if (command === "finish") { if (rest) keepClip(); const full = join(draftRef.current, rest); setDraft(full); draftRef.current = full; void submitTurn(full); return; }
    const words = command ? text : rest;
    keepClip();
    const next = join(draftRef.current, words); setDraft(next); draftRef.current = next;
  };

  // ---------- view ----------
  const sampleCards = SAMPLES.map((s) => ({ ...s }));
  const statusLabel = paused ? "Paused" : busy ? busy : speaking ? "Alfred is speaking" : listening ? (phase === "topic" || phase === "done" ? "Listening for your topic" : "Listening — explain away") : "Microphone off";
  const canExplain = phase === "explain" && !busy;
  return (
    <div className="app-shell" ref={shellRef} style={{ "--voice-level": 0 } as CSSProperties}>
      <WorkspaceHeader active="/studio" />
      <main className="main" id="main-content">
        {(listening || speaking) && <div className="voice-notch-dock"><div className={`voice-notch ${listening ? "is-listening" : ""} is-active`}>
          <VoiceOrb listening={listening && !speaking} />
          <span className="notch-label" role="status">{statusLabel}</span>
          {speaking ? <button className="notch-action" onClick={stopSpeech}><VolumeX size={14} /> Skip</button>
            : phase === "explain" ? <button className="notch-action" disabled={!draft.trim() || Boolean(busy)} onClick={() => void submitTurn()}><Check size={15} /> Finished</button> : null}
        </div></div>}
        <div className="studio alfred-studio" data-phase={phase} data-listening={listening ? "true" : undefined}>
          {busy && <AlfredLoading label={busy.replace(/[.।…]+$/, "") + "…"} />}
          <div className="intro intro-with-mascot">
            <span className="eyebrow">TEACH TO UNDERSTAND</span>
            <h1>Teach it to Alfred.</h1>
            <p>Bring your material, pick a topic, and explain it out loud. Alfred checks you against your own source.</p>
            <div className="studio-mascot"><Suspense fallback={<div className="computer-mount" aria-hidden="true" />}><RetroComputer sound={false} faceOnly listening={listening && !(premium && busy)} voiceLevelSource={levelShown} mood={!premium ? "idle" : busy ? "thinking" : moodFlash && moodFlash.until > Date.now() ? moodFlash.mood : phase === "done" ? "happy" : "idle"} /></Suspense></div>
          </div>

          {configured && !configured.openai && <div className="notice"><div><strong>OpenAI key not set</strong><p>Alfred needs OPENAI_API_KEY on the server to read material and check explanations. Everything else still opens.</p></div></div>}
          {error && <div className="error" role="alert"><span>{error}</span><button className="text-button" onClick={() => setError("")}>Dismiss</button></div>}

          {/* Step 1 — material */}
          <section className="question-card studio-step" aria-labelledby="step-material" data-active={!material || adding ? "true" : undefined}>
            <div className="card-heading"><span className="small-label" id="step-material">1 · YOUR MATERIAL</span>{material && !adding && <button className="text-button" onClick={() => { void stopListening(); setMaterial(null); setExtras([]); setPhase("source"); setMessages([]); }}>Change</button>}{adding && <button className="text-button" onClick={() => setAdding(false)}>Cancel</button>}</div>
            {material && !adding ? <>
              {[material, ...extras].map((m) => <p className="studio-material" key={m.id}><FileText size={18} /> <strong>{m.subtitle || m.name}</strong>{m.sample && <span className="subject-tag">Sample</span>}{extras.length > 0 && <button className="icon-button studio-remove" aria-label={`Remove ${m.name}`} onClick={() => removeMaterial(m.id)}><X size={15} /></button>}</p>)}
              {readingInfo && <p className="studio-muted studio-reading" role="status">{readingInfo}</p>}
              {phase !== "explain" && <button className="text-button studio-add" onClick={() => setAdding(true)}><Plus size={15} /> Add another file</button>}
            </> : <>
              {adding && <p className="studio-muted">Pick another file. Alfred will search all of them together.</p>}
              <div className="studio-upload-row">
                <button className="primary-button" onClick={() => upload.current?.click()}><Upload size={18} /> Upload notes or a chapter</button>
                <input ref={upload} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md" hidden onChange={(e) => void uploadFiles(e.target.files)} />
                <span className="studio-muted">PDFs up to 200 MB, photos, text or Markdown · stays in this browser</span>
              </div>
              {materials.length > 0 && <><h3 className="studio-subhead">Your materials</h3><div className="studio-material-grid">{materials.map((m) => <button key={m.id} className="studio-material-card" onClick={() => chooseMaterial(m)}><FileText size={20} /><span>{m.name}</span></button>)}</div></>}
              <h3 className="studio-subhead">Or try a sample</h3>
              <div className="studio-material-grid">{sampleCards.map((s) => <button key={s.id} className="studio-material-card" onClick={() => void loadSample(s.id).then((m) => m && chooseMaterial(m)).catch((e) => setError(String(e)))}><BookOpen size={20} /><span><strong>{s.name}</strong><small>{s.subtitle}</small></span></button>)}</div>
            </>}
          </section>

          {/* Step 2 — topic */}
          {material && <section className="question-card studio-step" aria-labelledby="step-topic" data-active={!adding && (phase === "topic" || (phase === "done" && !topic)) ? "true" : undefined}>
            <div className="card-heading"><span className="small-label" id="step-topic">2 · WHAT WILL YOU TEACH?</span>{topic && <span className="subject-tag">{levels[level]}</span>}</div>
            {phase === "explain" || (phase === "done" && topic) ? <p className="studio-topic"><Sparkles size={17} /> {topic}{stage === "revisit" && <span className="subject-tag">Revisiting a mistake</span>}</p> : <>
              <p>{p.askTopic}</p>
              <form className="studio-topic-form" onSubmit={(e) => { e.preventDefault(); void scope(topicInput); }}>
                <input name="topic" autoComplete="off" value={topicInput} onChange={(e) => setTopicInput(e.target.value)} maxLength={300} placeholder="e.g. why we don’t divide by x in x² = 3x…" disabled={Boolean(busy)} aria-label="Topic you will explain" />
                <select value={level} onChange={(e) => setLevel(e.target.value as Level)} aria-label="Level">{Object.entries(levels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <button className="primary-button" disabled={Boolean(busy) || topicInput.trim().length < 2}>Find it</button>
              </form>
              {!listening && engine && <button className="secondary-button" onClick={() => void startListening().then(() => say(p.askTopic))}><Mic size={17} /> Say it instead</button>}
            </>}
          </section>}

          {/* Step 3 — the conversation */}
          {messages.length > 0 && <Conversation messages={messages} speaking={speaking} onSay={onSayMessage} onStop={onStopSpeech} endRef={conversationEnd} />}

          {hintOffer && <div className="notice studio-hint-offer" role="status"><div><strong>{p.hintOffer}</strong><p>Say “yes” or “no” — or just keep explaining.</p></div><div className="button-row"><button className="primary-button" onClick={() => void requestHint()}>Yes, a hint</button><button className="secondary-button" onClick={() => { offerPending.current = false; setHintOffer(false); void say(p.takeYourTime); }}>No thanks</button></div></div>}

          {/* Composer */}
          {phase === "explain" && <section className={`composer-card ${listening ? "voice-listening" : ""}`}>
            <div className="composer-heading"><span className="small-label">{stage === "brush_up" ? `BRUSH-UP · ${brushQueue.length} LEFT` : stage === "guide" ? "STEP BY STEP" : stage === "revisit" ? "REVISIT" : "YOUR EXPLANATION"}</span><span className={`live-state ${listening ? "is-recording" : ""}`}>{listening && <span className="record-dot" />}{statusLabel}</span></div>
            {question && <p className="studio-current-question">{question}</p>}
            <textarea name="explanation" autoComplete="off" aria-label="Your explanation" placeholder={listening ? "Start talking — your words appear here…" : "Explain it in your own words…"} value={draft} maxLength={4000} disabled={!canExplain} onChange={(e) => { setDraft(e.target.value); heard(); if (!e.target.value.trim()) turnClips.current = []; }} />
            {interim && <p className="studio-interim" aria-live="off">{interim}…</p>}
            {audioStuck && <div className="audio-retry"><span>Part of your explanation is waiting to be transcribed. It's kept here until it goes through.</span><button className="text-button" onClick={() => { setError(""); void drain(); }}>Retry</button></div>}
            <div className="composer-actions">
              <div className="voice-actions">
                <button className={`mic-button ${listening ? "recording" : ""}`} onClick={() => void (listening ? stopListening() : startListening())} aria-pressed={listening} aria-label={listening ? "Turn microphone off" : "Turn microphone on"} disabled={!engine}>{listening ? <MicOff size={20} /> : <Mic size={21} />}</button>
                <span>{!engine ? "Voice unavailable here — type instead" : listening ? "Hands-free · say “finished” when done" : "Tap to talk hands-free"}</span>
              </div>
              <button className="primary-button" disabled={!canExplain || draft.trim().split(/\s+/).length < 3} onClick={() => void submitTurn()}><Send size={16} /> Finished</button>
            </div>
            <div className="voice-shortcut-help"><span>Say {p.commandHelp.join(" · ")}</span><span>Silent for 5 seconds? Alfred offers a hint.</span></div>
          </section>}

          {phase === "done" && <section className="completion studio-done">
            <span className="completion-icon"><Check size={24} />
              <svg className="studio-sparkles" viewBox="0 0 120 120" aria-hidden="true">
                <path pathLength={1} d="M60 6 V22 M60 98 V114 M6 60 H22 M98 60 H114" />
                <path pathLength={1} d="M22 22 L32 32 M98 22 L88 32 M22 98 L32 88 M98 98 L88 88" />
                <path pathLength={1} d="M100 40 l4 -4 M18 78 l-4 4" />
              </svg>
            </span>
            <h2>Nicely taught.</h2>
            <p>{saved ? `${saved} gap${saved === 1 ? "" : "s"} saved to your Mistake Notebook.` : "No gaps saved this time."} Say a new topic to keep going.</p>
            <div className="button-row"><button className="primary-button" onClick={newTopic}><RotateCcw size={16} /> Teach another topic</button><button className="secondary-button" onClick={() => void revisit()}><NotebookPen size={16} /> Revisit my mistakes</button></div>
          </section>}

          {/* Session controls */}
          {(material || phase !== "source") && <div className="session-controls studio-controls">
            {phase !== "source" && engine && (listening
              ? <button className="text-button" onClick={() => void stopListening()}><MicOff size={15} /> Mic off</button>
              : <button className="text-button" onClick={() => void startListening()}><Mic size={15} /> Mic on</button>)}
            {listening && <button className="text-button" onClick={() => { setPaused(!paused); stopSpeech(); heard(); }}>{paused ? <Play size={15} /> : <Pause size={15} />}{paused ? "Resume" : "Pause"}</button>}
            <label className="voice-toggle"><input type="checkbox" checked={voiceReplies} onChange={(e) => { setVoiceReplies(e.target.checked); if (!e.target.checked) stopSpeech(); }} /> Spoken replies</label>
            <label className="studio-select">Language <select value={language} onChange={(e) => setLanguage(e.target.value as Language)}>{Object.entries(languageNames).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <button className="text-button" onClick={() => void revisit()}><NotebookPen size={15} /> Revisit my mistakes</button>
            <span className="studio-muted">Voice: {engine === "sarvam" ? "Sarvam (Indian languages)" : engine === "browser" ? "browser speech (no Sarvam key)" : "typing only"}</span>
          </div>}
          <footer className="studio-footer">Alfred checks you against your own source. It can still make mistakes — the quotes show you where its judgement comes from.</footer>
        </div>
      </main>
    </div>
  );
}
