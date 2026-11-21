# Alfred Study Studio

A working core of Alfred for the real equation family x² = kx. The app uses GPT-6 Luna through OpenAI Responses to interpret a learner's explanation, OpenAI Decisions to select a permitted next action, exact rational arithmetic to check equations, and Sarvam for voice input and output.

## Run locally

The homepage at `/` contains the interactive computer mascot, introduction and FAQ. Start learning opens `/studio`, with saved learning sessions and the always-visible voice notch. `/welcome` redirects to the homepage. Sign-in from the studio returns to `/studio`.

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.dev.vars` and configure your keys. This file is ignored by Git.
3. Run `npm run build` once to generate the local Worker configuration.
4. Apply the initial local database migration with `node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_cool_ultimatum.sql`. Apply it only once to each database.
5. Run `npm run dev`. Open the printed localhost address and choose Open my studio. Local sign-in uses the starter's development identity. Hosted access uses ChatGPT sign-in.

The app saves each confirmed attempt in D1. Requests use optimistic version checks and confirmation retries are idempotent. Correcting an earlier attempt invalidates subsequent active assessments. API failures preserve the prior saved state.

## Current scope

- Initial question x² = x, transfer question x² = 3x, recall question x² = −2x.
- Confirm the editable transcript and interpreted mathematics before assessment.
- Detect a missing zero solution, probe before diagnosing, teach the source explanation and retest.
- Accept supported factorisation and zero/nonzero case splitting.
- Persist original explanations, interpreted evidence, verification results, routing decisions and source IDs.
- Keep a notebook of confirmed misconceptions, incomplete answers and correct answers with unchecked reasoning.
- English and Hinglish input. Spoken teaching feedback is currently English.
- Continuous recording is sent as independent 20-second WAV segments. Alfred waits for the learner to finish. Failed segments can be retried in the same tab. Raw recordings are not stored in the database.

## Voice controls

The voice interaction is adapted from [SceneSense](https://github.com/anki0476/SceneSense), particularly its VoicePanel and overlay. Alfred retains its DM Sans / Instrument Serif typography and lavender / charcoal palette, with an audio-reactive top notch and transcript border driven by microphone RMS amplitude.

- Hold Ctrl+Shift+Z to speak, then release to finish (350 ms double-tap window).
- Double-tap the chord for hands-free capture. Double-tap again, click Done, or press Escape to finish.
- The microphone button starts or finishes hands-free capture, including on touch devices.
- The shortcut works while Alfred's browser tab is focused. Leaving the tab finishes capture, including an outstanding microphone request. A desktop-wide shortcut or always-on-top OS overlay is not included in this hosted app.
- Finish only transcribes; it does not submit an assessment. Review the transcript, choose Review my explanation, and confirm the interpretation.
- The notch shows listening, transcription, reasoning, playback and paused states. Stop interrupts spoken replies. Reduced-motion preferences disable visual transitions.

Physical microphone, browser shortcut delivery and responsive visual checks should be verified in the target browser after deployment.

## Verification

- `node node_modules/tsx/dist/cli.mjs --test tests/voice-gesture.test.ts` checks hold-to-talk, double-tap latching, repeated presses, blocked starts, focus-loss completion and shortcut matching.

- `node node_modules/tsx/dist/cli.mjs --test tests/core.test.ts` checks exact arithmetic, scope rejection, learning transitions and correction invalidation.
- `node scripts/check-providers.mjs` performs small, billed live provider checks using local keys, including a synthetic TTS-to-STT round trip.
- `node scripts/test-live-flow.mjs http://127.0.0.1:5174` tests the whole live learning loop, reloads and idempotency. It creates synthetic test sessions and leaves a clean local session.
- `node scripts/test-live-cases.mjs http://127.0.0.1:5174` tests six synthetic edge cases, including Hinglish.
- `node node_modules/typescript/bin/tsc --noEmit` checks TypeScript.

