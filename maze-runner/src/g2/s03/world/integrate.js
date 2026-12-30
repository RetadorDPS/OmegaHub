/* =============================================================
   G2 · Sector 3 · puente entre el juego y la vista (Claude 1).

   Lo usa render3d.js (un único objeto por Renderer):
     · `sync(game)`            crea / destruye la vista con el mundo
     · `preUpdate(game, dt)`   antes de player.update: rumbo relativo a la pantalla
     · `camera(R, game, dt)`   cámara diagonal (devuelve true si manda ella)
     · `frame(game, dt)`       cortes, secretos, eventos → view.update; ambiente
     · `lights`                luces virtuales para Renderer._allocLights

   Cámara diagonal (CLAUDE-1 §A2): 50° hacia abajo, azimut 45° (la pantalla
   «arriba» = noreste), el corredor ≈ 12 % del alto útil. El movimiento es
   relativo a la pantalla y no depende de la mirada ni de la puntería; no hay
   giro automático al invertir el rumbo. Sigue con amortiguación y una leve
   anticipación, se abre para el Guardián y se funde con la cámara normal al
   salir del bloque.
   ============================================================= */
import { aplicaAccion } from '../view/enlace.js';
import { leeJuego } from '../view/controles.js';
import * as THREE from '../../../../vendor/three.module.js';
import './adapta-materiales.js';   // A5: archivo único → fotos PBR de 512
import { createS03View } from '../view/index.js';
import { buildViewLayout } from './pieces.js';

export const CAM = {
  pitch: 50 * Math.PI / 180,        // hacia abajo
  pitchMax: 80 * Math.PI / 180,     // junto a los bordes del bloque, para no salir sobre la masa de fuera
  azimuth: -Math.PI / 4,            // la pantalla «arriba» mira al noreste (x+, y−)
  fov: 45,
  charFrac: 0.13,                   // alto del corredor / alto útil de la pantalla
  bossWide: 1.45,                   // se abre en la plaza del Guardián
  follow: 5.5,                      // 1/s de amortiguación
  lead: 0.32,                       // s de anticipación con la velocidad
  focus: 0.42, focusMax: 3,         // en combate, el encuadre se adelanta hacia el enemigo (hasta 3 m)
};
const H_CHAR = 1.8;
const _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();

const TOUCH = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || /[?&]mandos=1/.test(window.location?.search || ''));

export class S03Bridge {
  constructor(R) { this.R = R; this.world = null; this.view = null; this.k = 0; this.events = []; this.cut = new Set(); this.lights = []; this._pos = null; }

