// Territorio 1. Camp conserva su reloj y el día de reposición.
// El manifiesto viaja con Camp en la MISMA instantánea que player.inv.
import { ITEM_DEFS } from './entities.js';

const common = ['food', 'battery'];
const explored = [...common, 'medkit'];
const personal = (g) => !(g._coopRun || g.coop?.active || g._expRun || g._trialRun || g.attract === true);
export function dispatch(g) {
  if (!personal(g)) return null;
  const pool = g.visited?.size ? explored : common;
  return { day: g.dayCount, type: pool[((g.seed >>> 0) + g.dayCount) % pool.length], taken: false };
}

export function dock(box) {
  return { id: 'area.caja.t1', x: box.x, y: box.y - 1.18, halfX: 1.88, halfY: 0.68 };
}
function occupies(b, p) {
  return Math.abs(p.x - b.x) < b.halfX + 0.42 && Math.abs(p.y - b.y) < b.halfY + 0.42;
}
export function clearDockHint(c, p) {
  if (p.floor || !c.delivery || c.supplyT !== 9) return '';
  const b = (c._dock ||= dock(c.box));
  return occupies(b, p) ? 'Da unos pasos fuera de la plataforma para que suba la Caja' : '';
}
export function ports(camp) {
  const d = dock(camp.box);
  return camp.vendors.map((v) => ({
    id: d.id + '.' + v.id,
    vendor: v.id,
    approach: { x: d.x + (v.i - 1.5) * 0.8, y: d.y + 1.16, dir: -Math.PI / 2 },
    inspect: { x: d.x, y: d.y, height: 1.16 },
    returnTo: { ...v.work },
    haul: { brann: 'metal', silas: 'cuero', mara: 'vendas', teo: 'víveres' }[v.id],
  }));
}
export function nearby(c, g) {
  const p = g.player,
    d = c.delivery;
  if (!d || d.taken || c.supplyT !== 6 || d.day !== g.dayCount || g.isNight || !personal(g) || p.floor !== 0)
    return null;
  const a = (c._dock ||= dock(c.box));
  if (Math.hypot(p.x - a.x, p.y - a.y) > 2.35) return null;
  return explored.includes(d.type) ? ITEM_DEFS[d.type].label : null;
}
export function collect(c, g) {
  const label = nearby(c, g);
  if (!label) return false;
  const d = c.delivery,
    inv = g.player.inv;
  // addToBag puede apilar en otra pila si la primera está llena.
  const counts = inv.map((s) => s.n),
    size = inv.length;
  if (!g.addToBag(d.type)) {
    g._fullToast();
    return true;
  }
  d.taken = true;
  c.supplyT = 3;
  if (!g.saveNow()) {
    if (inv.length > size) inv.pop();
    else inv.forEach((s, i) => (s.n = counts[i]));
    d.taken = false;
    c.supplyT = 6;
    g.toast('No se pudo guardar. Libera espacio y vuelve a recoger la entrega.', 4);
    return true;
  }
  g.audio.pickup();
  g.toast('Caja del Área · +1 ' + label, 2.4);
  return true;
}

export function tickDelivery(c, g, dt) {
  const d = c.delivery,
    p = g.player,
    w = g.world;
  if (!d || !personal(g)) {
    c.supplyT = Math.max(0, c.supplyT - dt);
    return;
  }
  if (c.supplyT <= 0) return;
  if (g.isNight || d.day !== g.dayCount) {
    if (c.supplyT > 6) c.supplyT = 0;
    else c.supplyT = Math.min(c.supplyT, 3);
  }
  const bounds = (c._dock ||= dock(c.box));
  if (c.supplyT === 6 && w.supplyDock === bounds) return;
  if (c.supplyT === 9) {
    // No emerger bajo el jugador o un vendedor.
    if ((!p.floor && occupies(bounds, p)) || c.vendors.some((q) => occupies(bounds, q))) return;
  }
  const was = c.supplyT;
  c.supplyT = Math.max(was >= 6 ? 6 : 0, was - dt);
  w.supplyDock = c.supplyT > 0 ? bounds : null;
  if (p.floor || Math.hypot(p.x - c.box.x, p.y - c.box.y) > 22) return;
  if ((was > 6 && c.supplyT === 6) || (was > 0 && !c.supplyT)) g.audio.clang?.();
  if (was === 3 || was === 9) g.audio.winch?.(was === 3);
}
