export const FONT_STACKS = {
  condensed: '"Barlow Condensed", "Arial Narrow", Impact, sans-serif',
  editorial: '"DM Serif Display", Georgia, serif',
  literary: '"Fraunces", Georgia, serif',
  poster: '"Bodoni Moda", "Times New Roman", serif',
  geometric: '"Manrope", "Helvetica Neue", sans-serif',
  mono: '"IBM Plex Mono", "SFMono-Regular", Consolas, monospace',
  humanist: 'Barlow, system-ui, sans-serif',
  sport: '"Rajdhani", "Arial Narrow", sans-serif',
};

const DISPLAY_WEIGHTS = { condensed: 800, editorial: 400, literary: 600, poster: 500, geometric: 800, mono: 600, humanist: 700, sport: 700 };
const DISPLAY_TRACKING = { condensed: '-0.02em', editorial: '-0.01em', literary: '-0.025em', poster: '0em', geometric: '-0.045em', mono: '-0.035em', humanist: '-0.03em', sport: '-0.025em' };

export function themeTokens(profile) {
  const { colors, type } = profile.design.theme;
  return {
    '--dx-bg': colors.bg,
    '--dx-surface': colors.surface,
    '--dx-ink': colors.ink,
    '--dx-muted': colors.muted,
    '--dx-accent': colors.accent,
    '--dx-accent-ink': colors.accentInk,
    '--dx-line': colors.line,
    '--dx-display': FONT_STACKS[type.display],
    '--dx-body': FONT_STACKS[type.body],
    '--dx-display-weight': String(DISPLAY_WEIGHTS[type.display]),
    '--dx-display-tracking': DISPLAY_TRACKING[type.display],
  };
}
