/* =============================================================
   Maze Runner — Capa de vida de los humanos (intervención C0, §1)

   La biblioteca gratuita de animaciones (Quaternius UAL, CC0) da ciclos
   de cuerpo entero, pero un personaje que solo reproduce clips parece un
   maniquí: respira igual corriendo que parado y mira siempre al frente.
   Esta capa se aplica DESPUÉS del mezclador (como hacen los juegos con
   la «animación procedural aditiva») y no sustituye ningún clip:

     · Respiración: el pecho y las clavículas suben y bajan; el ritmo y la
       amplitud siguen al esfuerzo (tras correr se jadea y se va calmando
       en unos segundos).
     · Mirada: cuello y cabeza giran hacia lo que importa (repartido 40/60
       entre cuello y cabeza, con límites anatómicos y un muelle suave):
         - el jugador: la amenaza más cercana o hacia donde mira la cámara;
         - los Primeros: al jugador si se acerca, a quien habla o al fuego,
           con miradas ocasionales alrededor;
         - compañeros: la amenaza cercana o el jugador.
     · Se desactiva sola en lo que ya trae su propia cabeza: golpes,
       esquivas, apuntar con el arco, trepar y la muerte.

   Coste por personaje y fotograma: unas pocas rotaciones de hueso.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';

const ctx = { t: 0, player: null, threats: [], fire: null, speakers: [] };
/** render3d lo rellena una vez por fotograma. */
export function setLifeContext(c) { Object.assign(ctx, c); }

const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _qd = new THREE.Quaternion();
const _v = new THREE.Vector3(), _h = new THREE.Vector3(), _ax = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _gq = new THREE.Quaternion(), _gqi = new THREE.Quaternion();

function rotWorld(bone, qWorld) {
  bone.parent.getWorldQuaternion(_qp);
  _qi.copy(_qp).invert();
  bone.quaternion.premultiply(_qp).premultiply(qWorld).premultiply(_qi);
  bone.updateMatrixWorld(true);
}
const rot = (bone, axis, a) => { if (bone && Math.abs(a) > 1e-5) rotWorld(bone, _qd.setFromAxisAngle(axis, a)); };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Punto (mundo three: x, altura, z) al que mira cada tipo de personaje. */
function chooseTarget(u, p, out) {
  const P = ctx.player;
  const gx = u._gx, gz = u._gz;
  // la amenaza más cercana delante o a los lados (no detrás)
  let best = null, bd = 7.5;
  for (const o of ctx.threats) {
    const d = Math.hypot(o.x - gx, o.y - gz);
    if (d < bd) { bd = d; best = o; }
  }
  u._threat = best;
  if (u.look) {
    // los Primeros
    if (P && P.floor === 0) {
      const dp = Math.hypot(P.x - gx, P.y - gz);
      if (dp < 5.5) return out.set(P.x, (P.z || 0) + 1.55, P.y);
    }
    if (p.pose === 'sit' || p.pose === 'rise') {
      // a quien habla junto al fuego, o al fuego
      for (const s of ctx.speakers) if (s !== p && Math.hypot(s.x - gx, s.y - gz) < 6) return out.set(s.x, 1.1, s.y);
      if (ctx.fire) return out.set(ctx.fire.x, 0.5, ctx.fire.y);
    }
    return null;
  }
  if (best) return out.set(best.x, 1.0, best.y);
  if (u.isMain) {
    // el jugador: hacia donde mira la cámara (la cabeza anticipa el giro)
    const d = p.dir ?? 0;
    return out.set(gx + Math.cos(d) * 6, 1.5 + (p.z || 0) + Math.sin(p.pitch || 0) * 4, gz + Math.sin(d) * 6);
  }
  if (P && Math.hypot(P.x - gx, P.y - gz) < 4.5) return out.set(P.x, (P.z || 0) + 1.55, P.y);
  return null;
}

/**
 * Aplica respiración y mirada a un actor. k = cuánto manda la capa (0..1).
 * v = velocidad actual (m/s); dt = paso.
 */
