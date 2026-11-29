// Voice notes for the Mistake Notebook: the spoken explanation that contained a mistake, kept next to it.
// Stored only in this browser (IndexedDB), keyed by the notebook entry id; deleting the mistake deletes it.
export type VoiceNote = { id: string; audio: Blob; duration: number; peaks: number[]; transcript: string; at: number };

const MAX_SECONDS = 600;   // ten minutes of 16 kHz speech is about 19 MB
export const BARS = 27;

/** Where the PCM data starts in a WAV file, and its format. */
function wavLayout(view: DataView) {
  let sampleRate = 16000, offset = 12, dataStart = -1, dataLength = 0;
  while (offset + 8 <= view.byteLength) {
    const id = String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
    const size = view.getUint32(offset + 4, true);
    if (id === "fmt ") sampleRate = view.getUint32(offset + 12, true);
    if (id === "data") { dataStart = offset + 8; dataLength = Math.min(size, view.byteLength - dataStart); break; }
    offset += 8 + size + (size % 2);
  }
  return { sampleRate, dataStart, dataLength };
}

/** Join the recorded pieces (16-bit mono WAV) into one WAV, with its duration and a waveform outline. */
export async function joinClips(clips: Blob[]): Promise<{ audio: Blob; duration: number; peaks: number[] } | null> {
  const parts: Int16Array[] = [];
  let sampleRate = 16000, total = 0;
  for (const clip of clips) {
    const view = new DataView(await clip.arrayBuffer());
    if (view.byteLength < 44) continue;
    const layout = wavLayout(view);
    if (layout.dataStart < 0) continue;
    sampleRate = layout.sampleRate;
    const count = Math.floor(layout.dataLength / 2);
    const room = Math.max(0, MAX_SECONDS * sampleRate - total);
    const take = Math.min(count, room);
    if (!take) break;
    const samples = new Int16Array(take);
    for (let i = 0; i < take; i++) samples[i] = view.getInt16(layout.dataStart + i * 2, true);
    parts.push(samples); total += take;
  }
  if (!total) return null;
  const buffer = new ArrayBuffer(44 + total * 2);
  const view = new DataView(buffer);
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, buffer.byteLength - 8, true); text(8, "WAVE"); text(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, total * 2, true);
  const all = new Int16Array(buffer, 44, total);
  let at = 0;
  for (const part of parts) { all.set(part, at); at += part.length; }
  return { audio: new Blob([buffer], { type: "audio/wav" }), duration: total / sampleRate, peaks: waveform(all) };
}

/** Bar heights (6–26 px) from the loudness of each slice of the recording. */
export function waveform(samples: Int16Array, bars = BARS): number[] {
  const size = Math.max(1, Math.floor(samples.length / bars));
  const levels = Array.from({ length: bars }, (_, b) => {
    let sum = 0;
    const start = b * size, end = Math.min(samples.length, start + size);
    for (let i = start; i < end; i++) sum += (samples[i] / 32768) ** 2;
    return end > start ? Math.sqrt(sum / (end - start)) : 0;
  });
  const loudest = Math.max(...levels, 1e-6);
  return levels.map((l) => Math.round(6 + 20 * Math.min(1, l / loudest)));
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("alfred-voice-notes", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("notes", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("notes", mode);
    const request = work(tx.objectStore("notes"));
    tx.oncomplete = () => { db.close(); resolve(request ? request.result : undefined); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

/** Keep the recording of an explanation that had a mistake. Returns false if there was no audio or storage failed. */
export async function saveVoiceNote(id: string, clips: Blob[], transcript: string): Promise<boolean> {
  if (typeof indexedDB === "undefined") return false;
  try {
    const joined = await joinClips(clips);
    if (!joined) return false;
    const note: VoiceNote = { id, ...joined, transcript, at: Date.now() };
    await run("readwrite", (store) => store.put(note));
    window.dispatchEvent(new CustomEvent(VOICE_NOTE_SAVED, { detail: { id } }));
    return true;
  } catch { return false; }
}
export async function getVoiceNote(id: string): Promise<VoiceNote | null> {
  if (typeof indexedDB === "undefined") return null;
  try { return (await run<VoiceNote>("readonly", (store) => store.get(id))) ?? null; } catch { return null; }
}
export async function deleteVoiceNote(id: string) {
  if (typeof indexedDB === "undefined") return;
  try { await run("readwrite", (store) => store.delete(id)); } catch { /* best effort */ }
}
export const VOICE_NOTE_SAVED = "alfred:voice-note-saved";
