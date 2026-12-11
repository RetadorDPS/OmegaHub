/* =============================================================
   Maze Runner — Cepos del jugador (M6B-2 §31, herramientas fabricables)

   Un cepo se fabrica en el banco de la hoguera (src/data/recipes.js:
   r_cepo, r_cepo_hueso) y se usa desde la mochila: queda armado en el
   suelo, delante de ti. La primera criatura que lo pisa recibe un golpe
   fuerte, queda frenada unos segundos y el cepo se gasta.

   · Como mucho MAX armados a la vez (al poner otro se desarma el más viejo).
   · El Custodio (jefe) y las criaturas de piedra no caen en él.
   · Los compañeros y el jugador no lo disparan.
   · Se guarda en la partida (campo opcional `snares`).
   · Aquí también se clavan las antorchas fabricadas: son luces del mundo
     (game.flares, kind 'antorcha'), igual que las bengalas, pero arden
     4 minutos y asustan algo menos (TORCH.repel).
   · Mecánica original del juego: no copia ningún sistema de otro título.
   ============================================================= */

export const SNARE = { max: 3, dmg: 38, slow: 5, stagger: 1, reach: 1.05, spentLife: 12 };
/** Antorchas clavadas: son luces del mundo (game.flares, kind 'antorcha'). */
export const TORCH = { max: 3, color: 0xff9440, repel: 0.7, lightK: 10, range: 10 };

export class Snares {
  constructor(game, Flare = null, torchLife = 240) { this.game = game; this.list = []; this.version = 0; this._Flare = Flare; this._torchLife = torchLife; }

  reset() { this.list = []; this.version++; }

  /** Pone un cepo delante del jugador. Devuelve false si no hay sitio. */
  place() {
    const g = this.game, p = g.player, w = g.world;
    const x = p.x + Math.cos(p.dir) * 1.1, y = p.y + Math.sin(p.dir) * 1.1;
    const at = w.circleBlocked(p.floor, x, y, 0.35) ? { x: p.x, y: p.y } : { x, y };
    const armed = this.list.filter((s) => s.armed);
    if (armed.length >= SNARE.max) { armed[0].armed = false; armed[0].spent = SNARE.spentLife; }
    this.list.push({ x: at.x, y: at.y, floor: p.floor, armed: true, spent: 0, rot: p.dir });
    this.version++;
    g.audio?.trapClick?.();
    return true;
  }

  /** Clava una antorcha delante del jugador (luz del mundo, src/data/lights.js · antorcha). */
  plantTorch() {
    const g = this.game, p = g.player, w = g.world;
    if (!g.flares || !this._Flare) return false;
    const x = p.x + Math.cos(p.dir) * 1.0, y = p.y + Math.sin(p.dir) * 1.0;
    const at = w.circleBlocked(p.floor, x, y, 0.3) ? { x: p.x, y: p.y } : { x, y };
    const mine = g.flares.filter((f) => f.kind === 'antorcha');
    if (mine.length >= TORCH.max) mine[0].life = Math.min(mine[0].life, 0.5);
    const fl = new this._Flare(at.x, at.y, p.floor, 0, 0);
    Object.assign(fl, { life: this._torchLife || 240, kind: 'antorcha', color: TORCH.color, repel: TORCH.repel, lightK: TORCH.lightK, range: TORCH.range });
    g.flares.push(fl);
    g.audio?.click?.();
    return true;
  }

  update(dt) {
    const g = this.game;
    if (!this.list.length) return;
    for (const s of this.list) {
      if (!s.armed) { s.spent -= dt; continue; }
      for (const gr of g.grievers) {
        if (!gr.active || gr.dead || gr.floor !== s.floor || gr.bossId || gr.stone) continue;
        if (Math.hypot(gr.x - s.x, gr.y - s.y) > SNARE.reach * (gr.V?.scale || 1)) continue;
        s.armed = false; s.spent = SNARE.spentLife; this.version++;
        gr.slowT = Math.max(gr.slowT || 0, SNARE.slow);
        const killed = gr.takeHit(SNARE.dmg, s.x, s.y, g.world, SNARE.stagger, 0.2);
        g.combat?.splatter?.(gr.x, gr.y, 1, s.x, s.y, killed ? 18 : 8);
        g.audio?.trapClick?.(); g.audio?.hit?.();
        if (killed) { g.kills++; g.audio?.gdie?.(); g.onKill?.(gr); }
        g.toast?.(killed ? '🪤 El cepo ha acabado con él' : '🪤 ¡Ha caído en tu cepo! Va más lento', 2);
        g.events?.emit('snare.trigger', { killed });
        break;
      }
    }
    const n = this.list.length;
    this.list = this.list.filter((s) => s.armed || s.spent > 0);
    if (this.list.length !== n) this.version++;
  }

