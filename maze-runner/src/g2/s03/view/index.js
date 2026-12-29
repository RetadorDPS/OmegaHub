/* =============================================================
   G2 · Sector 3 (r01.s03) · Vista — docs/G2-S03/CONTRATO.md, interfaz v1.

     const view = createS03View({ scene, camera, renderer, game, hudRoot, emitAction, quality });
     const cortables = view.build(layout);      // Map id → { id, zone, piece, box, cut(k) }
     view.update(frame, dt);                    // dt en segundos de simulación
     view.applyMood(game.renderer);             // tras Renderer._updateAtmosphere
     view.lights                                // luces virtuales para Renderer._allocLights (actores)
     view.dispose();

   Sólo dibuja, anima y suena: nunca decide daño, colisiones, consumo ni reloj. Detalle en docs/G2-S03/AVANCE-2.md.
   ============================================================= */
import * as THREE from '../../../../vendor/three.module.js';
import { Obra, azar, mat4 } from './geo.js';
import { Materiales, MARCA } from './materiales.js';
import * as P from './piedra.js';
import * as E from './enseres.js';
import * as G from './verde.js';
import { Aguas } from './agua.js';
import { Llamas } from './fuego.js';
import { Ambiente, zona, verdor } from './ambiente.js';
import { ponEstatuas } from './estatua.js';
import * as M from './masas.js';
import { adaptaS03, esMundo, alias } from './adapta.js';
import { Combate } from './combate.js';
import './guardian.js';   // cuerpo del Guardián ya cargado al entrar: si no, se le veía un instante con el cuerpo provisional
import { Sonido } from './sonido.js';
import { Mandos } from './controles.js';
import { Recortes } from './cortes.js';

const KIT = { floor: P.floor, strip: P.strip, ring: P.ring, wall: P.wall, buttress: P.buttress, column: P.column, arch: P.arch, niche: P.niche, plinth: P.plinth, rubble: P.rubble, stairs: P.stairs, balustrade: P.balustrade, bridge: P.bridge, curve: P.curve,
  masa: M.masa, soportal: M.soportal, pilar: M.pilar, pretil: M.pretil, puente: M.puente, ladder: M.ladder,
  chain: E.chain, brazier: E.brazier, lantern: E.lantern, firebowl: E.lantern, campfire: E.campfire, winch: E.winch, drum: E.drum, gate: E.gate, portcullis: E.portcullis, banner: E.banner, rug: E.rug, table: E.table, stool: E.stool, bed: E.bed, shelf: E.shelf, bag: E.bag, relief: E.relief, shaft: E.shaft,
  juntas: G.juntas, tree: G.tree, vine: G.vine, plant: G.plant, reeds: G.reeds, lily: G.lily, rock: G.rock };
export const KINDS = Object.freeze([...Object.keys(KIT).filter((k) => k !== 'juntas'), 'statue', 'water', 'waterfall']);
const ALTOS = new Set(['wall', 'buttress', 'column', 'arch', 'gate', 'portcullis', 'curve', 'statue', 'niche', 'tree', 'relief', 'shelf', 'bridge', 'rock', 'plinth', 'drum', 'winch', 'lantern', 'firebowl', 'brazier', 'vine', 'banner', 'waterfall', 'balustrade', 'masa', 'soportal', 'pilar', 'puente', 'stairs']);
const ESFUMA = new Set(['soportal', 'puente']);
const _v = new THREE.Vector3();

export function createS03View(ctx) { return new Vista(ctx); }

class Vista {
  constructor(ctx) {
    this.ctx = ctx; this.calidad = normal(ctx.quality); this.raiz = new THREE.Group(); this.raiz.name = 'g2-s03'; this.raiz.matrixAutoUpdate = false; ctx.scene.add(this.raiz);
    this.luz = { amb: { value: new THREE.Color(.5, .5, .5) }, sol: { value: new THREE.Color(1, 1, 1) }, dir: { value: new THREE.Vector3(.4, .8, .4) }, cielo: { value: new THREE.Color(.4, .5, .6) }, noche: { value: 0 } };
    this.amb = new Ambiente(); this.t = 0; this.gen = 0; this.lights = Array.from({ length: 3 }, (_, i) => { const l = new THREE.PointLight(0xffa050, 0, 9, MARCA); l.name = 'g2s03 ' + i; return l; }); this._monta();
  }
  _monta() { this.mats = new Materiales({ calidad: this.calidad, renderer: this.ctx.renderer }); this.fino = this.calidad !== 'ligero'; this.llamas = new Llamas(this); this.aguas = new Aguas(this); this.raiz.add(this.llamas.m); this.combate = new Combate(this); this.raiz.add(this.combate.raiz); this.sonido ||= new Sonido(this); for (const m of ['piedra', 'metal', 'tierra', 'tela', 'hojas', 'corteza', 'madera', 'arena']) this.mats.de(m); }

