/* =============================================================
   M13 · Registro del lote Tripo 02 (models/tripo02, Codex, rama
   codex/laberinto-tripo-02, 88617fa).

   Cada pieza tiene un ID estable («t2.<familia>.<nombre>») que nunca
   se guarda en la partida: la partida conserva su especie o su objeto
   de siempre (p. ej. «lobo») y este registro sólo decide QUÉ MALLA lo
   representa. Actor lógico (entities.js), colisión (rad de la especie)
   y representación (beast3d.js / faunaOrganica.js) siguen separados.

   · ruta: la copia derivada de juego (tools/tripo02/derivar.mjs), nunca el
     original de Codex. Se resuelve como tripo01 (models/<lote>/juego/).
   · reserva: el recurso anterior. Si la copia falla al bajar o al
     decodificar, se usa éste el resto de la sesión.
   · estado: 'activo' (se usa), 'reserva' (preparado, apagado) o 'bloqueo'
     (no apto todavía; el motivo está en docs/m13/README.md §matriz).
   · Nada de esto se precarga (sw.js sólo guarda lo que ya se pidió):
     cada malla baja cuando una criatura de esa especie se acerca (< 36 m).

   Para comparar: ?t2=0 en la dirección, o localStorage
   «mazerunner.t2» = '0', vuelve a las mallas anteriores.
   ============================================================= */

export const LOTE = 'models/tripo02/juego/';

export const REGISTRO = [
  {
    id: 't2.fauna.lobo', estado: 'activo', especie: 'lobo', archivo: 'lobo.glb',
    reserva: 'models/lobo05.glb',
    // nuca, grupa, carpo, cruz, eje de patas, amplitud, talla (metros de autor; faunaOrganica)
    anat: [0.70, 0.72, 0.22, 0.78, 0.54, 0.33, 1.08],
    // apoyo, desfase anterior, elevación de la mano, balanceo
    pasos: [0.6, 0.42, 0.15, 0.018],
    // zancada que crece al correr (galope largo), salto con patas recogidas, retroceso al recibir
    zancada: 0.55, salto: 0.62, retroceso: 1,
  },
  // Preparado y apagado: misma familia de cuadrúpedos, pero en pose de paso (patas cruzadas):
  // necesita reponerse a cuatro apoyos antes de usar la marcha procedural sin deslizar.
  { id: 't2.fauna.depredador', estado: 'reserva', especie: 'carronero', archivo: null, reserva: null },
  // Cofre con la tapa separada y bisagra (tools/tripo02/py/cofre.py). Sustituye la caja procedural
  // de los cofres en alto (parkour3d) y de los de la expansión (stream3d); la cripta dorada y los
  // alijos de descubrimiento siguen con su modelo propio.
  { id: 't2.prop.cofre', estado: 'activo', prop: 'cofre', archivo: 'cofre.glb', reserva: 'cofre procedural (parkour3d/stream3d)' },
  // Mochila del protagonista (Mateo, Iria y el explorador): sustituye el cuerpo de lona procedural
  // (actor3d buildBackpack); las tiras de cuero que pasan por los hombros se quedan. Sólo baja cuando
  // el jugador lleva mochila. ancla: pie del panel de espalda en el marco del tronco (m).
  { id: 't2.equipo.mochila', estado: 'activo', prop: 'mochila', archivo: 'mochila.glb', reserva: 'mochila procedural (actor3d)',
    ancla: [0, 0.1, -0.135], fondo: 0.2 },
  // Espada de brasa: hoja del catálogo (src/arsenal11.js, id espada_brasa), con el convenio de Fragua.
  // No entra en botín ni tiendas (reward 'tripo'): armería de prueba y tienda de desarrollo. Baja al empuñarla.
  { id: 't2.arma.espada-brasa', estado: 'activo', arma: 'espada_brasa', archivo: 'espada-brasa.glb', reserva: null },
];

const porEspecie = new Map(REGISTRO.filter((r) => r.especie).map((r) => [r.especie, r]));
const caidos = new Set();   // IDs que fallaron en esta sesión → se usa la reserva

let apagado = null;
function lotesApagados() {
  if (apagado == null) {
    try {
      const q = new URLSearchParams(globalThis.location?.search || '');
      apagado = q.get('t2') === '0' || globalThis.localStorage?.getItem('mazerunner.t2') === '0';
    } catch { apagado = false; }
  }
  return apagado;
}
/** Para pruebas y el panel de desarrollo. */
export function activarLote(on) { apagado = !on; }

/** La pieza activa que representa a una especie, o null (se queda la de siempre). */
export function sustitutoFauna(especie) {
  const r = porEspecie.get(especie);
  if (!r || r.estado !== 'activo' || !r.archivo || caidos.has(r.id) || lotesApagados()) return null;
  return { ...r, ruta: LOTE + r.archivo };
}
const porProp = new Map(REGISTRO.filter((r) => r.prop).map((r) => [r.prop, r]));
/** La pieza activa para un objeto del escenario (p. ej. 'cofre'), o null. */
export function sustitutoProp(nombre) {
  const r = porProp.get(nombre);
  if (!r || r.estado !== 'activo' || !r.archivo || caidos.has(r.id) || lotesApagados()) return null;
  return { ...r, ruta: LOTE + r.archivo };
}
export function marcarCaido(id, error) {
  if (caidos.has(id)) return;
  caidos.add(id);
  console.warn('[tripo02] se conserva el recurso anterior para', id, error?.message || error);
}

/* ---------- uso por instancias: liberar al salir, sin duplicar al volver ---------- */
// clave → { promesa, usos, temporizador, liberar }
const usos = new Map();
const ESPERA_LIBERAR = 40000;   // ms sin ninguna instancia antes de soltar geometría y mapas

/** Pide (o reutiliza) un recurso compartido. cargar() → promesa; liberar(valor) lo suelta. */
export function tomar(clave, cargar, liberar) {
  let e = usos.get(clave);
  if (!e) {
    e = { usos: 0, temporizador: 0, liberar, promesa: null };
    e.promesa = cargar().catch((err) => { usos.delete(clave); throw err; });
    usos.set(clave, e);
  }
  e.usos++;
  if (e.temporizador) { clearTimeout(e.temporizador); e.temporizador = 0; }
  return e.promesa;
}
export function soltar(clave) {
  const e = usos.get(clave);
  if (!e) return;
  e.usos = Math.max(0, e.usos - 1);
  if (e.usos || e.temporizador) return;
  e.temporizador = setTimeout(() => {
    if (e.usos || usos.get(clave) !== e) return;
    usos.delete(clave);
    e.promesa.then((v) => e.liberar?.(v)).catch(() => {});
  }, ESPERA_LIBERAR);
}
/** Diagnóstico: qué hay cargado y cuántas instancias lo usan. */
export function estadoLote() {
  return [...usos].map(([k, e]) => ({ clave: k, usos: e.usos, pendienteLiberar: !!e.temporizador }));
}
