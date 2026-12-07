/* =============================================================
   Maze Runner — GameplayEventBus (contrato compartido)

   Un bus de eventos síncrono y mínimo para que la jugabilidad avise de lo
   que pasa sin conocer a quién le interesa (audio, música, interfaz,
   director de experiencia, pruebas). Los sistemas de juego EMITEN; los de
   presentación ESCUCHAN. Nadie escucha para cambiar las reglas del mundo.

   Catálogo de eventos (docs/audio/CONTRATOS.md tiene la tabla completa):
     player.step {surface, gait, x, y}      player.jump / player.land {h}
     player.hurt {dmg, src}                 player.dodge / player.heal
     player.pickup {type}                   player.equip {slot, id}
     player.defeat                          player.gait {from, to}
     combat.swing {weapon, heavy}           combat.hit {target, dmg, kind, x, y}
     combat.block / combat.kill {g}         bow.draw / bow.release {draw}
     arrow.impact {surface, x, y}           creature.state {g, from, to}
     creature.vocal {g, ev}                 creature.attack {g, kind, phase}
     world.doors {closing}                  world.reshuffle / world.quake
     world.thunder / world.weather {rain}   world.discovery {id}
     time.dusk / time.night / time.dawn     zone.enter {zone, region, biome}
     ui.open / ui.close / ui.click          game.start / game.end {win}
   ============================================================= */

export class EventBus {
  constructor() {
    this.map = new Map();
    this.log = null;          // array opcional para pruebas: [{t, type, data}]
  }

  on(type, fn) {
    let l = this.map.get(type);
    if (!l) this.map.set(type, (l = []));
    l.push(fn);
    return () => this.off(type, fn);
  }

  off(type, fn) {
    const l = this.map.get(type);
    if (!l) return;
    const i = l.indexOf(fn);
    if (i >= 0) l.splice(i, 1);
  }

  emit(type, data) {
    if (this.log) { this.log.push({ t: performance.now(), type, data }); if (this.log.length > 400) this.log.shift(); }
    const l = this.map.get(type);
    if (l) for (let i = 0; i < l.length; i++) {
      try { l[i](data, type); } catch (e) { console.warn('evento', type, e); }
    }
    const any = this.map.get('*');
    if (any) for (let i = 0; i < any.length; i++) { try { any[i](data, type); } catch (e) { /* */ } }
  }
}
