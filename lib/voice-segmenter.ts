// Turns a continuous microphone stream into speech segments that are always safe to transcribe.
// - Cuts at natural pauses, measured against the room's own noise level (adaptive), not a fixed number.
// - Never lets a segment exceed `maxSeconds` (Sarvam's REST speech-to-text accepts at most 30 s):
//   after `softSeconds` it cuts at the next breath or dip, and at `maxSeconds` it cuts regardless.
// - Drops leading silence so we don't upload (and pay for) quiet audio.
export type SegmenterOptions = { sampleRate: number; pauseMs?: number; softSeconds?: number; maxSeconds?: number; minRms?: number };

export class VoiceSegmenter {
  private samples: number[] = [];
  private heard = false;
  private silent = 0;
  private floor = -1;            // running estimate of background noise RMS
  readonly rate: number;
  private readonly pause: number;
  private readonly soft: number;
  private readonly max: number;
  private readonly minRms: number;

  constructor({ sampleRate, pauseMs = 700, softSeconds = 12, maxSeconds = 20, minRms = 0.015 }: SegmenterOptions) {
    this.rate = sampleRate;
    this.pause = Math.round((sampleRate * pauseMs) / 1000);
    this.soft = sampleRate * softSeconds;
    this.max = sampleRate * maxSeconds;
    this.minRms = minRms;
  }

  /** Speech threshold: clearly above the room's background noise. */
  get threshold() { return Math.max(this.minRms, this.floor < 0 ? this.minRms : this.floor * 2.5); }

  /** Feed one audio chunk; returns any completed segments and whether this chunk contained speech. */
  push(chunk: Float32Array): { segments: Float32Array[]; speech: boolean } {
    let energy = 0;
    for (const s of chunk) energy += s * s;
    const rms = Math.sqrt(energy / Math.max(1, chunk.length));
    // Noise floor: learned only from non-speech moments. It drops quickly to quieter levels and rises
    // slowly with steady background noise, but speech never raises it (a long monologue stays "speech").
    const threshold = this.threshold;
    if (this.floor < 0) this.floor = Math.min(rms, this.minRms);
    else if (rms < this.floor) this.floor += (rms - this.floor) * 0.3;
    else if (rms < threshold) this.floor += (rms - this.floor) * 0.02;
    const speech = rms > threshold;
    for (const s of chunk) this.samples.push(s);
    if (speech) { this.heard = true; this.silent = 0; } else this.silent += chunk.length;

    const segments: Float32Array[] = [];
    const length = this.samples.length;
    if (!this.heard) {
      // Leading silence: keep only a short pre-roll before speech begins.
      if (length > this.rate) this.samples = this.samples.slice(-Math.floor(this.rate * 0.3));
    } else if (
      (this.silent >= this.pause && length > this.rate * 0.5) ||                 // natural pause
      (length >= this.soft && rms < threshold * 1.6) ||                          // long stretch: cut at a breath/dip
      length >= this.max                                                          // hard cap, always
    ) {
      segments.push(Float32Array.from(this.samples));
      this.samples = [];
      this.heard = speech && length >= this.max; // a hard cut mid-word continues straight into the next segment
      this.silent = 0;
    }
    return { segments, speech };
  }

  /** End of recording: return whatever speech is left (nothing if it was only silence). */
  flush(): Float32Array | null {
    const rest = this.heard && this.samples.length ? Float32Array.from(this.samples) : null;
    this.samples = []; this.heard = false; this.silent = 0;
    return rest;
  }
}
