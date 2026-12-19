// Module metadata only. The four workspaces are imported lazily by
// src/ui/gaming/hub.js, so the landing page can render its cards without
// pulling in the solver, the coach and the weapon workspace. Game names and
// module data are loaded from API providers; none are stored here.
export const GAMING_CAPABILITIES = [
  {
    id: 'walkthrough',
    index: '01',
    title: 'Game walkthrough',
    summary: 'Pick a game, mission and problem, then step through a visual route with the controls for each step.',
    action: 'Open walkthrough',
    status: 'GUIDED ROUTE',
    glyph: 'route',
  },
  {
    id: 'candy',
    index: '02',
    title: 'Match-3 board solver',
    summary: 'Load a board screenshot, confirm the grid and a generic match-3 solver ranks every legal swap against your objective.',
    action: 'Open solver',
    status: 'SOLVER',
    glyph: 'grid',
  },
  {
    id: 'cs2',
    index: '03',
    title: 'Aim & sensitivity coach',
    summary: 'Calculate sensitivity and cm/360 from your DPI, then use provider-supplied crosshair configs and a drill plan.',
    action: 'Open coach',
    status: 'CALC',
    glyph: 'crosshair',
  },
  {
    id: 'cod',
    index: '04',
    title: 'Weapon & build intel',
    summary: 'Choose a title and mode, then validate every build against the attachment slots returned by the provider.',
    action: 'Open intel',
    status: 'BUILDS',
    glyph: 'weapon',
  },
];

export function capabilityById(id) {
  return GAMING_CAPABILITIES.find((capability) => capability.id === id) ?? null;
}
