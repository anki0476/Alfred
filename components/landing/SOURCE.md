# Alfred landing page

The interactive computer is adapted at the user's request from Ankit Shrivastava's `anki0476/creativejuices` portfolio, `src/RetroComputer.tsx` (Git blob `8cae387a9d6fcea6558a4e031e5e7f3868cc0c8f`). Source: https://github.com/anki0476/creativejuices/blob/main/src/RetroComputer.tsx

The surrounding design follows that portfolio's homepage composition. Copy, controls and responsive layout are adapted for Alfred.

The page lives at `/welcome` while the core-feature chat owns `app/page.tsx`. `LandingPage` is self-contained and can become the home page when the study studio is assigned its final route. Its study links currently point to `/`, the core study screen. Styles are scoped to `.alfred-landing`; only the `three` and `@types/three` dependencies are shared additions.
