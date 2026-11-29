"use client";
// Voice message with transcription (adapted from watermelon's voice-transcribe for Alfred): plays a real
// recording, the waveform is drawn from the student's own voice, and the transcript reveals word by word
// in step with playback (shown in full when not playing).
import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { TbMessageFilled, TbPlayerPauseFilled, TbPlayerPlayFilled } from "react-icons/tb";
import "./voice-transcribe.css";

interface VoiceMessageProps {
  src: string;
  duration: number;
  transcription: string;
  waveformHeights?: number[];
  label?: string;
  className?: string;
}

const DEFAULT_WAVEFORM = [8, 12, 16, 12, 10, 18, 24, 16, 14, 20, 12, 16, 22, 18, 14, 10, 16, 24, 18, 14, 12, 10, 8, 12, 16, 14, 10];
const clock = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s}s`);

export const TranscribeVoiceMessage: React.FC<VoiceMessageProps> = ({ src, duration, transcription, waveformHeights = DEFAULT_WAVEFORM, label = "Voice note", className = "" }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showTranscription, setShowTranscription] = useState(true);
  const total = Math.max(duration, 0.1);

  // Follow the real playback position while playing.
  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    const tick = () => { if (audio.current) setCurrentTime(audio.current.currentTime); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (isPlaying) { el.pause(); return; }
    if (el.ended || el.currentTime >= total - 0.05) el.currentTime = 0;
    void el.play().catch(() => setIsPlaying(false));
  };

  const progress = Math.min(1, currentTime / total);
  const remaining = Math.max(0, Math.ceil(total - currentTime));
  const midway = currentTime > 0 && currentTime < total - 0.05;
  const words = transcription.split(/\s+/).filter(Boolean);
  const revealed = midway ? Math.ceil(progress * words.length) : words.length;

  return (
    <div className={`voice-note flex w-full flex-col items-start antialiased select-none ${className}`}>
      <audio ref={audio} src={src} preload="metadata"
        onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)}
        onEnded={() => { setIsPlaying(false); setCurrentTime(0); }} />
      <div className="relative flex w-full max-w-fit items-center gap-2 sm:gap-3">
        {/* Transcription toggle */}
        <button type="button" title={showTranscription ? "Hide transcription" : "Show transcription"} aria-pressed={showTranscription}
          onClick={() => setShowTranscription(!showTranscription)}
          className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition-[background-color,border-color,color] duration-300 sm:h-14 sm:w-14 ${showTranscription
            ? "border-neutral-200 bg-transparent text-neutral-900 dark:border-white/20 dark:text-white"
            : "border-transparent bg-neutral-100 text-neutral-900 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-white dark:hover:bg-neutral-700"}`}>
          <TbMessageFilled size={24} />
        </button>

        {/* Player pill */}
        <div className="flex items-center gap-2 rounded-full border border-black/5 bg-neutral-100 px-3 py-2 shadow-sm transition-colors sm:gap-3 sm:px-4 sm:py-3 dark:border-white/5 dark:bg-neutral-800">
          <button type="button" onClick={toggle} aria-label={isPlaying ? `Pause ${label}` : `Play ${label}`}
            className="flex h-7 w-7 cursor-pointer items-center justify-center text-neutral-900 transition-transform active:scale-90 sm:h-8 sm:w-8 dark:text-white">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={isPlaying ? "pause" : "play"} initial={{ opacity: 0, scale: 0, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0, filter: "blur(4px)" }} transition={{ duration: 0.3 }}>
                {isPlaying ? <TbPlayerPauseFilled size={22} /> : <TbPlayerPlayFilled size={22} className="ml-0.5" />}
              </motion.div>
            </AnimatePresence>
          </button>

          {/* Waveform: grey = still to play, dark = played */}
          <div className="relative flex h-8 items-center gap-0.5 sm:h-10 sm:gap-[3.5px]" aria-hidden="true">
            {waveformHeights.map((h, i) => (
              <motion.div key={`bg-${i}`} initial={{ height: h * 0.7 }} animate={{ height: h }} transition={{ duration: 0.1 }} className="w-0.5 rounded-full bg-neutral-400 sm:w-1 dark:bg-neutral-600" />
            ))}
            <div className="absolute inset-0 flex items-center gap-0.5 sm:gap-[3.5px]" style={{ clipPath: `inset(0 ${100 - progress * 100}% 0 0)` }}>
              {waveformHeights.map((h, i) => (
                <div key={`fg-${i}`} style={{ height: h }} className="w-0.5 rounded-full bg-neutral-900 sm:w-1 dark:bg-white" />
              ))}
            </div>
          </div>

          {/* Time left */}
          <div className="relative flex h-5 min-w-[30px] items-center justify-end overflow-hidden text-xs font-bold text-neutral-500 sm:text-sm dark:text-neutral-400" aria-label={`${remaining} seconds`}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={remaining} initial={{ y: -15, scale: 0, filter: "blur(8px)", opacity: 0 }} animate={{ y: 0, scale: 1, filter: "blur(0px)", opacity: 1 }} exit={{ y: 15, scale: 0, filter: "blur(8px)", opacity: 0 }} transition={{ type: "spring", bounce: 0.3, duration: 0.7 }} className="inline-block tabular-nums">
                {clock(remaining)}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Transcription bubble */}
      <AnimatePresence initial={false}>
        {showTranscription && (
          <motion.div initial={{ opacity: 0, scale: 0.92, y: -6, filter: "blur(8px)" }} animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.92, y: -6, filter: "blur(8px)" }} transition={{ type: "spring", damping: 25, stiffness: 400 }}
            className="relative mt-5 ml-1 w-full max-w-xl origin-top-left">
            <div className="absolute -top-4 left-4 flex flex-col-reverse items-center gap-1" aria-hidden="true">
              <div className="ml-3 h-3 w-3 rounded-full bg-neutral-50 shadow-md dark:bg-neutral-800" />
              <div className="h-1.5 w-1.5 rounded-full bg-neutral-50 shadow-md dark:bg-neutral-800" />
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 shadow-lg sm:rounded-[24px] sm:px-5 sm:py-4 dark:border-white/10 dark:bg-neutral-800">
              <span className="mb-1 block text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Transcription</span>
              <p className="text-sm leading-relaxed font-semibold tracking-tight break-words text-neutral-900 sm:text-base dark:text-white">
                {words.map((word, i) => (
                  <span key={i} className="transition-opacity duration-150" style={{ opacity: i < revealed ? 1 : 0.18 }}>{word}{i < words.length - 1 ? " " : ""}</span>
                ))}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TranscribeVoiceMessage;
