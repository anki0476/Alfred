// What Alfred says in the studio, in English and Hindi.
import type { Language } from "./tutor";

export const languageNames: Record<Language, string> = { "en-IN": "English", "hi-IN": "हिंदी" };

type Phrases = {
  askTopic: string; scoping: string; noSource: string; startExplaining: string; tooShort: string;
  hintOffer: string; takeYourTime: string; hintFailed: string; brushUpIntro: (n: number) => string;
  topicDone: string; noMistakes: string; finishFirst: string; tellAgain: string; paused: string;
  commandHelp: string[];
  thinking: { scope: string[]; turn: string[]; hint: string[]; revisit: string[] };
  timerStarted: string; timerPaused: string; breakTime: (min: number) => string; backToFocus: string;
};

export const phrases: Record<Language, Phrases> = {
  "en-IN": {
    askTopic: "What will you teach me today? Tell me the topic, and I'll find it in your material.",
    scoping: "Let me find that in your material…",
    noSource: "Choose or upload your study material first.",
    startExplaining: "Whenever you're ready, start explaining. Say “finished” when you're done.",
    tooShort: "Tell me a little more about your reasoning first.",
    hintOffer: "Would you like a hint?",
    takeYourTime: "Take your time.",
    hintFailed: "I couldn't get a hint just now. Keep going — you're doing fine.",
    brushUpIntro: (n) => `Let's brush you up with ${n} quick question${n === 1 ? "" : "s"}.`,
    topicDone: "You've really got this one. Teach me another topic, or say “revisit my mistakes”.",
    noMistakes: "Your Mistake Notebook has no open mistakes right now. Teach me a new topic!",
    finishFirst: "Let's finish this one first.",
    tellAgain: "Okay — tell me again.",
    paused: "Paused. Say or tap resume when you're ready.",
    commandHelp: ["“finished”", "“hint”", "“repeat”", "“revisit my mistakes”", "“new topic”"],
    thinking: {
      scope: ["Let me find that in your material.", "Okay, let me look through your notes.", "Sure, let me find that part of your notes."],
      turn: ["Hmm, let me check that against your notes.", "Okay, let me think about that.", "Got it. Let me check your reasoning.", "Interesting. Let me look at your source."],
      hint: ["Sure, let me think of a hint.", "Okay, here's a nudge."],
      revisit: ["Let me open your Mistake Notebook.", "Okay, let's look at an earlier mistake."],
    },
    timerStarted: "Focus timer started. I'll tell you when it's break time.",
    timerPaused: "Timer paused.",
    breakTime: (min) => `Great focus session! Take a ${min}-minute break. I'll be right here.`,
    backToFocus: "Break's over. Ready to teach me something new?",
  },
  "hi-IN": {
    askTopic: "आज आप मुझे क्या सिखाएँगे? टॉपिक बताइए, मैं उसे आपके मटेरियल में ढूँढ लूँगा।",
    scoping: "मैं इसे आपके मटेरियल में ढूँढ रहा हूँ…",
    noSource: "पहले अपना स्टडी मटेरियल चुनिए या अपलोड कीजिए।",
    startExplaining: "जब तैयार हों, समझाना शुरू कीजिए। पूरा होने पर “हो गया” बोलिए।",
    tooShort: "पहले अपनी सोच थोड़ा और विस्तार से बताइए।",
    hintOffer: "क्या आपको एक हिंट चाहिए?",
    takeYourTime: "कोई जल्दी नहीं, आराम से सोचिए।",
    hintFailed: "अभी हिंट नहीं मिल पाया। आप अच्छा कर रहे हैं, जारी रखिए।",
    brushUpIntro: (n) => `अब ${n} छोटे सवालों से थोड़ा अभ्यास कर लेते हैं।`,
    topicDone: "यह टॉपिक आपको अच्छे से आ गया है। कोई नया टॉपिक सिखाइए, या बोलिए “मेरी गलतियाँ दिखाओ”।",
    noMistakes: "आपकी Mistake Notebook में अभी कोई गलती बाकी नहीं है। कोई नया टॉपिक सिखाइए!",
    finishFirst: "पहले इसे पूरा कर लेते हैं।",
    tellAgain: "ठीक है — फिर से बताइए।",
    paused: "रुका हुआ है। तैयार होने पर resume दबाइए।",
    commandHelp: ["“हो गया”", "“हिंट”", "“फिर से”", "“गलतियाँ दिखाओ”", "“नया टॉपिक”"],
    thinking: {
      scope: ["मैं इसे आपके मटेरियल में ढूँढता हूँ।", "ठीक है, आपके नोट्स देखता हूँ।"],
      turn: ["अच्छा, मैं इसे आपके नोट्स से मिलाकर देखता हूँ।", "ठीक है, एक सेकंड सोचने दीजिए।", "समझ गया, अब आपकी सोच जाँचता हूँ।"],
      hint: ["ठीक है, एक हिंट सोचता हूँ।"],
      revisit: ["आपकी Mistake Notebook खोलता हूँ।"],
    },
    timerStarted: "फ़ोकस टाइमर शुरू हो गया। ब्रेक का समय होने पर मैं बता दूँगा।",
    timerPaused: "टाइमर रोक दिया।",
    breakTime: (min) => `बहुत बढ़िया फ़ोकस सेशन! अब ${min} मिनट का ब्रेक लीजिए।`,
    backToFocus: "ब्रेक ख़त्म। चलिए, कुछ नया सिखाइए?",
  },
};
