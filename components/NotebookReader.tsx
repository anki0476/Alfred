"use client";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { isOpen, type NotebookEntry } from "../lib/notebook";
// Voice note of the explanation that had the mistake (audio player loads as its own chunk).
const MistakeVoiceNote = lazy(() => import("./MistakeVoiceNote"));

type Actions = { onRevisit?: (e: NotebookEntry) => void; onResolve?: (e: NotebookEntry) => void; onReopen?: (e: NotebookEntry) => void; onDelete?: (e: NotebookEntry) => void; busy?: boolean };

function EntryActions({ entry, onRevisit, onResolve, onReopen, onDelete, busy }: Actions & { entry: NotebookEntry }) {
  return <div className="button-row">
    {isOpen(entry) && entry.sources.length > 0 && onRevisit && <button disabled={busy} onClick={() => onRevisit(entry)}>{entry.resolvedBy === "self" ? "Prove it with a fresh question" : "Practise this again"}</button>}
    {!entry.resolved && onResolve && <button disabled={busy} onClick={() => onResolve(entry)}>Mark as understood</button>}
    {entry.resolved && onReopen && <button disabled={busy} onClick={() => onReopen(entry)}>Reopen</button>}
    {onDelete && <button disabled={busy} onClick={() => onDelete(entry)}>Delete</button>}
  </div>;
}

export function NotebookReader({ entries, initialPage, onClose, ...actions }: Actions & { entries: NotebookEntry[]; initialPage: number; onClose: () => void }) {
  const [webView, setWebView] = useState(true);
  useEffect(() => { try { setWebView(localStorage.getItem("alfred-notebook-view") !== "reader"); } catch {} }, []);
  const changeView = (web: boolean) => { setWebView(web); try { localStorage.setItem("alfred-notebook-view", web ? "web" : "reader"); } catch {} };
  const viewSwitch = <div className="notebook-view-switch" role="group" aria-label="Notebook layout"><button aria-pressed={!webView} onClick={() => changeView(false)}>Page reader</button><button aria-pressed={webView} onClick={() => changeView(true)}>Webpage</button></div>;
  const total = Math.max(2, entries.length * 2 + 1);
  const [page, setPage] = useState(Math.min(initialPage, total - 1));
  const [direction, setDirection] = useState("next");
  const [zoom, setZoom] = useState(100);
  const paper = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { close.current?.focus(); }, []);
  useEffect(() => { paper.current?.scrollTo(0, 0); }, [page]);
  const go = (next: number) => { setDirection(next > page ? "next" : "previous"); setPage(Math.max(0, Math.min(total - 1, next))); };
  const entry = page > 0 ? entries[Math.floor((page - 1) / 2)] ?? null : null;
  const reflection = page > 0 && page % 2 === 0;
  const empty = <div className="notebook-web-empty"><h2>Room for new understanding.</h2><p>When Alfred spots a gap in your explanation, it lands here with your words and the right idea from your source.</p><a href="/studio">Go to Study Studio</a></div>;

  if (webView) return <section className="notebook-web" aria-label="Mistake notebook" onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
    <header className="notebook-web-toolbar"><button ref={close} onClick={onClose}>Close notebook</button>{viewSwitch}</header>
    <h1>Mistake notebook</h1><p className="notebook-web-intro">Your thinking, the right idea from your source, and what to practise next.</p>
    {!entries.length ? empty : entries.map((item, index) => <article className="notebook-web-entry" key={item.id}>
      <span className="eyebrow">ENTRY {index + 1}{item.topic ? ` · ${item.topic}` : ""}</span>
      <h2>{item.title}</h2>
      <p className="reader-date">{new Date(item.at).toLocaleDateString()}{item.material ? ` · ${item.material}` : ""}</p>
      <div className="notebook-web-columns">
        <section><h3>What I said</h3><blockquote>{item.explanation}</blockquote></section>
        <section><h3>The right idea</h3><p>{item.feedback}</p><p className="notebook-web-status">{item.status}</p>
          {item.sources.length > 0 && <details><summary>From your source</summary>{item.sources.map((s, i) => <aside key={i}><h4>{s.title}</h4><p>{s.text}</p></aside>)}</details>}
          <EntryActions entry={item} {...actions} />
        </section>
      </div>
      <Suspense fallback={null}><MistakeVoiceNote id={item.id} /></Suspense>
    </article>)}
  </section>;

  return <section className="notebook-reader" aria-label="Mistake notebook reader" onKeyDown={(event) => {
    if ((event.target as HTMLElement).matches("input,select,textarea")) return;
    if (event.key === "ArrowRight") { event.preventDefault(); go(page + 1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); go(page - 1); }
    if (event.key === "Escape") onClose();
  }}>
    <header className="reader-toolbar">
      <button ref={close} onClick={onClose}>← Close notebook</button>
      {viewSwitch}<span aria-live="polite">Page {page + 1} of {total}</span>
      <label>Zoom <select value={zoom} onChange={(event) => setZoom(Number(event.target.value))}>{[75, 100, 125, 150].map((value) => <option key={value} value={value}>{value}%</option>)}</select></label>
    </header>
    <div className="reader-scroll" ref={paper}>
      <article key={page} className={`reader-paper turn-${direction}`} style={{ width: `${zoom * 6.4}px` }}>
        {page === 0 ? <img className="reader-cover" src="/images/mistake-notebook-cover.png" alt="Mistake Notebook — Alfred" width={1024} height={1536} decoding="async" /> : entry ? <div className="reader-page-content">
          <span className="eyebrow">ENTRY {Math.floor((page - 1) / 2) + 1} · {reflection ? "THE RIGHT IDEA" : "WHAT I SAID"}</span>
          <h1>{entry.title}</h1>
          <p className="reader-date">{new Date(entry.at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</p>
          {reflection ? <><h2>What to revisit</h2><p>{entry.feedback}</p><p>{entry.status}</p><EntryActions entry={entry} {...actions} />{entry.sources.map((s, i) => <aside key={i}><h3>{s.title}</h3><p>{s.text}</p></aside>)}</>
            : <><h2>In my own words</h2><blockquote>{entry.explanation}</blockquote><Suspense fallback={null}><MistakeVoiceNote id={entry.id} /></Suspense><p className="reader-footnote">Turn the page for the right idea from your source.</p></>}
        </div> : <div className="reader-page-content"><span className="eyebrow">A FRESH PAGE</span>{empty}</div>}
        <footer className="reader-folio">alfred. <span>{page + 1}</span></footer>
      </article>
    </div>
    <nav className="reader-pagination" aria-label="Notebook pages"><button disabled={page === 0} onClick={() => go(page - 1)}>← Previous page</button><label>Go to page <select value={page} onChange={(event) => go(Number(event.target.value))}>{Array.from({ length: total }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}</select></label><button disabled={page === total - 1} onClick={() => go(page + 1)}>Next page →</button></nav>
  </section>;
}
