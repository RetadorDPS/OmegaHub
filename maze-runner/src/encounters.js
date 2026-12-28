/* =============================================================
   Misión 6C (E2, §15) — Director de encuentros dinámicos.

   No crea criaturas ni las teletransporta: elige criaturas REALES que ya
   están despiertas fuera de tu vista (25–90 m, sin línea de visión) y les
   da un motivo para cruzarse contigo cuando llevas un rato sin nada:

     · paso      una manada o un grupo de presas cruza cerca, de camino;
     · caza      un depredador con hambre sale tras una presa que anda cerca
                 (la caza la resuelve src/ecology.js, con sus límites);
     · olfato    un depredador o un carroñero te ha olido y viene a mirar;
     · disputa   una criatura entra en el terreno de su rival (ecology._rivals).

   Reglas: sólo en las Ruinas Exteriores (criaturas con especie), sólo en el
   anfitrión (src/fauna.js), con un tope de un encuentro cada 60–90 s, nunca
   con una persecución en marcha ni en un refugio, menos en Fácil y más de
   noche. Respeta la correa del sector (src/expansion.js LEASH).
   ============================================================= */
import { SPECIES, profileOf } from './data/species.js';
import { DIET, RIVALS, SCAVENGERS } from './data/ecology.js';

const QUIET = 70;          // s sin nada cerca antes de mover algo
const NEAR_R = 18;         // «algo cerca»: una criatura despierta a menos de esto
const LEASH = 32;          // un poco menos que la correa de src/expansion.js
const PRED = new Set(Object.keys(DIET));

const alive = (g) => g && !g.dead && g.active !== false && !g.parked && !g.dormant;

export class Encounters {
  constructor(game, fauna) {
    this.game = game; this.fauna = fauna;
    this.lastNear = 0; this.cd = 0;
    this.metrics = { events: {}, total: 0, skipped: 0, last: null, log: [] };
  }

  /** Destino que el director le dio (behaviors.speciesWander lo sigue en calma). */
  goal(g) {
    const D = g.dirGoal;
    if (!D) return null;
    const t = this.game.time;
    if (t > D.until || g.state !== 0 || g.foe || g.ecoFlee || Math.hypot(g.x - D.x, g.y - D.y) < 2) { g.dirGoal = null; return null; }
    if (D.post) g.posture = D.post;
    return { x: D.x, y: D.y };
  }

  // Cuando cae el cazador, sólo una presa viva y herida que estaba
  // huyendo de él puede iniciar el encuentro. No se genera ningún animal.
  afterKill(hunter) {
    const {player:p,world:w,time,wx} = this.game;
    if (!p || !wx || this.trail || this.game.coop?.active || p.floor!==hunter.floor) return;
    const prey=this.game.grievers.find(o=>alive(o) && SPECIES[o.spec]?.critter && o.floor===p.floor &&
      o.hp>0 && o.hp<o.maxHp && (o.ecoFlee?.from===hunter || (hunter._ecoPrey===o && time-hunter.foeT<12)) &&
      Math.hypot(o.x-p.x,o.y-p.y)<22 && !wx.state.enc?.['rescue_'+o.sid]);
    if (!prey) return;
    prey.ecoFlee=null;
    this.fauna.eco?.flee(prey,{x:p.x,y:p.y,floor:p.floor,light:true},4);
    this.trail={prey,hp:prey.hp,x:prey.x,y:prey.y,until:time+65,seen:0};
    this.game.toast?.('La presa sigue viva. Dale espacio y observa adónde va.',4);
  }

