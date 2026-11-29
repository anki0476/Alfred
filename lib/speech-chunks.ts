// Split a reply into speakable chunks so Alfred can start talking after the first sentence
// is synthesised, while the rest is prepared in the background.
const FIRST_MAX = 90;
export function splitForSpeech(text: string, max = 160): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  // Sentence-ish pieces, keeping their end punctuation (English and Hindi danda).
  const pieces = clean.match(/[^.!?।]+[.!?।]+["”’)]*\s*|[^.!?।]+$/g) ?? [clean];
  const chunks: string[] = [];
  let current = "";
  for (const raw of pieces) {
    const piece = raw.trim();
    if (!piece) continue;
    // Keep the first chunk to a single sentence so speech starts as fast as possible.
    const limit = chunks.length === 0 ? 0 : max;
    if (current && (current.length + piece.length + 1 > limit)) { chunks.push(current); current = piece; }
    else current = current ? `${current} ${piece}` : piece;
  }
  if (current) chunks.push(current);
  // A long first sentence is split at a natural pause, so the opening words play quickly.
  const first = chunks[0];
  if (first && first.length > FIRST_MAX) {
    let cut = -1;
    for (const m of first.matchAll(/[;:,—–]\s|\s[—–]\s/g)) if (m.index! >= 20 && m.index! <= FIRST_MAX) cut = m.index! + m[0].length;
    if (cut > 0) chunks.splice(0, 1, first.slice(0, cut).trim(), first.slice(cut).trim());
  }
  // Hard-wrap any single sentence that is still too long, at a word boundary.
  return chunks.flatMap((chunk) => {
    if (chunk.length <= max * 2) return [chunk];
    const words = chunk.split(" "), out: string[] = [];
    let line = "";
    for (const w of words) { if (line && line.length + w.length + 1 > max) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w; }
    if (line) out.push(line);
    return out;
  });
}

// The reply usually already ends with Alfred's question (often worded slightly differently); never say it twice.
const squashText = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function asksAlready(reply: string, question: string) {
  return /[?？]\s*["”’)]*\s*$/.test(reply.trim()) || squashText(reply).includes(squashText(question));
}
