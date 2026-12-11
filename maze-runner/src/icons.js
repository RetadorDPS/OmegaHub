/* =============================================================
   Misión 6B-1 — Familia de iconos del juego (SVG propios).

   Trazos de 24×24, línea de 2 px con extremos redondeados, en
   `currentColor` (el color lo pone la hoja de estilos). Dibujados para
   este juego: sin fuentes de iconos ni recursos de terceros. Sustituyen
   a los emojis como iconos principales de los controles, el mapa y la
   escuadra (los emojis siguen en textos y avisos).

   Uso: icon('bow') → '<svg …>…</svg>' (cadena para innerHTML).
   ============================================================= */
const P = {
  // --- controles (M6B-1 U5)
  fist: 'M7 11V7.5a1.5 1.5 0 0 1 3 0V10M10 9.5V6.5a1.5 1.5 0 0 1 3 0V10M13 9.5V7a1.5 1.5 0 0 1 3 0v4M16 10a1.5 1.5 0 0 1 3 0v3c0 4-3 7-7 7h-1c-3 0-5-2-5-5v-2.5A1.5 1.5 0 0 1 7 11',
  flash: 'M4 9h7l3-3h5v12h-5l-3-3H4zM19 9v6M21 7l1-1M21 17l1 1',
  flare: 'M12 21c-4 0-6-3-6-6 0-4 4-6 4-11 3 2 6 6 6 9 1-1 1.5-2 1.5-3 1.5 1.5 2.5 3.5 2.5 5.5 0 3-3 5.5-8 5.5zM12 21c-1.5 0-3-1-3-3s2-3 3-5c1 2 3 3 3 5s-1.5 3-3 3z',
  more: 'M5 12h.01M12 12h.01M19 12h.01M4 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0M11 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0M18 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0',
  battery: 'M3 7h15v10H3zM18 10h3v4h-3M8 9l-2 3h4l-2 3',
  back: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  orbit: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M3 12c0-3 4-6 9-6s9 3 9 6-4 6-9 6M15 15l-3 3 3 3',
  chalk: 'M4 20 15 9l3 3L7 23zM15 9l3-3 3 3-3 3M3 21l1-1',
  stone: 'M5 17c-2-2-1-6 2-8l4-2c3-1 7 0 8 3s0 7-3 8-8 1-11-1zM9 11l2 2',
  vault: 'M3 20h18M7 20v-6h10v6M4 10c3-4 7-5 10-4l4 2M15 5l3 3-3 3',
  mantle: 'M4 21V11h12M16 11v10M8 7l4-4 4 4M12 3v7',
  drop: 'M12 4v12M7 11l5 5 5-5M6 20h12',
  hang: 'M4 6h16M8 6v5a4 4 0 0 0 8 0V6M12 15v6',
  run: 'M14 4a2 2 0 1 1 0 .1M7 21l3-6 3 2v4M10 15l1-5 3 1 2 3h3M11 10l-3 1-2 3',
  use: 'M13 3 5 14h6l-1 7 8-11h-6z',
  cancel: 'M6 6l12 12M18 6 6 18',
  // --- combate y movimiento
  sword: 'M14.5 3.5 20.5 3.5 20.5 9.5 9 21 5.5 21 3 18.5 3 15 14.5 3.5M12 9l3 3M5 14l5 5',
  bow: 'M6 3c7 2 11 7 13 15M6 3c3 6 3 12 0 18M6 21c7-2 11-5 13-3M4 12h15M15.5 9 19 12l-3.5 3',
  arrow: 'M4 20 18 6M13 5h6v6M4 20l2-5 3 3z',
  spear: 'M4 20 16 8M14 4l6 0 0 6-4-2-2-4zM6 15l3 3',
  shield: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM12 7v10',
  jump: 'M12 20V8M7 12l5-5 5 5M6 4h12',
  crouch: 'M12 4a2 2 0 1 1 0 .1M9 21l2-6-3-3 2-4h4l2 4M15 21l-1-4',
  sprint: 'M14 4a2 2 0 1 1 0 .1M6 21l3-6 3 2 1-5-3-2-4 2M13 12l3 3h4M3 9h4M2 13h4',
  dodge: 'M4 16c3-6 9-9 16-8M16 4l4 4-4 4M4 20h6',
  climb: 'M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8',
  hand: 'M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10.5V6a1.5 1.5 0 0 1 3 0v7c0 4-3 7-6.5 7S5 18 4 15.5l-1-3a1.5 1.5 0 0 1 2.8-1L8 14',
  rest: 'M5 20h14M8 20l4-6 4 6M12 14c-2-2-2-4 0-7 2 3 2 5 0 7z',
  lamp: 'M9 3h6M10 3v3h4V3M8 6h8l-1 9H9zM12 15v3M8 21h8',
  medkit: 'M4 7h16v13H4zM9 7V4h6v3M12 10v7M8.5 13.5h7',
  food: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 0-3 3-3 7h3v11',
  // --- interfaz
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  anvil: 'M3 8h13c0 3 2 4 5 4v2h-6l-1 2h3v3H6v-3h3l-1-2C5 14 3 12 3 8zM14 3l3 3M12 5l2-2',
  squad: 'M8 11a3 3 0 1 0 0-.1M16 11a3 3 0 1 0 0-.1M2 20c0-3 3-5 6-5s6 2 6 5M12 18c1-2 2.5-3 4-3 3 0 6 2 6 5',
  menu: 'M5 12h.01M12 12h.01M19 12h.01',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  center: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2v4M12 18v4M2 12h4M18 12h4',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5',
  bag: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  gear: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  info: 'M12 10v7M12 7h.01M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z',
  // --- escuadra: roles y órdenes
  compass: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  pack: 'M7 7h10a2 2 0 0 1 2 2v11H5V9a2 2 0 0 1 2-2zM9 7V5h6v2M5 13h14M10 13v2h4v-2',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  eye: 'M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7S5 17 2 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  explore: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  explore_all: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14M5 10h2M11 13h2M17 9h2',
  region: 'M4 5l7-2 9 4-2 11-8 3-6-6zM9 10h.01M13 13h.01',
  split: 'M12 21v-7M12 14 6 8M12 14l6-6M6 8V4M6 4 3 7M6 4l3 3M18 8V4M18 4l-3 3M18 4l3 3',
  point: 'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  resources: 'M14 4l6 6M17 7 7 17M7 17l-3 3M4 14l6 6M10 4c3 0 6 2 7 3',
  gearloot: 'M14.5 3.5 20.5 3.5 20.5 9.5 9 21 5.5 21 3 18.5 3 15 14.5 3.5M12 9l3 3',
  refuges: 'M3 20 12 4l9 16zM12 20v-6M9 20l3-6 3 6',
  hunt: 'M12 4v4M12 16v4M4 12h4M16 12h4M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
  protect: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4',
  follow: 'M8 14c-1.5 0-2.5-1.5-2.5-4S6.5 5 8 5s2.5 2 2.5 5-1 4-2.5 4zM6.5 17h3M16 19c-1.5 0-2.5-1.5-2.5-4s1-5 2.5-5 2.5 2 2.5 5-1 4-2.5 4zM14.5 22h3',
  guide: 'M5 21V4M5 4h11l-2 4 2 4H5',
  regroup: 'M4 4l6 6M20 4l-6 6M4 20l6-6M20 20l-6-6M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  base: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5',
  wait: 'M8 5v14M16 5v14',
  log: 'M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
};

/** Iconos de cada orden de la escuadra (src/squadteams.js ORDERS). */
export const ORDER_ICON = {
  explore: 'explore', explore_all: 'explore_all', region: 'region', split: 'split', point: 'point', resources: 'resources',
  gear: 'gearloot', refuges: 'refuges', hunt: 'hunt', protect: 'protect', follow: 'follow', guide: 'guide',
  regroup: 'regroup', base: 'base', wait: 'wait',
};

export function icon(name, cls = '') {
  const d = P[name] || P.info;
  return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
}

export const ICON_NAMES = Object.keys(P);
