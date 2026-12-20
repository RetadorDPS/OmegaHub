/* =============================================================
   Maze Runner — Equipo con modelo externo cargado bajo demanda (M11)

   Punto de enganche entre el juego y los modelos GLB que no se
   construyen en código (elite/equipo.js: arsenal de Codex y de Claude).
   El juego sólo consulta este registro; quien carga los modelos lo
   rellena. Así src/ no depende de elite/ y no hay importaciones en ciclo.

     EXTERNOS.shield[id]()   → escudo listo (Object3D) o null si aún no cargó
     EXTERNOS.spear[id]()    → lanza lista (asta a lo largo de −Z, puño en el origen) o null
     EXTERNOS.bow[id]()      → { model, top, bot } (palas en Y, cuerda en +Z, puño en el origen) o null
     EXTERNOS.showcase[id]() → pieza de armadura suelta (miniaturas) o null
     EXTERNOS.pending(id)    → true si el modelo de esa pieza aún está cargando
                               (y encarga la carga)
     onExterno(fn)           → aviso (id) cuando un modelo queda listo
   ============================================================= */

export const EXTERNOS = { shield: {}, spear: {}, bow: {}, showcase: {}, pending: () => false };
const subs = new Set();
export function onExterno(fn) { subs.add(fn); return () => subs.delete(fn); }
export function avisarExterno(id) {
  for (const f of subs) { try { f(id); } catch (e) { console.warn('externo', id, e); } }
}
