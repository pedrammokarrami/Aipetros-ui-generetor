# Phase 1.1 — EA Sports FC 25 verification

Build/QA target: private FreeMilk preview `https://aipetros-ui-generetor-avqd--preview.freemilk.app`. No production deployment, port, remote branch or Hub service was changed. This report covers only the Barcelona lesson.

## Build log available from the preview

```text
SUCCESS: Aipetros-ui generetor is published to its private preview, https://aipetros-ui-generetor-avqd--preview.freemilk.app, from the files as they are now, and Run opens it at once. Nothing was opened, so this says the build worked, not that the page does.
```

The configured build command is `npm test && vite build`. The successful preview confirms the gate and Vite completed. The service returned this summary, not raw npm/Vite stdout. Run `npm test` or `npm run build` locally to reproduce the TAP/build log. The five tests cover valid blocks for all slots, out-of-order resource delivery with a held provider, weighted intent and routing, schema rejection, and same-origin adapter error handling. The provider test injects a malformed response; it does not use YouTube or any video ID.

## Browser log / criteria

Run in a real browser via the private preview. First pass covered phone (393×852) and desktop (1280×800); follow-up regressions checked the controller overlap, focused queries, retry, reduced-motion branch and final route interpolation. Screenshot file paths refer to the chat's scratchpad.

| Check | Result | Observed evidence |
|---|---|---|
| Load, design and pillar composition | PASS | Barcelona Tactics hero, 7 named sections, pillar markers A–D. Hero and archive both loaded Camp Nou at natural size 1826×1186. |
| Game, template and intent | PASS (build tests); browser routing checked | Default question maps to EA Sports FC, `sports-broadcast`, `strategy`. “How do I jockey in EA Sports FC?” focused the Input Lab heading and selected Defending (`L2 + LS`); “How do I press in FC 25?” focused the pitch with Counter-press selected. Unsupported Fortnite question showed an explanatory form error. |
| Progressive composition | PASS (build test) | A deliberately pending provider did not block pitch, analysis, controller or references. No timer-driven generation or network SSE claimed. |
| Pitch, phases and selection | PASS | 11 selectable role markers; all four phase switches updated zones and coaching text. Selecting LW showed its positional role and pass involvement. With/without-ball HUD changes with the phase. |
| GSAP playback, passes and movement | PASS on final regression | Same-click samples: t+2 ms first pass offset 92.06, hidden; t+1101 ms offset 47.37, visible, progress 0.401, the next two passes still hidden; t+2801 ms all offsets 0, visible, progress 1. LB moved from `translate(208.64 95.84)` to `translate(274.88 86.72)`. Pause froze motion during the earlier regression; resume continued and reset restored all positions. Static dashed off-ball guides are distinct from the animated passes. |
| Reduced motion | PASS (forced branch only) | Wrapped `matchMedia` for the exact reduced-motion query; Play finished immediately with progress 1 and no intermediate frame. Restored original. Device/OS preference was not emulated. |
| Educational analysis | PASS | Beginner and Advanced changed the lesson content; real-world principles and FC IQ guidance were rendered separately, alongside strengths, weaknesses, mistakes and evidence. |
| Controller | PASS for tested Classic subset | Checked PS and Xbox label changes, four drill selections, two-input fake-shot sequence, and Y button description “Through ball in possession.” After fixes, final phone scan found zero overlapping Xbox SVG keys; desktop R1/Triangle had a 6 px gap. No physical gamepad input was tested or advertised. |
| Video missing dependency | PASS for fallback; BLOCKED for live search/playback | The disconnected provider displayed unavailable; retry returned to the same state, with 0 iframes before/during/after. Query no longer duplicated “Barcelona.” No playback claim. |
| Schema validation | PASS (build tests) | Unknown and inherited component names, wrong slot, missing pillar, disallowed link and an orphan pitch-player reference were rejected. Browser painted the validated catalog slots; no arbitrary markup runner. |
| Responsive rendering | PASS at tested widths | Desktop: client/scroll width both 1280. Final phone: both 393 and controller width 365 with no inner overflow. Not a cross-browser certification. |
| Browser errors | No app failure found; one unattributed host-era warning | Final desktop interactions and last pitch regression reported no uncaught errors; error/rejection listeners were empty. Initial phone run reported generic cross-origin `Script error.` with no source attribution. A third-party preview beacon was present; attribution is unconfirmed. |

## Final build screenshots

- Desktop hero: `/scratchpad/screenshots/initial-desktop-view-2.jpg`
- Desktop completed tactical play: `/scratchpad/screenshots/desktop-tactics-board-after-build-up-pattern-completed.jpg`
- Phone Xbox controller: `/scratchpad/screenshots/phone-input-lab-xbox-diagram.jpg`
- Prior regression, unchanged unavailable UI (initial query wording differs): `/scratchpad/screenshots/film-library-video-unavailable-state.jpg`

## Out of scope or unverified

Other seven games; live YouTube discovery, availability and playback; external map search; physical controller or keyboard/mouse game emulation; QA on real consoles or multiple desktop browsers. An illustrative formation and original coaching exercises do not establish actual FC Barcelona match statistics or guarantee in-game outcomes.
