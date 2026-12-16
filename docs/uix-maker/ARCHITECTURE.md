# PETROS UIX Maker — Architecture Documentation

## Phase 1.1: Active Barcelona academy implementation

`src/index.js` mounts `src/ui/broadcast/studio.js`; the Phase 1 scaffold below is historical and is not shipped as the app's entry point. The new application intentionally covers one lesson (EA Sports FC 25, Barcelona-inspired tactics). It does not infer new lesson text or generate code. The game detector and weighted intent classifier select the academy and an initial tactical phase or controller drill from curated content.

`uix-maker/engine/academy.js` is an async event source, independent of the DOM. It emits understanding and layout first, then the hero block; starts a video lookup and a dynamic import of the coaching module concurrently; yields the pitch, visual references, analysis, controller and citations as the module resolves; and finishes after the provider settles. The independently delivered video block can arrive before or after the coaching blocks. The renderer reserves every slot and fills them individually. It aborts superseded runs and renders available coaching without waiting for video. There are no artificial progress delays or server events in 1.1.

`uix-maker/engine/schema.js` validates layout slots and the four mandatory pillars, checks catalog props, bounds, allowed URL hosts and pitch player references; `assertBlock` additionally binds each component to its known slot. The studio validates again before its allowlisted component dispatch. User text is used as text or query data; the active renderers use DOM text nodes and explicit SVG elements, never generated HTML/JS. YouTube iframes are constructed from validated IDs on user selection only.

`pitch.js` uses a GSAP timeline for movement, sequential passing lines, and the ball; pause/resume/reset operate on that timeline, and reduced motion shows the final state immediately. A separate studio timeline animates the first editorial section. Diagram counts come from vetted illustrative data, not telemetry. `controller.js` uses independent SVG layouts with Classic PlayStation and Xbox labels and drill highlights. `uix-maker/adapters/video.js` is a same-origin adapter contract; it is deliberately disconnected by default.

See [Phase 1.1 integration](INTEGRATION.md) and [build/browser evidence](phase-1.1-qa.md). The earlier Phase 1 design notes and status correction are preserved below for context.

## Historical: Phase 1 intended design

## System Overview

PETROS UIX Maker is a client-side generative UI engine that transforms user requests into dynamically generated, visually unique, animated educational experiences.

**Core Philosophy**: Progressive rendering with real-time event feedback. No waiting for complete data before showing UI.

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────┐
│  User Request                                           │
│  (Game + Learning Objective)                            │
└────────────────────┬────────────────────────────────────┘
                     │
        ┌────────────▼────────────┐
        │   UIXEngine             │
        │  (Orchestrator)         │
        └────────┬────────────────┘
                 │
     ┌───────────┼────────────┬──────────────┬──────────────┐
     │           │            │              │              │
     ▼           ▼            ▼              ▼              ▼
┌─────────────┐ ┌──────────────────┐ ┌────────────┐ ┌─────────────┐
│ Genre       │ │ Intent           │ │Layout      │ │ Motion      │
│ Detector    │ │ Classifier       │ │Composer    │ │ Engine      │
│             │ │                  │ │            │ │             │
│ Game name   │ │ Tutorial? Build? │ │ Template   │ │ Animations  │
│ Genre class │ │ Strategy? Boss?  │ │ Selection  │ │ Timelines   │
└─────────────┘ └──────────────────┘ └────────────┘ └─────────────┘
     │
     └─────────┬──────────────────────┬─────────────────┐
               │                      │                 │
               ▼                      ▼                 ▼
        ┌─────────────────┐  ┌──────────────────┐  ┌───────────────┐
        │Content Resolver │  │Learning Content  │  │Progressive    │
        │                 │  │Engine            │  │Renderer       │
        │Videos           │  │                  │  │               │
        │Maps             │  │4 Pillars:        │  │5 Stages:      │
        │Sources          │  │• Video Discovery │  │1. Understanding
        └─────────────────┘  │• Maps/Visuals    │  │2. Discovery   │
                             │• Game Analysis   │  │3. Visual Gen  │
                             │• Control Guide   │  │4. Coach Gen   │
                             └──────────────────┘  │5. Ready       │
                                                   └───────────────┘
                                                          │
                                                          ▼
                                                   ┌──────────────┐
                                                   │  Interactive │
                                                   │  Academy     │
                                                   │  Experience  │
                                                   └──────────────┘
