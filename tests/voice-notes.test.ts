import test from "node:test";
import assert from "node:assert/strict";
import { BARS, joinClips, waveform, getVoiceNote } from "../lib/voice-notes";

function wav(samples: number[], sampleRate = 16000) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (at: number, v: string) => { for (let i = 0; i < v.length; i++) view.setUint8(at + i, v.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, buffer.byteLength - 8, true); text(8, "WAVE"); text(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.round(s * 32767), true));
  return new Blob([buffer], { type: "audio/wav" });
}

test("recorded pieces join into one WAV with the right length and a waveform", async () => {
  const quiet = new Array(8000).fill(0.01);          // 0.5 s
  const loud = new Array(16000).fill(0.6);           // 1 s
  const joined = await joinClips([wav(quiet), wav(loud), new Blob([new Uint8Array(10)])]);
  assert.ok(joined);
  assert.equal(joined.duration, 1.5);
  const view = new DataView(await joined.audio.arrayBuffer());
  assert.equal(view.getUint32(40, true), 24000 * 2, "data size = all samples");
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(joined.peaks.length, BARS);
  assert.ok(joined.peaks[0] < joined.peaks[BARS - 1], "quiet start, loud end");
  assert.equal(await joinClips([]), null);
});

test("waveform bars stay between 6 and 26 px", () => {
  const bars = waveform(new Int16Array([0, 100, 20000, -20000, 5, 0, 30000, 0, 0]), 3);
  assert.equal(bars.length, 3);
  assert.ok(bars.every((h) => h >= 6 && h <= 26));
  assert.ok(waveform(new Int16Array(30)).every((h) => h === 6), "silence is flat");
});

test("no browser storage: no voice note, no crash", async () => {
  assert.equal(await getVoiceNote("x"), null);
});
