import { test } from "node:test";
import assert from "node:assert/strict";
import { parseVoiceCommand } from "../lib/voice-commands";

const cmd = (t: string) => parseVoiceCommand(t).command;

test("whole-utterance commands in English, Hinglish and Hindi", () => {
  for (const t of ["Finished.", "I'm done", "Alfred, that's it", "ho gaya", "बस"]) assert.equal(cmd(t), "finish", t);
  for (const t of ["Give me a hint", "hint please", "I'm stuck", "hint do", "मदद करो"]) assert.equal(cmd(t), "hint", t);
  for (const t of ["Repeat the question", "say that again", "phir se bolo", "दोबारा"]) assert.equal(cmd(t), "repeat", t);
  for (const t of ["Next question", "Alfred, continue", "agla sawal", "अगला सवाल"]) assert.equal(cmd(t), "next", t);
  for (const t of ["Alfred, revisit my mistakes from last week", "review mistakes", "galtiyan dikhao", "मेरी गलतियाँ दिखाओ"]) assert.equal(cmd(t), "mistakes", t);
  for (const t of ["Yes", "That's right", "haan sahi hai", "हाँ"]) assert.equal(cmd(t), "yes", t);
  for (const t of ["No", "correct my words", "nahi", "नहीं"]) assert.equal(cmd(t), "no", t);
  assert.equal(cmd("pause"), "pause");
  for (const t of ["New topic", "Alfred, teach you another topic", "naya topic", "नया टॉपिक"]) assert.equal(cmd(t), "topic", t);
  assert.equal(cmd("resume"), "resume");
  for (const t of ["Start timer", "Alfred, start a pomodoro", "focus mode", "timer shuru karo", "टाइमर शुरू करो"]) assert.equal(cmd(t), "timerStart", t);
  for (const t of ["Pause the timer", "stop pomodoro", "timer band karo", "टाइमर बंद करो"]) assert.equal(cmd(t), "timerPause", t);
  assert.equal(cmd("pause"), "pause");
});

test("a trailing finish keeps the explanation", () => {
  assert.deepEqual(parseVoiceCommand("So x equals zero or three. I'm done."), { command: "finish", rest: "So x equals zero or three." });
  assert.deepEqual(parseVoiceCommand("isliye x = 3, ho gaya"), { command: "finish", rest: "isliye x = 3" });
});

test("explanations that merely mention command words are not commands", () => {
  for (const t of [
    "Once that is done we divide both sides by x",
    "I think the next step is to factorise",
    "Yes the common factor is x because both terms contain it",
    "No, zero is also a solution here",
    "",
  ]) assert.equal(cmd(t), null, t);
  assert.equal(parseVoiceCommand("  first take x common ").rest, "first take x common");
});
