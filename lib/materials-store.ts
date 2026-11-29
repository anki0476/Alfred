// Study materials live in the student's browser (IndexedDB). Samples ship with Alfred.
import { extractPdfPages, imageToJpeg, looksScanned, renderPdfPageImages } from "./pdf-text";

/** `pages` caches the extracted text (one string per page) so a PDF is read only once. */
export type Material = { id: string; name: string; type: string; size: number; created: number; file: Blob; sample?: boolean; subtitle?: string; pages?: string[] };
export const MAX_PDF_BYTES = 200 * 1024 * 1024;   // text PDFs are read in the browser, so they can be large
export const MAX_FILE_BYTES = 20 * 1024 * 1024;   // images and scanned PDFs are sent to the model whole

export const SAMPLES = [
  { id: "sample-quadratics", file: "quadratic-equations.md", name: "Quadratic equations (School · Maths)", level: "school", subtitle: "Factorising, the zero-product rule and why you never divide by x blindly" },
  { id: "sample-ohms-law", file: "ohms-law.md", name: "Ohm's law and circuits (College · Physics)", level: "college", subtitle: "Voltage, current, resistance, series and parallel circuits" },
  { id: "sample-photosynthesis", file: "photosynthesis.md", name: "Photosynthesis (Competitive exams · Biology)", level: "competitive", subtitle: "Light reactions, the Calvin cycle and limiting factors" },
] as const;

export const FILE_TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", txt: "text/plain", md: "text/plain" };

export async function loadSample(id: string): Promise<Material | null> {
  const sample = SAMPLES.find((s) => s.id === id);
  if (!sample) return null;
  const response = await fetch(`/samples/${sample.file}`);
  if (!response.ok) throw new Error("The sample material could not load.");
  const text = await response.text();
  const file = new Blob([text], { type: "text/plain" });
  return { id: sample.id, name: sample.file, type: "text/plain", size: file.size, created: 0, file, sample: true, subtitle: sample.name };
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("alfred-materials", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Read all materials; optionally add files or remove one first. */
export async function storedMaterials(files?: Material[], removeId?: string): Promise<Material[]> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("files", files || removeId ? "readwrite" : "readonly");
    const store = tx.objectStore("files");
    if (removeId) store.delete(removeId);
    if (files) files.forEach((file) => store.put(file));
    const request = store.getAll();
    tx.oncomplete = () => { db.close(); resolve((request.result as Material[]).sort((a, b) => b.created - a.created)); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

/** Validate browser files and turn them into materials ready to store. */
export async function prepareUploads(files: FileList | File[]): Promise<Material[]> {
  const incoming: Material[] = [];
  for (const file of Array.from(files)) {
    const type = FILE_TYPES[file.name.split(".").pop()?.toLowerCase() || ""];
    if (!type) throw new Error("Choose PDF, PNG, JPG, WebP, TXT or Markdown files.");
    if (file.size > (type === "application/pdf" ? MAX_PDF_BYTES : MAX_FILE_BYTES)) throw new Error(`${file.name} is larger than ${type === "application/pdf" ? "200" : "20"} MB.`);
    if (!file.size) throw new Error(`${file.name} is empty.`);
    if (type === "application/pdf" && !(await file.slice(0, 5).text()).startsWith("%PDF-")) throw new Error(`${file.name} is not a valid PDF.`);
    incoming.push({ id: crypto.randomUUID(), name: file.name, type, size: file.size, created: Date.now(), file: new Blob([file], { type }) });
  }
  return incoming;
}

export async function findMaterial(id: string): Promise<Material | null> {
  if (id.startsWith("sample-")) return loadSample(id);
  return (await storedMaterials()).find((m) => m.id === id) ?? null;
}

export type ReadStage = "text" | "scan";
const reading = new Map<string, Promise<string[] | null>>();

/** Send rendered page images to the server in parallel batches; returns text per page, in order. */
async function transcribe(images: AsyncIterable<{ page: number; total: number; image: string }>, onProgress?: (done: number, total: number, stage: ReadStage) => void) {
  const texts: string[] = [];
  const inflight = new Set<Promise<void>>();
  const failures: unknown[] = [];
  let total = 0, done = 0, batch: { page: number; image: string }[] = [];
  const send = async (items: { page: number; image: string }[]) => {
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await fetch("/api/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ images: items }) });
        const v = await r.json().catch(() => ({})) as { pages?: { page: number; text: string }[]; error?: string };
        if (!r.ok) throw new Error(v.error || `Reading pages failed (HTTP ${r.status}).`);
        for (const pg of v.pages ?? []) texts[pg.page - 1] = pg.text;
        done += items.length; onProgress?.(done, total, "scan");
        return;
      } catch (error) {
        if (attempt >= 1) throw error;
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  };
  const launch = (items: { page: number; image: string }[]) => {
    const job: Promise<void> = send(items).catch((e) => { failures.push(e); }).finally(() => inflight.delete(job));
    inflight.add(job);
  };
  for await (const img of images) {
    total = img.total;
    batch.push({ page: img.page, image: img.image });
    // Small batches, several in flight: dense handwritten pages produce long transcripts, so parallelism wins.
    if (batch.length === 2) { launch(batch); batch = []; if (inflight.size >= 5) await Promise.race(inflight); }
    if (failures.length) break;
  }
  if (batch.length && !failures.length) launch(batch);
  await Promise.all(inflight);
  if (failures.length) throw failures[0];
  return Array.from({ length: total }, (_, i) => texts[i] ?? "");
}

/**
 * The material's text, page by page, read once and cached (in memory and in the browser's storage):
 * text PDFs are extracted directly; scanned PDFs and photos are transcribed once, in parallel batches.
 * Returns null only if the material has no readable text even after transcription.
 */
export function materialPages(material: Material, onProgress?: (done: number, total: number, stage: ReadStage) => void): Promise<string[] | null> {
  if (material.pages && !looksScanned(material.pages)) return Promise.resolve(material.pages);
  const pending = reading.get(material.id);
  if (pending) return pending;
  const job = (async () => {
    if (material.type === "text/plain") return [await material.file.text()];
    let pages: string[];
    if (material.type === "application/pdf") {
      pages = await extractPdfPages(material.file, (d, t) => onProgress?.(d, t, "text"));
      if (looksScanned(pages)) pages = await transcribe(renderPdfPageImages(material.file), onProgress);
    } else if (material.type.startsWith("image/")) {
      const image = await imageToJpeg(material.file);
      pages = await transcribe((async function* () { yield { page: 1, total: 1, image }; })(), onProgress);
    } else return null;
    if (looksScanned(pages)) return null;
    material.pages = pages;
    if (!material.sample) { try { await storedMaterials([{ ...material, pages }]); } catch { /* cache is best-effort */ } }
    return pages;
  })();
  reading.set(material.id, job);
  job.catch(() => reading.delete(material.id));
  return job;
}
