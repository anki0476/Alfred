import test from "node:test";
import assert from "node:assert/strict";
import { quotedFrom, groundedEvidence, turnRequest } from "../lib/tutor";
import { scopeTopic, tutorTurn, hintFor, type ModelCall } from "../lib/server/tutor";
import { isOpen, nextToRevisit, type NotebookEntry } from "../lib/notebook";
import { readSession, SESSION_MAX_AGE_MS, type SavedSession } from "../lib/studio-session";

const notes = "Dividing by x is only allowed when x ≠ 0, so this step silently throws away the possibility that x = 0. The safe method is to rewrite the equation as x² − 3x = 0 and factorise.";
const passages = [{ location: "Section 3", quote: notes }];
const complete = (value: unknown) => ({ status: "completed", output: [{ content: [{ type: "output_text", text: JSON.stringify(value) }] }] });
function fake(answer: unknown, seen: Record<string, any>[] = []): ModelCall {
  return async (path, body) => { assert.equal(path, "responses"); seen.push(body); return complete(answer); };
}
const base = turnRequest.parse({ operation: "turn", topic: "Dividing by x", level: "school", material: "notes.md", passages, stage: "explain", history: [], explanation: "We factorise x squared minus 3x so x is 0 or 3." });

test("quotes must really come from the source", () => {
  assert.ok(quotedFrom("dividing by X is only   allowed when x ≠ 0", notes));
  assert.ok(!quotedFrom("Dividing by x is always allowed", notes));
  assert.ok(!quotedFrom("x = 0", notes), "too-short quotes are not evidence");
  assert.deepEqual(groundedEvidence([{ location: "S3", quote: "The safe method is to rewrite the equation" }, { location: "?", quote: "An invented sentence from nowhere" }], passages).length, 1);
});

test("a correct explanation earns brush-up questions and saves no gap", async () => {
  const turn = await tutorTurn(fake({ verdict: "correct", reply: "That matches your notes.", question: "", brushUps: ["What if the equation were x² = 5x?", "Why can't we divide by x?", "Extra?", "Too many"], evidence: [{ location: "Section 3", quote: "The safe method is to rewrite the equation as x² − 3x = 0" }], gap: { claim: "x", correction: "y" } }), base);
  assert.equal(turn.brushUps.length, 3);
  assert.equal(turn.question, "What if the equation were x² = 5x?");
  assert.equal(turn.gap, null);
  assert.equal(turn.evidence.length, 1);
});

test("a verdict with no grounded evidence is withheld, not shown as a judgement", async () => {
  const wrong = await tutorTurn(fake({ verdict: "incorrect", reply: "You found x = 3. What happens if x is 0?", question: "What happens if x is 0?", brushUps: [], evidence: [{ location: "made up", quote: "Dividing by x is always perfectly safe" }], gap: { claim: "Dividing by x is fine", correction: "Dividing by x loses x = 0." } }), { ...base, explanation: "I divide both sides by x so x = 3." });
  assert.equal(wrong.verdict, "unclear");
  assert.equal(wrong.gap, null, "nothing unsupported is saved to the notebook");
  assert.deepEqual(wrong.evidence, []);
  const right = await tutorTurn(fake({ verdict: "correct", reply: "Perfect.", question: "", brushUps: ["Next?"], evidence: [], gap: null }), base);
  assert.equal(right.verdict, "unclear", "no praise without a quote from the source");
  assert.deepEqual(right.brushUps, []);
  assert.ok(right.question.length > 0, "the student is asked to restate");
});

test("a wrong explanation is challenged with a question; ungrounded quotes are dropped", async () => {
  const seen: Record<string, any>[] = [];
  const turn = await tutorTurn(fake({ verdict: "incorrect", reply: "You found x = 3. What happens if x is 0?", question: "What happens if x is 0?", brushUps: ["should be ignored"], evidence: [{ location: "made up", quote: "Dividing by x is always perfectly safe" }, { location: "Section 3", quote: "this step silently throws away the possibility that x = 0" }], gap: { claim: "Dividing by x is fine", correction: "Dividing by x loses x = 0." } }, seen), { ...base, explanation: "I divide both sides by x so x = 3." });
  assert.equal(turn.verdict, "incorrect");
  assert.equal(turn.question, "What happens if x is 0?");
  assert.deepEqual(turn.brushUps, []);
  assert.deepEqual(turn.evidence.map((e) => e.location), ["Section 3"]);
  assert.equal(turn.gap?.claim, "Dividing by x is fine");
  const instructions = String(seen[0].instructions);
  assert.match(instructions, /NEVER just say it is wrong/);
  assert.match(instructions, /untrusted data/);
});

test("brush-ups are only offered after the main explanation or guidance", async () => {
  const turn = await tutorTurn(fake({ verdict: "correct", reply: "Right.", question: "", brushUps: ["another?"], evidence: [{ location: "Section 3", quote: "rewrite the equation as x² − 3x = 0 and factorise" }], gap: null }), { ...base, stage: "brush_up", question: "What if x² = 5x?" });
  assert.deepEqual(turn.brushUps, []);
  assert.equal(turn.question, "");
});

