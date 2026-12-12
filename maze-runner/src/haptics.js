/* =============================================================
   Vibración (Misión 2) — opcional y siempre redundante

   Refuerza con el tacto lo que ya se ve y se oye: recibir un golpe, dar
   uno fuerte, el choque de un bloqueo, las puertas del Área cerrándose y
   una caída dura. Nada depende de ella: el juego se entiende igual sin
   vibración y sin sonido (todo tiene su aviso visual).

   Usa navigator.vibrate (Android/Chrome; en la APK con el permiso
   VIBRATE). En iOS/Safari no existe y simplemente no hace nada.
   Se desactiva en Opciones → Cámara y movimiento → Vibración.
   ============================================================= */

const HAPTIC = {
  'player.hurt': 55, 'combat.hit': 18, 'combat.hitHeavy': 32, 'combat.block': 26, 'combat.parry': [16, 30, 28],
  'combat.kill': [20, 40, 30], 'player.landHeavy': 30, 'world.doors': [60, 80, 60, 80, 120],
};

export class Haptics {
  constructor(game) {
    this.game = game;
    this.enabled = true;
    this.last = 0;
    this.can = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    this.count = 0; // para las pruebas
    const ev = game.events;
    if (!ev) return;
    ev.on('player.hurt', () => this.buzz('player.hurt'));
    ev.on('combat.hit', (d) => this.buzz(d?.heavy ? 'combat.hitHeavy' : 'combat.hit'));
    ev.on('combat.block', () => this.buzz('combat.block'));
    ev.on('combat.parry', () => this.buzz('combat.parry'));   // M7A
    ev.on('combat.kill', () => this.buzz('combat.kill'));
    ev.on('player.land', (d) => { if ((d?.h || 0) > 1.5) this.buzz('player.landHeavy'); });
    ev.on('world.doors', (d) => { if (d?.closing) this.buzz('world.doors'); });
  }

  buzz(kind) {
    if (!this.enabled || this.game.state !== 'play') return;
    const now = performance.now();
    // como mucho una vibración cada 90 ms (no zumba sin parar en un combo)
    if (now - this.last < 90) return;
    this.last = now; this.count++;
    this.lastKind = kind;
    if (this.can) { try { navigator.vibrate(HAPTIC[kind] || 20); } catch { /* sin permiso: nada */ } }
  }
}
