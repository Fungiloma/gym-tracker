// Iconos SVG propios (24×24, trazo de 2 px, color = currentColor). Se crean con createElementNS:
// nada de HTML como texto ni librerías externas, así cumplen la CSP. Cada icono es una lista de
// primitivas [etiqueta, atributos]; los estilos (trazo, tamaño) salen de .icon en css/app.css.
const NS = 'http://www.w3.org/2000/svg';

const P = d => ['path', { d }];

export const ICONS = {
  // Pestañas
  today: [P('M6.5 6.5v11'), P('M17.5 6.5v11'), P('M3.5 9v6'), P('M20.5 9v6'), P('M6.5 12h11')],
  routines: [['rect', { x: 4, y: 3, width: 16, height: 18, rx: 2 }], P('M8 8h8'), P('M8 12h8'), P('M8 16h5')],
  progress: [P('M4 20h16'), P('M7 16v-4'), P('M12 16V8'), P('M17 16V5')],
  settings: [
    ['circle', { cx: 12, cy: 12, r: 3 }],
    P('M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'),
  ],
  // Navegación y acciones
  back: [P('M15 18l-6-6 6-6')],
  close: [P('M18 6L6 18'), P('M6 6l12 12')],
  chevronRight: [P('M9 18l6-6-6-6')],
  chevronDown: [P('M6 9l6 6 6-6')],
  check: [P('M20 6L9 17l-5-5')],
  play: [['polygon', { points: '7 4 20 12 7 20 7 4' }]],
  pause: [P('M8 5v14'), P('M16 5v14')],
  skip: [P('M5 5l10 7-10 7z'), P('M19 5v14')],
  plus: [P('M12 5v14'), P('M5 12h14')],
  minus: [P('M5 12h14')],
  trash: [P('M3 6h18'), P('M8 6V4h8v2'), P('M19 6l-1 14H6L5 6'), P('M10 11v6'), P('M14 11v6')],
  copy: [['rect', { x: 9, y: 9, width: 12, height: 12, rx: 2 }], P('M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1')],
  share: [['circle', { cx: 18, cy: 5, r: 3 }], ['circle', { cx: 6, cy: 12, r: 3 }], ['circle', { cx: 18, cy: 19, r: 3 }], P('M8.6 13.5l6.8 4'), P('M15.4 6.5l-6.8 4')],
  image: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ['circle', { cx: 8.5, cy: 8.5, r: 1.5 }], P('M21 15l-5-5L5 21')],
  book: [P('M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z'), P('M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5')],
  calculator: [['rect', { x: 5, y: 2, width: 14, height: 20, rx: 2 }], P('M9 6h6'), P('M9 11h.01'), P('M12 11h.01'), P('M15 11h.01'), P('M9 15h.01'), P('M12 15h.01'), P('M15 15h.01'), P('M9 18h6')],
  swap: [P('M16 3l4 4-4 4'), P('M20 7H4'), P('M8 21l-4-4 4-4'), P('M4 17h16')],
  arrowUp: [P('M12 19V5'), P('M5 12l7-7 7 7')],
  arrowDown: [P('M12 5v14'), P('M19 12l-7 7-7-7')],
  note: [P('M12 20h9'), P('M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z')],
  edit: [P('M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z')],
  archive: [['rect', { x: 3, y: 4, width: 18, height: 4, rx: 1 }], P('M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8'), P('M10 12h4')],
  list: [P('M8 6h13'), P('M8 12h13'), P('M8 18h13'), P('M3 6h.01'), P('M3 12h.01'), P('M3 18h.01')],
  timer: [['circle', { cx: 12, cy: 13, r: 8 }], P('M12 9v4l2 2'), P('M9 2h6')],
  trophy: [P('M8 21h8'), P('M12 17v4'), P('M7 4h10v5a5 5 0 0 1-10 0z'), P('M17 6h3v2a3 3 0 0 1-3 3'), P('M7 6H4v2a3 3 0 0 0 3 3')],
  bulb: [P('M9 18h6'), P('M10 22h4'), P('M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z')],
  info: [['circle', { cx: 12, cy: 12, r: 9 }], P('M12 16v-4'), P('M12 8h.01')],
  save: [P('M12 3v12'), P('M7 10l5 5 5-5'), P('M5 21h14')],
};

// Devuelve un <svg> decorativo (aria-hidden): el nombre accesible lo pone el botón que lo contiene.
export function icon(name, cls = '') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', cls ? `icon ${cls}` : 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.dataset.icon = name;
  for (const [tag, attrs] of ICONS[name] || []) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    svg.append(node);
  }
  return svg;
}

// Rellena los elementos estáticos de index.html marcados con data-icon (una sola vez por elemento).
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]:not(svg)').forEach(el => {
    if (el.querySelector(':scope > svg.icon')) return;
    el.prepend(icon(el.dataset.icon, el.dataset.iconClass || ''));
  });
}