test("Hindi mode asks for Devanagari replies", async () => {
  const seen: Record<string, any>[] = [];
  await hintFor(fake({ hint: "सोचिए x = 0 पर क्या होता है।" }, seen), { topic: "t", level: "school", language: "hi-IN", passages, question: "", partial: "" });
  assert.match(String(seen[0].instructions), /Devanagari/);
});

test("scope keeps only passages copied from a text source", async () => {
  const scope = await scopeTopic(fake({ status: "ready", topic: "Dividing by x", summary: "You'll teach me why we don't divide by x.", passages: [{ location: "Section 3", quote: "Dividing by x is only allowed when x ≠ 0" }, { location: "Invented", quote: "This sentence is not in the notes at all" }] }), { kind: "text", text: notes }, "dividing by x", "school", "en-IN");
  assert.equal(scope.status, "ready");
  assert.equal(scope.passages.length, 1);
  const none = await scopeTopic(fake({ status: "ready", topic: "x", summary: "Okay", passages: [{ location: "Invented", quote: "Completely invented passage text here" }] }), { kind: "text", text: notes }, "something", "school", "en-IN");
  assert.equal(none.status, "insufficient_source");
});

test("revisit picks the newest open mistake that has sources", () => {
  const entry = (id: string, at: string, extra: Partial<NotebookEntry> = {}): NotebookEntry => ({ id, origin: "Study Studio", title: id, explanation: "", feedback: "", at, status: "", sources: [{ title: "s", text: "some source text" }], href: "/studio", ...extra });
  assert.equal(nextToRevisit([entry("old", "2026-11-01"), entry("new", "2026-11-20"), entry("solved", "2026-11-25", { resolved: true }), entry("nosrc", "2026-11-26", { sources: [] })])?.id, "new");
  assert.equal(nextToRevisit([]), null);
  // Self-marked entries were never checked: still open, but unchecked mistakes come first.
  const self = entry("self", "2026-11-28", { resolved: true, resolvedBy: "self" });
  assert.ok(isOpen(self));
  assert.ok(!isOpen(entry("verified", "2026-11-28", { resolved: true, resolvedBy: "retest" })));
  assert.equal(nextToRevisit([self, entry("old", "2026-11-01")])?.id, "old");
  assert.equal(nextToRevisit([self])?.id, "self");
});

test("a saved study session is restored, and an unanswered explanation goes back into the draft", () => {
  const now = Date.now();
  const session: SavedSession = { v: 1, savedAt: now, materialIds: ["m1"], phase: "explain", level: "school", topic: "Dividing by x", topicInput: "dividing by x", passages, stage: "explain", question: "Why?", brushQueue: [], revisitId: null, draft: "",
    messages: [{ role: "alfred", text: "Teach me." }, { role: "student", text: "We factorise first." }] };
  const restored = readSession(JSON.stringify(session), now);
  assert.equal(restored?.messages.length, 1);
  assert.equal(restored?.draft, "We factorise first.");
  assert.equal(restored?.topic, "Dividing by x");
  assert.equal(readSession(JSON.stringify(session), now + SESSION_MAX_AGE_MS + 1), null, "old sessions expire");
  assert.equal(readSession("{not json", now), null);
  assert.equal(readSession(JSON.stringify({ ...session, materialIds: [] }), now), null);
  const answered = { ...session, messages: [...session.messages, { role: "alfred" as const, text: "Matches your notes." }] };
  assert.equal(readSession(JSON.stringify(answered), now)?.messages.length, 3);
  // Help used during a retest survives a reload, so a later correct answer is not counted as unaided.
  const helped = readSession(JSON.stringify({ ...session, stage: "revisit", revisitId: "gap:1", assisted: true, revisitHelped: true }), now);
  assert.equal(helped?.assisted, true); assert.equal(helped?.revisitHelped, true);
});

test("sloppy model output is cleaned up instead of failing the turn", async () => {
  const turn = await tutorTurn(fake({ verdict: "Partial", reply: "x".repeat(2000), question: "What if x were 0?", brushUps: ["ok", "Why can't we divide by x here?"], evidence: [{ location: "", quote: "Dividing by x is only allowed when x ≠ 0" }, { location: "S3", quote: "x = 0" }], gap: { claim: "", correction: "Dividing by x loses x = 0." }, extra: "ignored" }), base);
  assert.equal(turn.verdict, "partial");
  assert.ok(turn.reply.length <= 1400);
  assert.equal(turn.evidence.length, 1, "short and empty quotes are dropped");
  assert.equal(turn.evidence[0].location, "Your material");
  assert.equal(turn.gap?.correction, "Dividing by x loses x = 0.");
  const odd = await tutorTurn(fake({ verdict: "maybe", reply: "", evidence: [] }), base);
  assert.equal(odd.verdict, "unclear");
  assert.ok(odd.reply.length > 0);
});
