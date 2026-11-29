// Spoken filler lines ("let me check that against your notes…") are synthesised once per browser and kept,
// so reloads don't re-request them (each request counts against the voice quota and costs time).
const CACHE = "alfred-tts-v1";
const keyUrl = (key: string) => `/__alfred-tts/${encodeURIComponent(key)}`;
const available = () => typeof caches !== "undefined" && typeof window !== "undefined" && window.isSecureContext;

export async function storedSpeech(key: string): Promise<string | null> {
  if (!available()) return null;
  try { const hit = await (await caches.open(CACHE)).match(keyUrl(key)); return hit ? await hit.text() : null; } catch { return null; }
}
export async function keepSpeech(key: string, audio: string) {
  if (!available()) return;
  try { await (await caches.open(CACHE)).put(keyUrl(key), new Response(audio, { headers: { "Content-Type": "text/plain" } })); } catch { /* best effort */ }
}
/** A data: URL for base64 audio from Sarvam (MP3, or WAV from older responses). */
export const audioUrl = (base64: string) => `data:${base64.startsWith("UklGR") ? "audio/wav" : "audio/mpeg"};base64,${base64}`;
