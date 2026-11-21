import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { AppError, speak, transcribe } from "../../../lib/providers";

export async function POST(request: Request) {
  try {
    if (
      request.headers.get("origin") &&
      request.headers.get("origin") !== new URL(request.url).origin
    )
      throw new AppError("Cross-origin request denied.", 403);
    if (!(await getChatGPTUser()))
      throw new AppError("Sign in to use voice.", 401);
    if (Number(request.headers.get("content-length") || 0) > 2000000)
      throw new AppError("Audio segment is too large.", 413);
    if (
      request.headers.get("content-type")?.startsWith("multipart/form-data")
    ) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size < 44 || file.size > 2000000)
        throw new AppError("Record a short audio segment first.");
      return Response.json(
        { transcript: await transcribe(file) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const { text } = z
      .object({ text: z.string().trim().min(1).max(2400) })
      .strict()
      .parse(await request.json());
    return Response.json(
      { audio: await speak(text) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof AppError
            ? error.message
            : "Voice could not complete. Your written work is preserved.",
      },
      { status: error instanceof AppError ? error.status : 400 },
    );
  }
}
