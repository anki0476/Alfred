// Spoken commands for Alfred's hands-free studio, in English, Hinglish and Hindi.
// Pure functions so they can be tested without a browser.
export type VoiceCommand = "finish" | "hint" | "repeat" | "next" | "mistakes" | "topic" | "yes" | "no" | "pause" | "resume" | "timerStart" | "timerPause";
export type ParsedUtterance = { command: VoiceCommand | null; rest: string };

const WAKE = /^(?:(?:hey|ok|okay|hi)\s+)?alfred[\s,]*/;
const POLITE = /^(?:please|can you|could you|will you|zara|kripya|कृपया)\s+/;

// Whole-utterance patterns, checked in order (more specific first).
const WHOLE: [VoiceCommand, RegExp][] = [
  ["no", /^(?:no|nope|not quite|not really|correct my words|that'?s wrong|wrong|nahi|nahin|galat|नहीं|गलत)(?: that'?s not (?:it|right))?$/],
  ["mistakes", /^(?:(?:revisit|review|show|practi[sc]e|go over)\s+(?:my\s+)?mistakes(?:\s+from\s+last\s+week)?|my mistakes|meri galtiyan(?: dikhao)?|galtiyan(?: dikhao)?|गलतियाँ(?: दिखाओ)?|गलतियां(?: दिखाओ)?|मेरी गलतियाँ(?: दिखाओ)?)$/],
  ["hint", /^(?:(?:give me |i need |can i get )?(?:a )?hint(?: please)?|help(?: me)?|i'?m stuck|i am stuck|hint do|hint dijiye|madad(?: karo)?|संकेत(?: दो)?|मदद(?: करो)?|हिंट(?: दो)?)$/],
  ["repeat", /^(?:repeat(?: (?:that|the question|it))?|say (?:that|it) again|(?:read|say) the question(?: again)?|phir se(?: bolo)?|dobara(?: bolo)?|फिर से(?: बोलो)?|दोबारा(?: बोलो)?)$/],
  ["next", /^(?:next(?: question)?|continue(?: practice)?|new question|agla(?: sawal)?|aage(?: badho)?|अगला(?: सवाल)?|आगे(?: बढ़ो)?)$/],
  ["topic", /^(?:(?:a |start a |pick a |choose a )?new topic|(?:let me |i'?ll |i want to )?teach (?:you )?(?:another|a different|something else|another topic)(?: topic)?|change (?:the )?topic|naya topic|dusra topic|नया टॉपिक|दूसरा टॉपिक)$/],
  ["timerStart", /^(?:(?:start|begin|set)(?: a| the| my)? (?:timer|pomodoro|focus timer|focus session|study timer)|focus mode|timer (?:shuru|start|chalu) karo|pomodoro (?:shuru|start) karo|टाइमर (?:शुरू|चालू) करो)$/],
  ["timerPause", /^(?:(?:pause|stop|end)(?: the| my)? (?:timer|pomodoro|focus timer|focus session)|timer (?:band|ruko|rok) karo|timer roko|टाइमर (?:बंद|रोको)(?: करो)?)$/],
  ["pause", /^(?:pause|stop listening|wait|ruko|रुको)$/],
  ["resume", /^(?:resume|continue listening|carry on|chalo|चलो)$/],
  ["yes", /^(?:yes|yeah|yep|yup|correct|right|that'?s (?:right|correct)|exactly|(?:haan|han|ha|ji|ji haan)(?: sahi(?: hai)?)?|sahi(?: hai)?|(?:हाँ|हां) सही(?: है)?|हाँ|हां|जी|जी हाँ|सही(?: है)?)$/],
  ["finish", /^(?:finished|i'?m (?:done|finished)|i am (?:done|finished)|done|that'?s (?:it|all)|submit|ho gaya|bas|khatam|हो गया|बस|खत्म)$/],
];
// "...so x equals 3. I'm done." finishes and keeps the explanation.
const TRAILING_FINISH = /[\s,.;!?]+(?:i'?m (?:done|finished)|i am (?:done|finished)|finished|that'?s (?:it|all)|ho gaya|हो गया|khatam|खत्म)$/;

export function normalize(text: string) {
  return text.toLowerCase().replace(/[’]/g, "'").replace(/[.!?,;:"“”।]+/g, " ").replace(/\s+/g, " ").trim();
}

export function parseVoiceCommand(transcript: string): ParsedUtterance {
  const raw = transcript.trim();
  let text = normalize(raw).replace(WAKE, "").replace(POLITE, "").trim();
  if (!text) return { command: null, rest: "" };
  for (const [command, pattern] of WHOLE) if (pattern.test(text)) return { command, rest: "" };
  const trimmed = raw.replace(/[\s.!?।]+$/, "");
  const match = (" " + trimmed.toLowerCase().replace(/[’]/g, "'")).match(TRAILING_FINISH);
  if (match && trimmed.length > match[0].length) {
    return { command: "finish", rest: trimmed.slice(0, trimmed.length - match[0].length + 1).trim().replace(/[,;]$/, "") };
  }
  return { command: null, rest: raw };
}
