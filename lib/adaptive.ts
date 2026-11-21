import { solutions, polynomial } from "./math.mjs";

export const syllabus = {
  id: "algebra-foundations-v1",
  title: "Algebra: keeping every solution",
  scope:
    "A four-concept mini-syllabus for real equations ax² = akx (nonzero integer a and k). This is a prototype slice, not a complete school syllabus.",
  concepts: [
    {
      id: "factor",
      name: "Factorisation",
      prerequisites: [] as string[],
      lesson:
        "Taking out the common factor ax gives ax² − akx = ax(x − k). Distribute back to check both terms.",
      source: "Alfred algebra notes · F1",
    },
    {
      id: "product",
      name: "Zero-product rule",
      prerequisites: ["factor"],
      lesson:
        "A product is zero when at least one factor is zero. For ax(x − k) = 0 with a ≠ 0, consider x = 0 and x = k.",
      source: "Alfred algebra notes · Z1",
    },
    {
      id: "division",
      name: "Valid division",
      prerequisites: ["product"],
      lesson:
        "Dividing by x assumes x ≠ 0. Check x = 0 in the original equation separately before dividing; otherwise you can lose a solution.",
      source: "Alfred algebra notes · D1",
    },
    {
      id: "complete",
      name: "Complete solution sets",
      prerequisites: ["product", "division"],
      lesson:
        "Substitution checks a candidate, not completeness. Factoring and considering every factor, or splitting zero and nonzero cases, establishes all solutions in this family.",
      source: "Alfred algebra notes · C1",
    },
  ],
};
export type ConceptId = "factor" | "product" | "division" | "complete";
export type Reason = "supported" | "misconception" | "unclear";
export type Evidence = { reason: Reason; quote: string; summary: string };
export type Question = {
  id: string;
  concept: ConceptId;
  level: number;
  k: number;
  a: number;
  mode: "diagnostic" | "practice" | "review" | "probe";
  prompt: string;
  equation: string;
  options: string[];
  expected: string;
  why: string;
  createdAt: string;
};
export type Mastery = {
  score: number;
  attempts: number;
  assessed: number;
  demonstrated: number;
  streak: number;
  interval: number;
  dueAt: string | null;
  lastAt: string | null;
  suspected: boolean;
  confirmed: boolean;
};
export type Attempt = {
  id: string;
  question: Question;
  answer: string;
  explanation: string;
  evidence: Evidence;
  outcome: "demonstrated" | "needs_practice" | "unverified";
  feedback: string;
  source: string;
  at: string;
  before: number;
  after: number;
  action: string;
};
export type Draft = {
  id: string;
  questionId: string;
  answer: string;
  explanation: string;
  evidence: Evidence;
};
export type Learning = {
  revision: 1;
  followUp: ConceptId | null;
  diagnostic: string[];
  mastery: Record<ConceptId, Mastery>;
  current: Question | null;
  draft: Draft | null;
  attempts: Attempt[];
  correctionCount: number;
};
export function initialLearning(): Learning {
  return {
    revision: 1,
    followUp: null,
    diagnostic: [],
    mastery: Object.fromEntries(
      syllabus.concepts.map((c) => [
        c.id,
        {
          score: 0,
          attempts: 0,
          assessed: 0,
          demonstrated: 0,
          streak: 0,
          interval: 0,
          dueAt: null,
          lastAt: null,
          suspected: false,
          confirmed: false,
        },
      ]),
    ) as Learning["mastery"],
    current: null,
    draft: null,
    attempts: [],
    correctionCount: 0,
  };
}
export const concept = (id: string) =>
  syllabus.concepts.find((c) => c.id === id)!;