```

---

## Module Structure

### Core Engine (`src/engine/`)

#### UIXEngine.js
**Responsibility**: Orchestrate the entire generation pipeline  
**Key Methods**:
- `generate(userRequest)` - Main entry point
- `_stageUnderstanding(userRequest, state)` - Game + intent detection
- `_stageDiscovery(state)` - Resource discovery
- `_stageVisualGeneration(state)` - Layout composition
- `_stageCoachGeneration(state)` - Educational content
- `on(eventName, callback)` - Event subscription
- `emit(eventName, data)` - Event emission

**Events Emitted**:
- `generation:start`
- `understanding:game-detected`
- `understanding:intent-detected`
- `discovery:videos-found`
- `discovery:maps-found`
- `stage:understanding:complete`
- `stage:discovery:complete`
- `stage:visual:complete`
- `stage:coach:complete`
- `generation:complete`
- `generation:error`

---

#### GenreDetector.js
**Responsibility**: Identify game and map to genre-specific visual design  
**Algorithm**:
1. Search user request for game name
2. Look up game in GAME_DATABASE
3. Return game metadata + genre template name

**Game Database** (8 games):
- Red Dead Redemption 2 → `cinematic-story`
- EA Sports FC → `sports-broadcast`
- Valorant → `fps-shooter`
- Age of Empires IV → `tactical-strategy`
- Forza Horizon 5 → `racing-telemetry`
- Minecraft → `survival-manual`
- Elden Ring → `rpg-codex`
- Civilization VI → `tactical-strategy`

---

#### IntentClassifier.js
**Responsibility**: Extract learning objective and classify learning type  
**Classification Types**:
- `tutorial` - How-to guides
- `strategy` - Tactics and formations
- `boss-guide` - Boss fight preparation
- `mission` - Story mission walkthroughs
- `build` - Character/loadout optimization
- `competitive` - Ranked/PvP tactics
- `resource` - Farming and grinding

**Output**:
```javascript
{
  type: "strategy",
  topic: "barcelona attacking tactics",
  objective: "strategy: barcelona attacking tactics",
  fullRequest: "...",
  game: "EA Sports FC"
}
```

---

#### LayoutComposer.js
**Responsibility**: Select and compose visual design system based on genre  
**8 Templates** (each with custom):
- Typography hierarchy
- Color palette
- Section layout
- Motion language

**Example: Sports Broadcast**
```javascript
{
  name: "Sports Broadcast",
  sections: [
    {id: "broadcast-intro", type: "broadcast-header"},
    {id: "formation", type: "tactical-formation"},
    {id: "player-analysis", type: "player-cards"},
    {id: "passing-routes", type: "animated-routes"},
    {id: "video-analysis", type: "video-player"},
    {id: "statistics", type: "stat-panel"},
    {id: "controller-guide", type: "controller-guide"}
  ],
  colors: {primary: "#1a3a52", accent: "#ff6b35", background: "#0a0e27"},
  typography: {heading: "sans-serif-bold", body: "sans-serif"}
}
```

---

#### MotionEngine.js
**Responsibility**: Generate animation specifications for each section  
**Motion Properties per Genre**:
- `entranceDelay` - Stagger timing
- `entranceDuration` - Animation duration
- `textRevealDuration` - Typography animation
- `transitionCurve` - Easing function

**Output Spec**:
```javascript
{
  id: "section-id",
  type: "section-type",
  entrance: {
    delay: 0.2,
    duration: 1.2,
    curve: "power2.inOut",
    animations: [{property: "opacity", from: 0, to: 1}, ...]
  },
  interactive: {hover: {...}, click: {...}}
}
```

---

#### ContentResolver.js
**Responsibility**: Discover educational resources  
**Phase 1**: Deterministic test fixtures  
**Methods**:
- `discoverVideos(gameName, topic)` - Returns test video list
- `discoverMaps(gameName, topic)` - Returns test map resources
- `discoverSources(gameName, topic)` - Returns reference links

**Test Fixtures** (8 games):
- EA Sports FC: Barcelona tactics videos + pitch diagram
- Valorant: Defense strategy videos + Haven map
- RDR2: Mission walkthroughs + world map
- etc.

---

#### LearningContentEngine.js
**Responsibility**: Generate structured educational content (4 Pillars)  
**4 Mandatory Pillars**:
1. **Overview** - Game info, difficulty, time estimate
2. **Video Discovery** - Relevant tutorials
3. **Maps & Visuals** - Game maps, diagrams
4. **Game Analysis** - Strategy, steps, mistakes, tips
5. **Control Training** - Input guide + practice

**Educational Structure**:
```javascript
{
  sections: [
    {id: "overview", pillar: "A", ...},
    {id: "videos", pillar: "B", ...},
    {id: "maps", pillar: "C", ...},
    {id: "analysis", pillar: "D", ...},
    {id: "controls", pillar: "E", ...}
  ]
}
```

---

### UI Rendering (`src/ui/`)

#### ProgressiveRenderer.js
**Responsibility**: Render UI progressively as engine emits events  
**Key Methods**:
- `_renderStage1(state)` - Game & intent
- `_renderStage2(state)` - Resources found
- `_renderStage3(state)` - Design selected
- `_renderStage4(state)` - Content generated
- `_renderStage5(state)` - Final academy

**Progressive Event Flow**:
1. Engine emits `generation:start` → Renderer initializes
2. Engine emits `stage:understanding:complete` → Stage 1 renders
3. Engine emits `discovery:videos-found` → Stage 2 updates (spinner→count)
4. Engine emits `discovery:maps-found` → Stage 2 updates
5. Engine emits `stage:discovery:complete` → Stage 2 finalized
6. ... continue for Stages 3, 4, 5

**No waiting**: Each stage appears as soon as it's ready, not at the end of generation.

---

#### Stage Components (`src/ui/stages/`)

**stage1-understanding.js**: Game name, genre, objective  
**stage2-discovery.js**: Resource discovery progress  
**stage3-visual.js**: Design template, colors, sections  
**stage4-coach.js**: 4 pillars, content structure  
**stage5-ready.js**: Complete interactive academy  

---

### Entry Point (`src/`)

#### index.js
- Creates UIXEngine
- Calls renderApp() to initialize UI

#### app.js
- Renders header, input form, example buttons
- Binds form submission to engine.generate()
- Creates ProgressiveRenderer

---

## Data Flow Example: "Barcelona Tactics in EA Sports FC"

```
1. USER INPUT
   "Teach me Barcelona attacking tactics in EA Sports FC"