export function applyLife(g, u, p, v, dt, k) {
  const B = u.bones;
  if (!B || !B.head || k <= 0.01) { u._lookK = 0; return; }
  g.getWorldQuaternion(_gq);
  _gqi.copy(_gq).invert();
  u._gx = g.position.x; u._gz = g.position.z;

  // ---- esfuerzo (sube deprisa al correr; baja en unos segundos)
  const sMax = p.maxStamina || 100;
  const tired = typeof p.stamina === 'number' ? clamp(1 - p.stamina / sMax, 0, 1) : 0;
  const run = clamp((v - 2.2) / 4, 0, 1);
  const want = Math.max(run, tired * 0.8);
  u.exert = (u.exert || 0) + (want - (u.exert || 0)) * Math.min(1, dt * (want > (u.exert || 0) ? 1.5 : 0.22));
  const ex = u.exert;
  // ---- respiración: 14/min en reposo, ~40/min jadeando
  const rate = 0.24 + 0.44 * ex;
  u.breath = ((u.breath ?? Math.random()) + dt * rate) % 1;
  const b = Math.sin(u.breath * Math.PI * 2);
  const amp = (0.018 + 0.045 * ex) * k;
  _ax.set(1, 0, 0).applyQuaternion(_gq);                 // derecha del personaje (eje +X local)
  rot(B.sp3, _ax, -b * amp);
  rot(B.sp2, _ax, -b * amp * 0.35);
  if (B.clavL && B.clavR) {
    _v.set(0, 0, 1).applyQuaternion(_gq);
    rot(B.clavL, _v, -b * amp * 0.6);
    rot(B.clavR, _v, b * amp * 0.6);
  }

  // ---- mirada
  const lk = !u.noLook && !(p.draw > 0) && !p.dodge ? k : 0;
  u._lookK = (u._lookK || 0) + (lk - (u._lookK || 0)) * Math.min(1, dt * 5);
  let tYaw = 0, tPitch = 0;
  u._threat = null;
  const T = lk > 0 ? chooseTarget(u, p, _h) : null;
  if (T) {
    B.head.getWorldPosition(_v);
    _v.subVectors(T, _v).applyQuaternion(_gqi);           // al espacio del personaje
    const hl = Math.hypot(_v.x, _v.z);
    tYaw = Math.atan2(_v.x, _v.z);
    tPitch = Math.atan2(_v.y, hl);
    // detrás: no se retuerce el cuello (gira el cuerpo, que ya lo hace la lógica)
    if (Math.abs(tYaw) > 2.0) { tYaw = 0; tPitch = 0; }
  } else if (u.look) {
    // miradas ocasionales alrededor (los Primeros, sin nada que mirar)
    u.glanceT = (u.glanceT ?? 2 + Math.random() * 3) - dt;
    if (u.glanceT <= 0) { u.glanceT = 2.5 + Math.random() * 4.5; u.glY = (Math.random() - 0.5) * 1.3; u.glP = (Math.random() - 0.4) * 0.25; }
    tYaw = u.glY || 0; tPitch = u.glP || 0;
  }
  // M13-B · porte del protagonista (y de quien mira la cámara en el inventario, u.isMain):
  //  · la mirada sigue a la cámara, pero no se hunde con ella: bajar la cámara no es «mirar al suelo»
  //    (antes llegaba a −0,55 rad, unos 31°, y el personaje parecía triste o abatido);
  //  · en calma, barbilla un poco alzada y la atención va y viene por el entorno (vistazos breves);
  //  · el cansancio sí la baja (y adelanta los hombros) y un golpe la aparta del lado del impacto.
  if (u.isMain && !u.look) {
    const tired = p.maxStamina ? clamp(1 - (p.stamina ?? p.maxStamina) / p.maxStamina, 0, 1) : 0;
    const calm = !u._threat;
    if (calm && !(p.draw > 0)) tPitch = Math.max(tPitch, -0.16);
    // vistazos al entorno: sólo parado o andando, sin amenazas, cada 4–9 s y medio segundo largo
    const quiet = calm && v < 2.4 && !p.attack && !p.stance;
    u.glanceT = (u.glanceT ?? 3 + Math.random() * 3) - dt;
    if (u.glanceT <= 0) {
      u.glanceT = quiet ? 4 + Math.random() * 5 : 2;
      u.glUntil = quiet ? 0.6 + Math.random() * 0.7 : 0;
      u.glY = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.45);
      u.glP = (Math.random() - 0.3) * 0.16;
    }
    if (u.glUntil > 0) { u.glUntil -= dt; if (quiet) { tYaw += u.glY; tPitch += u.glP; } }
    // microgestos: dos senos lentos y desfasados (nunca quieto del todo, nunca un tic)
    u._mt = (u._mt || Math.random() * 50) + dt;
    tYaw += Math.sin(u._mt * 0.53) * 0.035 + Math.sin(u._mt * 1.31 + 1.7) * 0.012;
    tPitch += Math.sin(u._mt * 0.41 + 0.6) * 0.02;
    // seguridad en calma (barbilla +2,3°) · cansancio: −0,2 rad al agotarse
    tPitch += (calm ? 0.04 : 0) * (1 - tired) - 0.2 * Math.max(0, tired - 0.45) / 0.55;
    if (B.clavL && B.clavR && tired > 0.45) {   // hombros vencidos hacia delante
      const sh = 0.07 * (tired - 0.45) / 0.55 * k;
      _v.set(1, 0, 0).applyQuaternion(_gq);
      rot(B.clavL, _v, sh); rot(B.clavR, _v, sh);
    }
  }
  // golpe recibido (game.js: p.hitT 0,3–0,35 s y p.hitDir, 0 = de frente, +π/2 = derecha): la cabeza se aparta
  if (p.hitT > 0 && typeof p.hitDir === 'number') {
    const f = clamp(p.hitT / 0.35, 0, 1) * 0.22;
    tYaw -= Math.sin(p.hitDir) * f;
    tPitch += Math.cos(p.hitDir) * f * 0.6;
  }
  tYaw = clamp(tYaw, -1.15, 1.15); tPitch = clamp(tPitch, -0.55, 0.45);
  // muelle crítico (sin rebotes ni sacudidas)
  const w0 = 7, h = Math.min(dt, 0.05);
  for (const [a, va, tg] of [['lookYaw', 'lookYawV', tYaw], ['lookPitch', 'lookPitchV', tPitch]]) {
    u[va] = (u[va] || 0) + (w0 * w0 * (tg - (u[a] || 0)) - 2 * w0 * (u[va] || 0)) * h;
    u[a] = (u[a] || 0) + u[va] * h;
  }
  const ly = (u.lookYaw || 0) * u._lookK, lp = (u.lookPitch || 0) * u._lookK;
  if (Math.abs(ly) + Math.abs(lp) < 1e-4) return;
  _up.set(0, 1, 0);
  rot(B.sp3, _up, ly * 0.12);
  rot(B.neck, _up, ly * 0.33);
  rot(B.head, _up, ly * 0.55);
  // cabeceo alrededor del eje derecho YA girado con la mirada
  _ax.set(1, 0, 0).applyQuaternion(_gq).applyAxisAngle(_up, ly);
  rot(B.neck, _ax, -lp * 0.35);
  rot(B.head, _ax, -lp * 0.65);
}
