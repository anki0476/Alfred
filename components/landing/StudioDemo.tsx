"use client";
// "How it works" as a live, silent preview of a Study Studio session: the "You" cursor picks the notes,
// names the topic and teaches it wrong; the "Alfred" cursor highlights the passage in the notes and
// challenges the reasoning. Several sessions (subjects, English and Hindi) play one after another.
// Everything is a mock-up: presses only change this preview's own state.
import { useEffect, useRef, useState } from "react";
import { ShowcasePointer, type CursorStep, type ShowcasePointerHandle } from "../showcase-pointer";
import { HOW_STEPS } from "./how-steps";
import "./studio-demo.css";

type Scenario = {
  tag: string; lang: "en" | "hi"; file: string; topic: string; passage: string; key: string; wrong: string;
  verdict: string; reply: string; saved: string; youSays: string; alfredSays: string; alfredSaved: string;
};
const SCENARIOS: Scenario[] = [
  {
    tag: "Physics", lang: "en", file: "Gravitation notes.pdf", topic: "escape velocity",
    passage: "Escape velocity is v = √(2GM/R). Setting ½mv² = GMm/R, the rocket’s mass m cancels out, so v doesn’t depend on how heavy the rocket is.",
    key: "the rocket’s mass m cancels out",
    wrong: "A heavier rocket needs a bigger escape velocity, because it depends on the rocket’s mass.",
    verdict: "Let’s look closer", reply: "Write the energy equation for the rocket. If its mass m appears on both sides, what happens to it?",
    saved: "✓ Saved to Mistake Notebook · Revision to-do", youSays: "Finished!", alfredSays: "Let’s look closer", alfredSaved: "Saved to your notebook",
  },
  {
    tag: "हिंदी · Physics", lang: "hi", file: "गुरुत्वाकर्षण नोट्स.pdf", topic: "पलायन वेग",
    passage: "पलायन वेग v = √(2GM/R) है। ½mv² = GMm/R रखने पर रॉकेट का द्रव्यमान m कट जाता है, इसलिए v रॉकेट के भार पर निर्भर नहीं करता।",
    key: "रॉकेट का द्रव्यमान m कट जाता है",
    wrong: "भारी रॉकेट को ज़्यादा पलायन वेग चाहिए, क्योंकि यह रॉकेट के द्रव्यमान पर निर्भर करता है।",
    verdict: "ध्यान से देखिए", reply: "रॉकेट का ऊर्जा समीकरण लिखिए। अगर द्रव्यमान m दोनों तरफ़ आता है, तो उसका क्या होता है?",
    saved: "✓ मिस्टेक नोटबुक में सेव · रिवीज़न टू-डू", youSays: "हो गया!", alfredSays: "ध्यान से देखिए", alfredSaved: "नोटबुक में सेव किया",
  },
  {
    tag: "Maths", lang: "en", file: "Quadratic equations.md", topic: "solving x² = 3x",
    passage: "Dividing both sides by x is only allowed when x ≠ 0, so it throws away the root x = 0. Factorise instead: x(x − 3) = 0, so x = 0 or x = 3.",
    key: "it throws away the root x = 0",
    wrong: "In x² = 3x I just divide both sides by x, so the only answer is x = 3.",
    verdict: "Let’s look closer", reply: "Try x = 0 in x² = 3x. Is it a solution? What did dividing by x assume?",
    saved: "✓ Saved to Mistake Notebook · Revision to-do", youSays: "Finished!", alfredSays: "Let’s look closer", alfredSaved: "Saved to your notebook",
  },
  {
    tag: "Biology", lang: "en", file: "Photosynthesis chapter.pdf", topic: "how plants get food",
    passage: "Plants make their own food: photosynthesis builds glucose from carbon dioxide and water using light. The soil supplies water and minerals, not food.",
    key: "The soil supplies water and minerals, not food",
    wrong: "Plants get their food from the soil, absorbing it through their roots.",
    verdict: "Let’s look closer", reply: "Glucose is made of carbon. Where does a leaf get carbon from, the soil or the air?",
    saved: "✓ Saved to Mistake Notebook · Revision to-do", youSays: "Finished!", alfredSays: "Let’s look closer", alfredSaved: "Saved to your notebook",
  },
];
const fresh = { material: false, found: false, sent: "", reply: false, saved: false, topic: "", draft: "" };
type DemoState = typeof fresh;