  /* ---------------------------------------------------------------- construcción */
  /** `layout` del contrato o el de la Ciudadela (w.g2s03.layout): en ese caso se adapta con la capa del mundo */
  build(layout, capa = this.ctx.game?.world?.g2s03, mundo = this.ctx.game?.world) {
    // piezas simples de world/pieces.js: se parte del trazado del mundo, que lleva las mismas colisiones, y los recortes se calculan aquí
    if (!layout.zonaEn && !esMundo(layout) && esMundo(capa?.layout)) { layout = capa.layout; this.propios = new Recortes(this); } else if (!layout.zonaEn) this.propios = null;
    if (esMundo(layout)) layout = adaptaS03(layout, capa, mundo?.grid ? mundo : null); this._vacia(); this.layout = layout; this.estorbos = layout.estorbos || []; const id = ++this.gen; void id; this.zonas = new Map(); this.cortables = new Map(); this.idx = new Map(); this.fuegos = []; this.anims = []; this.secretos = new Map(); this.nc = 1; this.visibles = new Set();
    const porId = new Map(layout.pieces.map((p) => [p.id, p])); this.porId = porId;
    const tz = layout.tiles, de = (p) => (tz ? Math.floor((p.cx ?? p.x) / tz) + ',' + Math.floor((p.cy ?? p.y) / tz) : p.zone); for (const p of layout.pieces) { const zk = de(p); let z = this.zonas.get(zk); if (!z) this.zonas.set(zk, z = { id: zk, piezas: [], caja: new THREE.Box3(), grupo: null, lista: false, trabajo: null }); z.piezas.push(p); const c = this._caja(p); z.caja.expandByPoint(c.min); z.caja.expandByPoint(c.max);
      if (ALTOS.has(p.kind) && (p.height ?? 3) > 1.4 && !(p.surfaceId && porId.has(p.surfaceId))) this._cortable(p); }
    for (const p of layout.pieces) if (p.surfaceId && p.surfaceId !== p.id && this.idx.has(p.surfaceId)) this.idx.set(p.id, this.idx.get(p.surfaceId));   // lo que cuelga de un muro se recorta con él
    this.planos = layout.pieces.filter((p) => p.kind === 'water' || p.kind === 'rug'); this.grietas = layout.pieces.filter((p) => p.secreta).map((p) => ({ id: p.id, secreta: p.secreta, capa: capa?.secrets?.find((q) => q.id === p.secreta), ab: false }));
    return this.cortables;
  }
  _caja(p) { const c = Math.abs(Math.cos(p.yaw || 0)), s = Math.abs(Math.sin(p.yaw || 0)), w = p.cw || p.width || 1, d = p.cd || p.depth || p.width || 1, a = p.cw ? w / 2 : (w * c + d * s) / 2, b = p.cw ? d / 2 : (w * s + d * c) / 2, x = p.cx ?? p.x, y = p.cy ?? p.y, t = p.kind === 'puente' || p.kind === 'bridge'; return new THREE.Box3(new THREE.Vector3(x - a, (p.h || 0) - (t ? p.height || .5 : 0), y - b), new THREE.Vector3(x + a, (p.h || 0) + (t ? .3 : p.height || .1), y + b)); }
  _cortable(p) {
    if (this.nc >= 1023) return; const i = this.nc++, y = (p.h || 0) + (p.kind === 'bridge' ? .05 : p.kind === 'puente' ? 1.15 - p.h : Math.min(1.15, (p.height || 3) * .34)); this.idx.set(p.id, i); this.mats.corta(i, 0, y); if (ESFUMA.has(p.kind)) this.mats.esfuma(i);
    const h = { id: p.id, zone: p.zone, piece: p, k: 0, meta: 0, i, y, box: this._caja(p), cut: (k) => { h.meta = k === true ? 1 : +k || 0; } }; this.cortables.set(p.id, h);
  }
  /** construye una zona; si `ms` > 0 reparte el trabajo entre fotogramas */
  _obraZona(z, ms = 0) {
    if (z.lista) return true; if (!z.trabajo) z.trabajo = this._trabajo(z); const t0 = performance.now(); let q; do { this.zonaEnObra = z.id; q = z.trabajo.next(); } while (!q.done && (!ms || performance.now() - t0 < ms)); this.zonaEnObra = null; if (q.done) { z.lista = true; z.trabajo = null; } return z.lista;
  }
  *_trabajo(z) {
    const g = z.grupo = new THREE.Group(); g.name = 'g2s03:' + z.id; g.matrixAutoUpdate = false; const T = this.layout.tiles ? Infinity : 24, o = new Obra({ fino: this.fino, trozo: T }), sec = new Map(); this.raiz.add(g);
    for (const p of [...z.piezas, ...this._viste(z)]) {
      const oculto = p.secret || p.kind === 'secret'; let ob = o, padre = g; if (oculto) { let s = sec.get(p.id); if (!s) { s = { o: new Obra({ fino: this.fino, trozo: T }), g: new THREE.Group() }; s.g.visible = false; s.g.matrixAutoUpdate = false; g.add(s.g); sec.set(p.id, s); this.secretos.set(p.id, s.g); } ob = s.o; padre = s.g; }
      this.padre = padre; const r = azar(this.layout.seed + ':' + p.id); ob.en(p); ob.corte = this.corteEnObra = this.corteDe(p);
      try { const f = KIT[p.kind]; if (f) f(ob, p, r, this); else if (p.kind === 'water' || p.kind === 'waterfall') this.aguas[p.kind](ob, p, r, this, padre); else if (p.kind === 'statue') { P.plinth(ob, { ...p, width: p.width || 2.2, depth: p.depth || p.width || 2.2, height: Math.min(1.3, (p.height || 6) * .2) }, r, this); ponEstatuas(this, z, p, padre); } else if (p.kind !== 'secret' && p.height) P.plinth(ob, p, r, this); } catch (e) { console.error('G2 S03: pieza', p.id, p.kind, e); }
      yield;
    }
    for (const m of o.mallas(this.mats)) { g.add(m); yield; } for (const s of sec.values()) for (const m of s.o.mallas(this.mats)) s.g.add(m); this.llamas.sucio = true;
  }
  /** vestido automático: hierba al pie de los muros, hiedra, escombro y hojas según humedad; no pone nada que choque */
  *_viste(z) {
    if (this.layout.dress === false && !this.layout.juntas) return; const Z = zona(z.id); for (const p of z.piezas) {
      if (p.kind === 'floor' && p.dress !== false && !/wood|grass/.test(p.surfaceId || '') && (p.h || 0) < .5) yield { id: p.id + ':juntas', kind: 'juntas', zone: p.zone, x: p.x, y: p.y, h: p.h || 0, yaw: p.yaw || 0, width: p.width, depth: p.depth, p }; if (this.layout.dress === false || p.kind !== 'wall' || p.dress === false || (p.height || 4) < 1.2) continue; const r = azar(this.layout.seed + ':viste:' + p.id), c = Math.cos(p.yaw || 0), s = Math.sin(p.yaw || 0), w = p.width, d = p.depth || 1;
      const en = (x, zz, q) => ({ zone: p.zone, x: p.x + x * c - zz * s, y: p.y + x * s + zz * c, h: p.h || 0, yaw: p.yaw || 0, ...q }); let n = 0;
      for (const f of [1, -1]) { const m = Math.round(w * (.22 + .4 * Z.humedad)); for (let i = 0; i < m; i++) yield en(r.s(w / 2 - .4), f * (d / 2 + .28), { id: p.id + ':h' + n++, kind: 'plant', width: r.e(.7, 1.5), depth: .5, height: r.e(.35, .6) }); if (w > 2.4 && r() < .72 + .28 * Z.humedad) for (let q = 0, m = w > 7 ? 2 : 1; q < m; q++) { const vw = Math.min(w - .4, r.e(1.3, 3.2)); yield en(r.s((w - vw) / 2), f * (d / 2 + .14), { id: p.id + ':v' + n++, kind: 'vine', width: vw, height: p.height || 4, length: (p.height || 4) * r.e(.35, .85), yaw: (p.yaw || 0) + (f < 0 ? Math.PI : 0), surfaceId: p.id, tone: p.tone }); } } if (r() < .22) yield en(r.s(w / 2 - .6), d / 2 + .55, { id: p.id + ':e', kind: 'rubble', width: 1.1, depth: .7 }); }
  }