2. STAGE 1: UNDERSTANDING
   GenreDetector.analyze()
   → gameName: "EA Sports FC"
   → genre: "sports-broadcast"
   
   IntentClassifier.classify()
   → type: "strategy"
   → topic: "Barcelona attacking tactics"
   → objective: "strategy: Barcelona attacking tactics"
   
   EVENT: "understanding:game-detected"
   EVENT: "understanding:intent-detected"
   
   UI RENDERS: Stage 1 (Game info)

3. STAGE 2: DISCOVERY
   ContentResolver.discoverVideos("EA Sports FC", "Barcelona tactics")
   → Returns 2 videos (from test fixtures)
   
   ContentResolver.discoverMaps("EA Sports FC", ...)
   → Returns 1 pitch diagram
   
   EVENT: "discovery:videos-found" {count: 2}
   EVENT: "discovery:maps-found" {count: 1}
   
   UI UPDATES: Stage 2 spinners → counts
   UI RENDERS: Stage 2 (Complete)

4. STAGE 3: VISUAL GENERATION
   LayoutComposer.compose("sports-broadcast", ...)
   → Returns 7 sections with broadcast colors
   
   MotionEngine.generateMotions(layout, "sports-broadcast")
   → Returns animation specs for each section
   
   EVENT: "stage:visual:complete"
   
   UI RENDERS: Stage 3 (Design template)