  armedCount() { return this.list.filter((s) => s.armed).length; }

  save() { return this.list.map((s) => ({ x: +s.x.toFixed(2), y: +s.y.toFixed(2), floor: s.floor, armed: !!s.armed, spent: +(s.spent || 0).toFixed(1), rot: +(s.rot || 0).toFixed(2) })); }

  load(d) {
    this.list = Array.isArray(d) ? d.filter((s) => s && isFinite(s.x) && isFinite(s.y)).slice(-8).map((s) => ({ x: +s.x, y: +s.y, floor: s.floor | 0, armed: !!s.armed, spent: +s.spent || 0, rot: +s.rot || 0 })) : [];
    this.version++;
  }
}

/* ---------------------------------------------------------- dibujo (three.js) */
export class SnareView {
  constructor(THREE, scene) {
    this.THREE = THREE; this.scene = scene; this.meshes = new Map();
    const iron = new THREE.MeshStandardMaterial({ color: 0x5a5852, roughness: 0.55, metalness: 0.6 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.8, metalness: 0.3 });
    this.mats = { iron, dark };
    this.geo = {
      ring: new THREE.TorusGeometry(0.34, 0.03, 5, 18),
      plate: new THREE.CylinderGeometry(0.12, 0.12, 0.02, 10),
      tooth: new THREE.ConeGeometry(0.025, 0.08, 4),
      spring: new THREE.BoxGeometry(0.5, 0.025, 0.05),
    };
  }

  _make() {
    const T = this.THREE, g = new T.Group(), G = this.geo, M = this.mats;
    const jaws = [];
    for (const side of [1, -1]) {
      const j = new T.Group();
      const ring = new T.Mesh(G.ring, M.iron); ring.scale.set(1, 0.5, 1); ring.rotation.x = Math.PI / 2;
      j.add(ring);
      for (let k = 0; k < 6; k++) {
        const a = (k / 5 - 0.5) * 2.2, t = new T.Mesh(G.tooth, M.iron);
        t.position.set(Math.sin(a) * 0.3, 0.04, Math.cos(a) * 0.15 * side); t.rotation.x = side * -0.3;
        j.add(t);
      }
      j.userData.side = side; jaws.push(j); g.add(j);
    }
    const plate = new T.Mesh(G.plate, M.dark); plate.position.y = 0.01; g.add(plate);
    const spring = new T.Mesh(G.spring, M.dark); spring.position.y = 0.015; g.add(spring);
    g.userData.jaws = jaws;
    this.scene.add(g);
    return g;
  }

