# Alfred: Product Vision

> **Bring what you're studying. Teach it to Alfred out loud. Alfred checks you against your own source, challenges you when you're wrong, and doesn't let go until you really get it.**

Status: merged vision (student story + Alfred guardrails), upload-first, Class 10 engine retired · 28 Nov 2026 · Theme: Inclusive education (India Runs on Voice)

---

## 1. The student's story (the backbone)

1. **Bring material.** The student opens Alfred and uploads what they want to master: notes, a chapter PDF, a photo of the textbook page. If they have nothing to upload, they pick one of Alfred's **sample materials** (school Maths, college Physics, competitive-exam Biology).
2. **Say the topic.** They tell Alfred what they will explain: *"Alfred, I'll teach you why we check x = 0 before dividing."* Alfred finds the relevant part of their source and confirms the scope in one sentence.
3. **Explain aloud.** They teach it hands-free, in English, Hindi or Hinglish, as if teaching a friend.
4. **Alfred responds to what they actually said, grounded in their source:**
   - **Fully correct:** Alfred says it matches the source (and quotes where), then asks **2–3 brush-up questions** that apply, extend or twist the idea.
   - **Wrong or incomplete:** Alfred **never just says "wrong"**. It challenges the reasoning with a question that exposes the gap, then walks the student **step by step** to the right approach, one step per turn, with the student doing each step.
   - **Unclear (mishearing or ambiguity):** Alfred asks for clarification before judging. Mishearing is never treated as a misconception.
5. **Stuck for 5 seconds:** while the student is explaining, after more than 5 seconds of silence Alfred asks *"Would you like a hint?"* **Yes** gets a hint that names the next step, not the answer. **No** gets *"Take your time"* and Alfred keeps listening. **No reply** means silent listening, and Alfred offers again only after the student speaks again.
6. **Remember:** every confirmed gap is saved to the Mistake Notebook with the student's words and the source quote. *"Alfred, revisit my mistakes"* brings them back as fresh questions.

The whole story must work **hands-free**. Typing is a fallback and is never required.

## 2. Who it is for

- **Product scope:** any Indian student revising alone from their own material, from school to college to competitive exams. The source decides the subject, not Alfred.
- **Beachhead (where we prove it first):** students preparing for board exams (CBSE/state Class 10 and 12). That's tens of lakhs of students a year who revise alone from notes and textbooks. This is where we run the pilot and measure learning gains, using teacher-reviewed chapters as the shared material.

## 3. The problem

Students can **follow** a worked solution but can't **explain why** it works or **apply** it when the question changes. They find out in the exam. Nobody is free to listen to their reasoning, chatbots just hand over answers, and typing an explanation in Hinglish is slow and unnatural.

## 4. Product principles (non-negotiable)

1. **Voice first.** Every step of the story can be completed by speaking.
2. **The student chooses, the student thinks.** The student picks the material and the topic. Alfred never gives the answer before the student has tried and been challenged.
3. **Challenge, don't correct.** A wrong idea gets a question that exposes it, then step-by-step guidance. A plain "that's wrong" is never the response.
4. **Grounded in *their* source.** Every verdict, correction and hint traces back to a quote from the student's material (or Alfred's verified pack). When the source doesn't cover something, Alfred says so instead of guessing.
5. **Understand before judging.** When the transcript is ambiguous, Alfred clarifies first.
6. **Evidence, not vibes.** A gap counts as fixed only after the student explains or applies the idea correctly without help.
7. **India's languages by default.** Hindi, English and Hinglish all work. Accent and fluency are never graded.
8. **Degrades gracefully.** Keys stay on the server. If a provider fails or gets expensive, Alfred falls back (browser speech, then typing) and work is never lost.

## 5. One source type: the student's own

Alfred is a polymath: it teaches from whatever the student brings. There is no built-in syllabus. Three sample materials (school Maths, college Physics, competitive-exam Biology) let anyone try Alfred in seconds, including judges with nothing to upload. Alfred says "checked against your notes", never "this is correct", because it doesn't verify the material itself.

