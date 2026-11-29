// The student's revision to-do list: every Mistake Notebook entry is a "revise" task (the notebook is the
// single source of truth, so both always agree), plus tasks the student adds themselves (kept in this browser).
import type { NotebookEntry } from "./notebook";

export type TodoItem = {
  id: string;
  title: string;
  completed: boolean;
  kind: "mistake" | "own";
  note?: string;
  href?: string;
};
export type OwnTask = { id: string; title: string; done: boolean; at: number };
export type TodoSummary = { done: number; total: number; progress: number; open: number; openMistakes: number; priority: "Urgent" | "High" | "Normal"; status: "Nothing yet" | "Not started" | "In progress" | "All done" };

export const TODO_KEY = "alfred-todo";
export const NOTEBOOK_CHANGED = "alfred:notebook-changed";
export const TODO_CHANGED = "alfred:todo-changed";

const short = (text: string, max = 64) => (text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text);

/** One task per notebook entry: open mistakes first (newest first), then revised ones. */
export function mistakeTasks(entries: NotebookEntry[]): TodoItem[] {
  return [...entries]
    .sort((a, b) => Number(Boolean(a.resolved)) - Number(Boolean(b.resolved)) || b.at.localeCompare(a.at))
    .map((e) => ({
      id: e.id,
      kind: "mistake" as const,
      title: `Revise: ${short((e.topic || e.title || "a mistake").trim())}`,
      completed: Boolean(e.resolved),
      note: e.resolvedBy === "self" ? "Marked by you · retest pending" : e.resolved ? "Verified on a fresh question" : e.claim ? short(`You said: ${e.claim}`, 80) : "From your Mistake Notebook",
      href: `/studio?revisit=${encodeURIComponent(e.id)}`,
    }));
}

export const ownTasks = (tasks: OwnTask[]): TodoItem[] =>
  [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || a.at - b.at).map((t) => ({ id: t.id, kind: "own" as const, title: t.title, completed: t.done }));

export function summarise(items: TodoItem[]): TodoSummary {
  const total = items.length;
  const done = items.filter((i) => i.completed).length;
  const openMistakes = items.filter((i) => i.kind === "mistake" && !i.completed).length;
  return {
    done, total, open: total - done, openMistakes,
    progress: total ? Math.round((done / total) * 100) : 0,
    priority: openMistakes >= 3 ? "Urgent" : openMistakes >= 1 ? "High" : "Normal",
    status: !total ? "Nothing yet" : done === total ? "All done" : done === 0 ? "Not started" : "In progress",
  };
}

export function readOwnTasks(): OwnTask[] {
  try {
    const list = JSON.parse(localStorage.getItem(TODO_KEY) || "[]") as OwnTask[];
    return Array.isArray(list) ? list.filter((t) => t && typeof t.id === "string" && typeof t.title === "string").slice(0, 100) : [];
  } catch { return []; }
}
export function saveOwnTasks(tasks: OwnTask[]) {
  try { localStorage.setItem(TODO_KEY, JSON.stringify(tasks.slice(0, 100))); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(TODO_CHANGED));
}
/** Tell every open view (Studio, Notebook, the to-do widget) that notebook entries changed. */
export function notifyNotebookChanged(source?: string) {
  window.dispatchEvent(new CustomEvent(NOTEBOOK_CHANGED, { detail: { source } }));
}
