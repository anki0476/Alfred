"use client";
// Pomodoro timer in the header: focus → short break, with a long break after every 4 focus sessions.
// State lives in localStorage (an absolute end time), so it keeps counting across pages and tabs.
import { useEffect, useRef, useState } from "react";
import { Timer, Play, Pause, RotateCcw, SkipForward, X } from "lucide-react";
import { voiceSound } from "../lib/voice-sounds";
import "./pomodoro.css";

type Mode = "focus" | "break" | "long";
type State = { mode: Mode; running: boolean; endsAt: number | null; remaining: number; done: number; focusMin: number; breakMin: number };
const KEY = "alfred-pomodoro";
const LONG_MIN = 15;
const labels: Record<Mode, string> = { focus: "Focus", break: "Short break", long: "Long break" };
const minutes = (s: State, mode: Mode) => (mode === "focus" ? s.focusMin : mode === "break" ? s.breakMin : LONG_MIN);
const fresh = (focusMin = 25, breakMin = 5): State => ({ mode: "focus", running: false, endsAt: null, remaining: focusMin * 60000, done: 0, focusMin, breakMin });
const fmt = (ms: number) => { const total = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`; };

function load(): State {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "null") as State | null; if (v && v.mode && typeof v.remaining === "number") return v; } catch {}
  return fresh();
}
function save(s: State) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
const leftOf = (s: State, now = Date.now()) => (s.running && s.endsAt ? s.endsAt - now : s.remaining);

/** Voice and other parts of the app can control the timer: dispatch `alfred:pomodoro-command` with { action }. */
export function pomodoroCommand(action: "start" | "pause" | "reset") {
  window.dispatchEvent(new CustomEvent("alfred:pomodoro-command", { detail: { action } }));
}

export function PomodoroTimer() {
  const [state, setState] = useState<State | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const baseTitle = useRef("");

  const commit = (next: State) => { setState(next); save(next); };

  useEffect(() => {
    baseTitle.current = document.title.replace(/^\d\d:\d\d · (Focus|Break) — /, "");
    setState(load());
    const sync = (e: StorageEvent) => { if (e.key === KEY) setState(load()); };
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("storage", sync); document.title = baseTitle.current; };
  }, []);

  // Tick once a second while running; finish a phase when it reaches zero.
  useEffect(() => {
    if (!state?.running) return;
    const tick = setInterval(() => {
      const t = Date.now(); setNow(t);
      const s = load();
      if (s.running && s.endsAt && s.endsAt - t <= 0) {
        voiceSound("timer");
        if (s.mode === "focus") {
          const done = s.done + 1, mode: Mode = done % 4 === 0 ? "long" : "break", ms = minutes(s, mode) * 60000;
          commit({ ...s, done, mode, running: true, endsAt: t + ms, remaining: ms }); // breaks start on their own
          window.dispatchEvent(new CustomEvent("alfred:pomodoro", { detail: { event: "focus-end", breakMinutes: minutes(s, mode) } }));
        } else {
          commit({ ...s, mode: "focus", running: false, endsAt: null, remaining: s.focusMin * 60000 }); // focus waits for you
          window.dispatchEvent(new CustomEvent("alfred:pomodoro", { detail: { event: "break-end" } }));
        }
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [state?.running, state?.mode, state?.endsAt]);

  // Tab title shows the countdown while running.
  useEffect(() => {
    if (!state) return;
    document.title = state.running ? `${fmt(leftOf(state, now))} · ${state.mode === "focus" ? "Focus" : "Break"} — ${baseTitle.current}` : baseTitle.current;
  }, [state, now]);

  const start = () => { const s = state ?? load(); commit({ ...s, running: true, endsAt: Date.now() + s.remaining }); setNow(Date.now()); };
  const pause = () => { const s = state ?? load(); commit({ ...s, running: false, endsAt: null, remaining: Math.max(0, leftOf(s)) }); };
  const reset = () => { const s = state ?? load(); commit(fresh(s.focusMin, s.breakMin)); };
  const skip = () => { const s = state ?? load(); const mode: Mode = s.mode === "focus" ? ((s.done + 1) % 4 === 0 ? "long" : "break") : "focus"; const ms = minutes(s, mode) * 60000; commit({ ...s, mode, done: s.mode === "focus" ? s.done + 1 : s.done, running: false, endsAt: null, remaining: ms }); };
  const preset = (focusMin: number, breakMin: number) => commit({ ...fresh(focusMin, breakMin), done: state?.done ?? 0 });

  // Voice commands from the Studio.
  const handlers = useRef({ start, pause, reset });
  handlers.current = { start, pause, reset };
  useEffect(() => {
    const onCommand = (e: Event) => { const action = (e as CustomEvent<{ action: "start" | "pause" | "reset" }>).detail?.action; if (action) handlers.current[action](); };
    window.addEventListener("alfred:pomodoro-command", onCommand);
    return () => window.removeEventListener("alfred:pomodoro-command", onCommand);
  }, []);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  if (!state) return <div className="pomodoro" aria-hidden="true" />;
  const left = leftOf(state, now);
  const total = minutes(state, state.mode) * 60000;
  const progress = Math.min(1, Math.max(0, 1 - left / total));
  const active = state.running || left < total;

  return (
    <div className="pomodoro" ref={box}>
      <button className={`workspace-settings pomodoro-pill mode-${state.mode}${state.running ? " is-running" : ""}`} aria-expanded={open} aria-label={`Pomodoro timer: ${labels[state.mode]} ${fmt(left)}`} title="Pomodoro timer" onClick={() => setOpen(!open)}>
        <Timer size={18} />{active && <span className="pomodoro-time">{fmt(left)}</span>}
      </button>
      {open && <div className="pomodoro-pop" role="dialog" aria-label="Pomodoro timer">
        <div className="pomodoro-head"><strong>{labels[state.mode]}</strong><button className="icon-button" aria-label="Close timer" onClick={() => setOpen(false)}><X size={16} /></button></div>
        <div className="pomodoro-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" className="pomodoro-track" /><circle cx="60" cy="60" r="52" className="pomodoro-progress" pathLength={1} style={{ strokeDashoffset: 1 - progress }} /></svg>
          <span className="pomodoro-big">{fmt(left)}</span>
        </div>
        <div className="pomodoro-dots" aria-label={`${state.done % 4} of 4 focus sessions this round`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < state.done % 4 ? "on" : ""} />)}</div>
        <div className="pomodoro-actions">
          {state.running ? <button className="primary-button" onClick={pause}><Pause size={16} /> Pause</button> : <button className="primary-button" onClick={start}><Play size={16} /> {left < total ? "Resume" : "Start"}</button>}
          <button className="secondary-button" onClick={reset} aria-label="Reset timer"><RotateCcw size={15} /></button>
          <button className="secondary-button" onClick={skip} aria-label="Skip to next phase"><SkipForward size={15} /></button>
        </div>
        <div className="pomodoro-presets">
          {[[25, 5], [50, 10]].map(([f, b]) => <button key={f} aria-pressed={state.focusMin === f} onClick={() => preset(f, b)}>{f} / {b}</button>)}
        </div>
        <p className="pomodoro-note">Say “start timer” or “pause timer” in Study Studio.</p>
      </div>}
    </div>
  );
}
