import { test } from "node:test";
import assert from "node:assert/strict";
import { splitForSpeech } from "../lib/speech-chunks";

test("the first chunk is one sentence so speech starts fast; the rest are grouped", () => {
  const chunks = splitForSpeech("Great, that matches your notes. You spotted that dividing by x loses x = 0. Let's brush you up. What if the equation were x² = 5x?");
  assert.equal(chunks[0], "Great, that matches your notes.");
  assert.ok(chunks.length >= 2 && chunks.length <= 3);
  assert.equal(chunks.join(" "), "Great, that matches your notes. You spotted that dividing by x loses x = 0. Let's brush you up. What if the equation were x² = 5x?");
});

test("Hindi sentences split on the danda and nothing is lost", () => {
  const text = "तुमने सही पकड़ा कि x = 3 मिलता है। लेकिन क्या x = 0 रखने पर भी दोनों पक्ष बराबर नहीं होते?";
  const chunks = splitForSpeech(text);
  assert.equal(chunks[0], "तुमने सही पकड़ा कि x = 3 मिलता है।");
  assert.equal(chunks.join(" "), text);
});

test("very long sentences are wrapped; empty text gives no chunks", () => {
  const long = Array.from({ length: 80 }, (_, i) => "word" + i).join(" ");
  assert.ok(splitForSpeech(long).every((c) => c.length <= 340));
  assert.deepEqual(splitForSpeech("   "), []);
  assert.deepEqual(splitForSpeech("No punctuation here"), ["No punctuation here"]);
});

test("a long first sentence is cut at a natural pause", () => {
  const text = "Great — you'll teach me where the oxygen released in photosynthesis comes from; I'll check you against your notes on the light reactions. Whenever you're ready, start explaining.";
  const chunks = splitForSpeech(text);
  assert.ok(chunks[0].length <= 90, chunks[0]);
  assert.match(chunks[0], /comes from;$/);
  assert.equal(chunks.join(" "), text);
});

test("Alfred never repeats a question the reply already asks", async () => {
  const { asksAlready } = await import("../lib/speech-chunks");
  assert.ok(asksAlready("You said it uses up current. If that were true, where would the missing charge go?", "Where would the missing charge go?"));
  assert.ok(asksAlready("Good start. Now think about x = 0.", "now think about x = 0"));
  assert.ok(asksAlready("लेकिन क्या x = 0 पर भी दोनों पक्ष बराबर नहीं होते?", "क्या x = 0 पर दोनों पक्ष बराबर हैं?"));
  assert.ok(!asksAlready("You found x = 3, which is part of the answer.", "What happens if x is 0?"));
});
