// Technical references shown in the Universal Input X-Ray artwork/footer.
// These are not gaming knowledge; they document browser APIs, the controller
// SVG layer source and the gamepad identification reference.

import { sourceRecord } from './schemas.js';

const items = [
  sourceRecord({
    id: 'mdn-gamepad-api',
    providerId: 'technical',
    label: 'MDN — Gamepad API',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API',
    kind: 'official documentation',
    licence: 'MDN content (CC BY-SA 2.5)',
    covers: 'Gamepad, GamepadButton, gamepadconnected and navigator.getGamepads().',
    verification: { status: 'reference', method: 'Documentation reference' },
  }),
  sourceRecord({
    id: 'mdn-keyboard-code',
    providerId: 'technical',
    label: 'MDN — KeyboardEvent: code',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code',
    kind: 'official documentation',
    licence: 'MDN content (CC BY-SA 2.5)',
    covers: 'Physical key positions independent of the keyboard layout.',
    verification: { status: 'reference', method: 'Documentation reference' },
  }),
  sourceRecord({
    id: 'mdn-pointer-events',
    providerId: 'technical',
    label: 'MDN — Pointer events',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events',
    kind: 'official documentation',
    licence: 'MDN content (CC BY-SA 2.5)',
    covers: 'Pointer events for mouse, pen and touch tracking.',
    verification: { status: 'reference', method: 'Documentation reference' },
  }),
  sourceRecord({
    id: 'e7d-gamepad-viewer',
    providerId: 'technical',
    label: 'e7d/gamepad-viewer — 2D controller visual layers (MIT)',
    url: 'https://github.com/e7d/gamepad-viewer',
    kind: 'open-source repository',
    licence: 'MIT License (© 2017–2020 Michaël “e7d” Ferrand)',
    covers: 'Xbox One and DualShock 4 SVG controller layers and sprite geometry.',
    verification: { status: 'reference', method: 'Project asset notice' },
  }),
  sourceRecord({
    id: 'sdl-gamecontrollerdb',
    providerId: 'technical',
    label: 'SDL_GameControllerDB — community mapping database',
    url: 'https://github.com/mdqinc/SDL_GameControllerDB',
    kind: 'open-source repository',
    licence: 'zlib License',
    covers: 'Community controller mapping reference keyed by vendor/product ids.',
    verification: { status: 'reference', method: 'Project asset notice' },
  }),
];

export const TECHNICAL_SOURCES = Object.fromEntries(items.map((item) => [item.id, item]));

export function technicalSourcesByIds(ids = []) {
  return ids.map((id) => TECHNICAL_SOURCES[id]).filter(Boolean);
}
