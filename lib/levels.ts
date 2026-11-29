// Study levels, kept free of schema code so the browser bundle stays small.
export type Level = "school" | "college" | "competitive";
export const levels: Record<Level, string> = { school: "School", college: "College", competitive: "Competitive exam" };
