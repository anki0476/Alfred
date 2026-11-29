"use client";
// "How it works" as a live, silent preview of a Study Studio session: the "You" cursor picks the notes,
// names the topic and teaches it wrong; the "Alfred" cursor highlights the passage in the notes and
// challenges the reasoning. Everything is a mock-up: presses only change this preview's own state.
import { useEffect, useRef, useState } from "react";
import { ShowcasePointer, type CursorStep, type ShowcasePointerHandle } from "../showcase-pointer";
import { HOW_STEPS } from "./how-steps";
import "./studio-demo.css";

const PASSAGE = "Escape velocity is v = √(2GM/R). Setting ½mv² = GMm/R, the rocket’s mass m cancels out, so v doesn’t depend on how heavy the rocket is.";
const KEY = "the rocket’s mass m cancels out";
const WRONG = "A heavier rocket needs a bigger escape velocity, because it depends on the rocket’s mass.";
const fresh = { material: false, found: false, sent: "", reply: false, saved: false, topic: "", draft: "" };

export default function StudioDemo() {
  const pointer = useRef<ShowcasePointerHandle>(null);
  const figure = useRef<HTMLElement>(null);
  // Looping motion gets a pause control, stops while off-screen, and starts paused for reduced motion.
  const [paused, setPaused] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = figure.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [s, setS] = useState(fresh);
  const set = (patch: Partial<typeof fresh>) => setS((old) => ({ ...old, ...patch }));
  const step = s.reply ? 2 : s.found ? 1 : 0;

  const alfred: CursorStep[] = [
    { action: "hover", target: "#demo-passage" },
    { action: "select", target: "#demo-passage", start: PASSAGE.indexOf(KEY), end: PASSAGE.indexOf(KEY) + KEY.length },
    { action: "say", text: "Let’s look closer", duration: 1500 },
    { action: "call", run: () => set({ reply: true }) },
    { action: "wait", duration: 900 },
    { action: "call", run: () => set({ saved: true }) },
    { action: "wait", duration: 350 },   // let the chip render before pointing at it
    { action: "hover", target: "#demo-saved" },
    { action: "say", text: "Saved to your notebook", duration: 1600 },
    { action: "wait", duration: 1800 },
  ];
  const you: CursorStep[] = [
    { action: "wait", duration: 600 },
    { action: "hover", target: "#demo-material" },
    { action: "click", target: "#demo-material" },
    { action: "type", target: "#demo-topic", text: "escape velocity", delay: 70 },
    { action: "click", target: "#demo-find" },
    { action: "wait", duration: 700 },
    { action: "type", target: "#demo-draft", text: WRONG, delay: 32 },
    { action: "click", target: "#demo-finished" },
    { action: "say", text: "Finished!", duration: 1100 },
    { action: "move", to: { x: "62%", y: "96%" } },
    { action: "call", run: () => pointer.current?.run("alfred", alfred) },
  ];

  return (
    <div className="alfred-steps studio-demo-wrap">
      <figure ref={figure} className="studio-demo" aria-label="A preview of Alfred: a student picks their notes, teaches escape velocity wrongly, and Alfred highlights the passage in their notes and asks a question that exposes the gap.">
        <ShowcasePointer
          ref={pointer}
          loop
          playing={onScreen && !paused}
          loopDelay={2200}
          cursorSize={1.05}
          onCursorPress={({ target }) => {
            if (target.closest("#demo-material")) set({ material: true });
            if (target.closest("#demo-find")) set({ found: true });
            if (target.closest("#demo-finished")) setS((old) => ({ ...old, sent: old.draft, draft: "" }));
          }}
          onCycle={() => setS(fresh)}
          cursors={[
            { id: "you", name: "You", color: "#475cda", start: { x: "70%", y: "88%" }, script: you },
            { id: "alfred", name: "Alfred", color: "#3f8f5f", start: { x: "14%", y: "92%" }, script: [] },
          ]}
        >
          <div className="sd-window" aria-hidden="true">
            <div className="sd-bar"><i /><i /><i /><span>Study studio</span></div>
            <div className="sd-body">
              <div className={`sd-row ${s.material ? "is-done" : ""}`}>
                <span className="sd-label">1 · Your material</span>
                <button id="demo-material" type="button" tabIndex={-1} className={`sd-file ${s.material ? "is-chosen" : ""}`}>📄 Gravitation notes.pdf</button>
              </div>
              <div className={`sd-row ${s.found ? "is-done" : ""}`}>
                <span className="sd-label">2 · What will you teach?</span>
                <div className="sd-topic">
                  <input id="demo-topic" value={s.topic} onChange={(e) => set({ topic: e.target.value })} placeholder="Say or type a topic…" readOnly tabIndex={-1} />
                  <button id="demo-find" type="button" tabIndex={-1} className={s.material ? "" : "is-waiting"}>Find it</button>
                </div>
              </div>
              {/* Every part is laid out from the start (hidden until its turn), so the demo never changes height. */}
              <p id="demo-passage" className="sd-passage" data-show={s.found || undefined}>{PASSAGE}</p>
              <div className="sd-turn">
              <div className="sd-composer" data-show={(s.found && !s.sent) || undefined}>
                <textarea id="demo-draft" value={s.draft} onChange={(e) => set({ draft: e.target.value })} placeholder="Explain it in your own words…" rows={2} readOnly tabIndex={-1} />
                <button id="demo-finished" type="button" tabIndex={-1}>Finished</button>
              </div>
              <p className="sd-student" data-show={Boolean(s.sent) || undefined}>“{s.sent || WRONG}”</p>
              </div>
              <div className="sd-alfred" data-show={s.reply || undefined}>
                <span className="sd-verdict">Let’s look closer</span>
                <p>Write the energy equation for the rocket. If its mass m appears on both sides, what happens to it?</p>
                <span id="demo-saved" className="sd-saved" data-show={s.saved || undefined}>✓ Saved to Mistake Notebook · Revision to-do</span>
              </div>
            </div>
          </div>
        </ShowcasePointer>
        <button type="button" className="sd-pause" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>{paused ? "▶ Play demo" : "❚❚ Pause demo"}</button>
      </figure>
      <ol className="studio-demo-steps">
        {HOW_STEPS.map((h, i) => <li key={h.title} data-active={i === step ? "true" : undefined}><span aria-hidden="true">{h.mark}</span><div><h3>{h.title}</h3><p>{h.text}</p></div></li>)}
      </ol>
    </div>
  );
}
