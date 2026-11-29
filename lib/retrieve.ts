// Local search over a student's materials: find the pages that cover a topic, so only those excerpts
// (not whole files) go to the model. Small documents are sent whole; large ones are ranked with BM25.
export type SourceDoc = { name: string; pages: string[] };
export type Excerpt = { label: string; text: string };

const STOP = new Set("a an the and or of to in on at for by with from as is are was were be been it its this that these those which what why how when where who whom do does did can could will would shall should may might must i you he she we they me my your our their about into over under than then so not no yes if but also just very more most such there here explain teach tell ll ve re don isn".split(" "));
const stem = (w: string) => w.length > 4 ? w.replace(/(ations?|ings?|ies|es|ed|ly|s)$/u, "") : w;
export function terms(text: string) {
  return (text.toLowerCase().normalize("NFKC").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
}

/** Split pages into passages of roughly `size` characters, labelled with file and page. */
export function chunkDocs(docs: SourceDoc[], size = 1400): Excerpt[] {
  const out: Excerpt[] = [];
  for (const doc of docs) {
    doc.pages.forEach((page, i) => {
      const label = docs.length > 1 ? `${doc.name} · Page ${i + 1}` : `Page ${i + 1}`;
      const paragraphs = page.split(/\n{2,}|\n(?=[A-Z0-9•\-–(])/).map((p) => p.trim()).filter(Boolean);
      let current = "";
      for (const p of paragraphs) {
        if (current && current.length + p.length + 1 > size) { out.push({ label, text: current }); current = ""; }
        if (p.length > size * 1.5) { for (let k = 0; k < p.length; k += size) out.push({ label, text: p.slice(k, k + size) }); continue; }
        current = current ? `${current}\n${p}` : p;
      }
      if (current) out.push({ label, text: current });
    });
  }
  return out;
}

/** The excerpts to send for a topic: everything if it fits the budget, otherwise the best-ranked passages. */
export function selectExcerpts(docs: SourceDoc[], topic: string, budget = 16000): { excerpts: Excerpt[]; ranked: boolean; totalChars: number } {
  const chunks = chunkDocs(docs);
  const totalChars = chunks.reduce((n, c) => n + c.text.length, 0);
  if (totalChars <= budget) return { excerpts: chunks, ranked: false, totalChars };
  const query = [...new Set(terms(topic))];
  const docsTerms = chunks.map((c) => terms(`${c.text}`));
  const avg = docsTerms.reduce((n, t) => n + t.length, 0) / Math.max(1, docsTerms.length);
  const df = new Map<string, number>();
  for (const t of docsTerms) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const N = chunks.length, k1 = 1.4, b = 0.75;
  const scores = docsTerms.map((t) => {
    const tf = new Map<string, number>();
    for (const w of t) tf.set(w, (tf.get(w) ?? 0) + 1);
    let score = 0;
    for (const q of query) {
      const f = tf.get(q); if (!f) continue;
      const idf = Math.log(1 + (N - (df.get(q) ?? 0) + 0.5) / ((df.get(q) ?? 0) + 0.5));
      score += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + (b * t.length) / avg));
    }
    // Phrase bonus: the topic's words appearing next to each other.
    if (query.length > 1) { const joined = t.join(" "); for (let i = 0; i + 1 < query.length; i++) if (joined.includes(`${query[i]} ${query[i + 1]}`)) score += 1.5; }
    return score;
  });
  const order = chunks.map((_, i) => i).sort((a, c) => scores[c] - scores[a]);
  const picked = new Set<number>();
  let used = 0;
  for (const i of order) {
    if (scores[i] <= 0 && picked.size >= 3) break;
    // Take the passage plus the one right after it (derivations often continue onto the next block).
    for (const j of [i, i + 1]) {
      if (j >= chunks.length || picked.has(j) || chunks[j].label.split(" · ")[0] !== chunks[i].label.split(" · ")[0] && docs.length > 1) continue;
      if (used + chunks[j].text.length > budget) continue;
      picked.add(j); used += chunks[j].text.length;
    }
    if (used >= budget * 0.95) break;
  }
  return { excerpts: [...picked].sort((a, c) => a - c).map((i) => chunks[i]), ranked: true, totalChars };
}

/** Plain text block the model reads: each excerpt under its [label]. */
export const excerptText = (excerpts: Excerpt[]) => excerpts.map((e) => `[${e.label}]\n${e.text}`).join("\n\n");