## 6. Non-goals (for now)

Teacher dashboards (removed). A fixed built-in syllabus (the Class 10 engine was retired; teacher-reviewed sample material replaces it). Gamification and social features. A native app. Claims of perfect accuracy or full syllabus coverage for uploaded material.

## 7. How we measure success

| Metric | Definition | Target |
| --- | --- | --- |
| **North star: repaired gaps / week** | Gaps Alfred found that the student later explained correctly without help | Grows week over week |
| Hands-free completion | Share of sessions completed without typing or clicking | ≥ 70% |
| Time to first explanation | From opening Alfred to starting to explain | < 90 s with an upload, < 30 s with a sample |
| Hint acceptance | Share of hint offers answered "yes" that lead to a correct next step | Tracked |
| Learning gain (pilot) | Extra improvement on unfamiliar application questions one week later, compared with usual revision | +15 percentage points |

Pilot (from Round 1): 100 students for 4 weeks, starting with board-exam students on teacher-reviewed chapters. Expand to 1,000 only if learning, reliability and cost all justify it.

## 8. Pillars

| # | Pillar | Owns |
| --- | --- | --- |
| P1 | **Voice conversation** | Speech-to-text (Sarvam, plus browser fallback), Alfred's spoken voice, turn-taking, interruptions, spoken commands, the 5-second hint timer |
| P2 | **Language** | Hindi, English and Hinglish for input, Alfred's replies and on-screen phrases |
| P3 | **Source understanding** | Upload, finding the passages for the chosen topic, quote validation, sample materials |
| P4 | **Tutor brain** | Verdict (correct / gap / unclear), Socratic challenge, step-by-step guidance, brush-up questions, hints |
| P5 | **Memory** | Mistake Notebook, "revisit my mistakes" |
| P6 | **Studio experience** | The single-screen session: choose source, choose topic, explain, conversation |
| P7 | **Trust, ship and run** | Failure states, privacy, Docker, deployment, cost controls |
| P8 | **Story** | Pitch deck, demo video, landing page copy |

## 9. Round 2 slices (deadline 30 Nov, 11:59 pm), in order

| Slice | Pillar | What | Status |
| --- | --- | --- | --- |
| R2-1 | P7 | Docker Compose setup, keyless start, README, `.env.example` | ✅ Done (Docker run itself still to be verified) |
| R2-2 | P1 | Spoken-command parser (EN / Hinglish / Hindi) with tests | ✅ Done |
| R2-3 | P4 | Server: hint operation, language-aware replies, Hindi speech | ✅ Done |
| R2-4 | P6 | Cleanup: unused code, old algebra pack in the UI, Classroom | ✅ Done |
| R2-5 | P3/P4/P6 | **New Study Studio on uploaded material:** topic step, explain turn (correct → brush-ups; wrong → challenge → step-by-step; unclear → clarify), conversation view, source quotes | ✅ Done (checked with a simulated model; needs a live run with keys) |
| R2-6 | P1 | **Hands-free loop:** mic on once, utterance capture, "finished", spoken commands, Alfred speaks then keeps listening | ✅ Built; needs a real-microphone test |
| R2-7 | P1/P4 | **5-second hint offer:** yes, no or silence | ✅ Built; needs a real-microphone test |
| R2-8 | P5 | Mistake Notebook on the new tutor; "revisit my mistakes"; resolve on an unaided correct answer | ✅ Done |
| R2-9 | P2 | English / हिंदी switch; Hindi replies and Hindi speech | ✅ Built; needs a live run with keys |
| R2-10 | P1/P7 | Browser speech fallback when no Sarvam key is set | ✅ Built |
| R2-11 | P6 | Delete the Learning Journey and the Class 10 engine; three sample materials | ✅ Done |
| R2-12 | P8 | Landing, About and README copy for the new vision | ✅ Done |
| R2-13 | P7 | Live test with real keys and a microphone; fix what it found (long explanations lost, slow PDFs, scroll lag) | ✅ Done |
| R2-14 | P3 | Read each PDF once (text and scanned/handwritten), local search, several files at once, PDFs up to 200 MB | ✅ Done |
| R2-15 | P6 | Premium look (switchable, classic kept): mascot moods, page transitions, hand-drawn loader, celebration; Pomodoro timer | ✅ Done |
| R2-16 | P7 | `docker compose up` from a fresh clone; live site redeployed | ✅ Done |
| R2-17 | P8 | Pitch deck PDF and a 3-minute demo video | Deck and script written; video to be recorded |

