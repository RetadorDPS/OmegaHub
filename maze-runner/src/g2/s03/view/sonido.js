/* G2 · S03 · Sonido: traduce los eventos a voces del motor que ya existe (game.audio, grabaciones CC0 del proyecto). El motor resuelve distancia, muros,
   reverberación, cupo de voces y silencio de ajustes; aquí sólo se elige timbre. Cadena, aliento, garra y arrastre suenan distinto a ciegas.
   Un evento con sound:false no suena (cuando el juego ya lo hizo sonar). */
import { familia } from './combate.js';
/** aviso por criatura: [id, tono en semitonos, volumen, retardo] */
const AVISA = {
  lobo: [['cr.comun.windup', 4, .8, 0]], leopardo: [['cr.acechador.windup', 5, .7, 0]],
  lancero: [['combat.swing', -5, .5, 0], ['player.gear', -3, .9, .08]], minotauro: [['cr.bruto.windup', 0, .9, 0], ['step.dirt', -7, 1, .22], ['step.dirt', -6, 1, .46]],
  jefe: [['world.swordLift', -2, .75, 0], ['flare.ignite', -8, .45, .10]], cadena: [['world.chains', 0, 1, 0], ['world.chains', 5, .7, .28]],
};
const PEGA = { lobo: [['combat.swing', 5, .7, 0]], leopardo: [['combat.swing', 7, .6, 0]], lancero: [['combat.swing', 1, .9, 0]], minotauro: [['combat.swingHeavy', -5, 1, 0], ['world.swordSlam', -4, .35, .05]], jefe: [['combat.swingHeavy', -4, 1, 0]], cadena: [['world.chains', -3, 1, 0], ['combat.swing', -6, .8, 0]] };
export class Sonido {
  constructor(v) { this.v = v; this.ult = new Map(); this.usa = 0; }
  _v(l, e) { const A = this.v.ctx.game?.audio; if (!A?.play) return; for (const [id, pitch, vol, delay] of l) { if (this.usa >= 6) return; this.usa++; A.play(id, { x: e.x, y: e.y, z: (e.h || 0) + 1.1, floor: e.floor ?? 0, pitch, vol, delay, noOcc: e.actorId === 'player' }); } }
  /** superficie bajo un punto: 'water' | 'wood' | 'grass' | 'stone' (también la puede usar surfaceAt del juego) */
  evento(e, F) {
    if (e.sound === false) return; const T = F.time ?? this.v.t, propio = e.actorId === 'player', fam = familia(F.actores?.get(e.actorId) || e.species || e.actorId), cad = e.shape === 'chain', S = String(e.surfaceId || '');
    switch (e.type) {
      case 'windup': if (!propio) this._v(AVISA[cad ? 'cadena' : fam] || [], e); break;
      case 'strike': this._v(propio ? [['combat.swing', 0, .9, 0]] : e.shape === 'line' && fam === 'jefe' ? [['world.swordSlam', -1, .9, 0], ['world.stonesFall', 0, .4, .12]] : PEGA[cad ? 'cadena' : fam] || [], e); break;
      case 'impact': this._v(/metal|shield|escudo|armor|bronce/.test(S) ? [['combat.block', 0, 1, 0], ['combat.clash', 2, .5, .02]] : /stone|piedra|wall|muro|slab|cobble/.test(S) ? [['arrow.stone', -4, .9, 0]] : /wood|madera/.test(S) ? [['arrow.wood', -3, .9, 0]] : /water|agua/.test(S) ? [['step.water', -4, 1, 0]] : [['combat.hitFlesh', 0, 1, 0]], e); break;
      case 'dodge': this._v([['player.dodge', 0, .9, 0], ['player.cloth', 0, 1, .05]], e); break;
      case 'step': { const k = e.actorId, u = this.ult.get(k) || -9; if (T - u < .13) return; this.ult.set(k, T); const s = this.v.superficie(e.x, e.y, e.h || 0), p = propio ? 0 : { jefe: -7, minotauro: -5, lancero: 1, lobo: 5, leopardo: 7 }[fam], vol = propio ? (e.run ? .9 : .6) : { jefe: 1.5, minotauro: 1.3, lancero: .8, lobo: .5, leopardo: .3 }[fam]; this._v([['step.' + s, p, vol, 0]], e); if (fam === 'jefe' && !propio) this._v([['player.gear', -6, .8, .04]], e); break; }
      case 'splash': this._v([['step.water', -5, 1.2, 0]], e); break; case 'gate': this._v([['world.mechanism', 0, 1, 0], ['world.chains', -2, .9, .15], ['world.stoneDoor', 1, .5, .3]], e); break;
      case 'discover': this._v([['ui.reward', -3, .7, 0]], e); break; case 'death': this._v(fam === 'jefe' ? [['world.swordSlam', -5, 1, .5], ['player.gear', -8, 1, .2]] : [['combat.kill', 0, .7, 0]], e); break;
    }
  }
  update(F) { this.usa = 0; if (this.ult.size > 60) this.ult.clear(); void F; }
}
