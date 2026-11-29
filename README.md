# Alfred

**Bring what you're studying. Teach it to Alfred out loud. Alfred checks you against your own source, challenges you when you're wrong, and doesn't let go until you really get it.**

Alfred is a voice-first study companion built on the Feynman technique, for Indian students revising on their own: school, college or competitive exams, in English, Hindi or Hinglish.

Theme: **Inclusive education**, for India Runs on Voice (Scaler × Wispr Flow).

**Live demo:** <https://alfred.ankiii.chatgpt.site> (open **Study studio**, pick a sample, and teach Alfred out loud; Chrome or Edge recommended).

## Quick start

```bash
git clone https://github.com/anki0476/Alfred.git
cd Alfred
docker compose up --build
```

Open <http://localhost:3000>. The app starts and shows its main screen **without any keys**. Features that need a key say so ("OpenAI key not set"). In Chrome or Edge the microphone still works through the browser's built-in speech recognition.

For the full experience, copy `.env.example` to `.env`, fill in your keys and run `docker compose up --build` again. Notebook data persists in the `alfred-data` Docker volume.

| Variable | Needed for | Without it |
| --- | --- | --- |
| `OPENAI_API_KEY` | Reading material, checking explanations, hints, brush-up questions | Studio shows "OpenAI key not set" |
| `SARVAM_API_KEY` | Indian-language speech-to-text and Alfred's spoken voice (English + Hindi) | Falls back to browser speech |
| `SARVAM_STT_MODEL` / `SARVAM_TTS_MODEL` / `SARVAM_SPEAKER` | Sarvam model and voice | `saaras:v4` / `bulbul:v3` / `shubh` |
| `OPENAI_MODEL` | Informational; the model ID is pinned in `lib/models.ts` | `gpt-6-luna` |

Without Docker (Node 22.13+): `npm ci && npm run build && npm run serve`. Keys are read from the process environment.

## What a student does

1. **Bring material.** Upload notes, chapter PDFs (up to 200 MB) or photos of pages, including **handwritten or scanned notes**, or pick a built-in sample (Maths, Physics, Biology). Add several files and Alfred searches them together.
2. **Say the topic.** *"I'll teach you why a resistor doesn't use up current."* Alfred finds the matching passages in the material and confirms the scope.
3. **Explain out loud.** Turn the mic on once and talk hands-free. Say **"finished"** when done.
4. **Alfred responds, grounded in the source:**
   - **Correct:** "That matches your notes", plus 2–3 brush-up questions (one is always a changed example: "what would happen if…").
   - **Wrong or incomplete:** Alfred never just says "wrong". It asks a question that exposes the gap, then guides **one step at a time** until the student gets there.
   - **Unclear:** Alfred asks for clarification first, so a mishearing is never a mistake.
   - **No quote, no verdict:** a judgement is shown only if its quote is found word for word in the student's material; otherwise Alfred asks the student to restate instead of guessing.
5. **Stuck for 5 seconds?** Alfred asks *"Would you like a hint?"*. "Yes" gives a hint, "no" gets "take your time", and silence means it keeps listening.
6. **Mistake Notebook.** Every gap is saved with the student's words, the right idea and the source quote, plus **a voice note of the explanation that had the mistake** ("Hear what I said", with a transcript that follows playback; kept only in the student's browser). *"Alfred, revisit my mistakes"* asks a fresh question on it; only a correct answer **without a hint** marks it *verified*. Ticking it off yourself shows "marked by you, not yet retested".
7. **Revision to-do.** A to-do icon next to the timer: hover to peek, click to open. Every mistake appears as a "Revise: …" task automatically, in sync with the notebook, and students can add their own tasks.

Spoken commands (English, Hinglish, Hindi): *finished / ho gaya*, *hint / hint do*, *repeat / phir se*, *revisit my mistakes / galtiyan dikhao*, *new topic / naya topic*, *start timer / timer shuru karo*, *pause timer*, *pause*, *resume*.

