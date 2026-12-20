/* =============================================================
   Maze Runner — Desplazamiento con el dedo con el juego GIRADO

   Con el móvil sujeto en vertical el juego se gira solo (CSS:
   html.force-land, #app rotate(90deg)). Chrome no desplaza con el dedo
   las listas de una capa girada: el gesto no llega al eje de la ventana y
   no se mueve nada (Configuración, Cargar, la mochila, el árbol de
   habilidades… se quedaban clavados en lo primero).

   Aquí se hace a mano, sólo mientras dure el giro:
     · se busca la lista desplazable bajo el dedo (overflow auto/scroll
       con contenido de sobra), saltando lo que tiene sus propios gestos
       (touch-action: none: visor 3D, mapa, mandos) y los deslizadores;
     · el movimiento físico del dedo se pasa a los ejes de la capa girada
       (rotate 90°: x local = +Y físico, y local = −X físico);
     · al soltar sigue con inercia; si el dedo arrastró, el toque no
       pulsa el botón donde empezó.
   Sin giro no hace nada: el navegador desplaza como siempre.
   ============================================================= */

const SLOP = 8;          // px que hay que mover el dedo para que sea arrastre y no toque
const FRICTION = 0.92;   // por fotograma de 60 Hz

const rotated = () => document.documentElement.classList.contains('force-land');

function scroller(el) {
  for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.touchAction === 'none') return null;                       // tiene sus propios gestos
    if (e.tagName === 'INPUT' && /range/i.test(e.type)) return null;  // deslizadores
    const oy = /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1;
    const ox = /(auto|scroll)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1;
    if (oy || ox) return { el: e, oy, ox };
  }
  return null;
}

export function installRotatedScroll() {
  let S = null, glide = 0, eatClick = false;

  const stopGlide = () => { if (glide) cancelAnimationFrame(glide); glide = 0; };
  const move = (s, lx, ly) => {   // lx, ly: desplazamiento del dedo en ejes de la capa
    if (s.oy) s.el.scrollTop -= ly;
    if (s.ox) s.el.scrollLeft -= lx;
  };

  document.addEventListener('touchstart', (e) => {
    stopGlide();
    S = null;
    if (!rotated() || e.touches.length !== 1) return;
    const sc = scroller(e.target);
    if (!sc) return;
    const t = e.touches[0];
    S = { ...sc, id: t.identifier, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, drag: false, vx: 0, vy: 0, t: performance.now() };
  }, { capture: true, passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!S) return;
    const t = [...e.changedTouches].find((q) => q.identifier === S.id);
    if (!t) return;
    if (!S.drag && Math.hypot(t.clientX - S.x0, t.clientY - S.y0) < SLOP) return;
    S.drag = true;
    if (e.cancelable) e.preventDefault();   // el desplazamiento es nuestro (nada de doble movimiento)
    const dx = t.clientX - S.x, dy = t.clientY - S.y;
    const lx = dy, ly = -dx;                // físico → capa girada 90°
    move(S, lx, ly);
    const now = performance.now(), dt = Math.max(1, now - S.t);
    S.vx = 0.8 * (lx / dt * 16.7) + 0.2 * S.vx;
    S.vy = 0.8 * (ly / dt * 16.7) + 0.2 * S.vy;
    S.x = t.clientX; S.y = t.clientY; S.t = now;
  }, { capture: true, passive: false });

  const end = (e) => {
    if (!S) return;
    if (e.touches && [...e.touches].some((q) => q.identifier === S.id)) return;
    const s = S; S = null;
    if (!s.drag) return;
    eatClick = true;
    setTimeout(() => { eatClick = false; }, 400);
    // inercia (si el dedo se levantó en marcha)
    if (performance.now() - s.t > 80) return;
    let vx = s.vx, vy = s.vy;
    const step = () => {
      vx *= FRICTION; vy *= FRICTION;
      if (Math.abs(vx) < 0.4 && Math.abs(vy) < 0.4) { glide = 0; return; }
      move(s, vx, vy);
      glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  };
  document.addEventListener('touchend', end, { capture: true, passive: true });
  document.addEventListener('touchcancel', end, { capture: true, passive: true });

  // un arrastre no es una pulsación
  document.addEventListener('click', (e) => {
    if (!eatClick) return;
    eatClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
}
