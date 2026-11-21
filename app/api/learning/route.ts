import { z } from "zod";
import { getLearningIdentity } from "../../../lib/learning-identity";
import { AppError, chooseAction } from "../../../lib/providers";
import { readReasoning } from "../../../lib/adaptive-provider";
import {
  loadLearning,
  saveLearning,
  learningDB,
} from "../../../lib/adaptive-storage";
import {
  syllabus,
  generateQuestion,
  publicQuestion,
  applyAnswer,
  assess,
  correctAttempt,
  relevantMemory,
  type Learning,
} from "../../../lib/adaptive";
export const dynamic = "force-dynamic";
const json = (v: unknown, status = 200) =>
  Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
function snapshot(row: { version: number; state: Learning }) {
  return {
    ...row,
    state: { ...row.state, current: publicQuestion(row.state.current) },
    syllabus,
    memory: row.state.current
      ? relevantMemory(row.state, row.state.current.concept)
      : [],
  };
}
export async function GET(request: Request) {
  try {
    const user = await getLearningIdentity(request);
    return json(snapshot(await loadLearning(user.userId)));
  } catch (e) {
    return failure(e);
  }
}
const schema = z
  .object({
    operation: z.enum(["next", "interpret", "confirm", "discard", "correct", "review"]),
    version: z.number().int().nonnegative(),
    requestId: z.string().uuid().optional(),
    answer: z.string().max(250).optional(),
    explanation: z.string().trim().min(10).max(4000).optional(),
    attemptId: z.string().uuid().optional(),
  })
  .strict();
export async function POST(request: Request) {
  try {
    if (
      request.headers.get("origin") &&
      request.headers.get("origin") !== new URL(request.url).origin
    )
      throw new AppError("Cross-origin request denied.", 403);
    const raw = await request.text();
    if (raw.length > 12000) throw new AppError("Explanation is too long.", 413);
    const body = schema.parse(JSON.parse(raw)),
      user = await getLearningIdentity(request),
      row = await loadLearning(user.userId);
    let s = row.state;
    if (
      body.operation === "confirm" &&
      s.attempts.some((t) => t.id === body.requestId)
    )
      return json(snapshot(row));
    if (body.operation === "interpret" && s.draft?.id === body.requestId)
      return json(snapshot(row));
    if (body.version !== row.version)
      throw new AppError(
        "Your work changed in another tab. Refresh to continue.",
        409,
      );
    if (body.operation === "next") {
      if (s.draft)
        throw new AppError("Confirm or correct your explanation first.");
      if (!s.current) s = { ...s, current: generateQuestion(s) };
    }
    if (body.operation === "interpret") {
      if (
        !s.current ||
        !body.explanation ||
        !body.requestId ||
        (body.answer !== undefined && !s.current.options.includes(body.answer))
      )
        throw new AppError("Select an answer and explain your thinking.");
      if (s.draft)
        throw new AppError("Confirm or correct the current explanation first.");
      if (s.attempts.length >= 200)
        throw new AppError("This prototype supports 200 attempts per learner.");
      const interpreted = await readReasoning(s.current, body.explanation);
      const answer=body.answer ?? interpreted.answer;
      const evidence={reason:!answer ? "unclear" as const : interpreted.reason,quote:interpreted.quote,summary:interpreted.summary};
      s = {
        ...s,
        draft: {
          id: body.requestId,
          questionId: s.current.id,
          answer: answer || "Unclear spoken answer",
          explanation: body.explanation,
          evidence,
        },
      };
    }
    if (body.operation === "discard") s = { ...s, draft: null };
    if (body.operation === "confirm") {
      if (!s.draft || s.draft.id !== body.requestId || !s.current)
        throw new AppError("This interpretation is no longer current.");
      const assessment = assess(
        s.current,
        s.draft,
        s.mastery[s.current.concept],
      );
      const allowed =
        assessment.outcome === "demonstrated"
          ? ["retest" as const, "probe_method" as const]
          : assessment.outcome === "unverified"
            ? ["clarify" as const, "probe_method" as const]
            : assessment.confirmed
              ? ["teach" as const, "clarify" as const]
              : s.draft.evidence.reason === "misconception"
                ? ["probe_method" as const, "clarify" as const]
                : ["teach" as const, "probe_method" as const];
      const routing = await chooseAction(
        {
          concept: s.current.concept,
          assessment,
          evidence: s.draft.evidence,
          previous: relevantMemory(s, s.current.concept),
        },
        allowed,
      );
      s = applyAnswer(s, s.draft, routing.choice);
    }
    if (body.operation === "review") {
      if(s.current || s.draft) throw new AppError("Finish your current studio question before starting this review.",409);
      const attempt=s.attempts.find(t=>t.id===body.attemptId);
      if(!attempt) throw new AppError("Notebook entry not found.",404);
      s={...s,current:generateQuestion(s,new Date().toISOString(),crypto.randomUUID(),attempt.question.concept)};
    }
    if (body.operation === "correct") {
      if (!body.attemptId) throw new AppError("Choose an attempt.");
      s = correctAttempt(s, body.attemptId);
    }
    return json(snapshot(await saveLearning(user.userId, row.version, s)));
  } catch (e) {
    return failure(e);
  }
}
function failure(e: unknown) {
  return json(
    {
      error:
        e instanceof AppError
          ? e.message
          : e instanceof z.ZodError
            ? "Check the request fields."
            : "Learning request failed. Your previous work is preserved.",
    },
    e instanceof AppError ? e.status : 400,
  );
}
