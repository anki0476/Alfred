// Read the text of a PDF in the browser, page by page, once. pdf.js runs in its own worker thread,
// so even very large PDFs don't freeze the page. Scanned PDFs (images only) yield almost no text;
// callers detect that with `looksScanned` and fall back to sending the file itself.
export async function extractPdfPages(file: Blob, onProgress?: (done: number, total: number) => void): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const pages: string[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        text += item.str + (item.hasEOL ? "\n" : " ");
      }
      pages.push(text.replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim());
      page.cleanup();
      onProgress?.(n, doc.numPages);
    }
  } finally {
    await doc.destroy();
  }
  return pages;
}

/** Render each page of a (scanned) PDF to a compact JPEG, one at a time, for one-time transcription. */
export async function* renderPdfPageImages(file: Blob, maxWidth = 1300, quality = 0.72): AsyncGenerator<{ page: number; total: number; image: string }> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2.5, maxWidth / base.width) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, viewport }).promise;
      const image = canvas.toDataURL("image/jpeg", quality);
      canvas.width = canvas.height = 0; // release memory
      page.cleanup();
      yield { page: n, total: doc.numPages, image };
    }
  } finally {
    await doc.destroy();
  }
}

/** Downscale a photo of a page to a compact JPEG. */
export async function imageToJpeg(file: Blob, maxWidth = 1500, quality = 0.75): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}

/** A PDF whose pages carry almost no text is a scan (photos of pages). */
export function looksScanned(pages: string[]) {
  if (!pages.length) return true;
  const chars = pages.reduce((sum, p) => sum + p.replace(/\s/g, "").length, 0);
  return chars / pages.length < 40;
}
