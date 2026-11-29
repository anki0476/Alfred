// Save and restore the active Study Studio session, so a reload doesn't lose the conversation.
// Stored in this browser only (localStorage); expires after 12 hours.
import type { Exchange, Level, Passage, Stage, Verdict } from "./tutor";

export const SESSION_KEY = "alfred-studio-session";
export const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export type SavedMessage = Exchange & { verdict?: Verdict; evidence?: Passage[]; kind?: "hint" | "info" };
export type SavedSession = {
  v: 1;
  savedAt: number;
  materialIds: string[];          // first = primary, rest = extra files
  phase: "topic" | "explain" | "done";
  level: Level;
  topic: string;
  topicInput: string;
  passages: Passage[];
  stage: Stage;
  question: string;
  brushQueue: string[];
  revisitId: string | null;
  messages: SavedMessage[];
  draft: string;
  /** A hint was used on the current question (so a correct answer isn't an unaided retest). */
  assisted?: boolean;
  /** During a retest, Alfred had to guide the student: a later correct answer doesn't verify the mistake. */
  revisitHelped?: boolean;
};

/** Parse a stored session; null if missing, malformed, expired or empty. */
export function readSession(raw: string | null, now = Date.now()): SavedSession | null {
  if (!raw) return null;
  let s: SavedSession;
  try { s = JSON.parse(raw) as SavedSession; } catch { return null; }
  if (!s || s.v !== 1 || typeof s.savedAt !== "number" || now - s.savedAt > SESSION_MAX_AGE_MS) return null;
  if (!Array.isArray(s.messages) || !Array.isArray(s.materialIds) || !["topic", "explain", "done"].includes(s.phase)) return null;
  if (!s.materialIds.length) return null;
  // A reload during a request leaves the student's last message without a reply:
  // put it back in the draft so nothing they said is lost, and drop the orphaned bubble.
  const last = s.messages[s.messages.length - 1];
  if (s.phase === "explain" && last?.role === "student" && s.messages.length > 1) {
    s = { ...s, messages: s.messages.slice(0, -1), draft: [last.text, s.draft].filter(Boolean).join(" ").trim() };
  }
  // A topic request that never answered: go back to the topic step with the topic filled in.
  if (s.phase === "topic" && s.messages.length === 1 && s.messages[0].role === "student") {
    s = { ...s, topicInput: s.topicInput || s.messages[0].text, messages: [] };
  }
  return s;
}
