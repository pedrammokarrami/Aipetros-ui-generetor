import { el } from './broadcast/dom.js';
import { BUILD_PHASES } from './build-sequence.js';

export function createBuildPill(host, { variant = '' } = {}) {
  const node = el('div', `dx-build-pill ${variant}`.trim());
  node.setAttribute('role', 'status');
  node.setAttribute('aria-live', 'off');
  node.dataset.state = 'building';
  node.dataset.phase = 'structure';
  const head = el('div', 'dx-build-pill-head');
  const label = el('span', 'dx-build-pill-label', 'ASSEMBLING INTERFACE');
  const phase = el('strong', 'dx-build-pill-phase', '01 / 05 · STRUCTURE');
  head.append(label, phase);
  const track = el('span', 'dx-build-pill-track');
  const fill = el('span', 'dx-build-pill-fill');
  track.append(fill);
  node.append(head, track);
  host.append(node);
  let finishTimer = 0;
  let progress = 0;
  let phaseIndex = 0;
  let phaseLabel = 'STRUCTURE';

  function render() {
    node.dataset.phase = BUILD_PHASES[phaseIndex]?.id ?? 'structure';
    node.dataset.progress = progress.toFixed(2);
    fill.style.transform = `scaleX(${Math.max(0.015, progress).toFixed(3)})`;
    phase.textContent = `${String(phaseIndex + 1).padStart(2, '0')} / 05 · ${phaseLabel}`;
  }
  render();

  return {
    node,
    setPhase(next) {
      if (!next) return;
      phaseIndex = next.index;
      phaseLabel = String(next.label ?? '').toUpperCase() || phaseLabel;
      render();
    },
    setProgress(nextProgress) {
      progress = Math.min(1, Math.max(0, Number(nextProgress) || 0));
      render();
    },
    complete() {
      progress = 1;
      phaseIndex = BUILD_PHASES.length - 1;
      phaseLabel = 'OPERATIONAL';
      render();
      node.dataset.state = 'complete';
      label.textContent = 'INTERFACE READY';
      finishTimer = window.setTimeout(() => {
        node.classList.add('is-leaving');
        finishTimer = window.setTimeout(() => node.remove(), 420);
      }, 220);
    },
    destroy() {
      window.clearTimeout(finishTimer);
      node.remove();
    },
  };
}
