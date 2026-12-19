// Keyboard + mouse X-Ray visual. Drawn as DOM/SVG shapes in the project's own
// style; no third-party layout library was found with a usable licence for
// live browser input, so this schematic is written here.
//
// Highlighting uses KeyboardEvent.code (physical key positions) and pointer
// button codes only. Typed text is never read, shown or stored.

const KEY_ROWS = [
  [
    { code: 'Escape', label: 'Esc', w: 1.25 },
    { code: 'Digit1', label: '1' }, { code: 'Digit2', label: '2' }, { code: 'Digit3', label: '3' },
    { code: 'Digit4', label: '4' }, { code: 'Digit5', label: '5' }, { code: 'Digit6', label: '6' },
    { code: 'Digit7', label: '7' }, { code: 'Digit8', label: '8' }, { code: 'Digit9', label: '9' },
    { code: 'Digit0', label: '0' }, { code: 'Minus', label: '-', w: 1.1 }, { code: 'Equal', label: '=', w: 1.1 },
    { code: 'Backspace', label: '⌫', w: 1.9 },
  ],
  [
    { code: 'Tab', label: 'Tab', w: 1.5 },
    { code: 'KeyQ', label: 'Q' }, { code: 'KeyW', label: 'W' }, { code: 'KeyE', label: 'E' },
    { code: 'KeyR', label: 'R' }, { code: 'KeyT', label: 'T' }, { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' }, { code: 'KeyI', label: 'I' }, { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' }, { code: 'BracketLeft', label: '[', w: 1.1 }, { code: 'BracketRight', label: ']', w: 1.1 },
    { code: 'Backslash', label: '\\', w: 1.4 },
  ],
  [
    { code: 'CapsLock', label: 'Caps', w: 1.75 },
    { code: 'KeyA', label: 'A' }, { code: 'KeyS', label: 'S' }, { code: 'KeyD', label: 'D' },
    { code: 'KeyF', label: 'F' }, { code: 'KeyG', label: 'G' }, { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J' }, { code: 'KeyK', label: 'K' }, { code: 'KeyL', label: 'L' },
    { code: 'Semicolon', label: ';', w: 1.1 }, { code: 'Quote', label: "'", w: 1.1 },
    { code: 'Enter', label: 'Enter', w: 2.05 },
  ],
  [
    { code: 'ShiftLeft', label: 'Shift', w: 2.25 },
    { code: 'KeyZ', label: 'Z' }, { code: 'KeyX', label: 'X' }, { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' }, { code: 'KeyB', label: 'B' }, { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' }, { code: 'Comma', label: ',', w: 1.1 }, { code: 'Period', label: '.', w: 1.1 },
    { code: 'Slash', label: '/', w: 1.1 }, { code: 'ShiftRight', label: 'Shift', w: 2.5 },
  ],
  [
    { code: 'ControlLeft', label: 'Ctrl', w: 1.5 },
    { code: 'MetaLeft', label: 'Meta', w: 1.25 },
    { code: 'AltLeft', label: 'Alt', w: 1.25 },
    { code: 'Space', label: 'Space', w: 6 },
    { code: 'AltRight', label: 'Alt', w: 1.25 },
    { code: 'MetaRight', label: 'Meta', w: 1.25 },
    { code: 'ContextMenu', label: 'Menu', w: 1.25 },
    { code: 'ControlRight', label: 'Ctrl', w: 1.5 },
  ],
  [
    { code: 'F1', label: 'F1' }, { code: 'F2', label: 'F2' }, { code: 'F3', label: 'F3' },
    { code: 'F4', label: 'F4' }, { code: 'F5', label: 'F5' }, { code: 'F6', label: 'F6' },
    { code: 'F7', label: 'F7' }, { code: 'F8', label: 'F8' }, { code: 'F9', label: 'F9' },
    { code: 'F10', label: 'F10' }, { code: 'F11', label: 'F11' }, { code: 'F12', label: 'F12' },
    { code: 'ArrowLeft', label: '←' }, { code: 'ArrowDown', label: '↓' },
    { code: 'ArrowUp', label: '↑' }, { code: 'ArrowRight', label: '→' },
  ],
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function createKeyboardMouse() {
  const root = el('div', 'ixkm');
  const board = el('div', 'ixkm-board');
  const keyNodes = new Map();
  for (const row of KEY_ROWS) {
    const rowNode = el('div', 'ixkm-row');
    for (const key of row) {
      const cap = el('span', 'ixkm-key', key.label);
      cap.dataset.code = key.code;
      cap.style.flexGrow = String(key.w ?? 1);
      cap.style.flexBasis = '0';
      cap.title = key.code;
      rowNode.append(cap);
      keyNodes.set(key.code, cap);
    }
    board.append(rowNode);
  }

  const mouse = el('div', 'ixmouse');
  const mouseTop = el('div', 'ixmouse-top');
  const leftButton = el('span', 'ixmouse-button ixmouse-button--left', 'L');
  leftButton.dataset.mouse = 'Mouse0';
  const wheel = el('span', 'ixmouse-wheel', 'scroll');
  wheel.dataset.mouse = 'Mouse1';
  const rightButton = el('span', 'ixmouse-button ixmouse-button--right', 'R');
  rightButton.dataset.mouse = 'Mouse2';
  mouseTop.append(leftButton, wheel, rightButton);

  const sideRow = el('div', 'ixmouse-sides');
  const back = el('span', 'ixmouse-side', 'back');
  back.dataset.mouse = 'Mouse3';
  const forward = el('span', 'ixmouse-side', 'fwd');
  forward.dataset.mouse = 'Mouse4';
  sideRow.append(back, forward);

  const pad = el('div', 'ixmouse-pad');
  pad.setAttribute('aria-hidden', 'true');
  const dot = el('span', 'ixmouse-dot');
  pad.append(dot);
  const meta = el('small', 'ixmouse-meta', 'Pointer position is read live while the X-Ray is open.');

  mouse.append(mouseTop, sideRow, pad, meta);
  const stage = el('div', 'ixkm-stage');
  stage.append(board, mouse);
  root.append(stage);

  function update(model = {}) {
    const keys = new Set(model.keysDown ?? []);
    for (const [code, node] of keyNodes) node.classList.toggle('is-on', keys.has(code));
    const buttons = new Set(model.mouseButtons ?? []);
    root.classList.toggle('is-mouse-down', buttons.size > 0);
    for (const node of mouse.querySelectorAll('[data-mouse]')) {
      node.classList.toggle('is-on', buttons.has(node.dataset.mouse));
    }
    const mouseState = model.mouse ?? {};
    const moved = Boolean(mouseState.moved);
    const x = Math.min(1, Math.max(0, Number(mouseState.x ?? 0)));
    const y = Math.min(1, Math.max(0, Number(mouseState.y ?? 0)));
    dot.style.left = `${((moved ? x : 0.5) * 100).toFixed(1)}%`;
    dot.style.top = `${((moved ? y : 0.5) * 100).toFixed(1)}%`;
    dot.classList.toggle('is-moving', moved);
    root.dataset.source = model.source ?? 'none';
  }

  update({});

  return { root, update, destroy() {}, keyNodes, mouse };
}
