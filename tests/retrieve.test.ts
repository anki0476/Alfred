import { test } from "node:test";
import assert from "node:assert/strict";
import { chunkDocs, selectExcerpts, excerptText, terms } from "../lib/retrieve";
import { quotedFrom } from "../lib/tutor";

const filler = (n: number) => `Chapter notes page ${n}. Kinematics problems discuss projectile motion, relative velocity and graphs of displacement against time. Students should practise numericals on uniformly accelerated motion and friction on inclined planes.`;
const escape = "Escape velocity is the minimum speed with which a body must be projected from the surface of a planet so that it never returns. Using conservation of energy, ½mv² − GMm/R = 0, so v = √(2GM/R) = √(2gR) ≈ 11.2 km/s for the Earth.";

test("a short document is sent whole, in page order", () => {
  const { excerpts, ranked } = selectExcerpts([{ name: "notes.pdf", pages: ["Page one text about work.", "Page two text about energy."] }], "work energy theorem");
  assert.equal(ranked, false);
  assert.deepEqual(excerpts.map((e) => e.label), ["Page 1", "Page 2"]);
});

test("a 300-page book: the one page about the topic is found and the excerpt stays within budget", () => {
  const pages = Array.from({ length: 300 }, (_, i) => filler(i + 1));
  pages[217] = `Gravitation.\n\n${escape}\n\nOrbital velocity near the surface is √(gR).`;
  const { excerpts, ranked, totalChars } = selectExcerpts([{ name: "book.pdf", pages }], "I'll teach you escape velocity");
  assert.equal(ranked, true);
  assert.ok(totalChars > 16000);
  assert.ok(excerpts.some((e) => e.label === "Page 218" && e.text.includes("Escape velocity")), JSON.stringify(excerpts.map((e) => e.label)));
  assert.ok(excerpts.reduce((n, e) => n + e.text.length, 0) <= 16000);
  // Quotes the model copies from the excerpt can be verified word for word.
  assert.ok(quotedFrom("so that it never returns", excerptText(excerpts)));
});

test("several files are searched together and labelled by file", () => {
  const big = Array.from({ length: 120 }, (_, i) => filler(i));
  const docs = [{ name: "mechanics.pdf", pages: big }, { name: "gravitation.pdf", pages: [...big.slice(0, 40), escape] }];
  const { excerpts } = selectExcerpts(docs, "escape velocity derivation");
  assert.ok(excerpts.some((e) => e.label === "gravitation.pdf · Page 41"));
  assert.ok(chunkDocs(docs).every((c) => c.label.includes(".pdf · Page ")));
});

test("search terms ignore filler words and simple word endings", () => {
  assert.deepEqual(terms("I'll explain the derivations of velocities"), ["deriv", "velocit"]);
  assert.deepEqual(terms("derivation"), terms("derivations"));
});
