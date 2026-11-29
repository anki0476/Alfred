import test from "node:test";
import assert from "node:assert/strict";
import { mistakeTasks, ownTasks, summarise } from "../lib/study-todo";
import type { NotebookEntry } from "../lib/notebook";

const entry = (id: string, at: string, extra: Partial<NotebookEntry> = {}): NotebookEntry => ({ id, origin: "Study Studio", title: `Question ${id}`, explanation: "", feedback: "", at, status: "", sources: [], href: "/studio", ...extra });

test("every notebook mistake becomes a revise task, open ones first", () => {
  const tasks = mistakeTasks([
    entry("old", "2026-11-01", { topic: "Escape velocity" }),
    entry("done", "2026-11-28", { resolved: true, resolvedBy: "retest" }),
    entry("new", "2026-11-20", { claim: "Mass of the rocket matters" }),
    entry("self", "2026-11-25", { resolved: true, resolvedBy: "self" }),
  ]);
  assert.deepEqual(tasks.map((t) => t.id), ["new", "old", "done", "self"]);
  assert.equal(tasks[1].title, "Revise: Escape velocity");
  assert.match(tasks[0].note!, /Mass of the rocket/);
  assert.equal(tasks[0].href, "/studio?revisit=new");
  assert.equal(tasks[2].note, "Verified on a fresh question");
  assert.match(tasks[3].note!, /retest pending/);
  assert.ok(tasks[3].completed);
});

test("progress, priority and status reflect mistakes and own tasks", () => {
  const items = [...mistakeTasks([entry("a", "2026-11-01"), entry("b", "2026-11-02"), entry("c", "2026-11-03"), entry("d", "2026-11-04", { resolved: true })]),
    ...ownTasks([{ id: "o1", title: "Read chapter 4", done: true, at: 1 }, { id: "o2", title: "Practise", done: false, at: 2 }])];
  const s = summarise(items);
  assert.equal(s.total, 6); assert.equal(s.done, 2); assert.equal(s.progress, 33);
  assert.equal(s.openMistakes, 3); assert.equal(s.priority, "Urgent"); assert.equal(s.status, "In progress");
  assert.deepEqual(summarise([]), { done: 0, total: 0, open: 0, openMistakes: 0, progress: 0, priority: "Normal", status: "Nothing yet" });
  assert.equal(summarise(ownTasks([{ id: "x", title: "t", done: true, at: 1 }])).status, "All done");
});