  follow(dt) {
    const q=this.trail, {player:p,time,world:w,wx}=this.game;
    if(!q)return;
    const o=q.prey, d=Math.hypot(o.x-p.x,o.y-p.y);
    if (!alive(o)||o.hp<q.hp||time>q.until||p.floor!==o.floor||d>42||p.health<=0) {this.trail=null;return;}
    if(d<3 || d>18 || !w.hasLineOfSight(o.floor,p.x,p.y,o.x,o.y,d+1))return;
    q.seen+=dt;
    if(q.seen<6 || Math.hypot(o.x-q.x,o.y-q.y)<4)return;
    this.trail=null;
    const key='rescue_'+o.sid;
    const enc=wx.state.enc ||= {};
    if(enc[key])return;
    enc[key]=true;
    const stash=w.pop?.stashes?.filter(s=>s.sid===o.sid&&!wx.state.stash?.[s.id]&&s.floor===o.floor)
      .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
    const dir=stash?['este','sureste','sur','suroeste','oeste','noroeste','norte','noreste'][(8+Math.round(Math.atan2(stash.y-p.y,stash.x-p.x)*4/Math.PI))%8]:'';
    const msg='Rastro de confianza · '+SPECIES[o.spec].name+'. '+(dir?'Hay restos de un alijo al '+dir+'.':'La criatura se pierde en el laberinto.');
    this.game.progress?.discover?.(key,msg,45);
    this.game.toast?.(msg,5);
  }