export function masteryLabel(m: Mastery) {
  return !m.assessed
    ? "Not assessed"
    : m.score >= 0.8 && m.demonstrated >= 3
      ? "Demonstrated repeatedly"
      : m.score >= 0.5
        ? "Developing"
        : "Needs practice";
}
export function target(
  s: Learning,
  now = new Date().toISOString(),
): { id: ConceptId; mode: Question["mode"]; why: string } {
  const diagnostic = syllabus.concepts.find(
    (c) => !s.diagnostic.includes(c.id),
  );
  if (diagnostic)
    return {
      id: diagnostic.id as ConceptId,
      mode: "diagnostic",
      why: "Diagnostic: establish a baseline for each concept before choosing practice.",
    };
  const probe = syllabus.concepts.find(
    (c) => s.mastery[c.id as ConceptId].suspected,
  );
  if (probe)
    return {
      id: probe.id as ConceptId,
      mode: "probe",
      why: "Check a suspected reasoning gap with a fresh example before recording a confirmed misconception.",
    };
  if (s.followUp)
    return {
      id: s.followUp,
      mode: "practice",
      why: "Alfred selected a focused follow-up to clarify or strengthen the reasoning on this concept.",
    };
  const due = syllabus.concepts
    .filter((c) => {
      const m = s.mastery[c.id as ConceptId];
      return m.dueAt && m.dueAt <= now;
    })
    .sort((a, b) =>
      s.mastery[a.id as ConceptId].dueAt!.localeCompare(
        s.mastery[b.id as ConceptId].dueAt!,
      ),
    )[0];
  if (due)
    return {
      id: due.id as ConceptId,
      mode: "review",
      why: "This concept is due for a spaced recall check.",
    };
  const weak = [...syllabus.concepts].sort(
    (a, b) =>
      s.mastery[a.id as ConceptId].score - s.mastery[b.id as ConceptId].score,
  )[0];
  const prerequisite = weak.prerequisites.find(
    (id) => s.mastery[id as ConceptId].score < 0.5,
  );
  return {
    id: (prerequisite || weak.id) as ConceptId,
    mode: "practice",
    why: prerequisite
      ? "Strengthen this prerequisite before returning to the dependent concept."
      : "This is your least demonstrated concept. Fresh practice will test the gap.",
  };
}
export function generateQuestion(
  s: Learning,
  now = new Date().toISOString(),
  id = crypto.randomUUID(),
  reviewConcept?: ConceptId,
): Question {
  const next = reviewConcept ? {id:reviewConcept,mode:"review" as const,why:"Revisit a concept from your mistake notebook with a fresh question."} : target(s, now),
    m = s.mastery[next.id];
  const level =
    next.mode === "diagnostic" || next.mode === "probe"
      ? 1
      : m.score >= 0.7
        ? 3
        : m.score >= 0.35
          ? 2
          : 1;
  const n = s.attempts.length + s.correctionCount;
  const k = level === 1 ? 2 + (n % 7) : -(2 + (n % 13));
  const a = level === 3 ? 2 + (n % 4) : 1;
  const equation = `${a}*x^2=${a * k}*x`;
  const factored = `${a}*x*(x-(${k}))`;
  const all = `0 and ${k}`;
  let prompt: string, options: string[], expected: string;
  switch (next.id) {
    case "factor":
      prompt = `Factor ${a}x² − (${a * k})x. Explain how multiplying your factors reconstructs both terms.`;
      options = [factored, `${a}*x*(x+(${k}))`, `x-(${k})`];
      expected = factored;
      break;
    case "product":
      prompt = `Solve ${factored} = 0. Explain which factors can be zero and why.`;
      options = [all, `${k} only`, "0 only"];
      expected = all;
      break;
    case "division":
      prompt = `A student divides ${equation} by x and reports x = ${k}. What must they do to keep every solution? Explain what happens when x = 0.`;
      options = [
        "Check x = 0 separately, then divide only when x ≠ 0",
        "Divide for every x, including zero",
        "Reject x = 0 because division by zero is undefined",
      ];
      expected = options[0];
      break;
    default:
      prompt = `For ${equation}, a student checks x = ${k} by substitution. Is that enough to prove they found every solution? Explain how to establish completeness.`;
      options = [
        "No: consider both factors or split zero and nonzero cases",
        "Yes: one successful substitution proves completeness",
        "No: zero can never solve a quadratic",
      ];
      expected = options[0];
  }
  // Each generated numerical instance is checked independently by exact arithmetic.
  const roots = solutions(equation).roots;
  if (
    JSON.stringify([...roots].sort()) !==
    JSON.stringify(["0", String(k)].sort())
  )
    throw new Error("Question verification failed");
  if (
    JSON.stringify(
      polynomial(factored).map(
        (v: { n: bigint; d: bigint }) => `${v.n}/${v.d}`,
      ),
    ) !==
    JSON.stringify(
      polynomial(`${a}*x^2-(${a * k})*x`).map(
        (v: { n: bigint; d: bigint }) => `${v.n}/${v.d}`,
      ),
    )
  )
    throw new Error("Factorisation verification failed");
  const rotate = n % options.length;
  options = [...options.slice(rotate), ...options.slice(0, rotate)];
  return {
    id,
    concept: next.id,
    level,
    k,
    a,
    mode: next.mode,
    prompt: next.mode === "probe" ? `Follow-up check: ${prompt}` : prompt,
    equation,
    options,
    expected,
    why: next.why,
    createdAt: now,
  };
}
export function publicQuestion(q: Question | null) {
  if (!q) return null;
  const { expected, ...rest } = q;
  return rest;
}
export function assess(q: Question, d: Draft, m: Mastery) {
  const correct = d.answer === q.expected;
  const outcome: Attempt["outcome"] =
    d.evidence.reason === "unclear"
      ? "unverified"
      : correct && d.evidence.reason === "supported"
        ? "demonstrated"
        : "needs_practice";
  const confirmed =
    d.evidence.reason === "misconception" && m.suspected && q.mode === "probe";
  const feedback =
    outcome === "demonstrated"
      ? "Your answer and explanation support this concept on this example. A later fresh question will check retention."
      : outcome === "unverified"
        ? "Your reasoning is not clear enough to assess. Explain the mathematical step in your own words; the mastery estimate is unchanged."
        : confirmed
          ? `The follow-up confirms a recurring reasoning gap. ${concept(q.concept).lesson}`
          : d.evidence.reason === "misconception"
            ? "Your explanation suggests a reasoning gap. Alfred will ask a fresh follow-up before calling it a confirmed misconception."
            : `Your reasoning principle is supported, but the selected answer needs correction. ${concept(q.concept).lesson}`;
  return { outcome, confirmed, feedback };
}
export function applyAnswer(
  s: Learning,
  d: Draft,
  action: string,
  now = new Date().toISOString(),
): Learning {
  if (s.attempts.some((t) => t.id === d.id)) return s;
  if (!s.current || s.current.id !== d.questionId)
    throw new Error("Question changed");
  const next = structuredClone(s),
    q = next.current!,
    m = next.mastery[q.concept];
  const result = assess(q, d, m),
    before = m.score;
  m.attempts++;
  m.lastAt = now;
  if (result.outcome !== "unverified") m.assessed++;
  if (result.outcome === "demonstrated") {
    m.score = Math.min(
      1,
      Math.round((m.score + 0.2 + q.level * 0.05) * 100) / 100,
    );
    m.demonstrated++;
    m.streak++;
    // Early extra practice must not push back a review already scheduled in the future.
    if (!m.dueAt || m.dueAt <= now) {
      m.interval = m.interval ? Math.min(30, m.interval * 2) : 1;
      m.dueAt = new Date(Date.parse(now) + m.interval * 86400000).toISOString();
    }
    m.suspected = false;
    m.confirmed = false;
  } else if (result.outcome === "needs_practice") {
    m.score = Math.max(0, Math.round((m.score - 0.25) * 100) / 100);
    m.streak = 0;
    m.interval = 0;
    m.dueAt = new Date(Date.parse(now) + 10 * 60000).toISOString();
    m.confirmed = result.confirmed || m.confirmed;
    m.suspected = d.evidence.reason === "misconception" && !m.confirmed;
  }
  if (
    q.mode === "diagnostic" &&
    result.outcome !== "unverified" &&
    !next.diagnostic.includes(q.concept)
  )
    next.diagnostic.push(q.concept);
  next.attempts.push({
    id: d.id,
    question: q,
    answer: d.answer,
    explanation: d.explanation,
    evidence: d.evidence,
    outcome: result.outcome,
    feedback: result.feedback,
    source: concept(q.concept).source,
    at: now,
    before,
    after: m.score,
    action,
  });
  next.followUp =
    action === "probe_method" || result.outcome === "unverified"
      ? q.concept
      : null;
  next.draft = null;
  next.current = null;
  return next;
}
export function correctAttempt(s: Learning, id: string): Learning {
  const index = s.attempts.findIndex((t) => t.id === id);
  if (index < 0) throw new Error("Attempt not found");
  let rebuilt = initialLearning();
  for (const t of s.attempts.slice(0, index)) {
    rebuilt.current = t.question;
    rebuilt = applyAnswer(
      rebuilt,
      {
        id: t.id,
        questionId: t.question.id,
        answer: t.answer,
        explanation: t.explanation,
        evidence: t.evidence,
      },
      t.action,
      t.at,
    );
  }
  rebuilt.current = s.attempts[index].question;
  rebuilt.correctionCount = s.correctionCount + 1;
  return rebuilt;
}
export function relevantMemory(s: Learning, id: ConceptId) {
  return s.attempts
    .filter((t) => t.question.concept === id)
    .slice(-3)
    .map((t) => ({
      at: t.at,
      quote: t.evidence.quote,
      outcome: t.outcome,
      feedback: t.feedback,
    }));
}
