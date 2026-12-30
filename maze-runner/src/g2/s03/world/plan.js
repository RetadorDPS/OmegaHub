/* =============================================================
   G2 · Sector 3 · «Ciudadela de los Olvidados» — PLANO (lógica pura).

   Dibuja la ciudadela sobre el INTERIOR del bloque del Sector 3 (lo que
   queda dentro de su anillo de una celda lógica). Es una plantilla
   proporcional: se adapta a los tres anchos y tres altos que puede tener
   el bloque (90–114 × 126–150 m de interior), y se refleja de norte a sur
   para que la avenida quede siempre del lado de la puerta del Área.

   Coordenadas de plantilla: u hacia el este (0..Iw) y v «hacia el lado
   opuesto a la avenida» (v = 0 es el borde de la plaza, v = Ih el de la
   avenida). `toWorld` deshace el reflejo.

   Códigos de la rejilla del plano (1 m):
     G  suelo de planta baja          TR  terraza maciza, se pisa arriba (H1)
     TW muro alto (no se pisa)        WD  agua honda (no se pisa)
     WS agua somera / vado (se pisa, frena y salpica)
     GATE  paso con reja propia de G2 (cerrado = muro)
     SEC   grieta secreta (cerrada = muro hasta descubrirla)
   Superpuestos (listas): escaleras, puentes con arcada, pretiles, escondites,
   anclas y piezas.

   Sin three.js, DOM ni azar del mundo: las variaciones salen de `rnd`
   (flujo propio `g2s03:<semilla>`).
   ============================================================= */

export const C = { G: 0, TR: 1, TW: 2, WD: 3, WS: 4, GATE: 5, SEC: 6, KEEP: 255 };
export const H1 = 4.0;          // altura de las terrazas y adarves (10 peldaños de 0,4)
export const RISE = 0.4, TREAD = 0.7;
export const WALL_H = { ring: 9.0, plaza: 7.0, refugio: 6.5, torre: 9.0 };

export const ZONES = ['avenida', 'jardin', 'galerias', 'refugio', 'cruce', 'plaza', 'brecha', 'paso'];

/**
 * @param {object} o  { Iw, Ih, flip, doorV (puerta del Área, en v de plantilla), gateV (portón), rnd }
 * @returns plan en plantilla { Iw, Ih, P (Uint8Array Iw*Ih), Z (zona por celda), stairs, bridges, hides, gates, secrets, anchors, notes }
 */
