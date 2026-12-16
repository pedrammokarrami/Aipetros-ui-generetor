export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function svg(tag, attrs = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
}

export function button(text, action, className = 'chip') {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}

export function link(text, href, external = false) {
  const a = el('a', '', text);
  a.href = href;
  if (external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  return a;
}

export function head(kicker, title, detail) {
  const h = el('header', 'section-head');
  h.append(el('div','eyebrow',kicker),el('h2','',title));
  if (detail) h.append(el('p','muted',detail));
  return h;
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const plate = new URL(`${import.meta.env.BASE_URL}media/camp-nou.jpg`, location.origin).href;
