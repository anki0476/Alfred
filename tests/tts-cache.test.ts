import test from "node:test";
import assert from "node:assert/strict";
import { audioUrl, storedSpeech } from "../lib/tts-cache";
import { levels } from "../lib/levels";
import { levels as tutorLevels } from "../lib/tutor";

test("spoken audio gets the right type for MP3 and older WAV replies", () => {
  assert.ok(audioUrl("UklGRiQAAABXQVZF").startsWith("data:audio/wav;base64,"));
  assert.ok(audioUrl("SUQzBAAAAAAA").startsWith("data:audio/mpeg;base64,"));
  assert.ok(audioUrl("//uQxAAAAAAA").startsWith("data:audio/mpeg;base64,"));
});

test("the speech cache is a no-op where browser caches don't exist", async () => {
  assert.equal(await storedSpeech("en-IN|hello"), null);
});

test("levels are shared between the browser and the server contract", () => {
  assert.equal(levels, tutorLevels);
  assert.deepEqual(Object.keys(levels), ["school", "college", "competitive"]);
});