Live model tests are sampled evidence. Passing them does not guarantee every natural-language interpretation is correct. The study notes are authored prototype content and still need subject-expert review. The initial review schedule is one day after completing practice. Full school-syllabus coverage and empirically calibrated mastery remain outside this prototype. The adaptive journey and teacher dashboard are described below.

## Provider references

- https://developers.openai.com/api/docs/guides/decisions
- https://developers.openai.com/api/docs/guides/structured-outputs
- https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/rest-api
- https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api

Keep hosted keys in Sites runtime secrets. The checked-in hosting manifest contains only Site identity and binding declarations.


## Adaptive journey and classroom
The main Start learning links open /learn. /studio retains the original conversational algebra lab; /materials retains uploaded-material practice. Those separate activities do not silently contribute to the new mastery estimates.

The /learn mini-syllabus contains factorisation, zero product, valid division and completeness, with explicit prerequisite edges. Four diagnostic questions establish concept-specific evidence. Bounded templates generate three difficulty levels (positive, negative and scaled coefficients), independently checked by exact rational arithmetic. Difficulty follows the current evidence estimate, not an empirically calibrated item-response model.

The student selects an answer and explains it by text or voice, then confirms a quoted interpretation. OpenAI Responses extracts reasoning evidence; Decisions selects a permitted teaching action. A follow-up choice actually targets the same concept. Suspected reasoning mistakes require another explicit misconception on a fresh probe before they are marked confirmed. Ambiguous explanations leave mastery unchanged. Successful learning resolves the current gap while preserving prior attempts.

Mastery is a transparent heuristic: success adds 0.25 / 0.30 / 0.35 by level, verified difficulty subtracts 0.25, values are bounded to 0–1. Unassessed is distinct from zero mastery. At least three supported explanations and score 0.8 are required for the strongest label. Estimates are not exam grades or calibrated probabilities.

Due reviews are stored persistently per concept. First success schedules one day, successful due reviews double the interval up to 30 days, and a lapse schedules ten minutes. Early extra practice does not postpone an upcoming review. No email or push reminders are implied. Next-question ordering is diagnostic, suspected gap probe, Decisions follow-up, overdue review, then weakest concept / prerequisite.

Learning records use optimistic version checks and idempotent confirmation. Correcting an attempt replays earlier evidence and removes later dependent changes, including review dates. Relevant prior concept evidence is retrieved directly from this record. AgentMemory was evaluated and deliberately not installed.

At /teacher, a class owner creates one class and receives an invitation code. Learners explicitly join under an alias and can leave to stop sharing. Only the owner can read the class dashboard. It contains concept gap aggregates and participation summaries, never transcripts or uploaded files. No synthetic class data is seeded. Guest ownership follows the HttpOnly visitor cookie; use sign-in for cross-device access. Guest records are not automatically merged on sign-in.

Validation:
- node node_modules/tsx/dist/cli.mjs --test tests/adaptive.test.ts tests/core.test.ts tests/voice-gesture.test.ts
- node scripts/test-live-adaptive.mjs (local port 5174 only, bills small Responses/Decisions requests; synthetic guest identities)
- node scripts/test-live-reasoning.mjs (local only, checks misconception, guessing and instruction injection)

Apply the additive 0001 migration to local D1 before testing. Sites applies it to the hosted database during deployment. Subject-expert review and broader learner evaluation are still required.


### Unified learning flow
`/learn` is the progress map and `/studio` is the practice view of the same `/api/learning` record. `/notebook` projects live adaptive evidence and all retained older studio sessions, plus newly saved material feedback. A notebook concept review creates a fresh question in that same studio record; unfinished work must be completed first. Successful later practice updates the entry status, mastery, and review schedule. Correction rewinds dependent learning state, so the notebook projection updates without duplicate synchronization writes. Earlier studio records remain historical evidence and are not retroactively assigned new mastery scores. Material feedback remains source-based and does not imply verified algebra mastery. Earlier browser-only material feedback is not retrospectively imported.
Validation: 36 core, adaptive, shortcut and notebook tests, plus TypeScript.