  /* ---------------------------------------------------------------- lo que usa el kit */
  tono(p) { const t = zona(p.zone).tono; return p.dark ? t.map((x) => x * .7) : t; }
  humedad(p) { return p.moss ?? zona(p.zone).humedad; }
  agua(p) { return p.wet ?? zona(p.zone).agua; }
  verdor(p) { return p.tone && G.VERDES[p.tone] ? G.VERDES[p.tone] : verdor(p.zone); }
  pano(p) { return /garnet|granate|red/.test(p.tone || p.surfaceId || '') ? 'granate' : /green|verde/.test(p.tone || '') ? 'verde' : zona(p.zone).pano; }
  corteDe(p) { return this.idx.get(p.id) ?? this.idx.get(p.surfaceId) ?? 0; }
  redondas(p) { return this.layout.pieces.filter((q) => (q.kind === 'ring' || (q.kind === 'water')) && q.zone === p.zone && Math.abs((q.h || 0) - (p.h || 0)) < .6).flatMap((q) => (q.kind === 'ring' || /round|redond/.test(q.surfaceId || '') || q.round ? [{ x: q.x, y: q.y, r: q.width / 2 }] : [])); }
  obstaculos(p) { const l = []; for (const q of this.layout.pieces) { if (q === p || q.zone !== p.zone || Math.abs(q.x - p.x) > p.width || Math.abs(q.y - p.y) > (p.depth || p.width)) continue; if (q.kind === 'ring' || q.kind === 'column' || q.kind === 'rock') l.push({ x: q.x, y: q.y, r: q.width / 2 * (q.kind === 'rock' ? .85 : 1) }); else if (['wall', 'plinth', 'statue', 'stairs', 'floor', 'buttress'].includes(q.kind) && (q.h || 0) >= (p.h || 0) - .3) l.push({ x: q.x, y: q.y, w: q.width || 2, d: q.depth || q.width || 2, yaw: q.yaw }); } return l; }
  /** llama con su lámpara; (x,y,z) locales de la obra */
  fuego(o, p, x, y, z, s, k = 1, dentro = false) { _v.set(x, y, z).applyMatrix4(o.m); const h = azar(p.id + x)(), [a, b, c] = [_v.x, _v.y, _v.z]; if (p.unlit) return; const L = this.llamas, zz = this.zonaEnObra; if (dentro) L.mete(a, b, c, s * .8, 0, h); else { L.mete(a, b, c, s, 0, h); if (s > .25) L.mete(a + s * .2, b, c - s * .16, s * .72, 0, h * .7 + .2); for (let i = 0; i < (this.fino ? 7 : 3) * (s > .7 ? 2 : 1); i++) L.mete(a, b + s * .5, c, s * .8, 1, (h + i * .137) % 1); if (s > .3) for (let i = 0; i < 3; i++) L.mete(a, b + s, c, s * .55, 2, (h + i / 3) % 1); } L.mete(a, b + s * .5, c, Math.max(.32, s) * .9, 3, h); this.fuegos.push({ x: a, y: b + Math.max(.35, s * .9), z: c, s, k, h, zona: zz, corte: this.corteDe(p), r: 7 + 6.5 * Math.min(1.5, k), id: p.id }); }
  haz(p) { const a = p.yaw || 0; for (let i = 0; i < (this.fino ? 3 : 1); i++) this.llamas.mete(p.x + (i - 1) * .9, (p.h || 0) + (p.height || 7), p.y + (i % 2) * .7, (p.height || 7) / 3.2, 4, i * .31, Math.cos(a) * .55, Math.sin(a) * .55); }
  sueltas(o, r, x, z, R, n, pal) { for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * R, s = r.e(.25, .5), c = r.de(pal), g = r() * 6.283; o.color(c[0] * 1.5, c[1] * 1.1, c[2] * .9); o.tarjeta(10, [x + Math.cos(a) * q, .045 + r() * .01, z + Math.sin(a) * q], [Math.cos(g) * s, 0, Math.sin(g) * s], [Math.sin(g) * s, 0, -Math.cos(g) * s], [0, 1, 0], .9); } }
  /** parte móvil de una pieza: devuelve un Group y su propia obra */
  grupo(p, o) { const base = new THREE.Group(), g = new THREE.Group(), q = new Obra({ fino: this.fino }); base.applyMatrix4(o.m); base.updateMatrix(); base.matrixAutoUpdate = false; base.add(g); this.padre.add(base); q.libre(); q.corte = this.corteDe(p); const out = { g, obra: q, y0: 0, pon: (x, y, z) => { g.position.set(x, y, z); out.y0 = y; for (const m of q.mallas(this.mats)) g.add(m); } }; return out; }
  /** animación de mecanismo: fn(k) con k 0..1 suavizado; se dispara con un evento {type, id|actorId: id de la pieza} */
  anima(p, tipo, fn) { const a = { id: p.id, grupo: p.surfaceId, tipo, fn, k: p.state === 'open' ? 1 : 0, meta: p.state === 'open' ? 1 : 0, dur: 3.2 }; fn(a.k); this.anims.push(a); }

  /* ---------------------------------------------------------------- por fotograma */
  update(frame, dt) {
    if (!this.layout) return; { const R = this.ctx.game?.renderer; if (R?.bioDress) this._despeja(R.bioDress); if (R?.courts) this._patios(R.courts); if (R?.gModels) this._pelajes(R.gModels); } const F = this._frentes(frame), p = F.player || { x: 0, y: 0 }, cam = this.ctx.camera.position; this.t += dt; const u = this.mats.u; u.uT.value = F.time ?? this.t; const cal = normal(this.ctx.game?.renderer?.profileName || F.quality || this.calidad); if (cal !== this.calidad) this.setQuality(cal);
    const actual = (!this.layout.tiles && (this.zonas.get(F.zone) || this.zonas.get(alias(F.zone)))) || this._cerca(p); this.zonaAct = this.layout.zonaEn ? this.layout.zonaEn(p.x, p.y) : actual?.id; if (actual) this._obraZona(actual);
    // vecinas: se preparan a ratos (4 ms) y se enseñan al acercarse; las lejanas se ocultan
    const R = this.layout.tiles ? (this.fino ? 36 : 33) : this.fino ? 46 : 34; let pide = null; const ve = new Set(); for (const z of this.zonas.values()) { const d = Math.hypot(Math.max(z.caja.min.x - p.x, 0, p.x - z.caja.max.x), Math.max(z.caja.min.z - p.y, 0, p.y - z.caja.max.z)); if (!z.lista && d < R * 1.4 && (!pide || d < pide.d)) pide = { z, d }; const si = z === actual || d < R; if (z.grupo) z.grupo.visible = si; if (si) ve.add(z.id); } const sal = this._pp ? Math.hypot(p.x - this._pp[0], p.y - this._pp[1]) : 99; this._pp = [p.x, p.y]; this._lleg = sal > 6 ? 1.5 : Math.max(0, (this._lleg || 0) - dt);
    if (pide) this._obraZona(pide.z, pide.d < R && this._lleg > 0 ? 14 : 4);   // sólo al llegar de golpe (viaje, partida cargada) lo que ya se ve va deprisa; andando, 4 ms
    const kv = [...ve].sort().join(); if (kv !== this.kv || this.llamas.sucio) { this.kv = kv; this.llamas.sucio = true; this.llamas.sube(ve); }
    // cortes y secretos
    const ids = this.propios ? (p.inside === false ? [] : this.recortes(cam, p, dt)) : F.cutIds, cut = ids ? new Set(ids) : null; this.cortados = cut; for (const h of this.cortables.values()) { const m = cut ? (cut.has(h.id) ? 1 : 0) : h.meta; if (h.k !== m) { h.k += Math.sign(m - h.k) * Math.min(Math.abs(m - h.k), dt * 5); this.mats.corta(h.i, h.k, h.y); this.llamas.sucio = true; } }
    if (this.grietas.length) { const l = F.visibleIds || [], c = l.some((i) => String(i).startsWith('crack.')); for (const g of this.grietas) { const si = c || l.includes(g.secreta) || !!g.capa?.open; if (si !== g.ab) { g.ab = si; this.mats.oculta(this.idx.get(g.id), si); } } }
    if (this.secretos.size) { const s = F.visibleIds ? new Set(F.visibleIds) : null; for (const [id, g] of this.secretos) g.visible = !!s?.has(id); }
    // luz ambiente del agua, el humo y las hojas
    const n = F.nightK ?? (F.night ? 1 : 0), a = this.a = this.amb.avanza(this.zonaAct || F.zone, n, dt); this.luz.noche.value = n; const gr = this.ctx.game?.renderer, sol = gr?.sun; if (sol) { this.luz.sol.value.copy(sol.color).multiplyScalar(sol.intensity / 3.4); this.luz.dir.value.copy(sol.position).sub(sol.target.position).normalize(); this.luz.amb.value.copy(gr.hemi.color).lerp(gr.hemi.groundColor, .3).multiplyScalar(gr.hemi.intensity * .55); } this.luz.cielo.value.setRGB(...a.cielo); u.uBruma.value.set(a.bruma[0], a.bruma[1] + (p.h || 0) * 0, a.bruma[2], 0); u.uBrumaC.value.setRGB(...a.bc); u.uMojado.value = F.rain || 0; u.uViento.value = F.reducedMotion ? .25 : 1;
    this._lamparas(p, ve, n, dt); this.combate.update(F, dt, this.t); this.sonido.update(F); for (const e of F.events || []) { this._evento(e); if (this.combate.evento(e, F)) this.sonido.evento(e, F); } this.sacudida = this.combate.sacudida; this.man?.update(F, dt); for (const q of this.anims) if (q.k !== q.meta) { q.k += Math.sign(q.meta - q.k) * Math.min(Math.abs(q.meta - q.k), dt / q.dur); q.fn(q.k * q.k * (3 - 2 * q.k)); } void cam;
  }
  _cerca(p) { let b = null, m = 1e9; for (const z of this.zonas.values()) { const d = Math.hypot(Math.max(z.caja.min.x - p.x, 0, p.x - z.caja.max.x), Math.max(z.caja.min.z - p.y, 0, p.y - z.caja.max.z)); if (d < m) { m = d; b = z; } } return b; }
  _lamparas(p, ve, n, dt) {   // las más cercanas al centro de lo que se ve; entran y salen con suavidad
    const T = this.t, l = []; for (const f of this.fuegos) { if (!ve.has(f.zona)) continue; if (f.corte && this.mats.cortes[f.corte * 4] > .5) continue; f.d = Math.hypot(f.x - p.x, f.z - p.y) - f.k * 3; l.push(f); }
    // el farol del corredor alumbra la piedra como un brasero más (el primero de la lista); su luz de juego sólo llega a los personajes
    const J = this.ctx.game?.player, Fa = this.farol ||= { r: 8.5, k: 0, h: .37, x: 0, y: 0, z: 0, d: -99, mio: true }; Fa.k += ((J?.lampOn ? .60 * Math.max(n, .15) : 0) - Fa.k) * Math.min(1, dt * 6); if (Fa.k > .01) { Fa.x = p.x - .55; Fa.y = (p.h || 0) + 1.35; Fa.z = p.y + .55; l.push(Fa); }
    l.sort((a, b) => a.d - b.d); const NL = this.mats.nl, el = new Set(l.slice(0, NL)); this.ran ||= Array.from({ length: NL }, () => ({ f: null, k: 0 })); for (const r of this.ran) if (r.f && !el.has(r.f)) { r.k = Math.max(0, r.k - dt * 3); if (!r.k) r.f = null; } for (const f of el) { if (this.ran.some((r) => r.f === f)) continue; const r = this.ran.find((q) => !q.f); if (r) { r.f = f; r.k = this.t < .2 ? 1 : 0; } }
    const fuerza = (1.8 + 5.4 * n) * (this.hogar = (this.hogar ?? 1) + ((zona(this.zonaAct).hogar || 1) - (this.hogar ?? 1)) * Math.min(1, dt * 2)); this.ran.forEach((r, i) => { const f = r.f, P = this.mats.u.uLP.value[i], C = this.mats.u.uLC.value[i]; if (!f) { C.setRGB(0, 0, 0); return; } if (el.has(f)) r.k = Math.min(1, r.k + dt * 3); const fl = .86 + .10 * Math.sin(T * 9.1 + f.h * 40) * Math.sin(T * 5.3 + f.h * 17) + .05 * Math.sin(T * 21 + f.h * 9); P.set(f.x, f.y, f.z, f.r * (1 + (this.hogar - 1) * .45)); C.setRGB(1, .47, .155).multiplyScalar(fuerza * f.k * r.k * fl); f.fl = fl * r.k; });
    // de noche la tercera es un relleno tenue desde la cámara: despega del suelo al corredor y a quien tenga cerca (la piedra no la recibe)
    const rel = Math.max(0, (n - .25) / .75);
    this.lights.forEach((L, i) => { if (i === 2 && rel > 0) { L.position.set(p.x - 2.4, (p.h || 0) + 3.6, p.y + 2.4); L.color.setRGB(1, .80, .62); L.distance = 12; L.decay = MARCA; L.intensity = 70 * rel; return; } const f = l[i]; if (!f || f.d > f.r) { L.intensity = 0; return; } L.position.set(f.x, f.y, f.z); L.color.setRGB(1, .52, .2); L.distance = f.r * 1.3; L.decay = MARCA; L.intensity = (6 + 16 * n) * f.k * (f.fl ?? 1); });
  }
  _evento(e) { if (e.type === 'gate') { for (const a of this.anims) if (a.id === (e.id2 || e.actorId || e.id) || a.grupo === (e.actorId || e.id)) { a.meta = e.open === false ? 0 : 1; if (e.duration) a.dur = e.duration; } } else if (e.type === 'splash') this.aguas.onda(e.x, e.y, e.radius || 1); }

  /** el vestido de bioma de la Región 1 (helechos, matas, raíces, árboles, barro) no entra en las celdas que dibuja esta vista. No cambia el mundo:
      el renderizador lee una copia filtrada de los datos y al soltar la vista recupera la original */
  _despeja(D) {
    if (D === this.vestido) return; const C = this.ctx.game?.world?.g2s03, w = D?.world, b = w?.bio; if (!C?.has || w !== this.ctx.game.world) return; this.vestido = D; const mem = new Map(), W = w.W, M = 1.2;
    const dentro = (x, y) => { for (const [a, c] of [[0, 0], [M, 0], [-M, 0], [0, M], [0, -M]]) if (C.has(Math.floor(y + c) * W + Math.floor(x + a))) return true; return false; };
    const T = b.terrain.slice(), t0 = T[0] = Uint8Array.from(b.terrain[0]); for (let y = C.y0; y < C.y0 + C.h; y++) for (let x = C.x0; x < C.x0 + C.w; x++) if (C.has(y * W + x)) t0[y * W + x] = 0;
    D.bio = Object.create(b, { terrain: { value: T }, chunk: { value: (f, ix, iy) => { const d = b.chunk(f, ix, iy); if (f !== 0 || !d.props?.length) return d; let q = mem.get(d); if (!q) { const pr = d.props.filter((o) => !dentro(o.x, o.y)); mem.set(d, q = pr.length === d.props.length ? d : Object.assign(Object.create(d), { props: pr })); } return q; } } }); D.clear();
  }
  /** patios de la Región 1 que caen dentro (su colisión ya está apagada en el mundo): se alejan del renderizador, que los desmonta él mismo */
  _patios(K) {
    if (K === this.patios) return; this.patios = K; this.lejos = []; const g = this.ctx.game, C = g.world?.g2s03, W = g.world?.W; if (!C?.has) return;
    for (const c of K.rooms || []) if (C.has(Math.floor(c.room.z) * W + Math.floor(c.room.x))) { this.lejos.push([c, c.room]); c.room = Object.assign(Object.create(c.room), { x: 1e6 }); }
  }
  _repone() { for (const [c, r] of this.lejos || []) c.room = r; this.lejos = null; this.patios = null; const D = this.vestido; this.vestido = null; if (D?.bio && D.world?.bio) { D.bio = D.world.bio; D.clear?.(); } }
  /** ids de piezas altas que tapan al corredor desde la cámara; el refugio sólo desde dentro o con la grieta ya abierta */
  recortes(cam, p, dt = 0) { const R = this.propios || (this.rec ||= new Recortes(this)); return R.calcula(cam, p, dt, this.zonaAct === 'shelter' || this.grietas.some((g) => g.ab)); }
  /** el juego da direcciones (coseno, seno); la vista usa el frente (−seno, coseno). frame.yawIs = 'front' si ya vienen así */
  _frentes(F) { if (F.yawIs === 'front') return F; const f = (o) => (o && o.yaw != null ? { ...o, yaw: o.yaw - Math.PI / 2 } : o); return { ...F, player: f(F.player), actors: F.actors?.map(f), events: F.events?.map(f) }; }
  /** mandos horizontales: true los crea y enseña, false los guarda (suelta los dedos sin ejecutar). Apagados hasta que se piden */
  mandos(si = true) { if (si && !this.man) this.man = new Mandos(this); this.man?.muestra(!!si); return this.man; }
  /** superficie visible bajo un punto: 'water' | 'grass' | 'stone' | 'wood'; null fuera de lo construido */
  superficie(x, y, h = 0) { if (this.enAgua(x, y, h)) return 'water'; if (h < .6 && this._en(x, y, 'rug')) return 'dirt'; return 'stone'; }
  _en(x, y, k) { for (const p of this.planos || []) if (p.kind === k) { const c = Math.cos(p.yaw || 0), s = Math.sin(p.yaw || 0), a = x - p.x, b = y - p.y; if (Math.abs(a * c + b * s) < p.width / 2 && Math.abs(-a * s + b * c) < p.depth / 2) return true; } return false; }
  enAgua(x, y, h = 0) { if (h > .6) return false; if (this.layout?.mojado) return this.layout.mojado(x, y); return this._en(x, y, 'water'); }

  applyMood(R, fuerza = 1) { this.amb.aplica(R || this.ctx.game?.renderer, fuerza); }
  listo() { return Promise.all([this.mats.listo(), this.estatuas].filter(Boolean)); }
  setQuality(q) { const c = normal(q); if (c === this.calidad) return; this.calidad = c; this._pp = null; const l = this.layout; this._vacia(); this.llamas.dispose(); this.aguas.dispose(); this.combate.dispose(); this.mats.dispose(); this.raiz.clear(); this.ran = null; this._monta(); if (l) { const k = new Map([...(this.cortables || [])].map(([i, h]) => [i, h.k])); this.build(l); for (const [i, v] of k) { const h = this.cortables.get(i); if (h) { h.k = v; this.mats.corta(h.i, v, h.y); } } } }
  stats() { let t = 0, m = 0; this.raiz.traverse((o) => { if (o.isMesh && o.geometry.index) { m++; t += o.geometry.index.count / 3; } }); return { mallas: m, triangulos: t, fuegos: this.fuegos?.length || 0, zonas: [...(this.zonas?.values() || [])].filter((z) => z.lista).map((z) => z.id) }; }
  _vacia() { this.combate?.limpia(); for (const z of this.zonas?.values() || []) if (z.grupo) { z.grupo.traverse((o) => { if (o.isMesh && !o.userData.compartida) o.geometry.dispose(); }); z.grupo.removeFromParent(); } this.zonas = null; this.layout = null; this.kv = null; if (this.llamas) { this.llamas.d.length = 0; this.llamas.sucio = true; this.llamas.sube(null); } if (this.ran) for (const r of this.ran) { r.f = null; r.k = 0; } if (this.mats) { this.mats.cortes.fill(0); this.mats.texCortes.needsUpdate = true; } }
  /** el leopardo de la Ciudadela es dorado: se tiñe sólo su individuo (el material es una copia suya; mapas y fauna del resto del mundo no cambian) */
  _pelajes(M) {
    // mientras llega el cuerpo del Guardián no se enseña el provisional (una araña); si a los 5 s no ha llegado, se deja ver: un jefe invisible sería peor
    const J = this.ctx.game?.s03?.director?.guardian?.(), m = J && M.get(J); if (m?.fallback?.root) { this.esperaJ = (this.esperaJ ?? performance.now()); m.fallback.root.visible = performance.now() - this.esperaJ > 5000; } else this.esperaJ = null;
    const o = this.ctx.game?.s03?.director?.unit?.('leopardo'), v = o && M.get(o)?.wild; if (!v || v === this.teñido) return; this.teñido = v; v.obj.traverse((m) => { if (m.isSkinnedMesh && m.material?.color) m.material.color.setRGB(1.05, .60, .25); }); }
  dispose() { if (this.muerta) return; this.muerta = true; this._repone(); this.man?.dispose(); this.man = null; this._vacia(); this.llamas.dispose(); this.aguas.dispose(); this.combate.dispose(); this.mats.dispose(); this.amb.suelta(); this.raiz.removeFromParent(); for (const l of this.lights) l.intensity = 0; }
}
const normal = (q) => { const n = typeof q === 'string' ? q : q?.name || (typeof q === 'number' ? (q < .7 ? 'bajo' : 'alto') : 'alto'); return /bajo|medio|liger|light|low|rend|equil/.test(n) ? 'ligero' : 'alto'; };
void mat4;