export function makePlan(o) {
  const { Iw, Ih, rnd } = o;
  const P = new Uint8Array(Iw * Ih).fill(C.TR);
  const Z = new Uint8Array(Iw * Ih);            // 0 = sin zona (masa); 1.. = ZONES[i-1]
  const zi = (n) => ZONES.indexOf(n) + 1;
  const at = (u, v) => (u < 0 || v < 0 || u >= Iw || v >= Ih ? C.TW : P[v * Iw + u]);
  const set = (u, v, c, z) => { if (u < 0 || v < 0 || u >= Iw || v >= Ih) return; P[v * Iw + u] = c; if (z) Z[v * Iw + u] = zi(z); };
  const rect = (u0, v0, u1, v1, c, z) => { for (let v = Math.max(0, v0); v < Math.min(Ih, v1); v++) for (let u = Math.max(0, u0); u < Math.min(Iw, u1); u++) set(u, v, c, z); };
  const disk = (cu, cv, r, c, z) => { for (let v = Math.floor(cv - r); v <= Math.ceil(cv + r); v++) for (let u = Math.floor(cu - r); u <= Math.ceil(cu + r); u++) if (Math.hypot(u + 0.5 - cu, v + 0.5 - cv) <= r) set(u, v, c, z); };
  const ring = (cu, cv, r0, r1, c, z) => { for (let v = Math.floor(cv - r1); v <= Math.ceil(cv + r1); v++) for (let u = Math.floor(cu - r1); u <= Math.ceil(cu + r1); u++) { const d = Math.hypot(u + 0.5 - cu, v + 0.5 - cv); if (d > r0 && d <= r1) set(u, v, c, z); } };
  const k = (Iw - 12) / 90;                   // ancho útil al oeste del salón de la Brecha
  const U = (u) => Math.round(u * k);
  const out = { Iw, Ih, P, Z, stairs: [], bridges: [], hides: [], gates: [], secrets: [], anchors: [], pieces: [], notes: {} };
  const anchor = (id, zone, kind, u, v, extra = {}) => out.anchors.push({ id, zone, kind, u, v, h: 0, ...extra });

  // ---------------------------------------------------------------- bandas
  const HALL0 = Iw - 12;                       // salón de la Brecha: 12 m junto al muro este
  const AV0 = Ih - 40, AV1 = AV0 + 26;         // avenida: 26 m de ancho
  const M0 = 58, M1 = AV0 - 4;                 // banda media: galerías · cruce · jardín
  const pu = Math.max(26, U(31)), pv = 31, PR = 23.5;   // plaza: 47 m de diámetro
  const avc = (AV0 + AV1) / 2;

  // salón de la Brecha (vía al portón, independiente del jefe)
  rect(HALL0, 0, Iw, Ih, C.G, 'brecha');
  // ronda norte (lado de la plaza): une la puerta de ese borde con el salón
  rect(0, 0, HALL0, 6, C.G, 'paso');
  // avenida
  rect(0, AV0, HALL0, AV1, C.G, 'avenida');
  out.notes.avenue = { v0: AV0, v1: AV1, c: avc };

  // plaza del Guardián: suelo + muro alto de 2 m
  disk(pu, pv, PR, C.G, 'plaza');
  ring(pu, pv, PR, PR + 2.2, C.TW, null);
  anchor('plaza.centro', 'plaza', 'boss', pu, pv);
  out.notes.plaza = { u: pu, v: pv, r: PR };

  // banda media
  const cu = U(51), cs = Math.min(26, M1 - M0 - 2), cv = Math.round((M0 + M1) / 2);
  const cr0 = cu - cs / 2, cr1 = cu + cs / 2, cc0 = cv - cs / 2, cc1 = cv + cs / 2;
  rect(Math.round(cr0), Math.round(cc0), Math.round(cr1), Math.round(cc1), C.G, 'cruce');
  anchor('cruce.farol', 'cruce', 'lantern', cu, cv);
  // galerías: patio de los anillos
  const g0 = 6, g1 = U(33), gv0 = M0 + 1, gv1 = M1 - 1;
  rect(g0, gv0, g1, gv1, C.G, 'galerias');
  anchor('galerias.patio', 'galerias', 'court', (g0 + g1) / 2, (gv0 + gv1) / 2);
  // cámara del contrapeso (opcional, con el centinela): al oeste del patio
  rect(1, gv0 + 2, g0 - 1, gv0 + 14, C.G, 'galerias');
  rect(g0 - 1, gv0 + 6, g0, gv0 + 10, C.G, 'galerias');
  anchor('galerias.contrapeso', 'galerias', 'mechanism', 2.5, gv0 + 4);
  // jardín inundado
  const j0 = U(64), j1 = HALL0 - 8, jv0 = 42, jv1 = M1;
  rect(j0, jv0, j1, jv1, C.G, 'jardin');
  out.notes.garden = { u0: j0, u1: j1, v0: jv0, v1: jv1 };

  // ---------------------------------------------------------------- pasos
  const W8 = 8;
  // galerías ⇄ cruce (oeste), bajo un puente
  rect(g1, cv - 4, Math.round(cr0), cv + 4, C.G, 'paso');
  // cruce ⇄ jardín (este)
  rect(Math.round(cr1), cv - 4, j0, cv + 4, C.G, 'paso');
  // cruce → plaza: paso de 8 m que entra RADIAL en el círculo (la reja queda perpendicular al muro)
  const thick = (ax, ay, bx, by, hw, c, z) => {
    const L2 = Math.hypot(bx - ax, by - ay), nx = (bx - ax) / L2, ny = (by - ay) / L2;
    for (let v = Math.floor(Math.min(ay, by) - hw - 1); v <= Math.ceil(Math.max(ay, by) + hw + 1); v++) for (let u = Math.floor(Math.min(ax, bx) - hw - 1); u <= Math.ceil(Math.max(ax, bx) + hw + 1); u++) {
      const px = u + 0.5 - ax, py = v + 0.5 - ay, t = px * nx + py * ny, d = Math.abs(px * -ny + py * nx);
      if (t >= -0.5 && t <= L2 + 0.5 && d < hw && Z[v * Iw + u] !== zi('plaza')) set(u, v, c, z);
    }
  };
  const tS = Math.atan2(cc0 - pv, cu - pu);                       // hacia el cruce
  const gS = { u: pu + Math.cos(tS) * (PR + 2.4), v: pv + Math.sin(tS) * (PR + 2.4) };
  thick(gS.u, gS.v, gS.u + Math.cos(tS) * 4, gS.v + Math.sin(tS) * 4, 4, C.G, 'paso');
  thick(gS.u + Math.cos(tS) * 3, gS.v + Math.sin(tS) * 3, cu, cc0 + 1, 4, C.G, 'paso');
  const plazaGateS = gateThroughRing(out, P, Z, Iw, tS, pu, pv, PR, 'plaza.sur', true);
  // cruce → avenida (sur): el rastrillo del torno, cerrado hasta liberar el contrapeso
  rect(cu - 4, Math.round(cc1), cu + 4, AV0, C.G, 'paso');
  out.gates.push({ id: 'rastrillo', name: 'Rastrillo del Torno', u0: cu - 4, v0: AV0 - 2, u1: cu + 4, v1: AV0, open: 0, kind: 'portcullis' });
  // galerías → avenida: la puerta de las estatuas
  const gs0 = U(14), gs1 = gs0 + 10;
  rect(gs0, gv1, gs1, AV0, C.G, 'galerias');
  anchor('avenida.estatua.o', 'avenida', 'statue', gs0 - 2, AV0 + 1.5, { yaw: 0 });
  anchor('avenida.estatua.e', 'avenida', 'statue', gs1 + 2, AV0 + 1.5, { yaw: 0 });
  // jardín → avenida
  const js0 = U(73), js1 = js0 + W8;
  rect(js0, jv1, js1, AV0, C.G, 'jardin');
  // jardín → salón (noreste, el sendero mojado)
  rect(j1, jv0 + 2, HALL0, jv0 + 8, C.G, 'paso');
  // plaza → salón (este): atajo de vuelta que se abre al vencer al Guardián
  const pe0 = pv - 4, pe1 = pv + 4;
  rect(Math.round(pu + PR), pe0, HALL0, pe1, C.G, 'paso');
  gateThroughRing(out, P, Z, Iw, Math.atan2(pv - pv, 1), pu, pv, PR, 'plaza.este', false);

  // ---------------------------------------------------------------- refugio oculto
  const r0 = Math.max(U(62), Math.round(pu + PR + 5)), r1 = Math.min(HALL0 - 5, r0 + 18), rv0 = 11, rv1 = Math.min(pe0 - 5, 25);
  rect(r0 - 2, rv0 - 2, r1 + 2, rv1 + 2, C.TW, null);
  rect(r0, rv0, r1, rv1, C.G, 'refugio');
  // grieta (2 m) desde el salón, en el muro este del refugio
  const crackV = Math.round((rv0 + rv1) / 2) - 1;
  for (let u = r1; u < HALL0; u++) for (let v = crackV; v < crackV + 2; v++) set(u, v, C.SEC, 'refugio');
  out.secrets.push({ id: 'grieta', name: 'Grieta del salón', u0: r1, v0: crackV, u1: HALL0, v1: crackV + 2, open: 0, face: 'hall' });
  // salida trasera (2 m, una sola dirección) a la ronda norte
  const backU = Math.round((r0 + r1) / 2);
  for (let v = 6; v < rv0; v++) for (let u = backU; u < backU + 2; u++) set(u, v, C.SEC, 'refugio');
  out.secrets.push({ id: 'trasera', name: 'Salida del refugio', u0: backU, v0: 6, u1: backU + 2, v1: rv0, open: 0, face: 'inside', oneWay: true });
  anchor('refugio.hoguera', 'refugio', 'fire', (r0 + r1) / 2 + 2, (rv0 + rv1) / 2 + 1);
  anchor('refugio.cama', 'refugio', 'bed', r0 + 3, rv0 + 2.5);
  anchor('refugio.mesa', 'refugio', 'maptable', r0 + 3.5, rv1 - 2.5);
  anchor('refugio.alijo', 'refugio', 'cache', r1 - 2.5, rv1 - 2);
  out.notes.refuge = { u0: r0, v0: rv0, u1: r1, v1: rv1 };

  // ---------------------------------------------------------------- agua del jardín
  const canal = Math.round((jv0 + 8 + jv1) / 2);
  const wc0 = canal - 3, wc1 = canal + 3;
  rect(j0, wc0, j1, wc1, C.WD, 'jardin');
  const fordU = j0 + Math.max(3, Math.round((j1 - j0) * (0.3 + 0.15 * rnd())));
  rect(fordU, wc0, fordU + 6, wc1, C.WS, 'jardin');          // vado
  rect(j1 - 2, wc0, j1, wc1, C.WS, 'jardin');                // repisa tras la cascada
  // la cascada cae desde la terraza entre el jardín y el salón
  anchor('jardin.cascada', 'jardin', 'waterfall', j1 + 0.5, canal, { yaw: Math.PI / 2 });
  anchor('jardin.vado', 'jardin', 'ford', fordU + 3, canal);
  // el canal sigue hacia el oeste bajo la terraza (caños) y alimenta charcas
  rect(j0 + 1, jv0 + 2, j0 + 7, jv0 + 6, C.WS, 'jardin');
  rect(j1 - 9, jv1 - 6, j1 - 3, jv1 - 2, C.WS, 'jardin');
  out.notes.canal = { v0: wc0, v1: wc1, ford: fordU };
  out.hides.push({ id: 'juncos', zone: 'jardin', u0: j0, v0: wc1, u1: j0 + 4, v1: wc1 + 5, kind: 'juncos' });
  out.hides.push({ id: 'cascada', zone: 'jardin', u0: j1 - 2, v0: wc0 - 2, u1: j1, v1: wc1 + 2, kind: 'cascada' });
  // charcos del cruce (sólo agua somera)
  rect(Math.round(cr0) + 3, Math.round(cc1) - 5, Math.round(cr0) + 7, Math.round(cc1) - 3, C.WS, 'cruce');
  rect(Math.round(cr1) - 8, Math.round(cc0) + 3, Math.round(cr1) - 5, Math.round(cc0) + 6, C.WS, 'cruce');
  // hornacina para esconderse en el cruce
  rect(Math.round(cr0) - 3, Math.round(cc0) + 3, Math.round(cr0), Math.round(cc0) + 7, C.G, 'cruce');
  out.hides.push({ id: 'hornacina', zone: 'cruce', u0: Math.round(cr0) - 3, v0: Math.round(cc0) + 3, u1: Math.round(cr0), v1: Math.round(cc0) + 7, kind: 'hornacina' });

  // ---------------------------------------------------------------- avenida: torno, estatuas, suministros
  const fu = U(36);
  anchor('avenida.torno', 'avenida', 'winch', cu - 7, AV0 + 3.5, { yaw: 0 });
  anchor('avenida.anillos', 'avenida', 'rings', fu, avc);
  anchor('avenida.nota', 'avenida', 'note', cu - 10.5, AV0 + 2.5);
  anchor('avenida.suministros', 'avenida', 'supplies', 10, AV1 - 3);   // G2-A5: a 3 m de la escalera del suroeste (u 2–7); en 8 una caja de la vista caía sobre los peldaños
  for (let k2 = 0; k2 < 4; k2++) anchor(`avenida.brasero.${k2}`, 'avenida', 'brazier', fu + (k2 % 2 ? 9 : -9), avc + (k2 < 2 ? -9 : 9));
  for (const a of [0, 1, 2, 3, 4, 5]) anchor(`plaza.brasero.${a}`, 'plaza', 'brazier', pu + Math.cos(a * Math.PI / 3 + 0.5) * (PR - 3), pv + Math.sin(a * Math.PI / 3 + 0.5) * (PR - 3));
  anchor('plaza.cadena.o', 'plaza', 'chain', pu - PR + 1.2, pv - 8);
  anchor('plaza.cadena.e', 'plaza', 'chain', pu + PR - 1.2, pv - 8);
  anchor('plaza.porton', 'plaza', 'sealedgate', pu, pv - PR + 0.5, { yaw: 0 });
  anchor('brecha.palanca', 'brecha', 'lever', Iw - 3, o.gateV ?? 30);
  anchor('cruce.oyente', 'cruce', 'listener', cu - 2, Math.round(cc0) - 6);

  // ---------------------------------------------------------------- escaleras (peldaños de 0,4 × 0,7)
  // dir: lado hacia el que SUBE la escalera ('n' = hacia v menor)
  const stair = (id, zone, u0, v0, w, dir) => out.stairs.push({ id, zone, u0, v0, w, dir, n: Math.round(H1 / RISE) });
  const L = Math.round(H1 / RISE) * TREAD;     // 7 m
  // patio de las galerías: escalinata al adarve norte (entre el patio y la plaza)
  stair('galerias.escalinata', 'galerias', U(15), gv0, 8, 'n');
  // avenida: escalera al adarve sur (guardias arriba)
  stair('avenida.adarve', 'avenida', HALL0 - 22, AV1 - L, 6, 's');
  // avenida: escalera al bastión oeste, junto a la puerta
  // (G2-A5: medida desde la puerta de las estatuas, no fija: con u = 12 la estatua oeste, que escala con el ancho, caía sobre
  //  los peldaños 7–10 y la escalera no llegaba arriba; ahora queda 1 m al oeste de la estatua, sea cual sea el ancho)
  stair('avenida.bastion', 'avenida', Math.max(1, gs0 - 9), AV0, 5, 'n');
  // avenida: escalera al adarve del suroeste
  stair('avenida.suroeste', 'avenida', 2, AV1 - L, 5, 's');
  // salón de la Brecha: escalera a las terrazas del noreste (junto al refugio), lejos del portón y de la grieta
  {
    const gv0 = o.gateV ?? 30;
    let nv = 7;
    if (Math.abs(gv0 - (nv + 2)) < 7 || Math.abs(crackV - (nv + 2)) < 4) nv = Math.max(crackV + 4, gv0 + 6);
    if (nv + 4 < pe0) out.stairs.push({ id: 'brecha.noreste', zone: 'brecha', u0: HALL0, v0: nv, w: 4, dir: 'w', n: Math.round(H1 / RISE) });
  }
  // salón de la Brecha: escalera a las terrazas del oeste, cerca del portón y al sur
  const gv = o.gateV ?? 30;
  const hs1 = Math.min(Ih - 16, Math.max(48, gv + 14));
  out.stairs.push({ id: 'brecha.escalera', zone: 'brecha', u0: HALL0, v0: hs1, w: 5, dir: 'w', n: Math.round(H1 / RISE) });
  // jardín: escalera a la terraza de la cascada (sube al este)
  out.stairs.push({ id: 'jardin.terraza', zone: 'jardin', u0: j1 - L, v0: jv1 - 12, w: 5, dir: 'e', n: Math.round(H1 / RISE) });
  // cruce: escalera al mirador del farol (sube al norte, esquina noreste)
  stair('cruce.mirador', 'cruce', Math.round(cr1) - 6, Math.round(cc0), 5, 'n');

  // ---------------------------------------------------------------- puentes con arcada (se anda arriba y abajo)
  const bridge = (id, zone, u0, v0, u1, v1, axis, piers = []) => out.bridges.push({ id, zone, u0, v0, u1, v1, axis, h: H1, under: H1 - 0.55, piers });
  // sobre el paso galerías ⇄ cruce (de norte a sur)
  const bu = Math.round((g1 + cr0) / 2) - 2;
  bridge('galerias.puente', 'galerias', bu, cv - 5, bu + 5, cv + 5, 'v');
  // sobre el paso cruce ⇄ jardín
  const bu2 = Math.round((cr1 + j0) / 2) - 2;
  if (j0 - cr1 >= 6) bridge('jardin.puente', 'jardin', bu2, cv - 5, bu2 + 5, cv + 5, 'v');
  // el gran puente sobre la avenida (con pila central)
  const bav = U(60);
  bridge('avenida.puente', 'avenida', bav, AV0 - 1, bav + 6, AV1 + 1, 'v', [{ u0: bav, v0: avc - 1, u1: bav + 6, v1: avc + 1 }]);   // pila central = jamba de los dos arcos
  // sobre el salón, del oeste al adarve del muro este, al sur del portón
  const bh = Math.min(Ih - 10, Math.max(8, gv + 7));
  if (Math.abs(bh - gv) > 5 && bh + 5 < Ih) bridge('brecha.puente', 'brecha', HALL0 - 1, bh, Iw + 1, bh + 5, 'u');
  // salto deliberado (2,4 m) en el adarve de las galerías, con rodeo por la escalinata
  out.notes.jump = { u: g1 - 6, v: gv0 - 3 };

  out.notes.cross = { u: cu, v: cv, s: cs, u0: cr0, u1: cr1, v0: cc0, v1: cc1 };
  out.notes.galleries = { u0: g0, u1: g1, v0: gv0, v1: gv1 };
  out.notes.hall = { u0: HALL0, u1: Iw };
  out.notes.plazaGateS = plazaGateS;
  return out;
}

