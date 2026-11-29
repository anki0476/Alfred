import { test } from "node:test";
import assert from "node:assert/strict";
import { VoiceSegmenter } from "../lib/voice-segmenter";

const RATE = 16000, FRAME = 128; // the AudioWorklet delivers 128-sample frames
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31) - 0.5;
/** Speech-like signal: a tone whose loudness rises and falls like syllables (~4 per second). */
function speech(seconds: number, amp = 0.25, syllables = true) {
  const n = Math.round(seconds * RATE), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const env = syllables ? 0.55 + 0.45 * Math.sin((2 * Math.PI * 4 * i) / RATE) : 1; out[i] = amp * env * Math.sin((2 * Math.PI * 220 * i) / RATE) + rand() * 0.02; }
  return out;
}
const noise = (seconds: number, amp: number) => Float32Array.from({ length: Math.round(seconds * RATE) }, () => rand() * amp);
function run(signal: Float32Array, seg = new VoiceSegmenter({ sampleRate: RATE })) {
  const segments: Float32Array[] = [];
  for (let i = 0; i < signal.length; i += FRAME) segments.push(...seg.push(signal.subarray(i, i + FRAME)).segments);
  const rest = seg.flush(); if (rest) segments.push(rest);
  return segments.map((s) => s.length / RATE);
}
const concat = (...parts: Float32Array[]) => { const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

test("a 2-minute explanation with no pauses is split into pieces Sarvam accepts (≤ 20 s) and nothing is lost", () => {
  for (const syllables of [true, false]) {
    const lengths = run(speech(120, 0.25, syllables));
    assert.ok(lengths.every((s) => s <= 20.01), JSON.stringify(lengths));
    assert.ok(Math.abs(lengths.reduce((a, b) => a + b, 0) - 120) < 0.05, "all audio kept");
  }
});

test("pauses are found even in a noisy room (fan, background music)", () => {
  // Background noise RMS ≈ 0.03 — above the old fixed threshold, so the old code never saw a pause.
  const parts: Float32Array[] = [noise(1, 0.1)];
  for (let i = 0; i < 8; i++) parts.push(concat(speech(4), noise(1.2, 0.1)));
  const lengths = run(concat(...parts));
  assert.ok(lengths.length >= 7 && lengths.length <= 10, JSON.stringify(lengths));
  assert.ok(lengths.every((s) => s <= 20.01));
});

test("leading silence is trimmed; silence alone uploads nothing", () => {
  const lengths = run(concat(noise(5, 0.01), speech(2)));
  assert.equal(lengths.length, 1);
  assert.ok(lengths[0] <= 3.05 && lengths[0] > 1.9, String(lengths[0])); // speech + at most 1 s lead-in
  assert.deepEqual(run(noise(10, 0.01)), []);
});

test("loud background that starts mid-recording never produces an oversized piece", () => {
  const lengths = run(concat(speech(8), concat(...Array.from({ length: 10 }, () => concat(speech(5, 0.3), noise(0.5, 0.25))))));
  assert.ok(lengths.every((s) => s <= 20.01), JSON.stringify(lengths));
  assert.ok(lengths.reduce((a, b) => a + b, 0) > 60, "speech kept");
});
