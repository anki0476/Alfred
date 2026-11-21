"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BooksShowcase } from "../../components/ui/books-showcase";
import {
  BookOpen,
  Mic,
  Square,
  Volume2,
  VolumeX,
  Check,
  RotateCcw,
  Settings2,
  X,
  NotebookPen,
  Sparkles,
  ChevronDown,
  RefreshCw,
  ShieldCheck,
  Pause,
} from "lucide-react";
import { pack, type Session, type Turn } from "../../lib/pack";
import { notebook } from "../../lib/learning";
import { recordVoice, type AudioSegment } from "../../lib/voice";
import { VoiceGesture, isVoiceShortcut } from "../../lib/voice-gesture";

type Bootstrap = {
  authenticated: boolean;
  configured: {
    openai: boolean;
    sarvam: boolean;
    responsesModel: string;
    decisionsModel: string;
  };
  session: Session | null;
};
type Panel = "sources" | "notebook" | "settings" | null;
const emptyNotebookBooks = [{
  id: "empty-notebook", title: "Mistake Notebook", author: "Alfred · Algebra", year: "", stars: 0,
  desc: "Your notebook is ready. Saved mistakes will appear here as you practice.",
  chapters: ["Room for new understanding", "Explain, reflect, try again"],
  images: { front: "/images/mistake-notebook-cover.png" }, spineBg: "#b97558", spineInk: "#f5f2e8", backBg: "#e8e7da",
}];
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  const result = (await response.json()) as T & { error?: string };
  if (!response.ok)
    throw new Error(result.error || "The request could not complete.");
  return result;
}
const labels: Record<string, string> = {
  needs_clarification: "Needs clarification",
  confirmed_misconception: "Confirmed misconception",
  zero_case_recognised: "Zero case recognised",
  needs_zero_check: "Needs a follow-up",
  demonstrated_on_this_example: "Demonstrated on this example",
  correct_answer_reasoning_unchecked: "Reasoning needs checking",
  incorrect_candidates: "Candidate solutions need correction",
};