**Later (Round 3):** the pattern map from Round 1 (recurring methods across the material), code-checked numerical answers, scope across several chapters ("cover chapters two to five"), and an "unsure" status for answers that are correct but shakily reasoned.

### Round 3 finale (13 Dec)

Mobile-first Studio, lower latency, metrics for the north-star numbers, a 10-student test, teacher review of sampled sessions.

## 10. Dependencies and risks

| Dependency | Used for | If it gets costly or goes down |
| --- | --- | --- |
| Sarvam (Saaras STT, Bulbul TTS) | Indian-language speech in and out | Browser speech recognition and synthesis; typing is always available |
| OpenAI Responses (GPT-6 Luna) | Reading sources, verdicts, guidance, hints, brush-up and revisit questions | Pinned model; every quote is checked against the source; the model can be swapped behind one interface; work is preserved |
| Hosting (OpenAI Sites / Docker) | Live app and database | Docker image runs anywhere; SQLite-compatible database (D1) |

---

## Appendix: website audit (28 Nov 2026)

Each item is checked against the principles above. Each row shows your decision, or the recommendation where you haven't decided yet.

| # | Item | Where | Finding | Recommendation |
| --- | --- | --- | --- | --- |
| A1 | Background music player ("CHILL VIBES") | Every page; `GlobalMusic`, `MusicPlayer`, 23 MB `chill-vibes.mp3` | Competes with voice (principle 7), adds 23 MB to the repo and Docker image, and the track's licence is unknown | **Keep** (your call). Before submitting, confirm you have the right to use the track |
| A2 | Custom cursor skin, click animation, click sounds, smooth scroll | Global layout; `CursorEffects`, `InteractionSounds`, `SmoothScroll` | Decoration that doesn't help the loop. The start/end sounds of voice capture *are* useful | **Keep** (your call) |
| A3 | Unused code: ~50 UI component files, `LearningVoice.tsx`, `connector-error.tsx`, `lib/connectors.ts`, `examples/d1/` | Repo only | Never imported anywhere; adds noise for judges reading the code | **Cut** (decided) |
| A4 | Old algebra prototype pack ("The solution that disappears", x² = x) | Studio shows it *before* a session starts; Materials page shows it as "Alfred's study pack" | Confusing: the question shown isn't the one the student gets | **Cut from UI** (decided; keep the data old notebook entries need) |
| A5 | Classroom / teacher page | Main nav → `/teacher` | Outside the student loop; teacher dashboards are a non-goal for now | **Delete** (decided) |
| A6 | Study material uploads | Main nav → `/materials` | Part of the long-term vision, but a separate flow from the core loop | **Becomes the heart of the product**: uploading is step 1 of the story |
| A7 | About page | `/about` | Reads like a compliance checklist ("Seven requirements") | **Rewrite** to match this vision |
| A8 | Landing page copy | `/` | Says "Work through an algebra problem"; doesn't mention voice-first, Hindi or CBSE | **Rewrite** |
| A9 | Heavy disclaimer text | Learning Journey, Studio | Several sentences of caveats before any action | **Trim** to one line plus a "How Alfred checks" link |
| A10 | Settings: dark theme | Settings panel | Cheap and useful | **Keep** |
| A11 | 3D retro computer mascot | Landing page, Studio | Brand identity; heavy (three.js) but distinctive | **Keep** |
| A12 | OpenAI Sites hosting code (ChatGPT sign-in, Sites plugins, connector preview) | Build and runtime | Needed for your live site | **Keep** |
