# API-driven gaming intelligence — architecture and audit report

Status legend: **IMPLEMENTED** means code/config exists and is covered by the
listed tests; **VERIFIED** means an actual response or test evidence was
observed this session; **BLOCKED** means a provider or credential is missing;
**NOT AVAILABLE** means no provider was found that supplies the category.

The repository now contains no game databases, walkthrough answers, level
boards, weapon builds or control mappings in production code. External API
providers are the only source of production gaming information.

## 1. Provider-independent architecture

New modules under `src/api/`:

| Layer | File | Purpose |
| --- | --- | --- |
| API configuration | `src/api/config.js` | Reads `API_BASE_URL`, `API_TIMEOUT`, `API_CACHE_TTL`, `API_PROVIDER_PRIORITY`, retry/rate limits and server-only keys. |
| Error model | `src/api/errors.js` | Typed errors with stable codes (`INVALID_RESPONSE`, `RATE_LIMITED`, `TIMEOUT`, `NETWORK_ERROR`, `MISSING_CREDENTIALS`, …). |
| Cache layer | `src/api/cache.js` | TTL memory cache with optional caller-supplied storage; failures fall back to memory. |
| Request manager | `src/api/request-manager.js` | Timeout via AbortController, exponential retry with `Retry-After`, per-provider rate limiting, validation, cache and health metrics. |
| Unified schemas | `src/api/schemas.js` | Entities for game, media, controls, walkthrough, level, training and weapon intel; source/verification validation; raw Steam/RAWG normalisers; canonical `Data currently unavailable from connected providers.` message. |
| Provider registry | `src/api/provider-registry.js` | Registers adapters, orders by `API_PROVIDER_PRIORITY`, skips unsupported/unconfigured providers, falls back on failure and returns explicit unavailable records. |
| High-level API | `src/api/gaming-service.js` | `GamingApi` methods: `searchGames`, `game`, `media`, `controls`, `walkthroughs`, `levels`, `training`, `weapons`, `bundle`, `health`. |
| Provider adapters | `src/api/providers/steam-store.js`, `src/api/providers/rawg.js`, `src/api/providers/index.js` | Steam Store API (keyless) and RAWG (key/proxy) adapters. |
| Config targets | `src/api/targets.js` | `GAME_TARGETS`/`VITE_GAME_TARGETS` maps a module to a provider game id; no target means unavailable. |
| Technical attribution | `src/api/technical-sources.js` | MDN, e7d/gamepad-viewer, SDL_GameControllerDB references; not gaming knowledge. |

Every gaming service now consumes this layer:

- `walkthrough-service.js` — `WalkthroughStore` calls `api.walkthroughs`; no static game/mission data.
- `media-service.js` — `mediaService.load` calls `api.media`, validates/normalises and returns explicit unavailable state.
- `control-service.js` — `ControlProfileStore` loads control profiles from `api.controls`; `ControlBindings` stores only user-created local bindings.
- `cs2-coach-service.js` — `TrainingStore` calls `api.training`; maths, plan building and session averages are generic; yaw constant comes from the provider.
- `cod-service.js` — `WeaponIntelligenceStore` calls `api.weapons`; build validation uses provider title slots.
- `candy-engine.js` / `candy-capture.js` — generic match-3 solver and pixel classifier; no levels, names, boards or answers.

## 2. Removed hardcoded data sources

Deleted from production:

- `src/knowledge/controls/index.js` — all game action tables, device support records and input defaults.
- `src/knowledge/media/game-media.js` — all stored screenshot/trailer URLs, game identities and media fixtures.
- `src/knowledge/sources.js` — game-specific source registry and verified claims.
- `src/knowledge/training/cs2.js` — aim domains, roles, drills, crosshair presets, video settings, maps, practice commands and yaw constant.
- `src/knowledge/walkthroughs/dying-light.js` — mission name, 12 walkthrough steps, objective chain, mistakes, tips and video search links.
- `src/knowledge/weapons/cod.js` — title database, weapons, attachments, builds, playstyles and demo meta labels.
- `src/data/fc26-sbc.js` — FC 26 SBC JSON fixture and synthetic alternatives.
- `src/design/sbc.js`, `src/design/squad-render.js`, `src/design/immersive/*` — SBC calculation/presentation files tied to the removed fixture.
- `src/ui/broadcast/pitch.js`, `controller.js`, `editorial.js`, `studio.js` — hardcoded football tactics lesson UI.
- `uix-maker/content/barcelona.js`, `uix-maker/engine/academy.js` — hardcoded football academy content and example.
- `src/ui/app.js` example prompts and `src/ui/design-app.js` default gaming profile.
- `src/engine/GenreDetector.js`, `ContentResolver.js`, `LearningContentEngine.js` — replaced with API-driven generic versions; removed game database, test resources, hardcoded explanations and example answers.
- `public/media/weapon-xm4.svg`, `weapon-jackal.svg`, `weapon-mcw.svg`, `weapon-striker.svg`, `weapon-sva.svg`, `weapon-horus.svg` — game-specific weapon art.
- `public/media/camp-nou.jpg`, `public/media/ultimate-pitch.svg` — removed profile imagery.
- `src/design/registry.data.js` — removed the Barcelona tactics and FC 26 SBC profiles; remaining profiles are non-gaming design samples.
- Historical docs under `docs/uix-maker/` and root `INTEGRATION.md` — removed because they documented the deleted hardcoded features.
- Tests for removed hardcoded features (`tests/sbc.test.js`, `tests/academy.test.js`) — removed; new API tests cover the generic engines and stores.

