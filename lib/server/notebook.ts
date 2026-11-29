import { env } from "cloudflare:workers";
import { AppError } from "../app-error";
import type { NotebookEntry } from "../notebook";
import type { Level, Passage } from "../tutor";

export function database() {
  if (!env.DB) throw new AppError("Storage is unavailable.", 503);
  return env.DB;
}

export async function listNotebook(userId: string): Promise<NotebookEntry[]> {
  const rows = await database().prepare("SELECT entry FROM notebook_items WHERE user_id=?").bind(userId).all<{ entry: string }>();
  return rows.results.flatMap((row) => { try { return [JSON.parse(row.entry) as NotebookEntry]; } catch { return []; } })
    .sort((a, b) => b.at.localeCompare(a.at));
}

async function digest(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

/** Save a confirmed gap. The same mistake on the same topic is stored once. */
export async function saveMistake(userId: string, data: { material: string; topic: string; level: Level; question: string; explanation: string; claim: string; correction: string; evidence: Passage[] }) {
  const id = "gap:" + await digest(`${userId}\n${data.topic}\n${data.claim || data.explanation}`);
  const entry: NotebookEntry = {
    id, origin: "Study Studio", title: data.question || data.topic, explanation: data.explanation, feedback: data.correction,
    at: new Date().toISOString(), status: "Needs practice",
    sources: data.evidence.map((e) => ({ title: `${data.material} · ${e.location}`, text: e.quote })),
    href: "/studio", material: data.material, topic: data.topic, level: data.level, claim: data.claim,
  };
  await database().prepare("INSERT OR IGNORE INTO notebook_items (id,user_id,entry) VALUES (?,?,?)").bind(id, userId, JSON.stringify(entry)).run();
  return id;
}

export async function updateEntry(userId: string, id: string, change: (entry: NotebookEntry) => NotebookEntry | null) {
  const row = await database().prepare("SELECT entry FROM notebook_items WHERE id=? AND user_id=?").bind(id, userId).first<{ entry: string }>();
  if (!row) throw new AppError("Notebook entry not found.", 404);
  const next = change(JSON.parse(row.entry) as NotebookEntry);
  if (next === null) await database().prepare("DELETE FROM notebook_items WHERE id=? AND user_id=?").bind(id, userId).run();
  else await database().prepare("UPDATE notebook_items SET entry=? WHERE id=? AND user_id=?").bind(JSON.stringify(next), id, userId).run();
  return next;
}

export const VERIFIED_STATUS = "Explained correctly on a fresh question";
export const SELF_MARKED_STATUS = "Marked as understood by you (not yet retested)";
/** Verified: the student answered a fresh revisit question correctly without a hint. */
export const resolveEntry = (userId: string, id: string) =>
  updateEntry(userId, id, (e) => ({ ...e, resolved: true, resolvedBy: "retest", resolvedAt: new Date().toISOString(), status: VERIFIED_STATUS }));
/** Self-marked: the student says they understand it; nothing was checked, so it stays revisitable. */
export const markUnderstood = (userId: string, id: string) =>
  updateEntry(userId, id, (e) => ({ ...e, resolved: true, resolvedBy: "self", resolvedAt: new Date().toISOString(), status: SELF_MARKED_STATUS }));
