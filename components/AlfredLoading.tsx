"use client";
import { VoiceOrb } from "./VoiceOrb";

/** The "thinking" pill. Classic look: the voice orb. Premium look: a hand-drawn Alfred doodle that draws itself. */
export function AlfredLoading({label}:{label:string}){
 return <div className="alfred-loading" role="status" aria-live="polite" aria-atomic="true">
  <span className="alfred-loading-orb"><VoiceOrb listening={false}/></span>
  <svg className="alfred-loading-doodle" viewBox="0 0 40 36" aria-hidden="true">
   <path pathLength={1} d="M7 4.5 Q20 3 33 4.5 Q35 5 35 7.5 L35 22 Q35 24.5 32.5 24.5 L7.5 24.5 Q5 24.5 5 22 L5 7 Q5 4.8 7 4.5 Z" />
   <path pathLength={1} d="M10 8.5 L30 8.5 L30 20 L10 20 Z" />
   <path pathLength={1} d="M14 24.5 L12 30 L28 30 L26 24.5 M8 32.5 L32 32.5" />
   <path className="alfred-loading-cursor" d="M14 16 L18 16" />
  </svg>
  <span>{label}</span>
 </div>;
}
