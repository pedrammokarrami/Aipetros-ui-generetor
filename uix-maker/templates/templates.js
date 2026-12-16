/**
 * The eight design systems. Each one sets its own typography, layout order
 * (what the page puts first), section vocabulary and motion language. The
 * visual styling itself lives in public/themes.css under [data-theme="<id>"].
 *
 * slot.size: full | wide | half | third (12-column grid; themes may rearrange).
 */

const FONT = (q) => `https://fonts.googleapis.com/css2?${q}&display=swap`;

export const TEMPLATES = {
  'cinematic-story': {
    name: 'Cinematic Story',
    fonts: FONT('family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&family=Inter:wght@400;600'),
    motion: { headline: 'lines', reveal: 'letterbox', ease: 'power3.out', duration: 1.1, stagger: 0.12, draw: 2.4 },
    order: ['hero', 'feature', 'video', 'diagram', 'analysis', 'controls', 'gallery', 'sources'],
    sizes: { feature: 'full', video: 'full', diagram: 'wide', gallery: 'full' },
    words: { feature: 'The mission, beat by beat', video: 'Footage', diagram: 'Mission flow', gallery: 'Stills', analysis: "Coach's notes", controls: 'In your hands', sources: 'Credits & sources' },
  },
  'tactical-strategy': {
    name: 'Tactical Strategy',
    fonts: FONT('family=IBM+Plex+Serif:wght@500;700&family=IBM+Plex+Sans+Condensed:wght@400;600'),
    motion: { headline: 'words', reveal: 'unfold', ease: 'power2.inOut', duration: 0.9, stagger: 0.08, draw: 2.0 },
    order: ['hero', 'diagram', 'feature', 'analysis', 'video', 'controls', 'gallery', 'sources'],
    sizes: { diagram: 'wide', feature: 'third', analysis: 'full' },
    words: { feature: 'Opening plan', video: 'Briefing films', diagram: 'Map table', gallery: 'Field references', analysis: 'Strategic assessment', controls: 'Command inputs', sources: 'Dispatches & sources' },
  },
  'fps-shooter': {
    name: 'Tactical HUD',
    fonts: FONT('family=Chakra+Petch:wght@500;700&family=JetBrains+Mono:wght@400;600'),
    motion: { headline: 'scramble', reveal: 'scan', ease: 'power1.out', duration: 0.45, stagger: 0.04, draw: 1.2 },
    order: ['hero', 'diagram', 'feature', 'controls', 'analysis', 'video', 'gallery', 'sources'],
    sizes: { diagram: 'wide', feature: 'third', controls: 'full' },
    words: { feature: 'Round plan', video: 'VOD review', diagram: 'Site setup', gallery: 'Intel', analysis: 'Debrief', controls: 'Inputs', sources: 'Sources' },
  },
  'sports-broadcast': {
    name: 'Sports Broadcast',
    fonts: FONT('family=Barlow+Condensed:ital,wght@0,600;0,800;1,800&family=Barlow:wght@400;600'),
    motion: { headline: 'wipe', reveal: 'slide-x', ease: 'expo.out', duration: 0.6, stagger: 0.05, draw: 1.0 },
    order: ['hero', 'diagram', 'feature', 'video', 'analysis', 'controls', 'gallery', 'sources'],
    sizes: { diagram: 'wide', feature: 'third', video: 'full' },
    words: { feature: 'Shape dials', video: 'Analysis clips', diagram: 'Tactics board', gallery: 'Reference photography', analysis: 'Studio breakdown', controls: 'On the pad', sources: 'Sources' },
  },
  'racing-telemetry': {
    name: 'Racing Telemetry',
    fonts: FONT('family=Titillium+Web:wght@400;600;700&family=IBM+Plex+Mono:wght@400;600'),
    motion: { headline: 'skew', reveal: 'slide-x', ease: 'power4.out', duration: 0.55, stagger: 0.05, draw: 1.6 },
    order: ['hero', 'diagram', 'feature', 'controls', 'video', 'analysis', 'gallery', 'sources'],
    sizes: { diagram: 'wide', feature: 'third', controls: 'full' },
    words: { feature: 'Corner phases', video: 'Onboard', diagram: 'Track & trace', gallery: 'Reference', analysis: 'Engineer notes', controls: 'Inputs', sources: 'Sources' },
  },
  'rpg-codex': {
    name: 'RPG Codex',
    fonts: FONT('family=Cinzel:wght@500;700&family=EB+Garamond:ital,wght@0,400;0,600;1,400'),
    motion: { headline: 'chars', reveal: 'ink', ease: 'sine.out', duration: 1.2, stagger: 0.1, draw: 2.2 },
    order: ['hero', 'stats', 'feature', 'diagram', 'analysis', 'video', 'controls', 'gallery', 'sources'],
    sizes: { stats: 'half', feature: 'half', diagram: 'full' },
    words: { stats: 'Readiness', feature: 'The phases', video: 'Visions', diagram: 'The arena', gallery: 'Plates', analysis: 'The codex', controls: 'Rites of the hand', sources: 'Sources' },
  },
  'survival-manual': {
    name: 'Survival Field Manual',
    fonts: FONT('family=Special+Elite&family=Space+Grotesk:wght@400;600;700'),
    motion: { headline: 'type', reveal: 'stamp', ease: 'back.out(1.6)', duration: 0.6, stagger: 0.06, draw: 1.4 },
    order: ['hero', 'diagram', 'feature', 'analysis', 'controls', 'video', 'gallery', 'sources'],
    sizes: { diagram: 'wide', feature: 'third', analysis: 'full' },
    words: { feature: 'Day-one schedule', video: 'Field films', diagram: 'Crafting plates', gallery: 'Field photographs', analysis: 'Manual', controls: 'Hand signals', sources: 'Bibliography' },
  },
  'simulation-dashboard': {
    name: 'Simulation Dashboard',
    fonts: FONT('family=IBM+Plex+Sans:wght@400;600&family=IBM+Plex+Mono:wght@400;600'),
    motion: { headline: 'words', reveal: 'grid', ease: 'power1.out', duration: 0.5, stagger: 0.05, draw: 1.4 },
    order: ['hero', 'diagram', 'stats', 'analysis', 'controls', 'video', 'gallery', 'sources'],
    sizes: { diagram: 'wide', stats: 'third' },
    words: { stats: 'Targets', video: 'Training films', diagram: 'System flow', gallery: 'Reference', analysis: 'Procedure', controls: 'Bindings', sources: 'Sources' },
  },
};

/** slot id -> component and pillar letter */
export const SLOT_KINDS = {
  hero: { component: 'Hero' },
  feature: { component: 'Timeline' },
  stats: { component: 'StatBars' },
  diagram: { component: 'Diagram', pillar: 'B' },
  gallery: { component: 'ImagePillar', pillar: 'B' },
  video: { component: 'VideoPillar', pillar: 'A' },
  analysis: { component: 'Analysis', pillar: 'C' },
  controls: { component: 'Controls', pillar: 'D' },
  sources: { component: 'Sources' },
};
