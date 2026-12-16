# PETROS UIX Maker — Research Report

## Phase 1 Research Summary

Timebox: ~20 minutes of focused research on reusable, production-ready technologies.

### A. Generative UI Frameworks

#### Selected: Google A2UI (Apache 2.0)
- **Status**: Production-ready, actively maintained
- **License**: Apache 2.0 (permissive, commercial-friendly)
- **Repository**: https://github.com/a2ui-project/a2ui
- **Why**: Excellent fit for AI-driven UI generation with schema-based safety boundaries
- **Notes**: Protocol-driven approach means UI is data, not code — perfectly aligned with security requirements
- **Use in Phase 1**: Reference for component catalog architecture
- **Phase 2+**: Full A2UI integration for streaming UI generation

### B. Motion Graphics

#### Selected: GSAP (Greensock Animation Platform)
- **Status**: Industry standard, widely used
- **License**: Standard "No Charge" License (free for commercial use)
- **Repository**: https://github.com/greensock/GSAP
- **Why**: Superior timeline control, performance, and browser compatibility
- **Use in Phase 1**: Timeline animations for stage entrance/exit
- **Integration**: Vite-compatible, ES module support

#### Alternative: Framer Motion
- **Status**: React-focused, modern
- **License**: MIT
- **Use in Phase 1**: Fallback for React components

### C. Visual Rendering

#### Canvas/SVG Approaches
- SVG for diagrams, tactical overlays, animated routes
- Canvas for performance-critical graphics (later phases)
- CSS transitions for simple effects

### D. Gaming Education Components

#### Research findings:
- Football pitch diagrams: Custom SVG generation (no licensed 3D required)
- Tactical maps: Procedurally generated placeholder diagrams (testable)
- Control guides: Simple keyboard/controller button diagrams (native HTML)
- Video players: YouTube IFrame API (embedded, not redirects)

#### Avoided:
- 3D game engine integration (out of scope Phase 1)
- Real-time physics engines (not needed)
- Complex game asset licensing (using gameplay descriptions instead)

### E. Video Integration

#### YouTube Data API
- **Service**: Google YouTube Data API v3
- **Cost**: Free tier for research (quota-based)
- **Authentication**: OAuth or API key (server-side only, never exposed to browser)
- **Phase 1**: Test fixtures with deterministic placeholder videos
- **Phase 2**: Real API integration with rate limiting

#### Alternative: Mock service pattern
- Deterministic test fixtures labeled as "test"
- Real video search capability developed in Phase 2

### F. Backend / Server Requirements

#### None required for Phase 1
- Pure frontend static site
- All content generation client-side (for MVP speed)
- Phase 2: Node.js server for API aggregation

### G. Build Tooling

#### Selected: Vite
- **Status**: Modern, fast, ES module native
- **Config**: Minimal (`vite.config.js`)
- **Output**: Static site → FreeMilk preview
- **Why**: Fast dev cycle, tiny build output

## Technology Stack — Phase 1 MVP

```
Frontend:
  - Vite (build tool)
  - Vanilla JavaScript (no framework weight)
  - GSAP (animations)
  - CSS Grid/Flexbox (responsive layout)
  - Placeholder content (deterministic test fixtures)

Architecture:
  - UIXEngine (core orchestrator)
  - GenreDetector (game classification)
  - IntentClassifier (learning objective extraction)
  - LayoutComposer (design system selection)
  - MotionEngine (animation specifications)
  - ContentResolver (resource discovery)
  - LearningContentEngine (educational content generation)
  - ProgressiveRenderer (UI assembly & streaming)

No external APIs in MVP (test fixtures only):
  - Video discovery: Deterministic test resources
  - Map/image discovery: Deterministic test resources
  - Educational sources: Deterministic test resources

Responsive:
  - Mobile-first design
  - Tested on phone and desktop viewports
```

## Security & Safety

### Phase 1 Approach

1. **No arbitrary HTML/JavaScript execution**: All components are pre-defined
2. **Validated schemas**: Component types limited to whitelist
3. **No AI-generated code**: Only data generation
4. **Content sanitization**: Built-in with component types
5. **API keys**: Not used in Phase 1 (test fixtures only)

### Phase 2 Security Plan

- Server-side API key management
- Signed component schemas
- Input validation on all user requests
- Rate limiting on external resource discovery

## Repository References

### Open Source Technologies Used

| Technology | URL | License | Phase 1 Use |
|------------|-----|---------|-----------|
| A2UI | https://github.com/a2ui-project/a2ui | Apache 2.0 | Reference architecture |
| GSAP | https://github.com/greensock/GSAP | Standard License | Timeline animations |
| Vite | https://github.com/vitejs/vite | MIT | Build tool |

### External Services

| Service | URL | Integration | Phase 1 |
|---------|-----|-----------|---------|
| YouTube Data API | https://developers.google.com/youtube/v3 | Server-side | Phase 2 |
| FreeMilk Preview | slug--preview.freemilk.app | Static hosting | Live |

## Known Limitations — Phase 1

1. **Video Discovery**: Test fixtures only (labeled). Real YouTube search in Phase 2.
2. **Game Coverage**: 8 games in test matrix. Expandable to more in Phase 2.
3. **Real-time Updates**: No WebSocket/SSE (all data resolved before rendering). Added in Phase 2.
4. **Maps/Diagrams**: Procedurally generated placeholders. Real map data in Phase 2.
5. **Control Schemes**: Basic button diagrams. Advanced motion graphics in Phase 2.

## Next Steps

### Phase 2 (Future)
- YouTube Data API integration
- Real-time streaming UI generation
- WebSocket-based progress events
- Advanced motion graphics with GSAP timelines
- Interactive diagram editors
- A2UI full protocol implementation

### Phase 3 (Future)
- Mobile native renderers
- Offline-first architecture
- User progress tracking
- Advanced AI analysis
- Multi-language support

---

**Research Completed**: 2026-12-16  
**Researcher**: PETROS UIX Maker Phase 1 Agent  
**Status**: MVP architecture validated, ready for implementation