  _torch() {
    const T = this.THREE, g = new T.Group();
    if (!this.geo.stick) {
      this.geo.stick = new T.CylinderGeometry(0.035, 0.045, 1.1, 6);
      this.geo.wrap = new T.CylinderGeometry(0.07, 0.055, 0.18, 7);
      this.geo.flame = new T.ConeGeometry(0.09, 0.32, 7);
      this.mats.wood = new T.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.9 });
      this.mats.cloth = new T.MeshStandardMaterial({ color: 0x2a1c12, roughness: 1 });
      this.mats.flame = new T.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, depthWrite: false });
    }
    const st = new T.Mesh(this.geo.stick, this.mats.wood); st.position.y = 0.55; st.rotation.z = 0.08; g.add(st);
    const wr = new T.Mesh(this.geo.wrap, this.mats.cloth); wr.position.set(0.045, 1.1, 0); g.add(wr);
    const fl = new T.Mesh(this.geo.flame, this.mats.flame); fl.position.set(0.05, 1.33, 0); g.add(fl);
    g.userData.flame = fl;
    this.scene.add(g);
    return g;
  }

  /** Yunque de forja: tocón de madera, cuerpo de hierro con cuerno y un
      martillo apoyado. Hace visible la estación «forja» fuera del Área. */
  _anvil() {
    const T = this.THREE, g = new T.Group(), M = this.mats;
    if (!this.geo.stump) {
      this.geo.stump = new T.CylinderGeometry(0.36, 0.42, 0.5, 9);
      this.geo.body = new T.BoxGeometry(0.62, 0.2, 0.28);
      this.geo.waist = new T.BoxGeometry(0.34, 0.14, 0.2);
      this.geo.horn = new T.ConeGeometry(0.1, 0.34, 6);
      this.geo.handle = new T.CylinderGeometry(0.02, 0.02, 0.42, 5);
      this.geo.head = new T.BoxGeometry(0.16, 0.08, 0.08);
      M.wood = M.wood || new T.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.9 });
      M.anvil = new T.MeshStandardMaterial({ color: 0x3c3a38, roughness: 0.4, metalness: 0.75 });
    }
    const st = new T.Mesh(this.geo.stump, M.wood); st.position.y = 0.25; g.add(st);
    const w = new T.Mesh(this.geo.waist, M.anvil); w.position.y = 0.57; g.add(w);
    const b = new T.Mesh(this.geo.body, M.anvil); b.position.y = 0.74; g.add(b);
    const h = new T.Mesh(this.geo.horn, M.anvil); h.rotation.z = -Math.PI / 2; h.position.set(0.47, 0.76, 0); g.add(h);
    const hd = new T.Mesh(this.geo.handle, M.wood); hd.rotation.z = 1.2; hd.position.set(-0.2, 0.9, 0.08); g.add(hd);
    const hh = new T.Mesh(this.geo.head, M.dark); hh.position.set(-0.38, 0.84, 0.08); g.add(hh);
    this.scene.add(g);
    return g;
  }

  update(game, floor, anvilList = null) {
    // yunques de forja (fijos; se dibujan solo los cercanos)
    if (anvilList?.length) {
      this.anvils = this.anvils || new Map();
      if (this._anvSrc !== anvilList) { for (const m of this.anvils.values()) this.scene.remove(m); this.anvils.clear(); this._anvSrc = anvilList; }
      const p = game.player;
      for (const a of anvilList) {
        const near = a.floor === floor && Math.hypot(a.x - p.x, a.y - p.y) < 45;
        let m = this.anvils.get(a.id);
        if (!m && !near) continue;
        if (!m) { m = this._anvil(); m.position.set(a.x, 0, a.y); m.rotation.y = (a.x * 7.3 + a.y) % 6.28; this.anvils.set(a.id, m); }
        m.visible = near;
      }
    }
    // antorchas clavadas (luces del mundo)
    this.torches = this.torches || new Map();
    const tseen = new Set(), now = performance.now() * 0.001;
    for (const f of game.flares || []) {
      if (f.kind !== 'antorcha') continue;
      let m = this.torches.get(f);
      if (!m) { m = this._torch(); this.torches.set(f, m); }
      tseen.add(f);
      m.visible = f.floor === floor;
      m.position.set(f.x, 0, f.y);
      const k = Math.max(0.2, f.intensity ?? 1), fl = m.userData.flame;
      fl.scale.set(k * (0.9 + 0.1 * Math.sin(now * 13 + f.x)), k * (0.85 + 0.25 * Math.sin(now * 9.3 + f.y)), k);
    }
    for (const [f, m] of this.torches) if (!tseen.has(f)) { this.scene.remove(m); this.torches.delete(f); }
    const list = game.snares?.list || [], seen = new Set();
    for (const s of list) {
      let m = this.meshes.get(s);
      if (!m) { m = this._make(); this.meshes.set(s, m); }
      seen.add(s);
      m.visible = s.floor === floor;
      m.position.set(s.x, 0.02, s.y);
      m.rotation.y = -(s.rot || 0);
      // armado: mandíbulas abiertas y planas; disparado: cerradas hacia arriba
      for (const j of m.userData.jaws) j.rotation.x = s.armed ? 0 : j.userData.side * 1.25;
    }
    for (const [s, m] of this.meshes) if (!seen.has(s)) { this.scene.remove(m); this.meshes.delete(s); }
  }

  hideAll() { for (const mp of [this.meshes, this.torches, this.anvils]) for (const m of (mp || new Map()).values()) m.visible = false; }
}
