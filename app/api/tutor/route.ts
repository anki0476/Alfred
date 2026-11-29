import { z } from "zod";
import { env } from "cloudflare:workers";
import { readForm, readJson, assertSameOrigin } from "../../../lib/request-security";
import { getLearningIdentity } from "../../../lib/learning-identity";
import { AppError, openai } from "../../../lib/providers";
import { hintRequest, revisitRequest, scopeTextRequest, turnRequest } from "../../../lib/tutor";
import { excerptText } from "../../../lib/retrieve";
import { scopeTopic, tutorTurn, hintFor, revisitQuestion, type SourceInput } from "../../../lib/server/tutor";
import { saveMistake, resolveEntry } from "../../../lib/server/notebook";

export const dynamic = "force-dynamic";
const MAX_FILE = 20 * 1024 * 1024;
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", txt: "text/plain", md: "text/plain" };

async function readSource(file: File): Promise<SourceInput> {
  if (!file.size || file.size > MAX_FILE) throw new AppError("Choose a non-empty file up to 20 MB.");
  const type = TYPES[file.name.split(".").pop()?.toLowerCase() || ""];
  if (!type) throw new AppError("Use PDF, PNG, JPG, WebP, TXT or Markdown.", 415);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const signature = new TextDecoder().decode(bytes.slice(0, 12));
  if (type === "application/pdf" && !signature.startsWith("%PDF-")) throw new AppError("This file is not a valid PDF.");
  if ((type === "image/png" && !(bytes[0] === 137 && signature.slice(1, 4) === "PNG")) || (type === "image/jpeg" && !(bytes[0] === 255 && bytes[1] === 216)) || (type === "image/webp" && !(signature.startsWith("RIFF") && signature.slice(8) === "WEBP"))) throw new AppError("This file is not a supported image.");
  if (type === "text/plain") {
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { throw new AppError("Text files must use UTF-8."); }
    if (!text.trim()) throw new AppError("This file has no readable text.");
    if (text.length > 100000) throw new AppError("This text is too long. Upload a chapter or excerpt under 100,000 characters.", 413);
    return { kind: "text", text };
  }
  const data = `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
  return { kind: "file", part: type === "application/pdf" ? { type: "input_file", filename: "study-material.pdf", file_data: data } : { type: "input_image", image_url: data, detail: "auto" } };
}

const scopeFields = z.object({
  topic: z.string().trim().min(2, "Tell Alfred what you will explain.").max(300),
  level: z.enum(["school", "college", "competitive"]),
  language: z.enum(["en-IN", "hi-IN"]).default("en-IN"),
});

export async function GET() {
  return reply({ configured: { openai: Boolean(env.OPENAI_API_KEY?.trim()), sarvam: Boolean(env.SARVAM_API_KEY?.trim()) } });
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const { userId } = await getLearningIdentity(request);
    if (request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
      const form = await readForm(request, MAX_FILE + 65536);
      if (form.get("operation") !== "scope") throw new AppError("Unknown operation.");
      const fields = scopeFields.parse({ topic: form.get("topic"), level: form.get("level"), language: form.get("language") || undefined });
      const file = form.get("file");
      if (!file || typeof file === "string") throw new AppError("Choose your study material first.");
      if (file.name.length > 255) throw new AppError("Use a filename under 256 characters.");
      return reply(await scopeTopic(openai, await readSource(file), fields.topic, fields.level, fields.language));
    }
    const body = await readJson(request, 160000) as { operation?: string };
    if (body.operation === "turn") {
      const input = turnRequest.parse(body);
      const turn = await tutorTurn(openai, input);
      let savedMistake: string | null = null, resolved = false;
      if (turn.gap && input.stage !== "revisit") {
        savedMistake = await saveMistake(userId, { material: input.material, topic: input.topic, level: input.level, question: input.question, explanation: input.explanation, claim: turn.gap.claim, correction: turn.gap.correction, evidence: turn.evidence.length ? turn.evidence : input.passages.slice(0, 2) });
      }
      if (input.stage === "revisit" && input.revisitId && turn.verdict === "correct" && !input.assisted) {
        await resolveEntry(userId, input.revisitId); resolved = true;
      }
      return reply({ ...turn, savedMistake, resolved });
    }
    if (body.operation === "scope_text") {
      const input = scopeTextRequest.parse(body);
      return reply(await scopeTopic(openai, { kind: "text", text: excerptText(input.excerpts) }, input.topic, input.level, input.language));
    }
    if (body.operation === "hint") {
      const input = hintRequest.parse(body);
      return reply({ hint: await hintFor(openai, input) });
    }
    if (body.operation === "revisit") {
      const input = revisitRequest.parse(body);
      return reply({ question: await revisitQuestion(openai, input) });
    }
    throw new AppError("Unknown operation.");
  } catch (error) {
    if (error instanceof AppError) return reply({ error: error.message }, error.status);
    if (error instanceof z.ZodError && new URL(request.url).hostname === "127.0.0.1") console.warn("[tutor] validation:", JSON.stringify(error.issues).slice(0, 600));
    if (error instanceof z.ZodError) return reply({ error: error.issues[0]?.message?.startsWith("Tell") ? error.issues[0].message : "Alfred's request or response did not pass validation. Your work is preserved; please retry." }, 400);
    return reply({ error: error instanceof Error && error.message.length < 160 ? error.message : "Alfred could not complete this. Your work is preserved; please retry." }, 502);
  }
}
