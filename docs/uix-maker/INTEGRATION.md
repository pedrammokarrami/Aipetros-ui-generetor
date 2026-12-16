# Phase 1.1 — EA Sports FC 25 integration

The default route opens the Barcelona-inspired 4–3–3 lesson. It is a working football academy, not a general-purpose coach for arbitrary games, topics, or editions. The historical root `INTEGRATION.md` documents the Phase 1 scaffold before this work.

## Run and verify

Use Node 22 (`npm install`, then `npm run dev`). `npm test` runs five deterministic Node tests. `npm run build` gates the Vite build on those tests and writes `dist/`; `npm run preview` serves that output locally. FreeMilk Run opens the private preview. Phase 1.1 did not deploy publicly or change the Hub.

## Mount the academy

The browser entry point uses `mountAcademy(root)` from `src/ui/broadcast/studio.js`. Integrate it as its own page/sub-app, including `src/styles/broadcast.css` (global styles), and package `public/media/camp-nou.jpg` under the app's configured Vite base. Do not swap it into an authenticated route without maintaining the host's existing authorization. The function returns a disposer. The old prototype engine and renderers under `src/engine/` and `src/ui/` are not the new app's entry point; only the game/intent classifiers are reused at runtime.

`uix-maker/engine/academy.js` exposes `generate(request, { videoProvider, signal })`, an in-process async iterator. The engine is independent of the DOM. For a consumer other than the studio, paint layout placeholders on `layout`, render validated `block` events, and subscribe to the independent `resource.event` promise as soon as it is emitted. Do not first collect the iterator to an array: that would defeat progressive rendering.

## Video contract — not connected in this phase

The default provider makes no network request. When the host supplies an endpoint, inject `createVideoProvider({endpoint: '/api/coach/videos'})` from `uix-maker/adapters/video.js` into `mountAcademy(root, {videoProvider})`. It requests same-origin `GET /api/coach/videos?q=…`, with an 8-second timeout and no redirects, and expects a JSON object with `videos: []` or a list of up to eight objects with `id` (11-character YouTube ID), `title`, `channel`, `thumbnail` (HTTPS URL on an approved host), and optional `publishedAt` and `duration` strings. Errors, empty and malformed results produce an unavailable state. An iframe is only created after selecting a validated result; the renderer includes attribution and a secondary watch link.

The future gateway should call YouTube Data API `search.list` with `part=snippet`, `type=video`, `videoEmbeddable=true`, and a relevance query; then normalize and validate results. Keep credentials server-side and apply host auth, caching/rate limits and quotas. The response contract and malformed-result fallback were tested; **no live API call, key, successful embed playback, or restriction handling was verified**. An injected provider should honor `AbortSignal`.

## Assets and evidence

- Pitch, zones, coordinates and counts: original studio illustrations, not tracking/telemetry, replay, an official game map, or a real Barcelona lineup.
- Camp Nou archive photo: [original Commons record](https://commons.wikimedia.org/wiki/File:Camp_Nou_aerial_(cropped).jpg), Oh-Barcelona.com, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). The copy in this repo is the Commons cropped version; the briefing applies another display crop and tint. Shown with credit and licence in the gallery. Stadium photography provides context, not evidence for the tactical routes.
- [EA FC IQ deep dive](https://www.ea.com/games/ea-sports-fc/fc-25/news/pitch-notes-fc-25-fc-iq-deep-dive) anchors the version-specific roles and settings. [FIFPlay](https://www.fifplay.com/fc-25-controls/) is the community reference for the Classic control subset. Coaching recommendations are separate from reported mechanics.
- GSAP was already declared; the active studio and pitch use GSAP timelines. No React or new npm dependency was added.
- See [build and browser evidence](phase-1.1-qa.md). Native gamepad capture, dedicated keyboard/mouse gameplay drills, unrestricted AI coaching, server streaming and other games are outside this implementation. Live YouTube discovery is deliberately deferred.
