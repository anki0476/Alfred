"use client";
// The recording of the explanation that contained this mistake, with its transcription (kept in this browser).
import { useEffect, useState } from "react";
import { TranscribeVoiceMessage } from "./voice-transcribe";
import { VOICE_NOTE_SAVED, getVoiceNote } from "../lib/voice-notes";

export default function MistakeVoiceNote({ id }: { id: string }) {
  const [note, setNote] = useState<{ url: string; duration: number; peaks: number[]; transcript: string } | null>(null);
  useEffect(() => {
    let url = "", alive = true;
    const load = () => void getVoiceNote(id).then((n) => {
      if (!alive || !n) return;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(n.audio);
      setNote({ url, duration: n.duration, peaks: n.peaks, transcript: n.transcript });
    });
    const onSaved = (e: Event) => { if ((e as CustomEvent<{ id: string }>).detail?.id === id) load(); };
    load();
    window.addEventListener(VOICE_NOTE_SAVED, onSaved);
    return () => { alive = false; window.removeEventListener(VOICE_NOTE_SAVED, onSaved); if (url) URL.revokeObjectURL(url); };
  }, [id]);
  if (!note) return null;
  return <section className="mistake-voice-note" aria-label="Voice note of your explanation">
    <h3>Hear what I said</h3>
    <TranscribeVoiceMessage src={note.url} duration={note.duration} waveformHeights={note.peaks} transcription={note.transcript} label="your explanation" />
  </section>;
}