  update(dt) {
    const game = this.game, p = game.player, w = game.world;
    if (!p || !w?.sectors || !this.fauna.pop) return;
    this.follow(dt);
    const t = game.time;
    // ¿hay algo cerca (o una persecución)? entonces no hace falta nada
    let busy = false;
    for (const g of game.grievers) {
      if (!alive(g) || g.floor !== p.floor) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d < NEAR_R || (g.state === 1 && d < 50)) { busy = true; break; }
    }
    if (busy || this.lastNear == null) this.lastNear = t;
    if (t < this.cd) return;
    const night = !!game.isNight;
    const diff = game.difficulty || 'normal';
    const quiet = (p.health < (p.maxHealth||100)*.35 ? QUIET*1.6 : p.level>=6 ? 52 : QUIET) * (diff === 'facil' ? 1.4 : 1) * (night ? 0.8 : 1);
    if (t - this.lastNear < quiet) return;
    if (game.wx?.refugeAt?.(p.floor, p.x, p.y, 2) || p.health <= 0) return;
    if (!this._inExpansion(p)) return;
    if(p.health<(p.maxHealth||100)*.25 || this.trail || p.resting)return;
    const ev = this._pick(night);
    this.cd = t + (ev ? 60 + Math.random() * 30 : 12);
    if (!ev) { this.metrics.skipped++; return; }
    this.lastNear = t;   // da tiempo a que llegue
    this.metrics.total++;
    this.metrics.events[ev.kind] = (this.metrics.events[ev.kind] || 0) + 1;
    this.metrics.last = { kind: ev.kind, spec: ev.spec, t: Math.round(t) };
    this.metrics.log.push(this.metrics.last); if (this.metrics.log.length > 20) this.metrics.log.shift();
  }

  _inExpansion(p) {
    const w = this.game.world;
    return w.sectors.some((s) => s.floor === p.floor && p.x >= s.rect.x0 && p.y >= s.rect.y0 && p.x < s.rect.x0 + s.rect.w && p.y < s.rect.y0 + s.rect.h);
  }

  /** Criaturas despiertas fuera de tu vista que pueden moverse. */
  _cands() {
    const game = this.game, p = game.player, w = game.world, out = [];
    for (const g of game.grievers) {
      if (!alive(g) || !g.spec || g.floor !== p.floor) continue;
      const S = SPECIES[g.spec];
      if (S.sessile || g.sleeping || g.stone || g.guardian || g.alpha || g.guardPt || g.bossId) continue;
      if (g.state !== 0 || g.foe || g.ecoFlee || g.ecoEat || g.dirGoal || g.submerged) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d < 25 || d > 90) continue;
      if (w.hasLineOfSight(p.floor, p.x, p.y, g.x, g.y, d + 1)) continue;
      out.push({ g, d, S });
    }
    return out;
  }

  /** Un punto libre a ~14 m de ti, del lado de la criatura, dentro de su correa. */
  _spot(g, k = 14) {
    const game = this.game, p = game.player, w = game.world;
    const base = Math.atan2(g.y - p.y, g.x - p.x);
    const s = w.sectorById?.get(g.sid);
    for (const da of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const a = base + da, x = p.x + Math.cos(a) * k, y = p.y + Math.sin(a) * k;
      if (w.circleBlocked(g.floor, x, y, (g.rad || 0.8) + 0.2)) continue;
      if (game.wx?.refugeAt?.(g.floor, x, y, 2)) continue;
      if (s?.rect) {
        const r = s.rect, out = Math.hypot(Math.max(r.x0 - x, 0, x - r.x0 - r.w), Math.max(r.y0 - y, 0, y - r.y0 - r.h));
        if (out > LEASH) continue;
      }
      return { x, y };
    }
    return null;
  }

  _send(g, at, secs, post = null) {
    g.dirGoal = { x: at.x, y: at.y, until: this.game.time + secs, post };
    if (g.act === 'rest' || g.act === 'feed' || g.act === 'guard') { g.act = 'roam'; g.actHold = this.game.time + secs; }
  }

  _pick(night) {
    const game = this.game, C = this._cands();
    if (!C.length) return null;
    C.sort((a, b) => a.d - b.d);
    const tries = [];
    // caza: un depredador despierto con una presa de su dieta cerca
    for (const c of C) {
      const D = DIET[c.g.spec]; if (!D || (D.night && !night)) continue;
      const prey = game.grievers.find((o) => alive(o) && o.floor === c.g.floor && D.prey.includes(o.spec) && Math.hypot(o.x - c.g.x, o.y - c.g.y) < 45 && game.eco?.canKill?.(o));
      if (prey) { tries.push(['caza', c, prey]); break; }
    }
    // paso: una manada o un grupo de presas
    for (const c of C) {
      if (c.g.pack && c.g.leader) { tries.push(['paso', c]); break; }
      if (profileOf(c.g.spec, night)?.beh?.includes('presa')) { tries.push(['paso', c]); break; }
    }
    // olfato: depredador o carroñero
    for (const c of C) if (PRED.has(c.g.spec) || SCAVENGERS.includes(c.g.spec)) { tries.push(['olfato', c]); break; }
    // disputa: alguien con un rival despierto cerca
    for (const c of C) {
      const R = RIVALS[c.g.spec]; if (!R) continue;
      const riv = game.grievers.find((o) => alive(o) && o !== c.g && o.floor === c.g.floor && R.includes(o.spec) && Math.hypot(o.x - c.g.x, o.y - c.g.y) < 40);
      if (riv) { tries.push(['disputa', c, riv]); break; }
    }
    if (!tries.length) tries.push(['paso', C[0]]);
    // orden con algo de azar, para que no sea siempre lo mismo
    for (let i = tries.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tries[i], tries[j]] = [tries[j], tries[i]]; }
    // Evita dos eventos iguales seguidos si hay alternativa.
    const last=this.metrics.last?.kind;
    if (last) tries.sort((a,b)=>Number(a[0]===last)-Number(b[0]===last));
    for (const [kind, c, other] of tries) {
      const g = c.g;
      if (kind === 'caza') {
        if (!alive(other) || other.alpha || other.guardian || other.foe || other.state!==0) continue;
        const at = this._spot(other, 15); if (!at) continue;
        // la presa pasa cerca de ti; el cazador, con hambre, la sigue (ecology._hunt resuelve)
        this._send(other, at, 40);
        g.hunger = Math.max(g.hunger || 0, 0.9); g.ecoCd = 0; g.ecoSeek = other; g.ecoSeekT = game.time + 40;
        return { kind, spec: g.spec + '>' + other.spec };
      }
      if (kind === 'paso') {
        const at = this._spot(g, 13); if (!at) continue;
        const grp = g.pack ? (this.fauna.pack(g.pack) || [g]) : [g];
        for (const m of grp) if (alive(m) && m.state === 0) this._send(m, { x: at.x + (Math.random() - 0.5) * 3, y: at.y + (Math.random() - 0.5) * 3 }, 45);
        return { kind, spec: g.spec };
      }
      if (kind === 'olfato') {
        const at = this._spot(g, 8); if (!at) continue;
        this._send(g, at, 35, 'stalk');
        return { kind, spec: g.spec };
      }
      if (kind === 'disputa') {
        const at = this._spot(other, 16); if (!at) continue;
        this._send(g, { x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 }, 40);
        this._send(other, at, 40);
        return { kind, spec: g.spec + '×' + other.spec };
      }
    }
    return null;
  }

  report() { return { ...this.metrics, log: this.metrics.log.slice(-6), quietFor: Math.round(this.game.time - this.lastNear) }; }
}