### Also in the box
- **Sessions survive a reload.** The material, topic, conversation, current question and draft are restored; an explanation interrupted mid-request goes back into the text box.
- **Landing page demo.** "How it works" plays silent sample sessions (Physics, the same lesson in Hindi, Maths, Biology) with scripted cursors; visitors can pick a session or pause it.
- **Fast on big files.** Each file is read once in the browser and cached: text PDFs are extracted with pdf.js; scanned or handwritten pages are transcribed once, in parallel. A local BM25 search then sends only the relevant pages, so naming a topic takes about 3–4 s whether the PDF has 8 pages or 800.
- **Long explanations are safe.** Speech is cut into ≤ 20 s pieces at natural pauses, measured against the room's own noise level, and any piece that fails to upload is kept and retried.
- **It talks back naturally.** Replies are spoken sentence by sentence as soon as each is ready, with short filler lines ("let me check that against your notes…") while the model thinks.
- **Pomodoro timer** in the header (25/5, long break every 4 sessions). It keeps running across pages, and Alfred announces breaks.
- **Premium look** (always enabled): mascot moods (thinking, happy, curious, hint), page transitions, a hand-drawn loader and a celebration moment. **Settings → Appearance → Dark theme** uses an animated sun/moon switch and remembers your theme on this device.

## How it works

| Piece | Where |
| --- | --- |
| Study Studio (source → topic → conversation, voice loop, 5-second hint timer) | `components/studio/Studio.tsx` |
| Tutor API: `scope` (multipart file + topic), `turn`, `hint`, `revisit` | `app/api/tutor/route.ts` |
| Tutor rules and model calls | `lib/server/tutor.ts` |
| Shared contract, schemas, quote grounding | `lib/tutor.ts` |
| Mistake Notebook storage (per learner, D1/SQLite) | `lib/server/notebook.ts`, `app/api/notebook/route.ts` |
| Voice: utterance capture, Sarvam STT/TTS, browser fallback, spoken commands | `lib/voice.ts`, `app/api/speech/route.ts`, `lib/browser-speech.ts`, `lib/voice-commands.ts` |
| Materials (stored in the browser's IndexedDB) and samples | `lib/materials-store.ts`, `public/samples/` |

**Grounding rules.** For text and Markdown sources, every passage Alfred scopes must be copied verbatim from the file, and every quote it cites in a judgement must appear in those passages. Anything else is dropped before the student sees it. PDFs and images are read by the model directly, so their quotes can't be checked character by character. Alfred judges only against the student's material; it does not verify the material itself.

**Privacy.** Uploaded files stay in the browser and are sent to the model only for the topic step. Later turns send just the matching passages. Raw audio is never stored. Guests are identified by an HttpOnly cookie; signed-in users by their account. Keys stay on the server.

## Tests

```bash
npm test          # tutor rules, grounding, notebook isolation, voice commands, speech segmenting, request security
npx tsc --noEmit
# With the app running and keys set: a ~75 s continuous spoken explanation (Sarvam voice + fan noise)
# goes through the same segmenting and transcription path as the Studio.
node --import ./tests/register-typescript.mjs scripts/test-long-speech.ts
```

Long explanations are safe: the recorder cuts speech at natural pauses (measured against the room's own noise level), never sends a piece longer than 20 s (Sarvam's limit is 30 s), and keeps any piece that fails to upload for automatic retry.

## Credits

Voice interaction is adapted from [SceneSense](https://github.com/anki0476/SceneSense). The landing page's retro computer is adapted from the author's [creativejuices](https://github.com/anki0476/creativejuices) portfolio. Product vision and roadmap: [docs/PRODUCT_VISION.md](docs/PRODUCT_VISION.md).
# Music attribution

Background music is **City Nights** by [Purrple Cat](https://purrplecat.com/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Original tracks come from the [creator's official downloads](https://purrplecat.itch.io/city-nights). Alfred concatenates the 11 tracks in album order and re-encodes them for looping playback. See [audio credits](public/audio/CITY-NIGHTS-CREDITS.txt) for track names, original-file hashes and modification details, and [the full licence](public/audio/CC-BY-4.0.txt). Preserve these notices with redistributed audio; the software licence does not replace the music licence.

