import { env } from "cloudflare:workers";
import { AppError } from "./app-error";
export { AppError } from "./app-error";

async function providerFetch(url: string, init: RequestInit, provider: string) {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new AppError(
      `${provider} did not respond. Your work is preserved; please retry.`,
      502,
    );
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403)
      throw new AppError(
        `${provider} rejected access. Check the server API key and model permissions.`,
        502,
      );
    if (response.status === 429)
      throw new AppError(
        `${provider} is rate-limited or out of credits. Wait briefly or check your account, then retry.`,
        502,
      );
    throw new AppError(
      `${provider} returned HTTP ${response.status}. Check the configured model and request settings. Your work is preserved.`,
      502,
    );
  }
  return response;
}

export async function openai(path: string, body: unknown) {
  if (!env.OPENAI_API_KEY?.trim())
    throw new AppError(
      "Add OPENAI_API_KEY to the server configuration to start a live session.",
      503,
    );
  const response = await providerFetch(
    `https://api.openai.com/v1/${path}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    path === "decisions" ? "OpenAI Decisions" : "OpenAI Responses",
  );
  return response.json() as Promise<Record<string, any>>;
}

export async function transcribe(file: File) {
  if (!env.SARVAM_API_KEY?.trim())
    throw new AppError(
      "Add SARVAM_API_KEY to enable voice. You can continue by typing.",
      503,
    );
  const form = new FormData();
  form.set("file", file);
  form.set("model", env.SARVAM_STT_MODEL || "saaras:v4");
  form.set("mode", "codemix");
  const response = await providerFetch(
    "https://api.sarvam.ai/speech-to-text",
    {
      method: "POST",
      headers: { "api-subscription-key": env.SARVAM_API_KEY },
      body: form,
    },
    "Sarvam transcription",
  );
  const result = (await response.json()) as { transcript?: string };
  if (typeof result.transcript !== "string")
    throw new AppError(
      "Sarvam returned no transcript. Please retry the recording.",
      502,
    );
  return result.transcript;
}

export async function speak(text: string, language: "en-IN" | "hi-IN" = "en-IN") {
  if (!env.SARVAM_API_KEY?.trim())
    throw new AppError("Add SARVAM_API_KEY to enable spoken replies.", 503);
  const response = await providerFetch(
    "https://api.sarvam.ai/text-to-speech",
    {
      method: "POST",
      headers: {
        "api-subscription-key": env.SARVAM_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        language_code: language,
        model: env.SARVAM_TTS_MODEL || "bulbul:v3",
        speaker: env.SARVAM_SPEAKER || "shubh",
        output_audio_codec: "mp3", // about 3x smaller than WAV, so replies start sooner on slow connections
        speech_sample_rate: 22050,
      }),
    },
    "Sarvam speech",
  );
  const result = (await response.json()) as { audios?: string[] };
  if (!result.audios?.length)
    throw new AppError(
      "Sarvam returned no audio. The written response is still available.",
      502,
    );
  return result.audios[0];
}
