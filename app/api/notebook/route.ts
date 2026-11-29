import { z } from "zod";
import { readJson } from "../../../lib/request-security";
import { getLearningIdentity } from "../../../lib/learning-identity";
import { AppError } from "../../../lib/app-error";
import { listNotebook, markUnderstood, updateEntry } from "../../../lib/server/notebook";

export const dynamic = "force-dynamic";
const reply = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  try {
    const { userId } = await getLearningIdentity(request);
    return reply({ entries: await listNotebook(userId) });
  } catch { return reply({ error: "Your notebook could not load. Please retry." }, 503); }
}

const action = z.object({ operation: z.enum(["resolve", "reopen", "delete"]), id: z.string().min(1).max(120) }).strict();
export async function POST(request: Request) {
  try {
    const { userId } = await getLearningIdentity(request);
    const { operation, id } = action.parse(await readJson(request, 4000));
    // Manual marking never claims verification; only a correct, unaided revisit does (see /api/tutor).
    if (operation === "resolve") await markUnderstood(userId, id);
    if (operation === "reopen") await updateEntry(userId, id, (e) => ({ ...e, resolved: false, resolvedBy: undefined, resolvedAt: undefined, status: "Needs practice" }));
    if (operation === "delete") await updateEntry(userId, id, () => null);
    return reply({ entries: await listNotebook(userId) });
  } catch (error) {
    if (error instanceof AppError) return reply({ error: error.message }, error.status);
    return reply({ error: "The notebook could not be updated. Please retry." }, 400);
  }
}
