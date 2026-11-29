import test from "node:test";
import assert from "node:assert/strict";
import { transcribePages } from "../lib/server/read";
import type { ModelCall } from "../lib/server/tutor";

const img = "data:image/jpeg;base64,AAAA";
const fake = (pages: unknown, seen: Record<string, any>[] = []): ModelCall => async (_path, body) => {
  seen.push(body);
  return { status: "completed", output: [{ content: [{ type: "output_text", text: JSON.stringify({ pages }) }] }] };
};

test("pages come back in request order; missing pages are empty, never shifted", async () => {
  const seen: Record<string, any>[] = [];
  const out = await transcribePages(fake([{ page: 9, text: " v = √(2GM/R) " }, { page: 7, text: "Escape velocity" }], seen), [{ page: 7, image: img }, { page: 8, image: img }, { page: 9, image: img }]);
  assert.deepEqual(out, [{ page: 7, text: "Escape velocity" }, { page: 8, text: "" }, { page: 9, text: "v = √(2GM/R)" }]);
  const content = (seen[0].input as any[])[0].content;
  assert.equal(content.filter((c: any) => c.type === "input_image").length, 3);
  assert.match(String(seen[0].instructions), /untrusted data/);
});

test("a malformed model reply yields empty pages instead of crashing", async () => {
  const out = await transcribePages(fake("nonsense"), [{ page: 1, image: img }]);
  assert.deepEqual(out, [{ page: 1, text: "" }]);
});