  /* ------------------------------------------------------------ ciclo de vida */
  sync(game) {
    const w = game.world;
    if (w === this.world) return this.view;
    this.dispose(); this.world = w;
    if (!w?.g2s03 || game.attract) return null;
    const V = buildViewLayout(w); if (!V) return null;
    this.V = V; this.L = w.g2s03;
    this._index(V);
    const R = this.R;
    try {
      this.view = createS03View({ scene: R.scene, camera: R.camera, renderer: R.renderer, game, hudRoot: null, emitAction: (a) => aplicaAccion(game.input, a), quality: R.profileName || R.profile?.name || R.quality || 'alto' });
      // el trazado compuesto por la vista (adaptaS03, calculado con el mundo: sus estorbos ya chocan); si no, el de respaldo
      const lay = w.g2s03.view || V.layout;
      this.cuttables = this.view.build(lay);
      if (w.g2s03.view) this._indexCuttables(this.cuttables);
      this.lights = this.view.lights || [];
    } catch (e) { console.error('G2 S03: vista', e); this.view = null; }
    // A5 · red de seguridad: un suelo oscuro bajo todo el bloque, 1,2 m por debajo (más hondo que el agua más profunda).
    // Si la vista deja un hueco (una cara sin dibujar, una zona aún preparándose), se ve piedra en sombra y no el cielo.
    const b = this.view && w.blocks?.find((q) => q.sector === 3);
    if (b) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshLambertMaterial({ color: 0x2b2724 }));
      m.rotation.x = -Math.PI / 2; m.position.set(b.x0 + b.w / 2, -1.2, b.y0 + b.h / 2); m.name = 'g2s03-suelo-seguro';
      m.matrixAutoUpdate = false; m.updateMatrix(); R.scene.add(m); this._suelo = m;
    }
    return this.view;
  }
  dispose() { if (this._suelo) { this._suelo.removeFromParent(); this._suelo.geometry.dispose(); this._suelo.material.dispose(); this._suelo = null; } this._man = false; { const sc = this.R.sun?.shadow?.camera; if (sc && sc.right !== 75) { sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.updateProjectionMatrix(); } } try { this.view?.dispose(); } catch (e) { console.error(e); } this.view = null; this.world = null; this.lights = []; this.k = 0; this._pos = null; }

  /** rejilla de lo que se puede recortar: celda → [{ id, b (base), t (tope) }] */
  _index(V) {
    const L = this.L, W = this.world.W, cell = new Map();
    const put = (x, y, e) => { const k = y * W + x; let a = cell.get(k); if (!a) cell.set(k, a = []); a.push(e); };
    const rect = (id, x0, y0, x1, y1, b, t, extra) => { for (let y = Math.floor(y0); y < Math.ceil(y1); y++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) put(x, y, { id, b, t, ...extra }); };
    const byId = new Map(V.layout.pieces.map((p) => [p.id, p]));
    const grouped = new Set(); for (const G of V.groups) for (const m of G.members) grouped.add(m);
    // grupos (terrazas, tableros de soportal, techo del refugio) por su rectángulo
    for (const G of V.groups) {
      const p = byId.get(G.id);
      if (p?.kind === 'bridge') { rect(G.id, G.x0, G.y0, G.x1, G.y1, (p.h || 0) - (p.height || 1) - 0.4, G.top, { bridge: true }); continue; }
      rect(G.id, G.x0, G.y0, G.x1, G.y1, 0, G.top, G.refuge ? { refuge: true } : null);
    }
    for (const p of V.layout.pieces) {
      if (grouped.has(p.id) || p.surfaceId && byId.has(p.surfaceId)) continue;
      if (p.kind === 'wall' || p.kind === 'gate' || p.kind === 'portcullis' || p.kind === 'buttress' || p.kind === 'statue' || p.kind === 'column') {
        const c = Math.abs(Math.cos(p.yaw || 0)), s = Math.abs(Math.sin(p.yaw || 0)), w = p.width || 1, d = p.depth || w;
        const hx = (w * c + d * s) / 2, hy = (w * s + d * c) / 2;
        rect(p.id, p.x - hx, p.y - hy, p.x + hx, p.y + hy, p.h || 0, (p.h || 0) + (p.height || 3), p.zone === 'shelter' ? { refuge: true } : null);
      } else if (p.kind === 'curve') {
        const r = p.width / 2, a0 = (p.yaw || 0) + Math.PI / 2 - p.arc / 2;
        for (let y = Math.floor(p.y - r - 2); y <= p.y + r + 2; y++) for (let x = Math.floor(p.x - r - 2); x <= p.x + r + 2; x++) {
          const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y, d = Math.hypot(dx, dy); if (d < r - 0.8 || d > r + (p.depth || 2) + 0.8) continue;
          let a = Math.atan2(dy, dx) - a0; a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); if (a > p.arc) continue;
          put(x, y, { id: p.id, b: 0, t: p.height || 7 });
        }
      }
    }
    this.cellIdx = cell; void L;
  }

  /** rejilla de recorte a partir de lo que la vista declara recortable (trazado de adaptaS03) */
  _indexCuttables(map) {
    const W = this.world.W, cell = new Map();
    const put = (x, y, e) => { const k = y * W + x; let a = cell.get(k); if (!a) cell.set(k, a = []); a.push(e); };
    for (const [id, h] of map) {
      const p = h.piece || {}, b = p.h || 0, t = b + (p.height || 3), ref = p.zone === 'shelter' || !!p.secreta;
      const e = { id, b: p.kind === 'puente' ? b - 3.5 : b, t, refuge: ref };
      if (p.techos?.length) { for (const r of p.techos) { const [x0, y0, x1, y1] = Array.isArray(r) ? r : [r.x0, r.y0, r.x1, r.y1]; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) put(x, y, e); } continue; }
      let cx = p.x, cy = p.y, w = p.width || 1, d = p.depth || w, yaw = p.yaw || 0;
      if (p.kind === 'curve' && p.cx != null) { cx = p.cx; cy = p.cy; w = p.cw || 6; d = p.cd || 6; yaw = 0; }
      const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = (w * c + d * s) / 2, hy = (w * s + d * c) / 2;
      for (let y = Math.floor(cy - hy); y < Math.ceil(cy + hy); y++) for (let x = Math.floor(cx - hx); x < Math.ceil(cx + hx); x++) put(x, y, e);
    }
    // lo que cuelga de una pieza recortable (árboles y faroles sobre la masa, estandartes…) tapa con su propia altura
    for (const p of this.world.g2s03.view?.pieces || []) {
      const h = p.surfaceId && map.get(p.surfaceId); if (!h || map.has(p.id) || !(p.height > 1.4)) continue;
      const b = p.h || 0, e = { id: p.surfaceId, b, t: b + p.height, refuge: p.zone === 'shelter' }, w = p.width || 1, d = p.depth || w, yaw = p.yaw || 0;
      const c = Math.abs(Math.cos(yaw)), sn = Math.abs(Math.sin(yaw)), hx = (w * c + d * sn) / 2, hy = (w * sn + d * c) / 2;
      for (let y = Math.floor(p.y - hy); y < Math.ceil(p.y + hy); y++) for (let x = Math.floor(p.x - hx); x < Math.ceil(p.x + hx); x++) put(x, y, e);
    }
    this.cellIdx = cell;
  }

  /* ------------------------------------------------------------ dentro / fuera */
  inside(game) { const p = game.player, L = this.world?.g2s03; return !!(L && this.view && p.floor === 0 && L.inBlock(Math.floor(p.x), Math.floor(p.y)) && !game.intro); }
  _mode(game) { const p = game.player; return this.inside(game) && !(p.weapon === 'bow' && (p.draw || 0) > 0) && !this.R.inspect && !game.escape?.active && !game.cine; }

  /** antes de mover al corredor: el joystick se lee respecto a la pantalla (azimut fijo) */
  preUpdate(game, dt) {
    const p = game.player; if (!p) return;
    const on = this._mode(game);
    p.camFree = on && this.k > 0.5;
    if (p.camFree) {
      // la mirada arrastrada no gira el mundo: el rumbo de la cámara es fijo
      game.input?.consumeLookX?.(); game.input?.consumeLookY?.();
      p.dir = p.inRef = p._dirSeen = CAM.azimuth; p.pitch = 0; p.turnTarget = null;
      this._wasAim = false;
    } else if (this.inside(game) && p.weapon === 'bow' && (p.draw || 0) > 0 && !this._wasAim) {
      // al tensar, la mira empieza hacia donde mira el cuerpo (no hacia el noreste de la pantalla)
      this._wasAim = true; if (p.body != null) { p.dir = p.inRef = p._dirSeen = p.body; }
    }
    void dt;
  }

  /* ------------------------------------------------------------ cámara */
  /** cámara diagonal; mezcla con la pose que ya calculó render3d. true = no hace falta _camSafe */
  camera(R, game, dt, pz) {
    const want = this._mode(game) ? 1 : 0;
    this.k += (want - this.k) * Math.min(1, dt * (want ? 2.6 : 3.2));
    if (Math.abs(want - this.k) < 0.002) this.k = want;
    if (this.k <= 0) { this._pos = null; return false; }
    const p = game.player, cam = R.camera;
    // alto útil: el corredor ocupa charFrac del alto visible a la distancia del brazo
    const boss = this.L.zoneAt(Math.floor(p.x), Math.floor(p.y)) === 'plaza' && !!game.s03?.director?.fight;
    const span = H_CHAR / CAM.charFrac * (boss ? CAM.bossWide : 1);
    const D = span / (2 * Math.tan(CAM.fov * Math.PI / 360));
    // objetivo: el pecho, con anticipación según la velocidad
    const vx = p.vx ?? (this._lx != null ? (p.x - this._lx) / Math.max(dt, 1e-3) : 0), vy = p.vy ?? (this._ly != null ? (p.y - this._ly) / Math.max(dt, 1e-3) : 0);
    this._lx = p.x; this._ly = p.y;
    const sp = Math.hypot(vx, vy), lk = Math.min(1, sp / 6) * CAM.lead;
    // en combate (el Guardián o la criatura fijada), el encuadre se adelanta hacia ella: no se queda pegada al borde
    const D2 = game.s03?.director, foe = boss ? D2?.guardian?.() : (p.lockOn && !p.lockOn.dead ? p.lockOn : null);
    let ox = 0, oz = 0;
    if (foe && !foe.dead) { const ex = foe.x - p.x, ez = foe.y - p.y, el = Math.hypot(ex, ez); if (el > 0.5 && el < 16) { const m = Math.min(CAM.focusMax, el * CAM.focus) / el; ox = ex * m; oz = ez * m; } }
    const fo = this._fo || (this._fo = { x: 0, z: 0 }), fk = 1 - Math.exp(-dt * 2.2); fo.x += (ox - fo.x) * fk; fo.z += (oz - fo.z) * fk;
    const tx = p.x + vx * lk + fo.x, ty = (pz || 0) + 1.15, tz = p.y + vy * lk + fo.z;
    if (!this._pos || this._jump(tx, tz)) this._pos = { x: tx, y: ty, z: tz };
    const f = 1 - Math.exp(-dt * CAM.follow);
    this._pos.x += (tx - this._pos.x) * f; this._pos.z += (tz - this._pos.z) * f; this._pos.y += (ty - this._pos.y) * Math.min(1, f * 1.6);
    const A = CAM.azimuth, fx = Math.cos(A), fz = Math.sin(A);
    // A5: la cámara no sale del bloque. Junto a los bordes oeste y sur quedaba sobre la masa de la R1 (sin caras hacia
    // la Ciudadela): se veía el vacío a través de ella. Ahí se empina (hasta 80°) para quedarse dentro, de forma suave.
    if (this._blkW !== game.world) { this._blkW = game.world; this._blk = game.world.blocks?.find((q) => q.sector === 3) || null; }
    const blk = this._blk;
    let pt = CAM.pitch;
    if (blk && this.inside(game)) {
      const m = 0.8, bx = -fx, bz = -fz;   // hacia la cámara
      let a = Infinity;
      if (bx < 0) a = Math.min(a, (this._pos.x - (blk.x0 + m)) / -bx); else if (bx > 0) a = Math.min(a, (blk.x0 + blk.w - m - this._pos.x) / bx);
      if (bz < 0) a = Math.min(a, (this._pos.z - (blk.y0 + m)) / -bz); else if (bz > 0) a = Math.min(a, (blk.y0 + blk.h - m - this._pos.z) / bz);
      if (Math.cos(pt) * D > a) pt = Math.acos(Math.max(Math.cos(CAM.pitchMax), Math.min(1, Math.max(0, a) / D)));
    }
    // se empina al momento (el objetivo ya va suavizado) y vuelve a 50° con calma
    this._pt = this._pt == null || this.k < 0.05 || pt > this._pt ? pt : this._pt + (pt - this._pt) * (1 - Math.exp(-dt * 4));
    const ch = Math.cos(this._pt), sh = Math.sin(this._pt);
    let cx = this._pos.x - fx * ch * D, cy = this._pos.y + sh * D, cz = this._pos.z - fz * ch * D;
    // nunca dentro de un muro alto de fuera del bloque (la R1 llega a 16 u): sube por encima
    const w = game.world, ix = Math.floor(cx), iy = Math.floor(cz);
    if (ix >= 0 && iy >= 0 && ix < w.W && iy < w.H) { const i = iy * w.W + ix; if (w.grid[0][i] === 1) cy = Math.max(cy, (w.wallH[0][i] || 54) / 16 + 1.2); }
    // mezcla con la pose normal
    const k = this.k * this.k * (3 - 2 * this.k);
    _e.set(-this._pt, -A - Math.PI / 2, 0, 'YXZ'); _qa.setFromEuler(_e);
    _q.copy(cam.quaternion);
    cam.position.set(cam.position.x + (cx - cam.position.x) * k, cam.position.y + (cy - cam.position.y) * k, cam.position.z + (cz - cam.position.z) * k);
    cam.quaternion.copy(_q.slerp(_qa, k));
    const fov = R.camera.fov + (CAM.fov - R.camera.fov) * k;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (cam.near !== 0.3 && k > 0.9) { cam.near = 0.3; cam.updateProjectionMatrix(); }
    R.charGroup.visible = true;
    this.camStats = { D, k, boss: !!boss };
    return k > 0.98;
  }
  _jump(x, z) { return Math.hypot(x - this._pos.x, z - this._pos.z) > 12; }

  /* ------------------------------------------------------------ por fotograma */
  frame(game, dt) {
    if (!this.view) return;
    const p = game.player, L = this.L, R = this.R;
    const zone = this.V.zoneAt(p.x, p.y);
    const found = game.g2?.s03?.found || {};
    // recortes: lo alto que queda entre la cámara y el corredor (tres rayos: cabeza, cintura y pies ensanchados)
    const cut = this._cuts(game, found);
    // secretos: el refugio se enseña al descubrir la grieta
    const visibleIds = [];
    if (found.grieta) for (const q of (this.world.g2s03.view || this.V.layout).pieces) if (q.secret) visibleIds.push(q.id);
    // mandos horizontales de la vista (Claude 2) sólo con pantalla táctil, dentro de la Ciudadela y jugando
    if (this.view?.mandos) { const m = this.k > 0.5 && game.state === 'play' && TOUCH(); if (m !== !!this._man) { this._man = m; this.view.mandos(m); } }
    // sombra del sol más nítida dentro del sector (±30 u con el mismo mapa)
    { const sc = R.sun?.shadow?.camera, wsz = this.k > 0.5 ? 30 : 75; if (sc && sc.right !== wsz) { sc.left = -wsz; sc.right = wsz; sc.top = wsz; sc.bottom = -wsz; sc.updateProjectionMatrix(); } }
    const actors = [];
    for (const g of game.grievers || []) { if (g.dead || (g.floor || 0) !== 0 || !L.inBlock(Math.floor(g.x), Math.floor(g.y))) continue; actors.push({ id: g.id, kind: g.kind, species: g.g2boss || g.spec || g.form || g.species || g.kind, variant: g.variant, x: g.x, y: g.y, h: g.z || 0, yaw: Math.atan2(g.fy || 0, g.fx || 1), atk: g.atk ? { phase: g.atk.phase, kind: g.atk.kind } : null, dead: !!g.dead });
      const a = g.atk, key = g.id + ':' + (a ? a.phase + (a.kind || '') : '-');
      if (a && !g._brain && this._atkSeen?.get(g.id) !== key) {   // el Guardián manda sus propios avisos con forma
        (this._atkSeen ||= new Map()).set(g.id, key);
        if (a.phase === 'wind') this.events.push({ id: 'e' + (++this._eid || (this._eid = 1)), type: 'windup', actorId: g.id, x: g.x, y: g.y, h: g.z || 0, yaw: Math.atan2(a.dy || 0, a.dx || 1), radius: a.dist || 2, arc: 1.2, delay: 0, duration: a.wind || 0.6, surfaceId: null });
        if (a.phase === 'strike') this.events.push({ id: 'e' + (++this._eid), type: 'strike', actorId: g.id, x: g.x, y: g.y, h: g.z || 0, yaw: Math.atan2(a.dy || 0, a.dx || 1), radius: a.dist || 2, arc: 1.2, delay: 0, duration: a.dur || 0.3, surfaceId: null });
      } else if (!a) this._atkSeen?.delete(g.id);
    }
    const frame = {
      zone, time: game.time, night: (typeof game.isNight === 'function' ? game.isNight() : !!game.isNight) || (game.dayFactor ?? 1) < 0.35, nightK: 1 - Math.max(0, Math.min(1, ((game.dayFactor ?? 1) - 0.2) / 0.6)),
      player: { x: p.x, y: p.y, h: p.z || 0, yaw: p.body ?? p.dir, inside: this.inside(game) },
      actors, cutIds: [...cut], visibleIds, events: this.events.splice(0), quality: R.profileName || R.profile?.name || 'alto', rain: R._rainK || 0, reducedMotion: !!R.reducedMotion,
    };
    // barra del Guardián en los mandos táctiles (el resto del HUD, como siempre, sale de la partida)
    const boss = game.s03?.director?.bossHud?.();
    if (boss && this._man) frame.hud = { ...leeJuego(game), boss };
    this.lastFrame = frame;
    try { this.view.update(frame, dt); } catch (e) { if (!this._err) { this._err = 1; console.error('G2 S03: update', e); } }
  }
  /** tras _updateAtmosphere: el ambiente de la zona sólo con el corredor dentro */
  mood(game) { if (this.view && this.inside(game)) try { this.view.applyMood(this.R, this.k); } catch (e) { if (!this._err2) { this._err2 = 1; console.error(e); } } }
  /** evento para la vista (gate, discover, splash…) */
  emit(e) { this.events.push({ id: 'e' + (++this._eid || (this._eid = 1)), delay: 0, ...e }); }

  _cuts(game, found) {
    const out = this.cut; out.clear();
    if (!this.cellIdx || this.k < 0.05) return out;
    const p = game.player, cam = this.R.camera, W = this.world.W, pz = p.z || 0;
    const inRefuge = this.L.zoneAt(Math.floor(p.x), Math.floor(p.y)) === 'refugio';
    const rays = [[0, 1.6], [0, 0.9], [-0.55, 0.2], [0.55, 0.2]];
    const rx = -Math.sin(CAM.azimuth), rz = Math.cos(CAM.azimuth);   // a la derecha de la pantalla
    for (const [side, hh] of rays) {
      const ox = p.x + rx * side, oy = pz + hh, oz = p.y + rz * side;
      const dx = cam.position.x - ox, dy = cam.position.y - oy, dz = cam.position.z - oz, len = Math.hypot(dx, dy, dz), n = Math.ceil(len / 0.45);
      for (let s = 1; s <= n; s++) {
        const t = s / n, x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
        if (y > 12) break;
        const a = this.cellIdx.get(Math.floor(z) * W + Math.floor(x)); if (!a) continue;
        for (const e of a) {
          if (y < e.b || y > e.t + 0.2) continue;
          if (e.refuge && !inRefuge && !found.grieta) continue;     // el refugio no se abre desde fuera antes de descubrirlo
          if (e.t <= pz + 0.3) continue;                            // lo que está por debajo de los pies no tapa
          out.add(e.id);
        }
      }
    }
    return out;
  }

}
