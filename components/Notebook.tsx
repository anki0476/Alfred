"use client";
import { lazy, Suspense, useEffect, useState } from "react";
import { WorkspaceHeader } from "./WorkspaceHeader";
// The 3D notebook (three.js) downloads alongside the entries instead of blocking the page.
const showcaseChunk = () => import("./ui/books-showcase");
const BooksShowcase = lazy(() => showcaseChunk().then((m) => ({ default: m.BooksShowcase })));
import { NotebookReader } from "./NotebookReader";
import { isOpen, type NotebookEntry } from "../lib/notebook";
import { NOTEBOOK_CHANGED, notifyNotebookChanged } from "../lib/study-todo";
import { deleteVoiceNote } from "../lib/voice-notes";
const StudyTodo = lazy(() => import("./StudyTodo"));
import "./notebook.css";

export default function Notebook() {
  const [entries, setEntries] = useState<NotebookEntry[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState<number | null>(null);
  async function refresh() {
    try { const r = await fetch("/api/notebook"); const v = await r.json() as { entries: NotebookEntry[]; error?: string }; if (!r.ok) throw Error(v.error || "Please retry."); setEntries(v.entries); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  useEffect(() => { void showcaseChunk(); void refresh(); const focus = () => void refresh(); window.addEventListener("focus", focus); window.addEventListener(NOTEBOOK_CHANGED, focus); return () => { window.removeEventListener("focus", focus); window.removeEventListener(NOTEBOOK_CHANGED, focus); }; }, []);
  async function act(entry: NotebookEntry, operation: "resolve" | "reopen" | "delete") {
    if (busy) return;
    if (operation === "delete" && !window.confirm("Delete this notebook entry? This can't be undone.")) return;
    setBusy(true);
    try { const r = await fetch("/api/notebook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation, id: entry.id }) }); const v = await r.json() as { entries: NotebookEntry[]; error?: string }; if (!r.ok) throw Error(v.error || "Please retry."); setEntries(v.entries); if (operation === "delete") void deleteVoiceNote(entry.id); notifyNotebookChanged("notebook"); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  const open = entries?.filter(isOpen).length ?? 0;
  const books = [{ id: "mistake-notebook", title: "Mistake Notebook", author: "Your learning, revisited", year: "Alfred", stars: 0, desc: "Every gap Alfred spotted, with your words and the right idea from your source.", chapters: (entries || []).map((e) => e.title), images: { front: "/images/mistake-notebook-cover.png" }, spineBg: "#b97558", spineInk: "#f5f2e8", backBg: "#e8e7da" }];
  return <div className="app-shell"><WorkspaceHeader active="/notebook" /><main className="main notebook-page"><section className="notebook-page-content">
    {error && <p role="alert">{error} <button onClick={() => void refresh()}>Refresh</button></p>}
    {entries && page === null && <Suspense fallback={null}><StudyTodo page="notebook" /></Suspense>}
    {!entries ? <p role="status">Opening your notebook…</p>
      : page !== null ? <NotebookReader entries={entries} initialPage={page} onClose={() => setPage(null)} busy={busy}
        onRevisit={(e) => { window.location.href = `/studio?revisit=${encodeURIComponent(e.id)}`; }}
        onResolve={(e) => void act(e, "resolve")} onReopen={(e) => void act(e, "reopen")} onDelete={(e) => void act(e, "delete")} />
      : <><Suspense fallback={<div className="notebook-showcase" aria-hidden="true" />}><BooksShowcase books={books} heroTitle="Notebook" navTitle="YOUR LEARNING, REVISITED" showDetailPanel={false} className="notebook-showcase" onBookSelect={(book) => { if (book) setPage(0); }} /></Suspense>
        <div className="notebook-summary"><button className="text-button" onClick={() => setPage(0)}>Open mistake notebook · {entries.length} saved · {open} to practise</button>{open > 0 && <a className="primary-button" href="/studio?revisit=next">Revisit my mistakes</a>}</div></>}
  </section></main></div>;
}
