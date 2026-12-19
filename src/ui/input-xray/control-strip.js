// Compact game + platform + device + configuration strip used by every gaming
// workspace. It shares the same device selection and custom bindings as the
// universal X-Ray, so a choice made in one place carries into the other.

import { el } from '../broadcast/dom.js';
import { inputDeviceStore, visualLabel } from '../../services/gaming/input-device.js';
import { controlBindings, controlService } from '../../services/gaming/control-service.js';
import { INPUT_VISUALS } from '../../services/gaming/input-visuals.js';

function button(label, className = 'ix-btn') {
  const node = el('button', className, label);
  node.type = 'button';
  return node;
}

function setText(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

export function createControlStrip({ gameId, onChange = null } = {}) {
  let game = gameId ? controlService.game(gameId) : null;
  const root = el('div', 'ix-strip');
  root.dataset.game = gameId ?? 'general';

  const copy = el('div', 'ix-strip-copy');
  const gameLine = el('strong', 'ix-strip-game', game ? `${game.name} · ${game.platform}` : 'Game controls');
  const platformLine = el('small', 'ix-strip-platform', game?.platformDetail ?? '');
  copy.append(
    el('span', 'ix-eyebrow', 'GAME + PLATFORM + INPUT DEVICE + CONTROL CONFIGURATION'),
    gameLine,
    platformLine,
  );

  const selectLabel = el('label', 'ix-strip-field');
  selectLabel.append(el('span', 'ix-field-label', 'Input device'));
  const select = el('select', 'ix-select');
  const autoOption = el('option', '', 'Auto');
  autoOption.value = 'auto';
  select.append(autoOption);
  for (const visual of INPUT_VISUALS) {
    const option = el('option', '', visual.label);
    option.value = visual.id;
    select.append(option);
  }
  selectLabel.append(select);
  select.addEventListener('change', () => {
    if (select.value === 'auto') inputDeviceStore.setManualDevice(null);
    else inputDeviceStore.setManualDevice(select.value);
    refresh(true);
  });

  const current = el('div', 'ix-strip-current');
  const deviceLine = el('strong', 'ix-strip-device', '');
  const statusLine = el('small', 'ix-strip-status', '');
  current.append(deviceLine, statusLine);

  const openButton = button('Input X-Ray', 'ix-btn ix-btn--small ix-strip-open');
  openButton.addEventListener('click', async () => {
    try {
      const { openInputXray } = await import('./overlay.js');
      openInputXray({ gameId });
    } catch (error) {
      console.error('Input X-Ray failed to open', error);
    }
  });

  const controlsLine = el('div', 'ix-strip-controls');
  controlsLine.setAttribute('aria-live', 'off');

  root.append(copy, selectLabel, current, openButton, controlsLine);

  let lastVisual = '';
  let lastCustom = -1;

  function refresh(force = false) {
    const state = inputDeviceStore.getState();
    game = gameId ? controlService.game(gameId) : null;
    if (game) {
      setText(gameLine, `${game.name} · ${game.platform ?? 'provider'}`);
      setText(platformLine, game.platformDetail ?? '');
    } else {
      setText(gameLine, 'Game controls');
      setText(platformLine, 'Data currently unavailable from connected providers.');
    }
    const device = state.effective;
    select.value = state.manualDevice ?? 'auto';

    let autoText = 'Auto — no input event yet (keyboard + mouse shown)';
    if (state.source === 'manual') autoText = 'Auto detection';
    else if (state.source === 'simulated') autoText = 'Auto detection (simulation stopped)';
    else if (state.selected) autoText = `Auto — ${state.selected.label}`;
    setText(autoOption, autoText);

    const visual = device.visualId ?? 'keyboard-mouse';
    const config = controlService.configuration(gameId, visual, controlBindings.snapshot());
    const sourceLabel = state.source === 'manual'
      ? 'Manual selection'
      : state.source === 'simulated'
        ? 'SIMULATED — not hardware'
        : state.source === 'evidence'
          ? 'Auto · detected from browser evidence'
          : 'Auto · waiting for an input event';

    setText(deviceLine, `${visualLabel(visual)} · ${config.label}`);
    setText(statusLine, `${config.status ? controlService.statusLabel(config.status) : ''} · ${sourceLabel}`.trim());
    root.dataset.status = config.status;
    root.dataset.device = visual;
    root.dataset.source = state.source;

    const customCount = controlBindings.customCount(gameId);
    const visualChanged = force || visual !== lastVisual || customCount !== lastCustom;
    if (visualChanged) {
      lastVisual = visual;
      lastCustom = customCount;
      renderControlsSummary(visual, controlBindings.snapshot());
      if (typeof onChange === 'function') onChange({ gameId, visual, config });
    }
  }

  function renderControlsSummary(visual, bindings) {
    controlsLine.replaceChildren();
    if (!game) {
      controlsLine.append(el('span', 'ix-strip-note', 'Control mappings are unavailable from connected providers.'));
      return;
    }
    const guidance = controlService.guidanceForGame(gameId, visual, bindings);
    if (!guidance.supported) {
      controlsLine.append(el('span', 'ix-strip-note', guidance.status === 'unavailable'
        ? guidance.note
        : `${guidance.label} — choose another input device for game controls.`));
      return;
    }
    if (!guidance.controls.length) {
      controlsLine.append(el('span', 'ix-strip-note', 'The provider returned no control mappings for this game and device.'));
      return;
    }
    const shown = guidance.controls.slice(0, 5);
    for (const control of shown) {
      const item = el('span', 'ix-strip-control');
      item.append(
        el('span', 'ix-strip-control-label', control.label),
        el('span', 'ix-strip-control-tokens', control.tokens.join(' / ')),
      );
      item.dataset.status = control.status;
      controlsLine.append(item);
    }
    if (guidance.controls.length > shown.length) {
      controlsLine.append(el('span', 'ix-strip-more', `+${guidance.controls.length - shown.length} more in the X-Ray`));
    }
  }

  const unsubscribeDevice = inputDeviceStore.subscribe(() => refresh());
  const unsubscribeBindings = controlBindings.subscribe(() => refresh());
  const unsubscribeProfiles = controlService.subscribe(() => refresh(true));

  refresh(true);

  return {
    root,
    refresh,
    destroy() {
      unsubscribeDevice?.();
      unsubscribeBindings?.();
      unsubscribeProfiles?.();
      root.remove();
    },
  };
}
