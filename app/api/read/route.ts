import { z } from "zod";
import { readJson } from "../../../lib/request-security";
import { getLearningIdentity } from "../../../lib/learning-identity";
import { AppError, openai } from "../../../lib/providers";
import { transcribePages } from "../../../lib/server/read";

export const dynamic = "force-dynamic";
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
const body = z.object({
  images: z.array(z.object({
    page: z.number().int().min(1).max(5000),
    image: z.string().max(3_000_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
  }).strict()).min(1).max(4),
}).strict();

/** Transcribe up to 4 rendered page images (scanned or handwritten notes). Called once per page, then cached in the browser. */
export async function POST(request: Request) {
  try {
    await getLearningIdentity(request);
    const { images } = body.parse(await readJson(request, 10_000_000));
    return reply({ pages: await transcribePages(openai, images) });
  } catch (error) {
    if (error instanceof AppError) return reply({ error: error.message }, error.status);
    if (error instanceof z.ZodError) return reply({ error: "Those page images couldn't be read. Please retry." }, 400);
    return reply({ error: "Alfred couldn't read those pages just now. Please retry." }, 502);
  }
}
