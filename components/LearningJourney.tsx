"use client";
import {RetroComputer} from "./landing/RetroComputer";
import {WorkspaceHeader} from "./WorkspaceHeader";
import { useEffect, useRef, useState } from "react";
import {
  syllabus,
  diagnosticCount,
  masteryLabel,
  type Learning,
  type Question,
  type Attempt,
} from "../lib/adaptive";
import { LearningVoice } from "./LearningVoice";
import "./learning.css";
type Data = {
  version: number;
  state: Omit<Learning, "current"> & {
    current: Omit<Question, "expected"> | null;
  };
  memory: { at: string; quote: string; outcome: string; feedback: string }[];
};
const graphDepth:Record<string,number>={};
function depth(id:string):number {if(graphDepth[id]!==undefined)return graphDepth[id];const c=syllabus.concepts.find(c=>c.id===id)!;return graphDepth[id]=c.prerequisites.length?1+Math.max(...c.prerequisites.map(depth)):0;}
const graphRows:Record<number,number>={};
const graphNodes=syllabus.concepts.map((c,i)=>{const d=depth(c.id),row=graphRows[d]||0;graphRows[d]=row+1;return {...c,number:i+1,x:45+d*110,y:30+row*52};});
const graphHeight=Math.max(...graphNodes.map(n=>n.y))+30;
const graphWidth=Math.max(...graphNodes.map(n=>n.x))+55;
export default function LearningJourney() {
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
    <div className="app-shell"><WorkspaceHeader active="/learn"/><main className="learning-shell">
      <header className="learning-heading learning-heading-with-mascot"><div className="learning-heading-copy">
        <span className="eyebrow">EXPLAIN · CHECK · REVISIT</span>
        <h1>Your understanding, connected.</h1>
        <p>{syllabus.title}</p>
        <p className="learning-muted">{syllabus.scope} <a href={syllabus.sourceUrl} target="_blank" rel="noreferrer">Official syllabus</a></p>
      </div><div className="studio-mascot learning-mascot"><RetroComputer sound={false} faceOnly /></div></header>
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
          <section className="learning-card">
            <div className="learning-row">
              <h2>
                {s!.diagnostic.length < diagnosticCount
                  ? "Start with what you know"
                  : "Your learning map"}
              </h2>
              <span>Diagnostic: {s!.diagnostic.length} / {diagnosticCount} supported concepts</span>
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
              aria-label="Full CBSE Class 10 Maths prerequisite graph. Numbered nodes match the concept cards below; solid nodes have AI-guided text practice and outlined nodes are mapped only."
            >
              <svg viewBox={`0 0 ${graphWidth} ${graphHeight}`}>
                <defs><marker id="graph-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8" fill="currentColor"/></marker></defs>
                <g stroke="currentColor" fill="none" opacity="0.3" markerEnd="url(#graph-arrow)">{graphNodes.flatMap(node=>node.prerequisites.map(id=>{const from=graphNodes.find(n=>n.id===id)!;return <path key={id+node.id} d={`M${from.x+16} ${from.y}L${node.x-18} ${node.y}`}/>;}))}</g>
                {graphNodes.map(node=><g key={node.id}><title>{node.number}. {node.name}: {node.supported?"AI-guided text practice":"not supported"}. Prerequisites: {node.prerequisites.map(id=>syllabus.concepts.find(c=>c.id===id)!.name).join(", ")||"none in this map"}</title><circle cx={node.x} cy={node.y} r="16" fill={node.supported?"var(--accent)":"var(--background)"} stroke="currentColor"/><text x={node.x} y={node.y+5} textAnchor="middle" fontSize="13" fill={node.supported?"white":"currentColor"}>{node.number}</text></g>)}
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
                    <h3>{syllabus.concepts.indexOf(c)+1}. {c.name}</h3><small>{c.unit} · {c.supported ? "AI-guided · text practice" : "Not supported — mapped only"}</small><small>{c.coverage}</small>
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
                      {c.supported ? masteryLabel(m) : "Not assessed · unavailable"}{" "}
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
                        : c.supported ? "Review scheduled after assessment" : "No assessment or review available"}
                    </small>
                  </article>
                );
              })}
            </div>
          </section>
          <section
            className="learning-card"
            aria-label="Current learning activity"
          >
            {!q ? (
              <>
                <h2>
                  {s!.diagnostic.length === 0
                    ? "A baseline across supported concepts"
                    : s!.diagnostic.length < diagnosticCount
                      ? "Continue your diagnostic"
                      : "Choose the next useful question"}
                </h2>
                <p>
                  {s!.diagnostic.length < diagnosticCount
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
                    : s!.diagnostic.length < diagnosticCount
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
          </section>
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
              <p>{last.feedback}</p>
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
              Your latest AI-guided feedback for each concept. Alfred uses CBSE source context and your confirmed explanations.
            </p>
            {syllabus.concepts.map((c) => (
              <details key={c.id}>
                <summary>
                  {c.name} · {c.source}
                </summary>
                <p>{s!.attempts.filter(t=>t.question.concept===c.id).at(-1)?.feedback || c.coverage}</p>
              </details>
            ))}
          </section>
          <section className="learning-card">
            <h2>Learning evidence & mistake notebook</h2>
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