/** The mock studio window body. `live` carries the ids the cursors target; sizer copies reserve height. */
function Body({ sc, s, live, set }: { sc: Scenario; s: DemoState; live: boolean; set?: (patch: Partial<DemoState>) => void }) {
  const show = (on: boolean) => (live ? on || undefined : true);
  const id = (name: string) => (live ? name : undefined);
  return <div className={`sd-body ${live ? "" : "sd-sizer"}`} lang={sc.lang} aria-hidden={live ? undefined : true}>
    <div className={`sd-row ${s.material ? "is-done" : ""}`}>
      <span className="sd-label">1 · Your material</span>
      <button id={id("demo-material")} type="button" tabIndex={-1} className={`sd-file ${s.material ? "is-chosen" : ""}`}>📄 {sc.file}</button>
    </div>
    <div className={`sd-row ${s.found ? "is-done" : ""}`}>
      <span className="sd-label">2 · What will you teach?</span>
      <div className="sd-topic">
        <input id={id("demo-topic")} value={live ? s.topic : sc.topic} onChange={(e) => set?.({ topic: e.target.value })} placeholder="Say or type a topic…" readOnly tabIndex={-1} />
        <button id={id("demo-find")} type="button" tabIndex={-1} className={s.material || !live ? "" : "is-waiting"}>Find it</button>
      </div>
    </div>
    <p id={id("demo-passage")} className="sd-passage" data-show={show(s.found)}>{sc.passage}</p>
    <div className="sd-turn">
      <div className="sd-composer" data-show={live ? (s.found && !s.sent) || undefined : undefined}>
        <textarea id={id("demo-draft")} value={live ? s.draft : ""} onChange={(e) => set?.({ draft: e.target.value })} placeholder="Explain it in your own words…" rows={2} readOnly tabIndex={-1} />
        <button id={id("demo-finished")} type="button" tabIndex={-1}>Finished</button>
      </div>
      <p className="sd-student" data-show={show(Boolean(s.sent))}>“{s.sent || sc.wrong}”</p>
    </div>
    <div className="sd-alfred" data-show={show(s.reply)}>
      <span className="sd-verdict">{sc.verdict}</span>
      <p>{sc.reply}</p>
      <span id={id("demo-saved")} className="sd-saved" data-show={show(s.saved)}>{sc.saved}</span>
    </div>
  </div>;
}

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
  const [index, setIndex] = useState(0);
  const sc = SCENARIOS[index];
  const [s, setS] = useState(fresh);
  const set = (patch: Partial<DemoState>) => setS((old) => ({ ...old, ...patch }));
  const step = s.reply ? 2 : s.found ? 1 : 0;
  const next = () => { setS(fresh); setIndex((i) => (i + 1) % SCENARIOS.length); };
  const jump = (i: number) => { setS(fresh); setIndex(i); setPaused(false); };
  // What is happening right now, in a few words (shown beside the demo).
  const stage = s.saved ? 4 : s.reply ? 3 : s.sent ? 2 : s.found ? 1 : 0;
  const caption = ["You pick your notes and name the topic", "You explain it in your own words", "Alfred checks it against your notes", "Alfred asks a question that exposes the gap", "The gap goes to your Mistake Notebook"][stage];

  const alfred: CursorStep[] = [
    { action: "hover", target: "#demo-passage" },
    { action: "select", target: "#demo-passage", start: sc.passage.indexOf(sc.key), end: sc.passage.indexOf(sc.key) + sc.key.length },
    { action: "say", text: sc.alfredSays, duration: 1500 },
    { action: "call", run: () => set({ reply: true }) },
    { action: "wait", duration: 900 },
    { action: "call", run: () => set({ saved: true }) },
    { action: "wait", duration: 350 },   // let the chip render before pointing at it
    { action: "hover", target: "#demo-saved" },
    { action: "say", text: sc.alfredSaved, duration: 1600 },
    { action: "wait", duration: 1800 },
  ];
  const you: CursorStep[] = [
    { action: "wait", duration: 600 },
    { action: "hover", target: "#demo-material" },
    { action: "click", target: "#demo-material" },
    { action: "type", target: "#demo-topic", text: sc.topic, delay: 70 },
    { action: "click", target: "#demo-find" },
    { action: "wait", duration: 700 },
    { action: "type", target: "#demo-draft", text: sc.wrong, delay: 32 },
    { action: "click", target: "#demo-finished" },
    { action: "say", text: sc.youSays, duration: 1100 },
    { action: "move", to: { x: "62%", y: "96%" } },
    { action: "call", run: () => pointer.current?.run("alfred", alfred) },
    { action: "wait", duration: 1600 },
    // Then the next session starts (a fresh run of the cursors, keyed by the session).
    { action: "call", run: next },
  ];

  return (
    <div className="alfred-steps studio-demo-wrap">
      <aside className="sd-sessions" aria-label="Demo sessions">
        <span className="sd-sessions-title">Watch Alfred in</span>
        <ul>
          {SCENARIOS.map((x, i) => <li key={x.tag}>
            <button type="button" aria-current={i === index ? "true" : undefined} onClick={() => jump(i)}>
              <span className="sd-sessions-name">{x.tag}</span>
              <span className="sd-sessions-topic" lang={x.lang}>{x.topic}</span>
              {i === index && <span className="sd-sessions-bar" aria-hidden="true"><i style={{ width: `${(stage + 1) * 20}%` }} /></span>}
            </button>
          </li>)}
        </ul>
        <p className="sd-sessions-caption" aria-live="polite">{caption}</p>
      </aside>
      <figure ref={figure} className="studio-demo" aria-label="A preview of Alfred, in several subjects and in Hindi: a student picks their notes, teaches a topic wrongly, and Alfred highlights the passage in their notes and asks a question that exposes the gap.">
        <ShowcasePointer
          key={index}
          ref={pointer}
          loop={false}
          playing={onScreen && !paused}
          cursorSize={1.05}
          onCursorPress={({ target }) => {
            if (target.closest("#demo-material")) set({ material: true });
            if (target.closest("#demo-find")) set({ found: true });
            if (target.closest("#demo-finished")) setS((old) => ({ ...old, sent: old.draft, draft: "" }));
          }}
          cursors={[
            { id: "you", name: "You", color: "#475cda", start: { x: "70%", y: "88%" }, script: you },
            { id: "alfred", name: "Alfred", color: "#3f8f5f", start: { x: "14%", y: "92%" }, script: [] },
          ]}
        >
          <div className="sd-window" aria-hidden="true">
            <div className="sd-bar"><i /><i /><i /><span>Study studio</span>
              <span className="sd-scenario">{SCENARIOS.map((x, i) => <b key={x.tag} data-on={i === index || undefined} title={x.tag} />)}<em>{sc.tag}</em></span>
            </div>
            {/* All sessions are laid out invisibly in the same cell, so the window is as tall as the longest one and never jumps. */}
            <div className="sd-stack">
              <Body sc={sc} s={s} live set={set} />
              {SCENARIOS.map((x) => <Body key={x.tag} sc={x} s={{ ...fresh, material: true, found: true, sent: x.wrong, reply: true, saved: true }} live={false} />)}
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
