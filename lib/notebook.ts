// Mistake Notebook entries. Older entries (from the earlier materials page) share this shape.
import type { Level } from "./tutor";

export type NotebookEntry = {
  id: string;
  origin: string;
  title: string;        // the question or topic the student was answering
  explanation: string;  // the student's own words
  feedback: string;     // the correct idea, from their source
  at: string;
  status: string;
  sources: { title: string; text: string }[];
  href: string;
  material?: string;
  topic?: string;
  level?: Level;
  claim?: string;
  resolved?: boolean;
  /** How it was resolved: a verified, unaided retest, or the student marking it themselves. */
  resolvedBy?: "retest" | "self";
  resolvedAt?: string;
};

export const isOpen = (entry: NotebookEntry) => !entry.resolved || entry.resolvedBy === "self";

/** The entry "Alfred, revisit my mistakes" should pick: the most recent open mistake with sources. */
export function nextToRevisit(entries: NotebookEntry[]) {
  // Unchecked mistakes first, then self-marked ones (never verified), newest first.
  const candidates = entries.filter((e) => isOpen(e) && e.sources.length > 0).sort((a, b) => b.at.localeCompare(a.at));
  return candidates.find((e) => !e.resolved) ?? candidates[0] ?? null;
}
