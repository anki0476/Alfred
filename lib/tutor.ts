// Shared contract for Alfred's material-grounded tutor (browser + server).
import { z } from "zod";

export type Language = "en-IN" | "hi-IN";
export type Level = "school" | "college" | "competitive";
export const levels: Record<Level, string> = { school: "School", college: "College", competitive: "Competitive exam" };
export type Stage = "explain" | "guide" | "brush_up" | "revisit";
export type Verdict = "correct" | "partial" | "incorrect" | "unclear";

export const passageSchema = z.object({ location: z.string().min(1).max(160), quote: z.string().min(8).max(900) }).strict();
export type Passage = z.infer<typeof passageSchema>;
export const exchangeSchema = z.object({ role: z.enum(["alfred", "student"]), text: z.string().min(1).max(4000) }).strict();
export type Exchange = z.infer<typeof exchangeSchema>;

export const scopeSchema = z.object({
  status: z.enum(["ready", "insufficient_source"]),
  topic: z.string().max(300),
  summary: z.string().max(600),
  passages: z.array(passageSchema).max(5),
}).strict();
export type Scope = z.infer<typeof scopeSchema>;

export const turnSchema = z.object({
  verdict: z.enum(["correct", "partial", "incorrect", "unclear"]),
  reply: z.string().min(1).max(1400),
  question: z.string().max(600),
  brushUps: z.array(z.string().min(5).max(500)).max(6),
  evidence: z.array(passageSchema).max(3),
  gap: z.object({ claim: z.string().max(600), correction: z.string().min(1).max(900) }).strict().nullable(),
}).strict();
export type TurnResult = z.infer<typeof turnSchema>;

// Model output is read leniently, then cleaned: a small formatting slip must never surface as an error.
const loosePassage = z.object({ location: z.string().default(""), quote: z.string().default("") }).passthrough();
const cut = (text: string, max: number) => (text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text);
const cleanPassages = (list: { location: string; quote: string }[], max: number): Passage[] =>
  list.map((p) => ({ location: cut(p.location.trim() || "Your material", 160), quote: p.quote.trim() }))
    .filter((p) => p.quote.length >= 8 && p.quote.length <= 900).slice(0, max);

export function readScope(raw: unknown): Scope {
  const v = z.object({ status: z.string().default("ready"), topic: z.string().default(""), summary: z.string().default(""), passages: z.array(loosePassage).default([]) }).passthrough().parse(raw);
  return { status: v.status === "insufficient_source" ? "insufficient_source" : "ready", topic: cut(v.topic.trim(), 300), summary: cut(v.summary.trim(), 600), passages: cleanPassages(v.passages, 5) };
}

export function readTurn(raw: unknown): TurnResult {
  const v = z.object({
    verdict: z.string(), reply: z.string().default(""), question: z.string().default(""),
    brushUps: z.array(z.string()).default([]), evidence: z.array(loosePassage).default([]),
    gap: z.object({ claim: z.string().default(""), correction: z.string().default("") }).passthrough().nullable().default(null),
  }).passthrough().parse(raw);
  const verdict = (["correct", "partial", "incorrect", "unclear"] as const).find((x) => x === v.verdict.trim().toLowerCase()) ?? "unclear";
  const reply = cut(v.reply.trim(), 1400) || (verdict === "unclear" ? "Could you say that part again a little more slowly?" : "Let's look at that together.");
  const gap = v.gap && v.gap.correction.trim() ? { claim: cut(v.gap.claim.trim(), 600), correction: cut(v.gap.correction.trim(), 900) } : null;
  return turnSchema.parse({
    verdict, reply, question: cut(v.question.trim(), 600),
    brushUps: v.brushUps.map((q) => cut(q.trim(), 500)).filter((q) => q.length >= 5).slice(0, 6),
    evidence: cleanPassages(v.evidence, 3), gap,
  });
}

// Request bodies for the JSON operations.
const common = {
  topic: z.string().trim().min(2).max(300),
  level: z.enum(["school", "college", "competitive"]),
  language: z.enum(["en-IN", "hi-IN"]).default("en-IN"),
  material: z.string().max(255),
  passages: z.array(passageSchema).min(1).max(5),
};
export const turnRequest = z.object({
  operation: z.literal("turn"), ...common,
  stage: z.enum(["explain", "guide", "brush_up", "revisit"]),
  question: z.string().max(600).default(""),
  history: z.array(exchangeSchema).max(16),
  explanation: z.string().trim().min(1).max(4000),
  assisted: z.boolean().default(false),
  revisitId: z.string().max(120).optional(),
}).strict();
// Topic step from text the browser already extracted and searched: only the relevant excerpts are sent.
export const scopeTextRequest = z.object({
  operation: z.literal("scope_text"),
  topic: z.string().trim().min(2, "Tell Alfred what you will explain.").max(300),
  level: z.enum(["school", "college", "competitive"]),
  language: z.enum(["en-IN", "hi-IN"]).default("en-IN"),
  material: z.string().max(255).default(""),
  excerpts: z.array(z.object({ label: z.string().min(1).max(200), text: z.string().min(1).max(4000) }).strict()).min(1).max(60),
}).strict().refine((r) => r.excerpts.reduce((n, e) => n + e.text.length, 0) <= 24000, "Too much text in one request.");

export const hintRequest = z.object({
  operation: z.literal("hint"), ...common,
  question: z.string().max(600).default(""),
  partial: z.string().max(4000).default(""),
}).strict();
export const revisitRequest = z.object({
  operation: z.literal("revisit"), ...common,
  claim: z.string().max(600).default(""),
  correction: z.string().max(900).default(""),
}).strict();
export type TurnRequest = z.infer<typeof turnRequest>;

const squash = (text: string) => text.normalize("NFKC").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();

/** True when `quote` appears in `source` (ignoring whitespace, case and curly quotes). */
export function quotedFrom(quote: string, source: string) {
  const q = squash(quote).replace(/^\.{3}|\.{3}$/g, "").trim();
  return q.length >= 8 && squash(source).includes(q);
}

/** Keep only evidence that is actually present in the scoped passages. */
export function groundedEvidence(evidence: Passage[], passages: Passage[]) {
  const corpus = passages.map((p) => p.quote).join("\n");
  return evidence.filter((e) => quotedFrom(e.quote, corpus));
}

// JSON Schemas for OpenAI structured output (strict mode).
const str = { type: "string" };
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, properties, required: Object.keys(properties) });
const passageJSON = obj({ location: str, quote: str });
export const scopeFormat = obj({ status: { type: "string", enum: ["ready", "insufficient_source"] }, topic: str, summary: str, passages: { type: "array", items: passageJSON } });
export const turnFormat = obj({
  verdict: { type: "string", enum: ["correct", "partial", "incorrect", "unclear"] },
  reply: str, question: str,
  brushUps: { type: "array", items: str },
  evidence: { type: "array", items: passageJSON },
  gap: { anyOf: [{ type: "null" }, obj({ claim: str, correction: str })] },
});
export const hintFormat = obj({ hint: str });
export const revisitFormat = obj({ question: str });
