// End-to-end check: a ~2-minute continuous spoken explanation (real Sarvam speech + fan noise)
// → VoiceSegmenter → /api/speech, exactly as the Studio does it.
import { VoiceSegmenter } from "../lib/voice-segmenter";

const ORIGIN = "http://127.0.0.1:3000";
const explanation = `Escape velocity is the minimum speed you must give an object at the surface of a planet so that it never comes back, ignoring air resistance.
To derive it we use conservation of mechanical energy. At the surface the object has kinetic energy one half m v squared and gravitational potential energy minus G M m divided by R, where M is the mass of the planet and R is its radius.
Just barely escaping means the object reaches infinity with zero speed, so its total energy there is zero, because both kinetic and potential energy are zero at infinity.
So I set the total energy at the surface equal to zero: one half m v squared minus G M m over R equals zero.
The mass of the object cancels, which is important, because it means escape velocity does not depend on how heavy the object is.
Solving, v squared equals two G M over R, so v equals the square root of two G M over R.
Using g equals G M over R squared, I can also write it as the square root of two g R.
For the Earth, with g about nine point eight metres per second squared and R about six thousand four hundred kilometres, this comes to roughly eleven point two kilometres per second.
It also does not depend on the direction of launch, as long as the path does not hit the planet, because energy is a scalar.
Finally, escape velocity is root two times the orbital velocity of a satellite just above the surface.`;

async function tts(text: string) {
  const r = await fetch(`${ORIGIN}/api/speech`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify({ text, language: "en-IN" }) });
  const v = await r.json() as { audio?: string; error?: string };
  if (!r.ok || !v.audio) throw new Error("TTS failed: " + v.error);
  return Buffer.from(v.audio, "base64");
}
function pcmFromWav(buf: Buffer) {
  // find "data" chunk
  let o = 12, rate = 22050;
  while (o < buf.length) { const id = buf.toString("ascii", o, o + 4), size = buf.readUInt32LE(o + 4); if (id === "fmt ") rate = buf.readUInt32LE(o + 12); if (id === "data") { const n = size / 2, out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(o + 8 + i * 2) / 32768; return { pcm: out, rate }; } o += 8 + size; }
  throw new Error("no data chunk");
}
function resample(x: Float32Array, from: number, to: number) { const n = Math.floor(x.length * to / from), out = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * from / to, j = Math.floor(p), f = p - j; out[i] = (x[j] ?? 0) * (1 - f) + (x[j + 1] ?? 0) * f; } return out; }
function trimSilence(x: Float32Array) { let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < 0.01) a++; while (b > a && Math.abs(x[b]) < 0.01) b--; return x.subarray(a, b + 1); }
function wav(samples: Float32Array, rate: number) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(buf.length - 8, 4); buf.write("WAVE", 8); buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  return buf;
}

const sentences = explanation.split("\n");
const parts: Float32Array[] = [];
for (const s of sentences) { const { pcm, rate } = pcmFromWav(await tts(s)); parts.push(resample(trimSilence(pcm), rate, 16000)); }
// Continuous speech: sentences glued with only ~0.25 s gaps (shorter than the old 0.9 s pause rule), plus fan noise.
const gap = new Float32Array(4000);
const total = parts.reduce((n, p) => n + p.length + gap.length, 0);
const audio = new Float32Array(total); let off = 0;
for (const p of parts) { audio.set(p, off); off += p.length + gap.length; }
let seed = 3; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31) - 0.5;
for (let i = 0; i < audio.length; i++) audio[i] += rnd() * 0.07; // fan noise (RMS ≈ 0.02, above the old fixed threshold)
console.log(`recording: ${(audio.length / 16000).toFixed(1)} s of continuous speech (+ fan noise)`);

const seg = new VoiceSegmenter({ sampleRate: 16000, pauseMs: 900 });
const pieces: Float32Array[] = [];
for (let i = 0; i < audio.length; i += 128) pieces.push(...seg.push(audio.subarray(i, i + 128)).segments);
const rest = seg.flush(); if (rest) pieces.push(rest);
console.log(`segments: ${pieces.length} → lengths (s): ${pieces.map((p) => (p.length / 16000).toFixed(1)).join(", ")}`);

const transcripts: string[] = [];
for (const p of pieces) {
  const form = new FormData(); form.set("file", new Blob([wav(p, 16000)], { type: "audio/wav" }), "speech.wav");
  const r = await fetch(`${ORIGIN}/api/speech`, { method: "POST", headers: { Origin: ORIGIN }, body: form });
  const v = await r.json() as { transcript?: string; error?: string };
  transcripts.push(r.ok ? (v.transcript || "") : `[HTTP ${r.status}: ${v.error}]`);
}
const heard = transcripts.join(" ");
const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3);
const said = new Set(words(explanation)), got = new Set(words(heard));
const coverage = [...said].filter((w) => got.has(w)).length / said.size;
console.log(`failed uploads: ${transcripts.filter((t) => t.startsWith("[HTTP")).length}`);
console.log(`word coverage: ${(coverage * 100).toFixed(0)}% of the distinct words in the explanation were transcribed`);
console.log(`transcript: ${heard.slice(0, 600)}…`);
console.log(`not matched: ${[...said].filter((w) => !got.has(w)).join(", ")}`);