Remaining generic engines and components preserved: universal design engine
(`src/design/engine.js`, schema, renderers, profiles for Coastline, Ledger,
Savor, Tempo, Folio), landing page, four gaming module shells, Universal Input
X-Ray, DualSense 3D viewer and its GLB/JSON/mapping assets, 2D controller SVG
layers, gamepad detection, input monitor, local rebinding, media gallery,
screenshot crop/classification, match-3 solver, sensitivity maths, session
logging and build sequences.

## 3. Providers, documentation and availability

| Provider | Status | Auth | Documentation / endpoint | Categories |
| --- | --- | --- | --- | --- |
| Steam Store API (`steam-store`) | **IMPLEMENTED · VERIFIED** | None | `https://store.steampowered.com/api/appdetails?appids=<id>&l=english`, `https://store.steampowered.com/api/storesearch/?term=<q>&cc=us&l=en` | Game identity, platforms, genres, developers/publishers, release date, short description, controller-support categories (when returned), store screenshots, official promo trailers, source attribution, search |
| RAWG (`rawg`) | **IMPLEMENTED · BLOCKED (no key/proxy)** | `RAWG_API_KEY` (server) or proxy | https://api.rawg.io/docs/ · `https://api.rawg.io/api/games` | Search, game identity, platforms, genres, stores, provider screenshots |
| Missions / walkthrough steps | **BLOCKED / NOT AVAILABLE** | No provider integrated | — | Walkthrough steps, objectives, mistakes, step controls, mission screenshots |
| Level / board provider | **BLOCKED / NOT AVAILABLE** | No provider integrated | — | Level boards, moves, objectives, obstacles |
| Control mapping provider | **BLOCKED / NOT AVAILABLE** | No provider integrated | — | Game-specific button/action mappings, platform support details |
| Weapon / build provider | **BLOCKED / NOT AVAILABLE** | No provider integrated | — | Weapons, attachments, builds, current meta |
| Training / drill provider | **BLOCKED / NOT AVAILABLE** | No provider integrated | — | Domains, roles, drills, maps, yaw constant, crosshair presets, video settings |
| Actual gameplay screenshots/video | **NOT AVAILABLE** | No provider integrated | — | Mission gameplay media; Steam store media is classified `store-screenshot` / `official-promo` and is not presented as mission footage |

### Endpoints actually tested this session

- `GET https://store.steampowered.com/api/appdetails?appids=730&l=english` — **VERIFIED** live response; returned game identity, platforms, screenshots (20) and trailers (4), and no controller-support category for this app.
- `GET https://store.steampowered.com/api/storesearch/?term=counter-strike&cc=us&l=en` — **VERIFIED** live response; returned search items.
- The Node test `LIVE NETWORK API: Steam appdetails adapter reads a real response` exercises `steam-store` through `RequestManager` and `GamingApi`; it skips only if the build environment has no network access.
- RAWG endpoints are implemented but **not tested live** because no key/proxy was configured.
- All mocked API responses in tests are explicitly labelled `MOCKED API RESPONSE` / `Synthetic fixture for tests only`; the live endpoint test is labelled `LIVE NETWORK API`.

## 4. Data flow and unavailable states

- Module target missing → `Data currently unavailable from connected providers.` with provider status details where shown.
- Provider missing category → registry returns `available: false`, `code: UNAVAILABLE` or `NO_PROVIDER`, never fabricated content.
- Invalid response → validator rejects it; request manager records `INVALID_RESPONSE`; UI shows unavailable state.
- Provider failure / 5xx / network → retry then fallback to next provider; if none, unavailable with errors.
- Rate limit → typed `RATE_LIMITED` with retry-after; health status degraded.
- Cache → TTL cache for raw responses; no cache on failure.
- No silent substitution: Steam screenshots are `store-screenshot` (not mission gameplay); trailers are `official-promo` (not raw gameplay); sources are shown with provider attribution.
- API health → `api.health()` returns provider statuses, request health, attempts, failures, rate-limit counts and last latency.

## 5. Automated checks

`npm test` (run by the `build` script) covers:

- No hardcoded gaming knowledge in production gaming modules (`tests/gaming.test.js` static audit) and no hardcoded game-control/overlay database (`tests/input-xray.test.js`).
- Generic capabilities metadata, provider registry, priority switching, unavailable state, invalid response rejection, retry/cache/rate-limit behaviour, walkthrough/control stores, training maths, weapon build validation, match-3 solver, screenshot classifier, input visuals, targets.
- Existing design-engine, DualSense, build-sequence and X-Ray tests (updated for current profiles and API-driven control UI).
- **Mocked** provider responses are explicitly labelled in tests; the live Steam test is labelled `LIVE NETWORK API`.

Build result from `publish_preview` (runs `npm test && vite build`):

```text
SUCCESS: published to https://aipetros-ui-generetor-avqd--preview.freemilk.app
The build server reported that the build and tests completed.
```

## 6. Verification and blockers

- **IMPLEMENTED**: provider architecture, normalisation/validation, cache/retry/rate-limit/health, Steam and RAWG adapters, API-backed stores and UI unavailable states, removal of hardcoded gaming data.
- **VERIFIED**: Steam appdetails and storesearch live endpoints (this session); automated tests and Vite build passed via `publish_preview`.
- **BLOCKED**: physical hardware validation for DualSense/Xbox/keyboard+mouse/touch; no hardware is available in this environment.
- **BLOCKED**: RAWG live verification because `RAWG_API_KEY`/proxy is not configured; no paid API was added.
- **NOT AVAILABLE**: walkthrough/mission provider, level provider, control mapping provider, weapon/build provider, training provider and actual gameplay media provider. These categories remain explicitly unavailable until a provider is integrated and configured.
- **Browser verification**: not re-run for this pass; `publish_preview` only checks build/tests. Tap **Run** to inspect the live UI, target configuration and provider status cards.
- No commits, pushes or changes to `main` were made.
