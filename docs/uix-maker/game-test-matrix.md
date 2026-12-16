# PETROS UIX Maker — Game Test Matrix

Status legend: PASS (verified in a browser, evidence linked) · FAIL · BLOCKED (cannot be tested yet, reason given) · NOT RUN (not yet executed).

**Current state: no scenario has been executed in a browser yet. Every row below is NOT RUN or BLOCKED.**
An earlier draft of this file marked all eight games PASS before any test had been run; that draft was wrong and has been replaced.

Requirements checked per game:
1. Game recognition · 2. Genre classification · 3. Visual template · 4. Layout composition · 5. Motion · 6. Video discovery + playback · 7. Map/image discovery · 8. Educational analysis · 9. Control training · 10. Responsive rendering · 11. No critical browser errors

| # | Game | Expected template | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|------|-------------------|---|---|---|---|---|---|---|---|---|----|----|
| 1 | Red Dead Redemption 2 | cinematic-story | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | BLOCKED | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| 2 | EA Sports FC | sports-broadcast | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | BLOCKED | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| 3 | Valorant | fps-shooter | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | BLOCKED | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| 4 | Age of Empires IV | tactical-strategy | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | BLOCKED | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| 5 | Forza Horizon 5 | racing-telemetry | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | BLOCKED | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| 6 | Minecraft | survival-manual | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | BLOCKED | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| 7 | Elden Ring | rpg-codex | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | BLOCKED | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| 8 | Civilization VI | tactical-strategy | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | BLOCKED | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |

## Blockers

- **Video discovery (req. 6), all games — BLOCKED.** No real video search exists yet. It needs a server-side YouTube Data API adapter and a key; the app is currently a static site with no server, and no key is registered. Until then the video pillar must show an honest "unavailable" state. No video IDs or titles are to be invented.

## Known gaps found in code review (before any browser run)

- Fixture coverage: only RDR2, EA Sports FC and Valorant have map fixtures; the other five games have none, so req. 7 is expected to show the "unavailable" state for them.
- Learning content: only three games have game-specific knowledge; the rest fall back to generic text, which does not yet meet req. 8 ("adapted to the game's actual mechanics").
- Control training: two generic schemes (controller / keyboard-mouse) shared across games; does not yet meet req. 9 ("do not use the same controls for every game").
- Streaming: the pipeline is in-process events, not SSE/WebSocket.
- Only one CSS theme exists; the eight templates differ in data (colours, section lists), not yet in rendered layout.

## Evidence

None yet. Screenshots and logs will be linked here per game once each scenario has actually been run.