export default function Studio({ notebookPage = false }: { notebookPage?: boolean }) {
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [audioPending, setAudioPending] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(true);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [handsFree, setHandsFree] = useState(false);
  const microphoneIntent = useRef(false);
  const microphoneTransition = useRef(false);
  const mounted = useRef(false);
  const voiceActions = useRef<{ start: () => boolean; finish: () => void }>({
    start: () => false,
    finish: () => {},
  });
  const gesture = useRef<VoiceGesture | null>(null);
  if (!gesture.current)
    gesture.current = new VoiceGesture({
      start: () => voiceActions.current.start(),
      finish: () => voiceActions.current.finish(),
      latch: setHandsFree,
    });
  const stopRecording = useRef<null | (() => Promise<void>)>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const audioGeneration = useRef(0);
  const segments = useRef<AudioSegment[]>([]);
  const recordingPrefix = useRef("");
  const transcriptionRunning = useRef(false);
  const requestId = useRef<string | null>(null);
  const lastInput = useRef("");
  const composer = useRef<HTMLTextAreaElement | null>(null);

  async function refresh() {
    try {
      const result = await api<Bootstrap>("/api/alfred");
      setBootstrap(result);
      setSession(result.session);
      if (result.session?.state.draft)
        setText(result.session.state.draft.transcript);
    } catch (problem) {
      setError(message(problem));
    }
  }
  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
      microphoneIntent.current = false;
      gesture.current?.reset();
      void stopRecording.current?.();
      audioGeneration.current++;
      audio.current?.pause();
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (isVoiceShortcut(event)) {
        event.preventDefault();
        if (!event.repeat) gesture.current?.press();
      } else if (event.key === "Escape" && microphoneIntent.current) {
        event.preventDefault();
        gesture.current?.finish();
      }
    };
    const up = (event: KeyboardEvent) => {
      if (
        [
          "KeyZ",
          "ControlLeft",
          "ControlRight",
          "ShiftLeft",
          "ShiftRight",
        ].includes(event.code)
      )
        gesture.current?.release();
    };
    // Browser shortcuts cannot observe key releases after focus leaves the tab.
    const blur = () => gesture.current?.finish();
    const hidden = () => {
      if (document.hidden) blur();
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  function stopSpeech() {
    audioGeneration.current++;
    audio.current?.pause();
    audio.current = null;
    setSpeaking(false);
  }
  async function playSpeech(value: string) {
    stopSpeech();
    const generation = audioGeneration.current;
    setSpeaking(true);
    try {
      const result = await api<{ audio: string }>("/api/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: value }),
      });
      if (generation !== audioGeneration.current) return;
      const player = new Audio(`data:audio/wav;base64,${result.audio}`);
      audio.current = player;
      player.onended = () => setSpeaking(false);
      player.onerror = () => {
        setSpeaking(false);
        setError("Audio playback failed. The written response is available.");
      };
      await player.play();
    } catch (problem) {
      if (generation === audioGeneration.current) {
        setSpeaking(false);
        setError(message(problem));
      }
    }
  }
  async function mutate(
    operation: string,
    extra: Record<string, unknown> = {},
  ) {
    const result = await api<{ session: Session }>("/api/alfred", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        operation,
        sessionId: session?.id,
        version: session?.version,
        ...extra,
      }),
    });
    setSession(result.session);
    return result.session as Session;
  }
  async function perform(label: string, work: () => Promise<void>) {
    setError("");
    setBusy(label);
    try {
      await work();
    } catch (problem) {
      setError(message(problem));
    } finally {
      setBusy("");
    }
  }
  async function start() {
    stopSpeech();
    await perform("Opening your studio", async () => {
      await mutate("start");
      setText("");
      setPaused(false);
      requestId.current = null;
    });
  }
  async function interpret() {
    stopSpeech();
    if (lastInput.current !== text || !requestId.current) {
      requestId.current = crypto.randomUUID();
      lastInput.current = text;
    }
    await perform("Reading your explanation", async () => {
      await mutate("interpret", {
        transcript: text,
        requestId: requestId.current,
      });
    });
  }
  async function confirm() {
    await perform("Checking your reasoning", async () => {
      const updated = await mutate("confirm", {
        requestId: session?.state.draft?.id,
      });
      setText("");
      requestId.current = null;
      const reply = updated.state.turns.at(-1)?.feedback;
      if (reply && voiceReplies && bootstrap?.configured.sarvam)
        void playSpeech(reply);
    });
  }
  async function correct(turn: Turn) {
    stopSpeech();
    await perform("Reopening your explanation", async () => {
      await mutate("correct", { turnId: turn.id });
      setText(turn.transcript);
      setPanel(null);
      setPaused(false);
      requestId.current = null;
      composer.current?.focus();
    });
  }
  async function drainSegments() {
    if (transcriptionRunning.current) return;
    transcriptionRunning.current = true;
    setTranscribing(true);
    try {
      for (const segment of segments.current) {
        if (segment.transcript !== null) continue;
        const form = new FormData();
        form.set("file", segment.blob, "explanation.wav");
        const result = await api<{ transcript: string }>("/api/speech", {
          method: "POST",
          body: form,
        });
        segment.transcript = result.transcript;
        setText(
          [
            recordingPrefix.current,
            ...segments.current.map((item) => item.transcript || ""),
          ]
            .filter(Boolean)
            .join(" "),
        );
      }
    } catch (problem) {
      setError(message(problem));
    } finally {
      transcriptionRunning.current = false;
      setTranscribing(false);
      setAudioPending(
        segments.current.some((segment) => segment.transcript === null),
      );
    }
  }
  async function finishRecording() {
    microphoneIntent.current = false;
    const stop = stopRecording.current;
    stopRecording.current = null;
    if (!stop) return; // An outstanding permission request checks intent on return.
    microphoneTransition.current = true;
    setBusy("Finishing recording");
    try {
      await stop();
    } catch (problem) {
      setError(message(problem));
    } finally {
      microphoneTransition.current = false;
      setRecording(false);
      setLevel(0);
      setBusy("");
      void drainSegments();
    }
  }
  async function startRecording() {
    stopSpeech();
    setError("");
    microphoneTransition.current = true;
    microphoneIntent.current = true;
    setBusy("Opening microphone");
    try {
      segments.current = [];
      recordingPrefix.current = text;
      setElapsed(0);
      const stop = await recordVoice(
        (blob) => {
          if (!mounted.current) return;
          segments.current.push({ blob, transcript: null });
          void drainSegments();
        },
        setLevel,
        () => {
          setError(
            "Microphone disconnected. Your captured speech is being kept for review.",
          );
          gesture.current?.finish();
        },
      );
      if (!mounted.current || !microphoneIntent.current) {
        await stop();
        return;
      }
      stopRecording.current = stop;
      setRecording(true);
    } catch {
      microphoneIntent.current = false;
      gesture.current?.reset();
      setError(
        "The microphone could not start. Check browser permission or type your explanation below.",
      );
    } finally {
      microphoneTransition.current = false;
      if (mounted.current) setBusy("");
    }
  }
  const state = session?.state;
  const question = pack.questions[state?.questionIndex || 0];
  const draft = state?.draft;
  const latest = state?.turns.at(-1);
  const entries = state ? notebook(state) : [];
  const notebookBooks = useMemo(() => (state ? notebook(state) : []).map((turn, index) => ({
    id: turn.id, title: `Algebra · ${index + 1}`, author: "Your mistake notebook", year: "Alfred", stars: 0,
    desc: turn.feedback, chapters: [pack.questions[turn.questionIndex].display, turn.transcript],
    images: { front: "/images/mistake-notebook-cover.png" }, spineBg: "#b97558", spineInk: "#f5f2e8", backBg: "#e8e7da",
  })), [state]);
  const currentPrompt = latest?.feedback || question.prompt;
  const disabled = Boolean(busy) || paused;
  const canRecord = Boolean(
    session &&
    bootstrap?.configured.sarvam &&
    state?.phase !== "complete" &&
    !draft &&
    !disabled &&
    !transcribing &&
    !audioPending,
  );
  voiceActions.current = {
    start: () => {
      if (microphoneTransition.current || !canRecord) return false;
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "Microphone access is unavailable here. Open Alfred on HTTPS, or type your explanation.",
        );
        return false;
      }
      void startRecording();
      return true;
    },
    finish: () => {
      void finishRecording();
    },
  };
  const voiceActive = recording || transcribing || speaking || Boolean(busy);
  const voiceLabel = recording
    ? handsFree
      ? "Listening hands-free"
      : "Listening to you"
    : transcribing
      ? "Transcribing your words"
      : busy ||
        (speaking
          ? "Alfred is speaking"
          : paused
            ? "Session paused"
            : draft
              ? "Check your explanation"
              : audioPending
                ? "Transcription needs retry"
                : !bootstrap
                  ? "Opening your studio"
                  : !bootstrap.authenticated
                    ? "Sign in to speak with Alfred"
                    : !bootstrap.configured.sarvam
                      ? "Voice connection needed"
                      : !session
                        ? "Start a session to speak"
                        : state?.phase === "complete"
                          ? "Ready for recall practice"
                          : "Ready when you are");
  const status = paused
    ? "Paused"
    : recording
      ? "Listening"
      : transcribing
        ? "Transcribing"
        : busy || (speaking ? "Speaking" : "Your turn");

  const notebookContent = (
              <>
                <BooksShowcase books={notebookBooks.length ? notebookBooks : emptyNotebookBooks} heroTitle="Notebooks" navTitle="YOUR LEARNING, REVISITED" showDetailPanel={false} className="notebook-showcase" onBookSelect={(book) => { if (book) document.getElementById(`entry-${book.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }} />
                <p className="panel-intro">
                  Your original reasoning, the questions it raised, and the
                  evidence from later attempts.
                </p>
                {entries.length === 0 ? (
                  <div className="empty-notebook">
                    <NotebookPen size={36} />
                    <h3>Room for new understanding.</h3>
                    <p>
                      Confirmed mistakes and reasoning that needs another look
                      will appear here as you practice.
                    </p>
                  </div>
                ) : (
                  entries.map((turn) => (
                    <article className="notebook-entry" id={`entry-${turn.id}`} key={turn.id}>
                      <span className="entry-status">
                        {labels[turn.evidenceStatus]}
                      </span>
                      <h3>{pack.questions[turn.questionIndex].display}</h3>
                      <blockquote>{turn.transcript}</blockquote>
                      <p>{turn.feedback}</p>
                      <div className="entry-sources">
                        {turn.sourceIds.map((id) => (
                          <button
                            key={id}
                            className="source-chip"
                            onClick={() => setPanel("sources")}
                          >
                            {id}
                          </button>
                        ))}
                      </div>
                      <button
                        className="text-button"
                        disabled={Boolean(busy) || recording || transcribing}
                        onClick={() => correct(turn)}
                      >
                        Correct this transcript
                      </button>
                    </article>
                  ))
                )}
                {state?.phase === "complete" && (
                  <div className="scope-note">
                    Next review:{" "}
                    {new Date(
                      Date.parse(state.turns.at(-1)!.createdAt) + 86400000,
                    ).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "long",
                    })}
                    . Based on this session’s completed application.
                  </div>
                )}
              </>
  );
  return (
    <div className="app-shell">
      <aside className="rail">
        <a className="brand" href="/" aria-label="Alfred home">
          <span className="brand-mark">a</span>
          <span>
            alfred<span className="brand-period">.</span>
          </span>
        </a>
        <p className="rail-caption">
          A little curiosity.
          <br />A deeper understanding.
        </p>
        <nav aria-label="Study navigation">
          <button
            className={!notebookPage && !panel ? "nav-item active" : "nav-item"}
            onClick={() => { if (notebookPage) window.location.href = "/studio"; else setPanel(null); }}
          >
            <Sparkles size={19} /> Study studio
          </button>
          <button
            className={notebookPage ? "nav-item active" : "nav-item"}
            onClick={() => { window.location.href = "/notebook"; }}
          >
            <NotebookPen size={19} /> Mistake notebook{" "}
            {entries.length > 0 && (
              <span className="count">{entries.length}</span>
            )}
          </button>
          <button
            className={panel === "sources" ? "nav-item active" : "nav-item"}
            onClick={() => setPanel("sources")}
          >
            <BookOpen size={19} /> Study material
          </button>
        </nav>
        <div className="rail-bottom">
          <div className="pack-label">YOUR PRACTICE PACK</div>
          <p>Keeping every solution</p>
          <span>Algebra · English / Hinglish</span>
          <button className="nav-item" onClick={() => setPanel("settings")}>
            <Settings2 size={18} /> Connections
          </button>
        </div>
      </aside>
      {notebookPage ? <main className="main notebook-page"><header className="topbar"><a href="/studio">Study studio</a><span>Mistake notebook</span></header><section className="notebook-page-content">{notebookContent}</section></main> : <main className="main">
        {(recording || speaking) && <div className="voice-notch-dock">
          <div
            className={`voice-notch ${recording ? "is-listening" : ""} ${voiceActive ? "is-active" : ""}`}
            style={{ "--voice-level": level } as CSSProperties}
          >
            <span className="notch-avatar" aria-hidden="true">
              a
            </span>
            <span className="notch-label" role="status">
              {voiceLabel}
            </span>
            {recording ? (
              <>
                <span className="voice-wave" aria-hidden="true">
                  {[0.4, 0.75, 1, 0.6, 0.9].map((scale, i) => (
                    <i
                      key={i}
                      style={{ height: `${4 + level * 24 * scale}px` }}
                    />
                  ))}
                </span>
                <span className="notch-timer">
                  {Math.floor(elapsed / 60)}:
                  {String(elapsed % 60).padStart(2, "0")}
                </span>
                <button
                  className="notch-action"
                  onClick={() => gesture.current?.finish()}
                  aria-label="Finish listening"
                >
                  <Check size={15} /> Done
                </button>
              </>
            ) : speaking ? (
              <button className="notch-action" onClick={stopSpeech}>
                <Square size={13} /> Stop
              </button>
            ) : (
              <button
                className="notch-action"
                disabled={!canRecord}
                onClick={() => gesture.current?.toggleHandsFree()}
                aria-label="Start hands-free microphone"
              >
                <Mic size={17} />
              </button>
            )}
          </div>
        </div>
        }<header className="topbar">
          <div>
            <a href="/" aria-label="Back to Alfred home">
              Alfred
            </a>
            <span className="divider">/</span>
            <span className="breadcrumb">Study studio</span>
          </div>
          <div className="top-actions">
            <button
              className="icon-button mobile-only"
              onClick={() => { window.location.href = "/notebook"; }}
              aria-label="Open notebook"
            >
              <NotebookPen size={19} />
            </button>
            <button className="text-button" onClick={() => setPanel("sources")}>
              <BookOpen size={17} /> Sources
            </button>
            <button
              className="icon-button"
              onClick={() => setPanel("settings")}
              aria-label="Connection settings"
            >
              <Settings2 size={19} />
            </button>
          </div>
        </header>
        <div className="studio">
          <div className="intro">
            <span className="eyebrow">TEACH TO UNDERSTAND</span>
            <h1>Let’s hear your thinking.</h1>
            <p>Take your time. Explain it in your own words.</p>
          </div>
          {!bootstrap && !error && (
            <div className="notice">Opening your study studio…</div>
          )}
          {bootstrap && !bootstrap.authenticated && (
            <div className="notice">
              <div>
                <strong>Your learning, remembered.</strong>
                <p>
                  Sign in to keep your attempts and corrections across sessions.
                </p>
              </div>
              <a
                className="primary-button"
                href="/signin-with-chatgpt?return_to=/studio"
                target="_top"
              >
                Open my studio
              </a>
            </div>
          )}
          {bootstrap?.authenticated && !bootstrap.configured.openai && (
            <div className="notice">
              <div>
                <strong>Connect your reasoning model</strong>
                <p>
                  Add your OpenAI key in the server configuration to begin live
                  practice.
                </p>
              </div>
              <button
                className="text-button"
                onClick={() => setPanel("settings")}
              >
                Connections
              </button>
            </div>
          )}
          {error && (
            <div className="error" role="alert">
              <span>{error}</span>
              <button
                className="icon-button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          )}
          <section className="question-card" aria-labelledby="question-title">
            <div className="card-heading">
              <span className="small-label">
                {state?.questionIndex === 1
                  ? "FRESH APPLICATION"
                  : state?.questionIndex === 2
                    ? "RECALL PRACTICE"
                    : "TODAY’S QUESTION"}
              </span>
              <span className="subject-tag">Real numbers</span>
            </div>
            <h2 id="question-title" className="equation">
              {question.display}
            </h2>
            <p>{question.prompt}</p>
            <div className="question-footer">
              <span>
                <ShieldCheck size={16} /> Exact solution checks
              </span>
              <button
                className="text-button"
                onClick={() => setPanel("sources")}
              >
                View study pack <ChevronDown size={15} />
              </button>
            </div>
          </section>
          {!session && bootstrap?.authenticated && (
            <div className="start-row">
              <button
                className="primary-button"
                disabled={Boolean(busy) || !bootstrap.configured.openai}
                onClick={start}
              >
                Start explaining
              </button>
              <p>One question at a time. Your progress is saved.</p>
            </div>
          )}
          {session && (
            <>
              {latest && (
                <section className="alfred-response" aria-live="polite">
                  <div className="response-avatar">a</div>
                  <div>
                    <div className="response-heading">
                      <strong>Alfred</strong>
                      <span>{labels[latest.evidenceStatus]}</span>
                    </div>
                    <p>{currentPrompt}</p>
                    <div className="response-controls">
                      {latest.sourceIds.map((id) => (
                        <button
                          key={id}
                          className="source-chip"
                          onClick={() => setPanel("sources")}
                        >
                          {id}
                        </button>
                      ))}
                      <button
                        className="text-button"
                        disabled={
                          recording ||
                          Boolean(busy) ||
                          !bootstrap?.configured.sarvam
                        }
                        onClick={() =>
                          speaking
                            ? stopSpeech()
                            : void playSpeech(currentPrompt)
                        }
                      >
                        {speaking ? (
                          <VolumeX size={16} />
                        ) : (
                          <Volume2 size={16} />
                        )}
                        {speaking ? "Interrupt" : "Read aloud"}
                      </button>
                    </div>
                  </div>
                </section>
              )}
              {state?.phase === "complete" && !draft ? (
                <section className="completion">
                  <span className="completion-icon">
                    <Check size={24} />
                  </span>
                  <h2>Understanding takes practice.</h2>
                  <p>
                    Your work is saved. Return tomorrow to check what you
                    remember, or try the recall question now.
                  </p>
                  <div className="button-row">
                    <button
                      className="primary-button"
                      disabled={disabled}
                      onClick={() =>
                        perform("Opening recall practice", async () => {
                          await mutate("revise");
                        })
                      }
                    >
                      Try recall practice
                    </button>
                    <button
                      className="secondary-button"
                      onClick={() => { window.location.href = "/notebook"; }}
                    >
                      Review notebook
                    </button>
                  </div>
                </section>
              ) : (
                <section
                  className={`composer-card ${recording ? "voice-listening" : ""}`}
                  style={{ "--voice-level": level } as CSSProperties}
                >
                  <div className="composer-heading">
                    <span className="small-label">YOUR EXPLANATION</span>
                    <span
                      className={`live-state ${recording ? "is-recording" : ""}`}
                      aria-live="polite"
                    >
                      {recording && <span className="record-dot" />}
                      {status}
                      {recording &&
                        ` · ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`}
                    </span>
                  </div>
                  <textarea
                    ref={composer}
                    aria-label="Your explanation or transcript"
                    placeholder="I would start by…"
                    value={text}
                    maxLength={6000}
                    readOnly={recording || transcribing || Boolean(draft)}
                    disabled={disabled}
                    onChange={(event) => setText(event.target.value)}
                  />
                  {audioPending && (
                    <div className="audio-retry">
                      <span>
                        A recording segment is waiting to be transcribed. It
                        stays in this tab until you retry.
                      </span>
                      <button
                        className="text-button"
                        disabled={transcribing}
                        onClick={() => {
                          setError("");
                          void drainSegments();
                        }}
                      >
                        Retry transcription
                      </button>
                    </div>
                  )}
                  <div className="composer-actions">
                    <div className="voice-actions">
                      <button
                        className={`mic-button ${recording ? "recording" : ""}`}
                        onClick={() => gesture.current?.toggleHandsFree()}
                        disabled={!recording && !canRecord}
                        aria-pressed={recording}
                        aria-keyshortcuts="Control+Shift+Z"
                        aria-label={
                          recording
                            ? "Finish recording"
                            : "Start hands-free microphone"
                        }
                      >
                        {recording ? (
                          <Square size={19} fill="currentColor" />
                        ) : (
                          <Mic size={21} />
                        )}
                      </button>
                      <span>
                        {recording
                          ? "Finish when you’re ready"
                          : "Speak hands-free"}
                      </span>
                    </div>
                    <button
                      className="primary-button"
                      onClick={interpret}
                      disabled={
                        disabled ||
                        recording ||
                        transcribing ||
                        audioPending ||
                        !text.trim() ||
                        Boolean(draft)
                      }
                    >
                      Review my explanation
                    </button>
                  </div>
                  <div className="voice-shortcut-help">
                    <span>
                      Hold <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd> to
                      speak. Release to finish.
                    </span>
                    <span>
                      Double-tap for hands-free. Keep this tab focused.
                    </span>
                  </div>
                  <div className="composer-note">
                    {recording
                      ? "Pauses are welcome. Alfred waits until you finish."
                      : "Check the transcript before your reasoning is assessed."}
                  </div>
                </section>
              )}
              {draft && (
                <section className="interpretation">
                  <div className="card-heading">
                    <h3>Did I understand you correctly?</h3>
                    <span className="subject-tag">
                      Awaiting your confirmation
                    </span>
                  </div>
                  <p>{draft.interpretation.summary}</p>
                  <dl>
                    <div>
                      <dt>Proposed solutions</dt>
                      <dd>
                        {draft.interpretation.solutions.length
                          ? draft.interpretation.solutions
                              .map((root) => `x = ${root}`)
                              .join(" or ")
                          : "No final solutions stated"}
                      </dd>
                    </div>
                    <div>
                      <dt>Your method</dt>
                      <dd>
                        {draft.interpretation.method.replaceAll("_", " ")}
                      </dd>
                    </div>
                    <div>
                      <dt>What you said about zero</dt>
                      <dd>
                        {draft.interpretation.zeroCase === "valid"
                          ? "Zero is a solution"
                          : draft.interpretation.zeroCase === "invalid"
                            ? "Zero is not a solution"
                            : draft.interpretation.zeroCase === "unsure"
                              ? "Uncertain"
                              : "Not discussed"}
                      </dd>
                    </div>
                  </dl>
                  {draft.interpretation.steps.length > 0 && (
                    <div className="parsed-steps">
                      {draft.interpretation.steps.map((step, index) => (
                        <div key={index}>
                          <code>{step.equation}</code>
                          <span>“{step.quote}”</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {draft.interpretation.ambiguous && (
                    <p className="ambiguity">
                      {draft.interpretation.clarification}
                    </p>
                  )}
                  <div className="button-row">
                    <button
                      className="primary-button"
                      disabled={disabled}
                      onClick={confirm}
                    >
                      <Check size={17} /> That’s what I meant
                    </button>
                    <button
                      className="secondary-button"
                      disabled={disabled}
                      onClick={() =>
                        perform("Reopening transcript", async () => {
                          await mutate("discard");
                          requestId.current = null;
                          composer.current?.focus();
                        })
                      }
                    >
                      Correct my words
                    </button>
                  </div>
                </section>
              )}
              <div className="session-controls">
                <button
                  className="text-button"
                  disabled={Boolean(busy) || recording || transcribing}
                  onClick={() => {
                    stopSpeech();
                    setPaused(!paused);
                  }}
                >
                  <Pause size={15} />
                  {paused ? "Resume session" : "Pause"}
                </button>
                <label className="voice-toggle">
                  <input
                    type="checkbox"
                    checked={voiceReplies}
                    onChange={(event) => {
                      setVoiceReplies(event.target.checked);
                      if (!event.target.checked) stopSpeech();
                    }}
                  />{" "}
                  Spoken replies
                </label>
                <button
                  className="text-button"
                  disabled={Boolean(busy) || recording || transcribing}
                  onClick={refresh}
                >
                  <RefreshCw size={15} /> Refresh saved work
                </button>
              </div>
              {state && state.turns.length > 0 && (
                <details className="history">
                  <summary>
                    Your session · {state.turns.length}{" "}
                    {state.turns.length === 1 ? "attempt" : "attempts"}
                    <ChevronDown size={16} />
                  </summary>
                  {state.turns.map((turn) => (
                    <article className="history-turn" key={turn.id}>
                      <div className="card-heading">
                        <span className="small-label">
                          {pack.questions[turn.questionIndex].display}
                        </span>
                        <button
                          className="text-button"
                          disabled={Boolean(busy) || recording || transcribing}
                          onClick={() => correct(turn)}
                        >
                          <RotateCcw size={14} /> Correct from here
                        </button>
                      </div>
                      <p className="student-quote">“{turn.transcript}”</p>
                      <p>{turn.feedback}</p>
                      <details className="evidence">
                        <summary>How this was checked</summary>
                        <p>{labels[turn.evidenceStatus]}</p>
                        <p>
                          Mathematical check: {turn.verification.status}.{" "}
                          {turn.verification.complete
                            ? "The proposed solution set is complete."
                            : "Completeness has not been established for the proposed answer."}
                        </p>
                        <p>
                          Next action:{" "}
                          {turn.decision.applied.replaceAll("_", " ")}.
                          Decisions confidence is an action-selection estimate.
                        </p>
                        <p>
                          Correcting this attempt removes it and all subsequent
                          dependent assessments from the active notebook.
                        </p>
                      </details>
                    </article>
                  ))}
                </details>
              )}
            </>
          )}
          <footer className="studio-footer">
            Stay curious. Make your reasoning visible.
          </footer>
        </div>
      </main>}
      {panel && (
        <div className="panel-backdrop" onClick={() => setPanel(null)}>
          <aside
            className={`side-panel${panel === "notebook" ? " notebook-panel" : ""}`}
            aria-label={panel}
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="panel-heading">
              <h2>
                {panel === "sources"
                  ? "Your study material"
                  : panel === "notebook"
                    ? "Mistake notebook"
                    : "Connections"}
              </h2>
              <button
                className="icon-button"
                aria-label="Close panel"
                onClick={() => setPanel(null)}
              >
                <X size={21} />
              </button>
            </div>
            {panel === "sources" && (
              <>
                <span className="eyebrow">
                  ALGEBRA PACK · VERSION {pack.version}
                </span>
                <h3>{pack.title}</h3>
                <p className="panel-intro">{pack.scope}</p>
                <div className="scope-note">
                  These are authored study notes for the prototype.
                  Subject-expert review is still pending.
                </div>
                {pack.sources.map((source) => (
                  <article className="source-card" key={source.id}>
                    <span className="source-chip">{source.id}</span>
                    <h3>{source.title}</h3>
                    <p>{source.text}</p>
                  </article>
                ))}
                <h3>Concept connections</h3>
                {pack.concepts.map((concept) => (
                  <p className="concept-line" key={concept.id}>
                    <span>{concept.title}</span>
                    <small>
                      Builds on {concept.prerequisite.replaceAll("-", " ")}
                    </small>
                  </p>
                ))}
              </>
            )}
            {panel === "settings" && (
              <>
                <p className="panel-intro">
                  Provider keys are read by the server. Audio is sent to Sarvam
                  for transcription; confirmed learning evidence is saved in
                  your account.
                </p>
                <div className="connection">
                  <strong>OpenAI Responses</strong>
                  <span>
                    {bootstrap?.configured.responsesModel || "gpt-6-luna"}
                  </span>
                  <em>
                    {bootstrap?.configured.openai
                      ? "Key configured"
                      : "Key required"}
                  </em>
                </div>
                <div className="connection">
                  <strong>OpenAI Decisions</strong>
                  <span>
                    {bootstrap?.configured.decisionsModel || "gpt-6-luna"}
                  </span>
                  <em>Uses your OpenAI key</em>
                </div>
                <div className="connection">
                  <strong>Sarvam voice</strong>
                  <span>Speech recognition and spoken replies</span>
                  <em>
                    {bootstrap?.configured.sarvam
                      ? "Key configured"
                      : "Key required · typing is available"}
                  </em>
                </div>
                <p className="scope-note">
                  For local development, save OPENAI_API_KEY and SARVAM_API_KEY
                  in .dev.vars and restart the server. For the hosted app,
                  configure the same names as runtime secrets.
                </p>
                <button className="secondary-button" onClick={refresh}>
                  Refresh connections
                </button>
                {session && (
                  <button
                    className="text-button new-session"
                    disabled={Boolean(busy) || recording || transcribing}
                    onClick={() => {
                      setPanel(null);
                      void start();
                    }}
                  >
                    Start another practice session
                  </button>
                )}
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Your saved work is preserved.";
}
