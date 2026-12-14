// Adaptador opcional para la web. Recibe una entidad autorizada por el juego.
// No crea enemigos, no resuelve daño, no abre puertas y no escribe guardados.
import { staging } from './encuentros.js';
import { guardian } from './colosos.js';
import { bosses } from '../art04/registro.js';

export async function bindGuardian(id, arena, { quality = 0, signal } = {}) {
  const index = bosses.findIndex((b) => b.id === id);
  const plan = staging.find((p) => p.id === id);
  if (index < 0 || !plan?.chamber) throw new RangeError('Guardián desconocido');
  if (arena?.chamber !== plan.chamber || !(arena.height >= plan.height && arena.radius >= plan.radius + 3))
    throw new RangeError('Cámara sin gálibo');
  signal?.throwIfAborted();
  const view = await guardian(index, quality > 0);
  const root = view.obj,
    socket = root.getObjectByName(plan.focus);
  let closed = false;
  function release() {
    if (closed) return;
    closed = true;
    signal?.removeEventListener('abort', release);
    root.removeFromParent();
    view.dispose();
    root.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
  if (!socket || signal?.aborted) {
    release();
    signal?.throwIfAborted();
    throw Error('Anclaje ausente ' + id);
  }
  signal?.addEventListener('abort', release, { once: true });
  const gesture = { phase: '', progress: 0 };
  return {
    root,
    plan,
    release,
    anchorWorld(out) {
      return socket.getWorldPosition(out);
    },
    // Consumir en el evento de audio existente. Sustituye la voz de preparación.
    cue(event) {
      return !closed && event === 'windup' ? plan.cue.src : null;
    },
    // heading es el giro en Y del modelo (+Z hacia delante), elevation ya incluye suelo y salto.
    sync(actor, time, heading, speed = 0, elevation = 0) {
      if (closed) return;
      root.position.set(actor.x, elevation, actor.y);
      root.rotation.y = heading;
      const a = actor.atk;
      if (a) {
        const length = a.phase === 'wind' ? a.wind : a.phase === 'strike' ? a.dur : a.rec;
        gesture.phase = a.phase;
        gesture.progress = length > 0 ? Math.min(1, Math.max(0, a.t / length)) : 1;
      }
      view.tick(time, a ? 3 : speed > 3 ? 2 : speed > 0.05 ? 1 : 0, a ? gesture : null);
    },
  };
}