5. STAGE 4: COACH GENERATION
   LearningContentEngine.generate("EA Sports FC", intent, resources)
   → Returns 5 sections:
      • Overview (difficulty, time)
      • Videos (2 found)
      • Maps (pitch diagram)
      • Analysis (strategy, formation, steps)
      • Controls (button guide)
   
   EVENT: "stage:coach:complete"
   
   UI RENDERS: Stage 4 (Content ready)

6. STAGE 5: READY
   EVENT: "generation:complete"
   
   UI RENDERS: Stage 5 (Final Academy)
   → Full interactive experience with all content
   → 4 Pillars always visible
   → Responsive layout active

TOTAL TIME: ~3-5 seconds (test fixtures)
REAL TIME: ~10-30 seconds (live APIs in Phase 2)
```

---

## 5-Stage Generation Pipeline

### Stage 1: Understanding (0.5s)
- Detect game name
- Classify genre
- Extract learning intent
- **UI**: Shows detected game, genre classification, learning objective

### Stage 2: Discovery (1-2s)
- Search for videos
- Search for maps
- Find sources
- **UI**: Progressive reveals as resources found
- **Fallback**: "unavailable" state if resources not found

### Stage 3: Visual Generation (0.3s)
- Select template based on genre
- Apply color scheme
- Define section layout
- Generate motion specs
- **UI**: Shows template name, colors, section list

### Stage 4: Coach Generation (0.5s)
- Create educational analysis
- Format step-by-step guide
- Build control training
- Prepare common mistakes
- **UI**: Shows 4 pillars status, content structure

### Stage 5: Ready (render)
- Assemble final interactive academy
- Display all 4 pillars
- Apply responsive layout
- Ready for user interaction
- **UI**: Full experience rendered

---

## Security & Validation

### Component Whitelist
Only approved section types can render:
- `hero-cinematic`, `broadcast-header`, `tactical-header` (headers)
- `tactical-formation`, `position-diagram`, `strategy-map` (diagrams)
- `video-player`, `controller-guide`, `stat-panel` (interactive)
- etc.

### No Arbitrary Execution
- All content is static JSON/HTML
- No eval() or Function()
- No innerHTML with user input
- Component data validated before rendering

### Future (Phase 2): A2UI Schema Validation
- Signed component schemas
- Server-side validation
- API key sandboxing

---

## Performance Characteristics

| Metric | Target | Phase 1 |
|--------|--------|---------|
| First visible UI | <2s | ~0.5s |
| Stage 1 render | <1s | ~0.5s |
| Stage 2 complete | <5s | ~2s |
| Full generation | <10s | ~5s (fixtures) |
| Memory footprint | <50MB | ~15MB |
| Bundle size | <300KB | ~45KB |

---

## Browser Support

- Safari 14+
- Chrome 90+
- Firefox 88+
- Edge 90+
- Mobile browsers: iOS Safari, Chrome Android

---

## Testing Strategy

### Unit Tests (Phase 2)
- GenreDetector: 8 games
- IntentClassifier: Intent types
- LayoutComposer: Template selection

### Integration Tests (Phase 2)
- Full pipeline for 8 games
- Event emission sequence
- Error handling

### E2E Tests (Phase 2)
- Browser automation
- Performance profiling
- Accessibility audit

---

## Future Extensibility

### Adding a New Genre

1. Create template in `LayoutComposer.js`:
   ```javascript
   'my-genre': {
     name: "My Genre",
     sections: [...],
     colors: {...},
     typography: {...}
   }
   ```

2. Add motion style in `MotionEngine.js`:
   ```javascript
   'my-genre': {
     entranceDelay: 0.1,
     ...
   }
   ```

3. Create stage UI component: `stage#-my-genre.js`

4. Update game database: `GenreDetector.js`

---

## Known Limitations

### Phase 1 MVP
1. No real API calls (test fixtures)
2. No streaming/WebSocket (all data before render)
3. No persistent state (refresh loses data)
4. No user accounts/history

### Phase 2+
1. Real YouTube Data API
2. Real map data sources
3. Server-side orchestration
4. User progress tracking

---

**Documentation Version**: Phase 1 MVP  
**Last Updated**: 2026-12-16  
**Status**: Describes the intended design. Much of it is not implemented; see INTEGRATION.md for what actually runs.
