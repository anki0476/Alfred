"use client";
// "Revision to-do": every mistake in the Mistake Notebook is a task to revise, plus the student's own tasks.
// Ticking a mistake marks it understood in the notebook (self-marked, retest pending); unticking reopens it.
// Any view that changes the notebook announces it, so the Studio, the Notebook and this list stay in sync.
import { useEffect, useMemo, useRef, useState } from "react";
import { NotebookPen, Plus, Repeat } from "lucide-react";
import { TaskWidget, type Subtask, type TaskChip } from "./task-widget-disclosure";
import type { NotebookEntry } from "../lib/notebook";
import { NOTEBOOK_CHANGED, TODO_CHANGED, TODO_KEY, mistakeTasks, notifyNotebookChanged, ownTasks, readOwnTasks, saveOwnTasks, summarise, type OwnTask } from "../lib/study-todo";
import "./study-todo.css";

const SHOW_MISTAKES = 8;
let lastEntries: NotebookEntry[] | null = null;   // shown instantly on the next open, then refreshed

export default function StudyTodo({ page, open, onOpenChange }: { page: "studio" | "notebook" | "header"; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [entries, setEntriesState] = useState<NotebookEntry[] | null>(lastEntries);
  const setEntries = (list: NotebookEntry[]) => { lastEntries = list; setEntriesState(list); };
  const [own, setOwn] = useState<OwnTask[]>([]);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const instance = useRef(`todo-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/notebook").then((r) => r.json() as Promise<{ entries?: NotebookEntry[] }>)
      .then((v) => { if (alive && v.entries) setEntries(v.entries); }).catch(() => { /* keep what we have */ });
    const onNotebook = (e: Event) => { if ((e as CustomEvent<{ source?: string }>).detail?.source !== instance) void load(); };
    const onOwn = () => setOwn(readOwnTasks());
    const onStorage = (e: StorageEvent) => { if (e.key === TODO_KEY) onOwn(); };
    setOwn(readOwnTasks()); void load();
    window.addEventListener(NOTEBOOK_CHANGED, onNotebook); window.addEventListener(TODO_CHANGED, onOwn);
    window.addEventListener("storage", onStorage); window.addEventListener("focus", load);
    return () => { alive = false; window.removeEventListener(NOTEBOOK_CHANGED, onNotebook); window.removeEventListener(TODO_CHANGED, onOwn); window.removeEventListener("storage", onStorage); window.removeEventListener("focus", load); };
  }, [instance]);

  const mistakes = useMemo(() => mistakeTasks(entries ?? []), [entries]);
  const mine = useMemo(() => ownTasks(own), [own]);
  const all = useMemo(() => [...mistakes, ...mine], [mistakes, mine]);
  const summary = summarise(all);
  const shownMistakes = mistakes.slice(0, SHOW_MISTAKES);
  const hidden = mistakes.length - shownMistakes.length;

  async function toggle(task: Subtask) {
    const item = all.find((t) => t.id === task.id);
    if (!item) return;
    if (item.kind === "own") { saveOwnTasks(own.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))); return; }
    setBusyId(task.id); setError("");
    try {
      const r = await fetch("/api/notebook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: task.completed ? "reopen" : "resolve", id: task.id }) });
      const v = await r.json() as { entries?: NotebookEntry[]; error?: string };
      if (!r.ok || !v.entries) throw new Error(v.error || "The notebook could not be updated.");
      setEntries(v.entries); notifyNotebookChanged(instance);
    } catch (e) { setError(e instanceof Error ? e.message : "Please retry."); }
    finally { setBusyId(null); }
  }

  const chips: TaskChip[] = [
    ...(summary.openMistakes ? [{ label: "Revisit a mistake", icon: <Repeat size={14} />, href: "/studio?revisit=next" }] : []),
    { label: "Add task", icon: <Plus size={15} />, onClick: () => setAdding((a) => !a) },
    ...(page !== "notebook" ? [{ label: "Notebook", icon: <NotebookPen size={14} />, href: "/notebook" }] : []),
  ];

  return (
    <div className="study-todo">
      <TaskWidget
        id={`study-todo-${page}`}
        adding={adding}
        busyId={busyId}
        onAddingChange={setAdding}
        open={open}
        onOpenChange={onOpenChange}
        onToggle={(t) => void toggle(t)}
        onRemove={(t) => saveOwnTasks(own.filter((x) => x.id !== t.id))}
        onAdd={(title) => saveOwnTasks([...own, { id: crypto.randomUUID(), title, done: false, at: Date.now() }])}
        data={{
          title: "Revision to-do",
          progress: summary.progress,
          completedCount: summary.done,
          totalCount: summary.total,
          priority: summary.priority,
          status: summary.status,
          subtasks: [...shownMistakes, ...mine.map((t) => ({ ...t, removable: true }))],
          chips,
          more: hidden > 0 ? { label: `+ ${hidden} more in your Mistake Notebook`, href: "/notebook" } : undefined,
          empty: entries === null ? "Loading your tasks…" : "No mistakes to revise yet. When Alfred spots a gap, it appears here and in your Mistake Notebook.",
        }}
      />
      {error && <p className="study-todo-error" role="alert">{error}</p>}
    </div>
  );
}