/** Abre un paso de reja de 8 m en el muro alto de la plaza, en la dirección `ang` (radial). */
function gateThroughRing(out, P, Z, Iw, ang, pu, pv, PR, id, startOpen) {
  const cells = [];
  const Ih = P.length / Iw, cx = Math.cos(ang), cy = Math.sin(ang);
  for (let v = 0; v < Ih; v++) for (let u = 0; u < Iw; u++) {
    const px = u + 0.5 - pu, py = v + 0.5 - pv, along = px * cx + py * cy, perp = Math.abs(-px * cy + py * cx);
    if (along <= 0 || perp >= 4) continue;
    const d = Math.hypot(px, py);
    if (d > PR - 0.5 && d <= PR + 2.7) { P[v * Iw + u] = C.GATE; cells.push([u, v]); }
  }
  if (!cells.length) return null;
  let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9;
  for (const [u, v] of cells) { u0 = Math.min(u0, u); v0 = Math.min(v0, v); u1 = Math.max(u1, u + 1); v1 = Math.max(v1, v + 1); }
  const g = { id, name: id === 'plaza.sur' ? 'Reja de la Plaza' : 'Reja del Retorno', u0, v0, u1, v1, open: startOpen ? 1 : 0, kind: 'grate', cells };
  out.gates.push(g);
  return g;
}
