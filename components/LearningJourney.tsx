"use client";
import {WorkspaceHeader} from "./WorkspaceHeader";
import { useEffect, useRef, useState } from "react";
import {
  syllabus,
  masteryLabel,
  type Learning,
  type Question,
  type Attempt,
} from "../lib/adaptive";
import { RetroComputer } from "./landing/RetroComputer";
import { LearningVoice } from "./LearningVoice";
import "./learning.css";
type Data = {
  version: number;
  state: Omit<Learning, "current"> & {
    current: Omit<Question, "expected"> | null;
  };
  memory: { at: string; quote: string; outcome: string; feedback: string }[];
};
export default function LearningJourney({studio=false}:{studio?:boolean}) {
  const [data, setData] = useState<Data | null>(null),
    [answer, setAnswer] = useState(""),
    [explanation, setExplanation] = useState(""),
    [busy, setBusy] = useState(""),
    [audioBusy, setAudioBusy] = useState(false),
    [error, setError] = useState(""),
    [speaking, setSpeaking] = useState(false);
  const request = useRef({ key: "", id: "" }),
    lock = useRef(false),
    player = useRef<HTMLAudioElement | null>(null),
    generation = useRef(0);
  const s = data?.state,
    q = s?.current,
    draft = s?.draft,
    last = s?.attempts.at(-1);
  useEffect(()=>{if(q && !draft && studio){try{sessionStorage.setItem('alfred.answer.'+q.id,JSON.stringify({answer,explanation}));}catch{}}},[q?.id,answer,explanation,draft,studio]);
  function stopSpeech() {
    generation.current++;
    player.current?.pause();
    player.current = null;
    setSpeaking(false);
  }
  useEffect(() => {
    void refresh();
    return () => {
      generation.current++;
      player.current?.pause();
    };
  }, []);
  async function refresh() {
    try {
      const r = await fetch("/api/learning");
      const result = (await r.json()) as Data & {
        error?: string;
        audio: string;
      };
      if (!r.ok)
        throw new Error(result.error || "The request could not complete.");
      setData(result);
      if (!result.state.draft && result.state.current) { try { const saved=JSON.parse(sessionStorage.getItem('alfred.answer.'+result.state.current.id)||'null'); if(saved){setAnswer(saved.answer||'');setExplanation(saved.explanation||'');} } catch {} }
      if (result.state.draft) {
        setAnswer(result.state.draft.answer);
        setExplanation(result.state.draft.explanation);
      }
    } catch (e) {
      setError(String(e));
    }
  }
  async function act(operation: string, extra: Record<string, unknown> = {}) {
    if (lock.current || !data || audioBusy) return;
    lock.current = true;
    setBusy(operation);
    setError("");
    stopSpeech();
    try {
      const r = await fetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation, version: data.version, ...extra }),
      });
      const result = (await r.json()) as Data & {
        error?: string;
        audio: string;
      };
      if (!r.ok)
        throw new Error(result.error || "The request could not complete.");
      setData(result);
      if (["next", "confirm"].includes(operation)) {
        if(q)try{sessionStorage.removeItem("alfred.answer."+q.id)}catch{}
        setAnswer("");
        setExplanation("");
        request.current = { key: "", id: "" };
      }
      if (operation === "correct") {
        const old = s?.attempts.find((t) => t.id === extra.attemptId);
        setAnswer(old?.answer || "");
        setExplanation(old?.explanation || "");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy("");
      lock.current = false;
    }
  }
  function interpret() {
    const key = JSON.stringify([q?.id, answer, explanation]);
    if (request.current.key !== key)
      request.current = { key, id: crypto.randomUUID() };
    void act("interpret", {
      answer,
      explanation,
      requestId: request.current.id,
    });
  }
  async function speak(text: string) {
    if (speaking) {
      stopSpeech();
      return;
    }
    const id = ++generation.current;
    setSpeaking(true);
    try {
      const r = await fetch("/api/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const result = (await r.json()) as Data & {
        error?: string;
        audio: string;
      };
      if (!r.ok)
        throw new Error(result.error || "The request could not complete.");
      if (id !== generation.current) return;
      player.current = new Audio("data:audio/wav;base64," + result.audio);
      player.current.onended = () => setSpeaking(false);
      await player.current.play();
    } catch (e) {
      if (id === generation.current) {
        setSpeaking(false);
        setError(String(e));
      }
    }
  }
  return (
    <div className="app-shell"><WorkspaceHeader active={studio?"/studio":"/learn"}/><main className="learning-shell">
      <header className="learning-heading">
        <span className="eyebrow">EXPLAIN · CHECK · REVISIT</span>
        <h1>{studio?"Let’s hear your thinking.":"Your understanding, connected."}</h1>{studio && <div className="studio-mascot"><RetroComputer sound={false} faceOnly /></div>}
        <p>{syllabus.title}</p>
        <p className="learning-muted">{syllabus.scope}</p>
      </header>
      {error && (
        <div role="alert" className="learning-error">
          {error}{" "}
          <button disabled={!!busy || audioBusy} onClick={() => void refresh()}>
            Refresh saved work
          </button>
        </div>
      )}
      {!data ? (
        <p role="status">Opening your learning record…</p>
      ) : (
        <>
          {!studio && <section className="learning-card">
            <div className="learning-row">
              <h2>
                {s!.diagnostic.length < 4
                  ? "Start with what you know"
                  : "Your learning map"}
              </h2>
              <span>Diagnostic: {s!.diagnostic.length} / 4 concepts</span>
            </div>
            <p className="learning-muted">
              Connections show prerequisites. Estimates use confirmed answer
              evidence; they are not exam grades or calibrated probabilities.
              Three successful explanations are needed for “demonstrated
              repeatedly”.
            </p>
            <div
              className="learning-graph"
              role="img"
              aria-label="Factorisation leads to zero-product rule; zero-product rule leads to valid division and completeness; valid division also leads to completeness."
            >
              <svg viewBox="0 0 800 100">
                <defs>
                  <marker
                    id="graph-arrow"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0 0L8 4L0 8" fill="currentColor" />
                  </marker>
                </defs>
                <g
                  stroke="currentColor"
                  fill="none"
                  markerEnd="url(#graph-arrow)"
                >
                  <path d="M150 40H235" />
                  <path d="M350 40H435" />
                  <path d="M550 40H635" />
                  <path d="M300 55Q500 120 685 55" />
                </g>
                <g fill="currentColor" textAnchor="middle" fontSize="14">
                  <text x="90" y="45">
                    Factorisation
                  </text>
                  <text x="295" y="45">
                    Zero product
                  </text>
                  <text x="495" y="45">
                    Valid division
                  </text>
                  <text x="710" y="45">
                    Completeness
                  </text>
                </g>
              </svg>
            </div>
            <div className="concept-grid">
              {syllabus.concepts.map((c) => {
                const m = s!.mastery[c.id as keyof Learning["mastery"]];
                return (
                  <article
                    key={c.id}
                    className={
                      q?.concept === c.id
                        ? "concept-node selected"
                        : "concept-node"
                    }
                  >
                    <h3>{c.name}</h3>
                    <small>
                      {c.prerequisites.length
                        ? "Builds on " +
                          c.prerequisites
                            .map(
                              (id) =>
                                syllabus.concepts.find((x) => x.id === id)!
                                  .name,
                            )
                            .join(" + ")
                        : "Starting concept"}
                    </small>
                    <progress
                      max={100}
                      value={m.score * 100}
                      aria-label={c.name + " evidence estimate"}
                    />
                    <strong>
                      {masteryLabel(m)}{" "}
                      {m.assessed > 0 && "· " + Math.round(m.score * 100) + "%"}
                    </strong>
                    <small>
                      {m.demonstrated} demonstrated / {m.assessed} assessed
                      attempts
                    </small>
                    {m.confirmed && (
                      <span className="learning-badge">
                        Confirmed reasoning gap
                      </span>
                    )}
                    {m.suspected && (
                      <span className="learning-badge">Follow-up needed</span>
                    )}
                    <small>
                      {m.dueAt
                        ? "Review " + new Date(m.dueAt).toLocaleString()
                        : "Review scheduled after assessment"}
                    </small>
                  </article>
                );
              })}
            </div>
          </section>}
          {studio ? <section
            className="learning-card"
            aria-label="Current learning activity"
          >
            {!q ? (
              <>
                <h2>
                  {s!.diagnostic.length === 0
                    ? "A four-question starting point"
                    : s!.diagnostic.length < 4
                      ? "Continue your diagnostic"
                      : "Choose the next useful question"}
                </h2>
                <p>
                  {s!.diagnostic.length < 4
                    ? "One question per concept, with your reasoning. Unclear explanations get another chance before they count."
                    : "Alfred prioritises follow-up probes, overdue reviews, weak concepts and their prerequisites."}
                </p>
                <button
                  className="primary-button"
                  disabled={!!busy || audioBusy}
                  onClick={() => void act("next")}
                >
                  {busy
                    ? "Preparing…"
                    : s!.diagnostic.length < 4
                      ? "Continue diagnostic"
                      : "Start targeted practice / due review"}
                </button>
              </>
            ) : (
              <>
                <div className="learning-row">
                  <span className="learning-badge">
                    {q.mode} ·{" "}
                    {
                      [
                        "",
                        "Foundation",
                        "Negative coefficients",
                        "Scaled transfer",
                      ][q.level]
                    }
                  </span>
                  <span>
                    {syllabus.concepts.find((c) => c.id === q.concept)?.name}
                  </span>
                </div>
                <p className="learning-muted">{q.why}</p>
                <h2 className="learning-question">{q.prompt}</h2>
                <fieldset disabled={!!busy || !!draft || audioBusy}>
                  <legend>Your answer</legend>
                  {q.options.map((option) => (
                    <label className="learning-option" key={option}>
                      <input
                        type="radio"
                        name="answer"
                        value={option}
                        checked={answer === option}
                        onChange={() => setAnswer(option)}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </fieldset>
                <label className="learning-explanation" htmlFor="reasoning">
                  Teach Alfred why your answer works
                </label>
                <textarea
                  id="reasoning"
                  rows={5}
                  maxLength={4000}
                  value={explanation}
                  readOnly={audioBusy || !!draft}
                  disabled={!!busy}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Explain the step and the assumption it relies on…"
                />
                <LearningVoice
                  disabled={!!busy || !!draft || speaking}
                  value={explanation}
                  onChange={setExplanation}
                  onBusy={setAudioBusy}
                />
                {!draft ? (
                  <button
                    className="primary-button"
                    disabled={
                      !!busy ||
                      audioBusy ||
                      !answer ||
                      explanation.trim().length < 10
                    }
                    onClick={interpret}
                  >
                    {busy
                      ? "Listening to your reasoning…"
                      : "Review my explanation"}
                  </button>
                ) : (
                  <div className="learning-confirm">
                    <h3>Did Alfred understand your reasoning?</h3>
                    <p>{draft.evidence.summary}</p>
                    {draft.evidence.quote && (
                      <blockquote>“{draft.evidence.quote}”</blockquote>
                    )}
                    <p>Selected answer: {draft.answer}</p>
                    <div className="learning-row">
                      <button
                        className="primary-button"
                        disabled={!!busy}
                        onClick={() =>
                          void act("confirm", { requestId: draft.id })
                        }
                      >
                        {busy ? "Checking…" : "Confirm and assess"}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={!!busy}
                        onClick={() => void act("discard")}
                      >
                        Correct my words
                      </button>
                    </div>
                  </div>
                )}
                {data.memory.length > 0 && (
                  <details>
                    <summary>What Alfred remembers about this concept</summary>
                    {data.memory.map((m, i) => (
                      <blockquote key={i}>
                        <small>
                          {new Date(m.at).toLocaleString()} ·{" "}
                          {m.outcome.replaceAll("_", " ")}
                        </small>
                        <p>“{m.quote || "No clear reasoning quote"}”</p>
                        <p>{m.feedback}</p>
                      </blockquote>
                    ))}
                  </details>
                )}
              </>
            )}
          </section> : <section className="learning-card"><h2>{q ? "Your practice is ready to continue" : "Put your understanding into practice"}</h2><p>Your diagnostic, explanations, reviews and progress all use the same learning record.</p><a className="primary-button" href="/studio">{q ? "Continue in study studio" : "Open study studio"}</a></section>}
          {last && !q && (
            <section
              className="learning-card learning-feedback"
              aria-live="polite"
            >
              <span className="learning-badge">
                {last.outcome.replaceAll("_", " ")}
              </span>
              <h2>
                {last.outcome === "demonstrated"
                  ? "That reasoning holds up."
                  : "Let’s make the reasoning clearer."}
              </h2>
              <p>{last.feedback}</p><p><a href="/notebook">Review in your mistake notebook</a> · <a href="/learn">See your learning map</a></p>
              <p>
                Evidence estimate: {Math.round(last.before * 100)}% to{" "}
                {Math.round(last.after * 100)}% · {last.source}
              </p>
              <button
                className="text-button"
                disabled={audioBusy}
                onClick={() => void speak(last.feedback)}
              >
                {speaking ? "Stop speaking" : "Read feedback aloud"}
              </button>
            </section>
          )}
          <section className="learning-card">
            <h2>Study notes</h2>
            <p className="learning-muted">
              Authored notes for this mini-syllabus. Independent subject-expert
              review is still pending.
            </p>
            {syllabus.concepts.map((c) => (
              <details key={c.id}>
                <summary>
                  {c.name} · {c.source}
                </summary>
                <p>{c.lesson}</p>
              </details>
            ))}
          </section>
          <section className="learning-card">
            <h2>Learning evidence</h2><p><a href="/notebook">Open your unified mistake notebook →</a></p>
            <p className="learning-muted">
              Correcting an attempt reopens it and removes all later dependent
              assessments, mastery changes and review dates. Your earlier
              evidence is preserved.
            </p>
            {s!.attempts.length === 0 ? (
              <p>Your confirmed explanations will appear here.</p>
            ) : (
              s!.attempts
                .slice()
                .reverse()
                .map((t) => (
                  <details key={t.id}>
                    <summary>
                      {
                        syllabus.concepts.find(
                          (c) => c.id === t.question.concept,
                        )?.name
                      }{" "}
                      · {t.outcome.replaceAll("_", " ")} ·{" "}
                      {new Date(t.at).toLocaleString()}
                    </summary>
                    <p>{t.question.prompt}</p>
                    <blockquote>{t.explanation}</blockquote>
                    <p>{t.feedback}</p>
                    <small>
                      {t.source} · Teaching action: {t.action}
                    </small>
                    <button
                      className="text-button"
                      disabled={!!busy || audioBusy}
                      onClick={() => void act("correct", { attemptId: t.id })}
                    >
                      Correct this attempt and rewind later work
                    </button>
                  </details>
                ))
            )}
          </section>
          <p className="learning-muted">
            Learning is saved to your account when signed in, otherwise to this
            browser’s visitor identity. Clearing cookies loses access to guest
            records.{" "}
            <a href="/signin-with-chatgpt?return_to=/learn">
              Sign in for an account learning record
            </a>
            .
          </p>
        </>
      )}
    </main></div>
  );
}
