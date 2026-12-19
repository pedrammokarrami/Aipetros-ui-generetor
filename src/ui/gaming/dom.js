import { el } from '../broadcast/dom.js';

// Shallow helper set shared by the four gaming intelligence workspaces. Keeping
// it here rather than in each module avoids four slightly different button
// implementations drifting apart.

export function icon(name) {
  const paths = {
    arrow: '<path d="M5 12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    back: '<path d="M19 12H6m5-5-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    search: '<circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    upload: '<path d="M12 16V5m-5 5 5-5 5 5M5 19h14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    play: '<path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor"/>',
    check: '<path d="m5 13 4 4 10-10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    chevron: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    copy: '<rect x="8" y="8" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4H5.5A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" fill="none" stroke="currentColor" stroke-width="1.7"/>',
    close: '<path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    target: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>',
  };
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('viewBox', '0 0 24 24');
  node.setAttribute('aria-hidden', 'true');
  node.setAttribute('class', 'gi-icon');
  node.innerHTML = paths[name] ?? '';
  return node;
}

export function button(label, className = 'gi-btn') {
  const node = el('button', className);
  node.type = 'button';
  if (label instanceof Node) node.append(label);
  else if (label != null) node.textContent = label;
  return node;
}

export function row(className = '', children = []) {
  const node = el('div', className);
  for (const child of children) if (child) node.append(child);
  return node;
}

export function field(labelText, control, hint) {
  const wrap = el('label', 'gi-field');
  wrap.append(el('span', 'gi-field-label', labelText), control);
  if (hint) wrap.append(el('small', 'gi-field-hint', hint));
  return wrap;
}

export function select(options, value, onChange, { id } = {}) {
  const node = el('select', 'gi-select');
  if (id) node.id = id;
  for (const option of options) {
    const item = el('option', '', option.label);
    item.value = option.value;
    node.append(item);
  }
  if (value != null) node.value = value;
  node.addEventListener('change', () => onChange(node.value));
  return node;
}

export function badge(text, tone = '') {
  const node = el('span', `gi-badge${tone ? ` gi-badge--${tone}` : ''}`, text);
  return node;
}

export function demoTags(extra = []) {
  const strip = el('div', 'gi-tags');
  strip.append(badge('DEMO DATA', 'demo'));
  for (const text of extra) strip.append(badge(text));
  return strip;
}

export function meter(value, max, label, tone = '') {
  const wrap = el('div', `gi-meter${tone ? ` gi-meter--${tone}` : ''}`);
  const head = el('div', 'gi-meter-head');
  head.append(el('span', '', label), el('strong', '', `${Math.round(value)} / ${Math.round(max)}`));
  const track = el('span', 'gi-meter-track');
  const fill = el('span', 'gi-meter-fill');
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  fill.style.width = `${percent.toFixed(1)}%`;
  track.append(fill);
  wrap.append(head, track);
  return wrap;
}

export function keycaps(keys) {
  const wrap = el('span', 'gi-keys');
  for (const key of keys) wrap.append(el('kbd', '', key));
  return wrap;
}

export function fileInput({ accept, label, onFile }) {
  const wrap = el('div', 'gi-upload');
  const input = el('input', 'gi-upload-input');
  input.type = 'file';
  input.accept = accept;
  input.id = `gi-file-${Math.random().toString(36).slice(2, 8)}`;
  const shell = el('label', 'gi-upload-shell');
  shell.htmlFor = input.id;
  shell.append(icon('upload'), el('span', 'gi-upload-label', label), el('small', 'gi-upload-hint', 'PNG, JPG or MP4 · stays on this device'));
  input.addEventListener('change', () => {
    const file = input.files?.[0] ?? null;
    if (!file) return;
    onFile(file);
  });
  wrap.append(input, shell);
  return wrap;
}

export function objectUrl(file) {
  return URL.createObjectURL(file);
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function copyButton(text, label = 'Copy') {
  const node = button(label, 'gi-btn gi-btn--quiet');
  node.append(icon('copy'));
  node.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      node.dataset.state = 'copied';
      node.lastChild.textContent = 'Copied';
      window.setTimeout(() => {
        node.dataset.state = '';
        node.lastChild.textContent = label;
      }, 1600);
    } catch {
      node.dataset.state = 'failed';
      node.lastChild.textContent = 'Select and copy';
      window.setTimeout(() => {
        node.dataset.state = '';
        node.lastChild.textContent = label;
      }, 2200);
    }
  });
  return node;
}

// Inline schematic drawing used by the walkthrough steps. It is generated as SVG
// so a step has a real visual reference without shipping extra image files.
export function schematic(variant) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 320 180');
  svg.setAttribute('class', 'gi-schematic');
  svg.setAttribute('aria-hidden', 'true');
  const base = `
    <defs>
      <linearGradient id="gi-sky-${variant}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0e2b36"/>
        <stop offset="100%" stop-color="#061219"/>
      </linearGradient>
    </defs>
    <rect width="320" height="180" fill="url(#gi-sky-${variant})"/>
    <g stroke="#264650" stroke-width="1.4" fill="#0c222c">
      <path d="M0 132h58v48H0z"/><path d="M58 116h44v64H58z"/><path d="M102 142h38v38h-38z"/>
      <path d="M180 124h46v56h-46z"/><path d="M226 146h40v34h-40z"/><path d="M266 112h54v68h-54z"/>
      <path d="M140 150h40v30h-40z"/>
    </g>
    <g stroke="#1c3a44" stroke-width="1" opacity="0.85">
      <path d="M0 132h320M0 108h320M0 84h320"/>
    </g>`;
  const layers = {
    objective: `
      <circle cx="212" cy="60" r="17" fill="none" stroke="#d8ff57" stroke-width="2.4"/>
      <circle cx="212" cy="60" r="5" fill="#d8ff57"/>
      <path d="M212 77v20" stroke="#d8ff57" stroke-width="2" stroke-dasharray="4 4"/>
      <text x="236" y="64" fill="#d8ff57" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="1">OBJECTIVE</text>`,
    route: `
      <path d="M40 148c26-6 34-30 58-34s30 16 52 4 30-38 56-44 34 6 54 2" fill="none" stroke="#d8ff57" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="7 6"/>
      <circle cx="40" cy="148" r="4.5" fill="#55ffe1"/>
      <circle cx="260" cy="76" r="4.5" fill="#d8ff57"/>
      <g fill="#91acb0" font-family="IBM Plex Mono, monospace" font-size="8">
        <text x="30" y="166">START</text><text x="240" y="62">NEXT</text>
      </g>`,
    interact: `
      <rect x="176" y="92" width="30" height="46" rx="2" fill="#0c222c" stroke="#d8ff57" stroke-width="2.2"/>
      <circle cx="199" cy="116" r="2.6" fill="#d8ff57"/>
      <circle cx="191" cy="112" r="30" fill="none" stroke="#d8ff57" stroke-width="1.4" stroke-dasharray="5 5" opacity="0.7"/>
      <text x="140" y="76" fill="#d8ff57" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="1">INTERACT</text>`,
    complete: `
      <g>
        <circle cx="160" cy="80" r="26" fill="none" stroke="#d8ff57" stroke-width="2.2"/>
        <path d="m148 80 9 9 17-18" fill="none" stroke="#d8ff57" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <text x="128" y="128" fill="#d8ff57" font-family="IBM Plex Mono, monospace" font-size="9" letter-spacing="1.4">COMPLETE</text>`,
  };
  svg.innerHTML = `${base}${layers[variant] ?? layers.objective}`;
  return svg;
}