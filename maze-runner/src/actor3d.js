import {dressFirst, viajero07} from './retratos.js';
/* =============================================================
   Maze Runner — Personajes con esqueleto (v18)

   Cuerpos de Quaternius (Universal Base Characters + Modular Character
   Outfits, CC0) con UN esqueleto de 65 huesos y las animaciones de la
   Universal Animation Library 1 y 2 (CC0), preparados por
   tools/make-actors.py y tools/make-anims.mjs.

   Sistema modular: cada personaje es el mismo esqueleto con piezas que
   se encienden/apagan (ropa de explorador, de aldeano, peinados, barba…)
   y "anclas" colgadas de los huesos con los mismos nombres y ejes que el
   cuerpo procedural de character3d.js (hips, spine, head, armL/armR
   {sh, elbow, hand}, legL/legR {hip, knee, ankle}). Así armas, armadura,
   sombreros, mochila, carcaj y utensilios se cuelgan igual que siempre y
   el resto del juego no cambia: render3d sigue usando userData.weapons,
   armR.hand, head…

   Animación: AnimationMixer con mezcla por pesos (transiciones suaves).
   - Andar/trotar/correr se mezclan según la velocidad real y comparten
     fase (los pies no patinan ni saltan al cambiar de marcha).
   - Los golpes no "se reproducen": se recorren con la fase del golpe del
     combate (carga / impacto / recuperación), así lo que ves es lo que
     golpea.
   - Arco: torsión de cadera y hombros + IK de dos huesos en ambos brazos
     (mano del arco en la línea de tiro, mano de la cuerda en la mandíbula).
   - Lanza: la mano orienta la lanza hacia delante y la izquierda la
     agarra por el asta (IK).
   Si los modelos no cargan, el juego sigue con el cuerpo procedural.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { STRIDE, sstep } from './gait.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { clone as skClone } from '../vendor/SkeletonUtils.js';
import { atkPhase, DODGE } from './combat.js';
import { attachArmor, syncArmor, dressCharacter, gearMats } from './gear3d.js';
import { bodyMaterials, buildQuiver } from './body3d.js';
import { gripFor } from './data/grips.js';
import { vestirMochila } from './tripo02props.js';   // M13: mochila de Tripo (src/tripo02.js)
import { handFrame, buildSocket, updateSocket, offSocketCfg, buildStow, fingerRig, curlFingers, applyGripLayer, applyOffHand, placeGrip } from './grips.js';
import { moveAnim, handsBusy } from './moveset.js';
import { applyLife } from './actorlife.js';

/* ------------------------------------------------------------ carga */

const LIB = { m: null, f: null, clips: null, ready: false, failed: false };
const listeners = [];
let promise = null;

export function loadActors() {
  if (promise) return promise;
  promise = (async () => {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [m, f, a] = await Promise.all([
      L.loadAsync('models/actor_m.glb'), L.loadAsync('models/actor_f.glb'), L.loadAsync('models/anims.glb'),
    ]);
    LIB.m = m.scene; LIB.f = f.scene;
    LIB.clips = new Map(a.animations.map((c) => [c.name, c]));
    LIB.ready = true;
    for (const cb of listeners.splice(0)) { try { cb(); } catch (e) { console.warn(e); } }
    return LIB;
  })().catch((e) => { LIB.failed = true; throw e; });
  return promise;
}
export const actorsReady = () => LIB.ready;
export function onActorsLoaded(cb) { if (LIB.ready) cb(); else listeners.push(cb); }

/* ------------------------------------------------------------ aspecto */

const RANGER = ['Ranger_Body', 'Ranger_Arms', 'Ranger_Legs', 'Ranger_Body_Belt_1', 'Ranger_Body_Belt_2'];
const PEASANT = ['Peasant_Body', 'Peasant_Arms', 'Peasant_Legs', 'Peasant_Feet'];
/** Qué lleva cada uno: cuerpo (m/f), piezas visibles, pelo y tintes. */
const LOOKS = {
  player: { body: 'm', parts: [...RANGER, 'Ranger_Feet_Boots', 'Ranger_Arms_Bracer'], hair: ['Hair_SimpleParted'], hairColor: 0x3a2a1e },
  // M4.3: corredora (cuerpo femenino del mismo paquete) para el cooperativo
  player_f: { body: 'f', parts: [...RANGER, 'Ranger_Feet', 'Ranger_Arms_Bracer'], hair: ['Hair_Long'], hairColor: 0x2a1c14, asPlayer: true },
  silas: { body: 'm', parts: PEASANT, hair: ['Hair_Long', 'Hair_Beard'], cloth: 0xc8bba4 },
  brann: { body: 'm', parts: PEASANT, hair: ['Hair_Beard'], cloth: 0x9a8270 },
  teo: { body: 'm', parts: [...RANGER, 'Ranger_Feet_Boots'], hair: ['Hair_Buzzed'], cloth: 0xe6dccb },
  mara: { body: 'f', parts: PEASANT, hair: ['Hair_Buns'], cloth: 0xf2ece4 },
  // V19: Ilan, el compañero corredor (se anima como el jugador: trote y carrera)
  ilan: { body: 'm', parts: [...RANGER, 'Ranger_Feet_Boots'], hair: ['Hair_Long'], hairColor: 0x1c1410, cloth: 0x6f7d58 },
};
const SKIN_REF = new THREE.Color(0xb07a56);

/* ------------------------------------------------ C0: piel y ropa con identidad */

/** Piel: luz «envuelta» cálida en el terminador (la luz que atraviesa la piel
    y sale enrojecida: orejas, nariz, dedos). Cambia solo el término difuso
    directo del sombreado físico de three; si el trozo de shader no aparece
    (otra versión), el material queda como estaba. */
const _DIFF = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
const _SKIN_PARS = THREE.ShaderChunk.lights_physical_pars_fragment.includes(_DIFF)
  ? THREE.ShaderChunk.lights_physical_pars_fragment.replace(_DIFF, `{
    float mzW = saturate( ( dot( geometryNormal, directLight.direction ) + 0.5 ) / 1.5 );
    vec3 mzSss = vec3( 0.95, 0.38, 0.24 ) * max( mzW * mzW - dotNL, 0.0 ) * 0.62;
    reflectedLight.directDiffuse += ( irradiance + directLight.color * mzSss ) * BRDF_Lambert( material.diffuseColor );
  }`) : null;
function skinShade(m) {
  if (!_SKIN_PARS || m.userData.mzSkin) return m;
  m.userData.mzSkin = true;
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', _SKIN_PARS); };
  m.customProgramCacheKey = () => 'mz-skin';
  return m;
}

/** Ropa del Ranger: la tela (túnica gris y pantalón oscuro, de poca saturación)
    cambia de tono según el personaje; el cuero (anaranjado, saturado) y las
    hebillas (claras) conservan el suyo. `ref` es la luminancia media de esa tela. */
function clothRecolor(m, tint, ref) {
  m.color.setRGB(1, 1, 1);
  m.userData.mzTint = { value: tint };
  m.userData.mzRef = { value: ref };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.mzTint = m.userData.mzTint; sh.uniforms.mzRef = m.userData.mzRef;
    sh.fragmentShader = 'uniform vec3 mzTint;\nuniform float mzRef;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    {
      vec3 c = diffuseColor.rgb;
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      vec3 g = sqrt( max( c, vec3( 0.0 ) ) );   // saturación medida casi en sRGB (en lineal se exagera)
      float mx = max( g.r, max( g.g, g.b ) ), mn = min( g.r, min( g.g, g.b ) );
      float sat = ( mx - mn ) / max( mx, 1e-4 );
      float mk = ( 1.0 - smoothstep( 0.36, 0.52, sat ) ) * ( 1.0 - smoothstep( 0.32, 0.55, l ) );
      vec3 rc = mzTint * 0.88 * clamp( pow( l / mzRef, 0.5 ), 0.45, 1.12 );
      diffuseColor.rgb = mix( c, rc, mk );
    }`);
  };
  m.customProgramCacheKey = () => 'mz-cloth';
  return m;
}
/** Tinte multiplicativo para las telas sin verde (Peasant): conserva el tono
    de la tela original y le añade el del personaje sin oscurecerla de más. */
function clothMul(hex) {
  const c = new THREE.Color(hex);
  const mx = Math.max(c.r, c.g, c.b, 1e-3), l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  const k = Math.min(1.15, Math.max(0.55, 0.8 + 0.9 * (l - 0.2)));
  return new THREE.Color(c.r / mx * k, c.g / mx * k, c.b / mx * k);
}
/** Telas sobrias (lino, lana teñida, cuero curtido) para quien no trae las suyas. */
const CLOTH_SHIRTS = [0x6a3a36, 0x55633f, 0x7a4a34, 0x46525e, 0x8a7a5a, 0x56687a, 0x58485c, 0x6e6c5c, 0x3e5a52, 0x7a6230];
const CLOTH_PANTS = [0x3a332c, 0x4a3d30, 0x3a414a, 0x4a4636, 0x2c302c, 0x50402e, 0x3c3640];
const lookHash = (look) => { const t = JSON.stringify(look || {}); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

const pivot = () => new THREE.Object3D();
const _m4 = new THREE.Matrix4(), _m4b = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();

/** Ancla colgada de `bone` con origen `pos` y ejes y/z dados (en el espacio
    del actor en reposo). */
function anchor(bone, pos, yDir, zFwd = new THREE.Vector3(0, 0, 1)) {
  _y.copy(yDir).normalize();
  _z.copy(zFwd).addScaledVector(_y, -zFwd.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  _m4.makeBasis(_x, _y, _z).setPosition(pos);
  _m4b.copy(bone.matrixWorld).invert().multiply(_m4);
  const o = pivot();
  _m4b.decompose(o.position, o.quaternion, o.scale);
  bone.add(o);
  return o;
}

const wpos = (o, out = new THREE.Vector3()) => out.setFromMatrixPosition(o.matrixWorld);

/** Mochila de explorador: cuerpo de lona, tapa de cuero, saco de dormir
    enrollado arriba, bolsillo lateral y correas. Local del tronco. */
function buildBackpack() {
  const M = gearMats();
  const g = new THREE.Group();
  const mk = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
  mk(new THREE.CapsuleGeometry(0.11, 0.18, 6, 14), M.felt, 0, 0.3, -0.215, 1.45, 1, 0.68);
  const flap = mk(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.leather, 0, 0.42, -0.215, 1.35, 0.55, 0.72);
  flap.rotation.x = -0.12;
  mk(new THREE.BoxGeometry(0.17, 0.11, 0.05), M.leather, 0, 0.22, -0.29);           // bolsillo
  mk(new THREE.BoxGeometry(0.02, 0.07, 0.008), M.iron, 0, 0.255, -0.316);            // hebilla
  const roll = mk(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 14), M.duster || M.leatherDark, 0, 0.5, -0.215);
  roll.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) {
    const band = mk(new THREE.TorusGeometry(0.058, 0.007, 5, 14), M.strap, s * 0.12, 0.5, -0.215); band.rotation.y = Math.PI / 2;
    mk(new THREE.CapsuleGeometry(0.04, 0.08, 4, 10), M.felt, s * 0.165, 0.24, -0.2, 0.8, 1, 0.9);       // bolsas laterales
    const strap = mk(new THREE.TorusGeometry(0.15, 0.013, 6, 16, Math.PI), M.strap, s * 0.105, 0.34, -0.03);
    strap.rotation.set(0, Math.PI / 2, Math.PI / 2 + 0.25);
    strap.userData.correa = true;   // M13: se queda con la mochila de Tripo (src/tripo02props.js)
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/**
 * Personaje con esqueleto. kind: 'player' o el id de un vendedor.
 * opts: { look (el de VENDORS, para los Primeros), makeWeapon }.
 */
export function buildActor(kind, opts = {}) {
  if (!LIB.ready) return null;
  const L0 = LOOKS[kind] || LOOKS.player;
  const look = opts.look || {};
  // M4.3: peinado propio (personajes del cooperativo)
  // C0: solo una LISTA de mallas cambia el peinado. Los Primeros traen
  // `hairStyle` en texto ('long', 'bun', 'bald'…) para el cuerpo procedural
  // de reserva; tomarlo como lista de mallas los dejaba calvos y sin barba.
  const L = Array.isArray(look.hairStyle) ? { ...L0, hair: look.hairStyle } : L0;
  const isPlayer = kind === 'player' || !!L.asPlayer;
  const src = L.body === 'f' ? LIB.f : LIB.m;
  const root = skClone(src);
  const g = new THREE.Group();
  g.add(root);
  root.updateMatrixWorld(true);
  const B = (n) => root.getObjectByName(n);

  // --- piezas visibles y materiales propios (tintes por personaje)
  const mats = new Map();
  const own = (m, slot = '') => { const k = slot ? m.uuid + slot : m; if (!mats.has(k)) { const c = m.clone(); mats.set(k, c); } return mats.get(k); };
  // C0: camisa y pantalón propios. Los Primeros traen los suyos (camp.js); la
  // escuadra, que solo trae pelo y piel, los saca de su aspecto (estables).
  const hh = lookHash(look);
  const hasLook = look && (look.skin !== undefined || look.hair !== undefined);
  const shirtHex = look.shirt ?? (hasLook && !L.cloth ? CLOTH_SHIRTS[hh % CLOTH_SHIRTS.length] : null);
  const pantsHex = look.pants ?? (hasLook && !L.cloth ? CLOTH_PANTS[(hh >>> 8) % CLOTH_PANTS.length] : null);
  const clothSlot = (name) => /Belt|Bracer|Feet|Boots/.test(name) ? '' : /Legs/.test(name) ? 'pants' : /Body|Arms/.test(name) ? 'shirt' : '';
  const hairCol = new THREE.Color(look.hair ?? L.hairColor ?? 0x3a2a1e);
  const beardCol = new THREE.Color(look.beardColor ?? look.hair ?? L.hairColor ?? 0x3a2a1e);
  const skin = look.skin !== undefined ? new THREE.Color(look.skin) : null;
  const skinTint = skin ? new THREE.Color(
    Math.min(1.12, Math.max(0.72, skin.r / SKIN_REF.r)), Math.min(1.12, Math.max(0.72, skin.g / SKIN_REF.g)),
    Math.min(1.12, Math.max(0.72, skin.b / SKIN_REF.b))) : null;
  const meshes = { hair: [], parts: {} };
  root.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.parent && o.parent !== root && o.parent.type === 'Group' ? o.parent.name : o.name;
    const want = name === 'Head_Skin' || name === 'Eyes' || name === 'Eyebrows'
      || L.hair.includes(name) || L.parts.some((p) => name.endsWith(p));
    o.visible = want;
    o.castShadow = want; o.receiveShadow = false;
    o.frustumCulled = false;   // la pose animada sale de la caja de reposo
    if (!want) return;
    const mn = o.material.name || '';
    if (/Hair/.test(mn)) {
      o.material = own(o.material);
      o.material.color.copy(name === 'Hair_Beard' ? beardCol : hairCol);
      if (L.hair.includes(name)) meshes.hair.push(o);
    } else if (/Superhero|Regular_/.test(mn)) {
      o.material = skinShade(own(o.material));
      if (skinTint) o.material.color.copy(skinTint);
    } else if (/Peasant|Ranger/.test(mn)) {
      const slot = clothSlot(name), hex = slot === 'pants' ? pantsHex : slot === 'shirt' ? shirtHex : null;
      if (hex != null && /Ranger/.test(mn)) {
        o.material = clothRecolor(own(o.material, slot), new THREE.Color(hex), slot === 'pants' ? 0.025 : 0.19);
      } else if (hex != null) {
        o.material = own(o.material, slot); o.material.color.copy(clothMul(hex));
      } else if (L.cloth) {
        o.material = own(o.material); o.material.color.setHex(L.cloth);
      }
    }
    // La trama se adhiere a las UV del traje deformado. Se atenúa con
    // el tamaño del píxel para evitar muaré al correr o bajar la calidad.
    if ((isPlayer || L.cloth) && /Peasant|Ranger/.test(mn) && o.material.map) {
      if (![...mats.values()].includes(o.material)) o.material = own(o.material);
      const mat = o.material;
      if (!mat.userData.weave05) {
        const original = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey();
        mat.userData.weave05 = true;
        mat.roughness = .86;
        mat.customProgramCacheKey = () => key + '-fibra05';
        mat.onBeforeCompile = (sh, renderer) => {
          original(sh, renderer);
          sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            vec2 fibre05 = vMapUv * vec2(3760., 2980.);
            float range05 = 1. - smoothstep(.7, 4.7, length(fwidth(fibre05)));
            float thread05 = sin(fibre05.x + .7*sin(fibre05.y)) * sin(fibre05.y);
            float worn05 = sin(vMapUv.x*57. + 2.4*sin(vMapUv.y*52.))*sin(vMapUv.y*79.);
            diffuseColor.rgb *= .97 + range05 * .18 * thread05 + .043 * worn05;`);
        };
      }
    }
    meshes.parts[name] = o;
  });
  if (isPlayer) {
    const sh = root.getObjectByName('Male_Peasant_Feet');
    if (sh) { meshes.shoes = sh; sh.visible = false; sh.castShadow = true; sh.frustumCulled = false; }
  }

  // --- anclas con la convención del cuerpo procedural (+Z adelante)
  const P = (n) => wpos(B(n));
  const DOWN = new THREE.Vector3(0, -1, 0);
  const pelvis = B('pelvis'), sp1 = B('spine_01'), head = B('Head');
  const hips = anchor(pelvis, new THREE.Vector3(0, 0.95, 0), new THREE.Vector3(0, 1, 0));
  const spine = anchor(sp1, new THREE.Vector3(0, 0.97, 0), new THREE.Vector3(0, 1, 0));
  const headA = anchor(head, new THREE.Vector3(0, 1.6, 0.005), new THREE.Vector3(0, 1, 0));
  const arm = (s) => {
    const sh = anchor(B('upperarm_' + s), P('upperarm_' + s), P('upperarm_' + s).sub(P('lowerarm_' + s)));
    const elbow = anchor(B('lowerarm_' + s), P('lowerarm_' + s), P('lowerarm_' + s).sub(P('hand_' + s)));
    const hand = anchor(B('hand_' + s), P('hand_' + s), P('hand_' + s).sub(P('middle_01_' + s)));
    return { sh, elbow, hand, bones: [B('upperarm_' + s), B('lowerarm_' + s), B('hand_' + s)] };
  };
  const leg = (s) => {
    const hip = anchor(B('thigh_' + s), P('thigh_' + s), P('thigh_' + s).sub(P('calf_' + s)));
    const knee = anchor(B('calf_' + s), P('calf_' + s), P('calf_' + s).sub(P('foot_' + s)));
    const ankle = anchor(B('foot_' + s), P('foot_' + s), DOWN.clone().negate());
    return { hip, knee, ankle };
  };
  const armL = arm('l'), armR = arm('r'), legL = leg('l'), legR = leg('r');
  // el tronco real es algo más ancho que el procedural: la armadura se
  // cuelga un pelo más grande para no atravesarse
  spine.scale.set(1.07, 1.1, 1.12);

  // --- mochila, carcaj y armas (igual que en character3d)
  const bag = buildBackpack();
  bag.visible = false;
  spine.add(bag);
  const quiver = isPlayer ? buildQuiver(bodyMaterials({ seed: 1 })) : null;
  if (quiver) { quiver.visible = false; hips.add(quiver); quiver.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  // M5A: cada arma cuelga de un ENCAJE medido con los huesos de su mano
  // (src/grips.js): el mango cruza la palma y la hoja sale por el pulgar.
  // Sin giros fijos por arma; las posturas salen de src/data/grips.js.
  const weapons = {}, sockets = {}, offSockets = {}, gripIds = {}, stows = {};
  let frames = null, fingers = null;
  if (isPlayer && opts.makeWeapon) {
    frames = { r: handFrame(root, 'r'), l: handFrame(root, 'l') };
    armR.frame = frames.r; armL.frame = frames.l;
    fingers = { r: fingerRig(root, 'r', frames.r), l: fingerRig(root, 'l', frames.l) };
    for (const k of ['machete', 'spear', 'bow']) {
      const cfg = gripFor(k);
      gripIds[k] = k;
      const sock = buildSocket(frames[cfg.hand], cfg);
      sockets[k] = sock;
      // encaje de la otra mano: las de asta lo usan siempre; el del machete,
      // cuando la hoja equipada es de dos manos (hacha doble)
      if (cfg.off || k === 'machete') offSockets[k] = buildSocket(frames[cfg.hand === 'l' ? 'r' : 'l'], offSocketCfg(cfg));
      const outer = new THREE.Group();
      outer.userData.socketed = true;
      const w = opts.makeWeapon(k);
      if (k === 'bow') { outer.userData.inner = w; outer.userData.left = true; }
      outer.add(w);
      outer.visible = false;
      if (k !== 'bow') {
        const box = new THREE.Box3().setFromObject(w);
        const tipZ = k === 'spear' ? -1.8 : box.min.z;
        const tip = new THREE.Object3D(), baseM = new THREE.Object3D();
        tip.position.set(0, 0, tipZ); baseM.position.set(0, 0, tipZ * (k === 'spear' ? 0.82 : 0.3));
        w.add(tip, baseM);
        outer.userData.trail = { tip, base: baseM };
      }
      sock.add(outer);
      outer.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      weapons[k] = outer;
      stows[k] = buildStow(root, cfg);           // vaina / espalda (src/data/grips.js stow)
    }
    // M6A: escudo en el antebrazo izquierdo (fuera de `weapons`: no es un tipo
    // de arma que se empuñe, va con la hoja de una mano o con los puños)
    {
      const cfg = gripFor('escudo_tablas');
      sockets.shield = buildSocket(frames.l, cfg);
      const outer = new THREE.Group();
      outer.userData.socketed = true; outer.visible = false;
      sockets.shield.add(outer);
      stows.shield = buildStow(root, cfg);
      g.userData.shield = outer;
    }
    // al cambiar de hoja (setCharacterBlade) se vuelve a medir su encaje
    weapons.machete.userData.onBlade = (bladeId) => {
      const id = bladeId || 'machete';
      gripIds.machete = id;
      const cfg = gripFor(id);
      updateSocket(sockets.machete, frames.r, cfg);
      updateSocket(offSockets.machete, frames.l, offSocketCfg(cfg));
      if (cfg.stow) stows.machete = buildStow(root, cfg, stows.machete);
    };
  }

  // --- mezclador
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map();
  const act = (name) => {
    let a = actions.get(name);
    if (!a) {
      const clip = LIB.clips.get(name);
      if (!clip) return null;
      a = mixer.clipAction(clip);
      a.play(); a.setEffectiveWeight(0); a.timeScale = 0;
      a.userData = { w: 0, dur: clip.duration };
      actions.set(name, a);
    }
    return a;
  };

  const u = g.userData;
  Object.assign(u, {
    actor: true, kind, root, mixer, act, actions, meshes, bones: {
      pelvis, sp1, sp2: B('spine_02'), sp3: B('spine_03'), neck: B('neck_01'), head, root: B('root'),
      clavL: B('clavicle_l'), clavR: B('clavicle_r'),
    },
    pelvisRest: pelvis.position.clone(),
    // huesos que se retocan después del mezclador (ver applyMixer)
    touched: ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'lowerarm_l', 'hand_l',
      'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'].concat(fingers ? [...fingers.r, ...fingers.l].map((f) => f.b.name) : [])
      .map((n) => ({ b: B(n), q: B(n).quaternion.clone(), p: B(n).position.clone() })),
    hips, spine, head: headA, chest: spine, armL, armR, legL, legR, bag, weapons, quiver, sockets, offSockets, gripIds, stows, fingers,
    hairMat: meshes.hair[0]?.material || null, sleeves: [], outfit: { torso: [], arms: [], legs: [] },
    phi: Math.random(), autoT: Math.random() * 10, base: new Map(), over: { atk: 0, hit: 0, dodge: 0 },
    atkClip: null, dodgeClip: null, yaw: 0,
  });
  if (!isPlayer) {
    // vestuario de los Primeros: sólo lo que va por encima de la ropa real
    // (sombrero, gafas, bolsa, bufanda, delantal y utensilios)
    const extra = { hat: look.hat, hatColor: look.hatColor, glasses: look.glasses, bag: look.bag, scarf: look.scarf,
      prop: look.prop, coat: look.coat === 'apron' ? 'apron' : undefined, female: look.female };
    const ex = dressCharacter(u, extra);
    u.props = ex.props;
    if (['mara','teo','brann','silas'].includes(kind)) dressFirst(u,kind).catch(e => console.warn('Se conserva el retrato anterior',kind,e));
    u.look = opts.runner ? null : look;
    if (look.build) g.scale.set(look.build[0], look.build[1], look.build[0]);
  } else {
    u.armor = attachArmor(u);
    if (opts.main07) {
      const collar = anchor(B('spine_03'), new THREE.Vector3(0, 1.47, 0), new THREE.Vector3(0, 1, 0));
      viajero07(u, collar).catch(e => console.warn('07: se conserva el viajero de reserva', e));
    }
  }
  g.traverse((o) => { if (o.isMesh && o.visible && !o.isSkinnedMesh) o.castShadow = true; });
  return g;
}

/* ------------------------------------------------------------ utilidades de pose */

const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _qd = new THREE.Quaternion();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3(), _v6 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Gira un hueso con una rotación dada en mundo. */
function rotWorld(bone, qWorld) {
  bone.parent.getWorldQuaternion(_qp);
  _qi.copy(_qp).invert();
  bone.quaternion.premultiply(_qp).premultiply(qWorld).premultiply(_qi);
  bone.updateMatrixWorld(true);
}
const rotAxis = (bone, axis, ang) => { if (Math.abs(ang) > 1e-5) rotWorld(bone, _qd.setFromAxisAngle(axis, ang)); };

/** Orienta el hueso padre de un ancla para que el ancla quede con `qWorld`. */
function setAnchorWorldQuat(anchorObj, qWorld, k = 1) {
  const bone = anchorObj.parent;
  // hueso_mundo = deseada · ancla_local⁻¹ ; local = padre⁻¹ · hueso_mundo
  _q.copy(anchorObj.quaternion).invert().premultiply(qWorld);
  bone.parent.getWorldQuaternion(_qp);
  _q.premultiply(_qp.invert());
  bone.quaternion.slerp(_q, k);
  bone.updateMatrixWorld(true);
}

/** IK de dos huesos en mundo: la muñeca (c) a T, el codo hacia `pole`. */
function twoBoneIK(a, b, c, T, pole, k) {
  if (k <= 0.001) return;
  const A = wpos(a, _v1), Bp = wpos(b, _v2), C = wpos(c, _v3);
  const l1 = A.distanceTo(Bp), l2 = Bp.distanceTo(C);
  const d = _v4.subVectors(T, A);
  const dist = Math.min(l1 + l2 - 0.002, Math.max(0.05, d.length()));
  d.normalize();
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pl = _v5.copy(pole).addScaledVector(d, -pole.dot(d));
  if (pl.lengthSq() < 1e-8) pl.set(0, -1, 0); pl.normalize();
  // codo deseado
  const Ed = pl.multiplyScalar(h).addScaledVector(d, x).add(A);
  const from = Bp.sub(A).normalize(), to = _v6.subVectors(Ed, A).normalize();
  _qd.setFromUnitVectors(from, to);
  if (k < 1) _qd.slerp(_q.identity(), 1 - k);
  rotWorld(a, _qd);
  // antebrazo hacia la muñeca deseada
  const B2 = wpos(b, _v2), C2 = wpos(c, _v3);
  const Wd = _v4.copy(d).multiplyScalar(dist).add(A);
  _qd.setFromUnitVectors(C2.sub(B2).normalize(), Wd.sub(B2).normalize());
  if (k < 1) _qd.slerp(_q.identity(), 1 - k);
  rotWorld(b, _qd);
}

/* ------------------------------------------------------------ M14 §3–§4: pies sobre el suelo
   Después de animar (y de vestir el cuerpo Tripo), cada pie se apoya en la superficie que tiene debajo: el
   peldaño, la plataforma o el suelo (g.userData.suelo(x, y, z) → altura en unidades del juego, x/y del juego =
   x/z del mundo). El cuerpo baja lo que pida el pie más bajo (como una persona que baja un peldaño: la pierna de
   apoyo se flexiona y el centro de masas desciende) y la otra pierna se dobla para su pie, con IK de dos huesos y
   la rodilla hacia delante. Durante el balanceo el pie conserva su altura sobre su propio suelo (no tropieza con el
   borde) y los cambios se suavizan (sin saltos). Fuera en el aire, trepando, rodando, sentado o muerto. */
const _pf = new THREE.Vector3(), _pk = new THREE.Vector3(), _pT = new THREE.Vector3(), _pP = new THREE.Vector3();
export function pisarSuelo(g, p, dt) {
  const u = g.userData, suelo = u.suelo;
  if (!u.actor || !suelo || u.look) return;
  if (!u._legs) {
    const B = (n) => u.root.getObjectByName(n);
    u._legs = ['l', 'r'].map((s) => ({ a: B('thigh_' + s), b: B('calf_' + s), c: B('foot_' + s), d: 0 }));
    u._rootY = u.root.position.y;
  }
  const L = u._legs;
  if (L.some((l) => !l.a || !l.b || !l.c)) return;
  const mv = p.mv;
  const on = (!mv || (mv.st === 'ground' && !mv.act && !(mv.landT > 0))) && !p.dodge && !p.resting && !(p.health <= 0) && !p.swim;
  u._pisaK = (u._pisaK ?? 0) + ((on ? 1 : 0) - (u._pisaK ?? 0)) * Math.min(1, dt * 10);
  const k = u._pisaK;
  const baseY = g.position.y;
  const vBaja = 16 + 26 * Math.min(1, (p.speedNow || 0) / 5);
  for (const l of L) {
    if (k < .01) { l.d = 0; continue; }
    l.c.getWorldPosition(_pf);
    const delta = suelo(_pf.x, _pf.z, baseY + .03) - baseY;
    // Un precipicio o una pared no son un escalón.
    const d = Math.abs(delta) <= .45 ? delta : 0;
    // sube enseguida (el pie nunca se mete en el peldaño); al bajar, suave, menos cuanto más deprisa se va
    l.d = Math.abs(d - l.d) > 0.6 ? d : l.d + (d - l.d) * Math.min(1, dt * (d > l.d ? 45 : vBaja));
  }
  const drop = Math.min(0, L[0].d, L[1].d) * k;
  const bd = (u._bajo?.d || 0) * k;   // M14 §5: bajo un paso bajo, el cuerpo baja doblando más las rodillas
  u.root.position.y = u._rootY + (drop - bd) / (g.scale.y || 1);
  const diag = u.pisa ||= {};
  diag.drop = drop; diag.dl = L[0].d * k; diag.dr = L[1].d * k;
  if (k < .01 || (!bd && !drop && Math.max(diag.dl,diag.dr) < .004)) return;
  g.updateMatrixWorld(true);
  // la rodilla mira hacia delante del cuerpo
  const by = p.body ?? p.dir ?? 0;
  _pP.set(Math.cos(by), 0, Math.sin(by));
  for (const l of L) {
    const lift = l.d * k - drop + bd;   // cuánto más arriba que el apoyo más bajo (y la bajada del paso bajo)
    if (lift < 0.004) continue;
    l.c.getWorldPosition(_pT); _pT.y += lift;
    twoBoneIK(l.a, l.b, l.c, _pT, _pP, 1);
  }
}

/* ------------------------------------------------------------ M14 §5: pasos bajos
   Agachado bajo una losa, un tronco o un rastrillo (techo a 1,05 sobre el suelo), nada del cuerpo ni del equipo
   lo atraviesa: la coronilla, la mochila y lo que va a la espalda se miden cada fotograma contra el techo que hay
   encima (y un paso por delante y por detrás: p.techo, src/player.js) y el cuerpo se adapta poco a poco, sin
   saltos: primero tumba lo largo de la espalda hacia su lado, después inclina el tronco desde la cintura (la cabeza
   se levanta algo para seguir mirando al frente) y, si aún no basta, dobla más las rodillas (pisarSuelo baja el
   cuerpo y levanta los pies lo mismo: siguen apoyados). Se ajusta deprisa al entrar y se suelta despacio al salir. */
const _bA = new THREE.Vector3(), _bV = new THREE.Vector3();
const BAJO_MARGEN = 0.09;   // holgura bajo el techo: los 26 puntos extremos de una malla subestiman algo su punto más alto real
/** Puntos extremos de cada malla (26 direcciones, una vez): su punto más alto en mundo se mide barato y sin la
    caja inflada que da Box3 al girar el objeto. */
const DIRS26 = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) DIRS26.push([x, y, z]);
function puntosClave(mesh) {
  if (mesh.userData._pk) return mesh.userData._pk;
  const pos = mesh.geometry?.attributes?.position, out = [];
  if (pos) for (const [dx, dy, dz] of DIRS26) {
    let best = -Infinity, bi = 0;
    for (let i = 0; i < pos.count; i++) { const d = pos.getX(i) * dx + pos.getY(i) * dy + pos.getZ(i) * dz; if (d > best) { best = d; bi = i; } }
    out.push(new THREE.Vector3(pos.getX(bi), pos.getY(bi), pos.getZ(bi)));
  }
  return (mesh.userData._pk = out);
}
export function alturaMax(o) {
  let m = -Infinity;
  o.traverseVisible((c) => { if (c.isMesh && !c.isSkinnedMesh) for (const v of puntosClave(c)) m = Math.max(m, _bV.copy(v).applyMatrix4(c.matrixWorld).y); });
  return m;
}
function topeEquipo(u, gy) {
  let m = -9;
  const hb = u.bones?.head || u.root.getObjectByName('Head');
  if (hb) m = Math.max(m, hb.getWorldPosition(_bV).y + 0.17);   // coronilla: base del cráneo + 0,17
  const mira = (o) => { if (!o?.visible) return; for (let q = o.parent; q; q = q.parent) if (!q.visible) return; m = Math.max(m, alturaMax(o)); };
  mira(u.bag);
  for (const st of Object.values(u.stows || {})) if (st?.userData.atras) for (const c of st.children) mira(c);
  if (u.shield?.parent?.name?.startsWith('stow')) mira(u.shield);
  return m - gy;
}
function tumbarPieza(st, f, l) {
  const D = st.userData;
  st.quaternion.copy(D.qBase).premultiply(_qd.setFromAxisAngle(D.ejeL, l)).premultiply(_qd.setFromAxisAngle(D.eje, f));
}
export function agacharseBajo(g, p, dt) {
  const u = g.userData, mv = p.mv;
  if (!u.actor || u.look || !u.root) return;
  const B = u._bajo || (u._bajo = { a: 0, d: 0, t: 0, e: 0 });
  const libre = p.techo ?? Infinity;
  const on = libre < 1.75 && !!p.crouch && (!mv || (mv.st === 'ground' && !mv.act)) && !p.dodge && !(p.health <= 0) && !p.swim;
  if (!on) {   // se suelta despacio
    B.a = Math.max(0, B.a - 1.2 * dt); B.d = Math.max(0, B.d - 0.5 * dt); B.t = Math.max(0, B.t - 2 * dt);
  } else B.t = Math.min(1, B.t + 6 * dt);
  if (B.a < 1e-3 && B.d < 1e-3 && B.t < 1e-3) { B.e = 0; return; }
  const sp1 = u.bones?.sp1 || u.root.getObjectByName('spine_01');
  const by = p.body ?? p.dir ?? 0, fx = Math.cos(by), fz = Math.sin(by);
  _bA.set(fz, 0, -fx);   // eje que inclina el tronco hacia delante (arriba → adelante)
  if (sp1 && B.a > 1e-4) {
    rotAxis(sp1, _bA, B.a);
    const nk = u.bones?.neck || u.root.getObjectByName('neck_01');
    if (nk) rotAxis(nk, _bA, -0.45 * B.a);   // la mirada sigue al frente
  }
  if (!on) return;
  g.updateMatrixWorld(true);
  // lo largo de la espalda: para cada pieza, el giro que más la baja con la postura de ahora (se vuelve a buscar si
  // la postura cambia); la pieza va hacia él poco a poco
  for (const st of Object.values(u.stows || {})) {
    const D = st?.userData, w0 = st?.children[0];
    if (!D?.qBase || !D.ejeL || !w0 || !st.visible) continue;
    const M = D.mejor;
    if (!M || M.k !== w0.uuid || Math.abs(M.a - B.a) > 0.15 || Math.abs(M.d - B.d) > 0.1) {
      const q0 = st.quaternion.clone();
      let best = { k: w0.uuid, a: B.a, d: B.d, f: 0, l: 0, h: Infinity };
      for (let f = -1.4; f <= 1.401; f += 0.35) for (let l = -0.9; l <= 0.901; l += 0.3) {
        tumbarPieza(st, f, l); st.updateMatrixWorld(true);
        const h = alturaMax(st), c = Math.abs(f) + Math.abs(l);
        if (h < best.h - 0.02 || (Math.abs(h - best.h) <= 0.02 && c < Math.abs(best.f) + Math.abs(best.l))) Object.assign(best, { f, l, h });
      }
      // afina alrededor del mejor: con pasos de 20° una lanza larga asomaba 1–2 cm por el techo
      const f0 = best.f, l0 = best.l;
      for (const f of [f0 - 0.17, f0, f0 + 0.17]) for (const l of [l0 - 0.15, l0, l0 + 0.15]) { tumbarPieza(st, f, l); st.updateMatrixWorld(true); const h = alturaMax(st); if (h < best.h - 0.004) Object.assign(best, { f, l, h }); }
      D.mejor = best; st.quaternion.copy(q0); st.updateMatrixWorld(true);
    }
    const cur = D.cur || (D.cur = { f: 0, l: 0 }), kk = Math.min(1, dt * 8);
    cur.f += (D.mejor.f - cur.f) * kk; cur.l += (D.mejor.l - cur.l) * kk;
  }
  if (B.fijo) return;   // fijo: sólo pruebas (postura impuesta)
  const H = libre - BAJO_MARGEN;
  const e = topeEquipo(u, g.position.y) - H;   // > 0: algo toca el techo
  B.e = e;
  // a la vez: rodillas (lo que más baja la mochila) y tronco; al sobrar sitio se endereza primero el tronco
  if (e > 0) {
    B.d = Math.min(0.3, B.d + Math.min(0.9 * dt, e));
    B.a = Math.min(0.8, B.a + Math.min(2.4 * dt, e * 2));
  } else if (e < -0.08) {
    if (B.a > 0) B.a = Math.max(0, B.a - 0.4 * dt); else B.d = Math.max(0, B.d - 0.2 * dt);
  }
}

/* ------------------------------------------------------------ M14 §5: trepar con contactos reales
   Después de la animación base, manos y pies se agarran a puntos fijos de la pared (o del borde) con IK de dos
   huesos. Trepando, cada extremidad conserva su asidero mientras el cuerpo se mueve y, cuando se aleja demasiado
   de su sitio, salta al siguiente (por encima, por debajo o de lado, según hacia dónde se va) describiendo un arco
   que se separa de la pared. Se mueven en diagonal y por turnos: mano izquierda con pie derecho y mano derecha con
   pie izquierdo; nunca los cuatro a la vez. Colgado, las dos manos sujetan el borde y los pies se apoyan en el muro.
   Al subir el borde (ledgeUp, mantle) las manos siguen en el canto hasta que el cuerpo pasa por encima, y al
   superar un muro bajo (vault) una mano se apoya en lo alto. Los asideros son de mundo: no resbalan. */
const _tw = { A: new THREE.Vector3(), B: new THREE.Vector3(), n: new THREE.Vector3(), R: new THREE.Vector3(), T: new THREE.Vector3(),
  P: new THREE.Vector3(), I: new THREE.Vector3(), V: new THREE.Vector3(), S: new THREE.Vector3() };
const TREPA = new Set(['climb', 'hang', 'ledgeUp', 'mantle', 'vault']);
const PAREJA = { lh: 'rf', rf: 'lh', rh: 'lf', lf: 'rh' };
export function treparPose(g, p, dt) {
  const u = g.userData, mv = p.mv;
  if (!u.actor || u.look || !u.root) return;
  const on = !!mv && TREPA.has(mv.st) && !!mv.act && !(p.health <= 0);
  const st = on ? mv.st : u._trep?.st;   // al acabar, los pesos se desvanecen con la última postura
  u._trepK = (u._trepK ?? 0) + ((on ? 1 : 0) - (u._trepK ?? 0)) * Math.min(1, dt * (on ? 30 : 14));
  const K = u._trepK;
  if (!on) { if (K < 0.02) { u._trep = null; return; } }
  if (!u._trepL) {
    const B = (n) => u.root.getObjectByName(n);
    u._trepL = {
      lh: { a: B('upperarm_l'), b: B('lowerarm_l'), c: B('hand_l'), s: -1, mano: true },
      rh: { a: B('upperarm_r'), b: B('lowerarm_r'), c: B('hand_r'), s: 1, mano: true },
      lf: { a: B('thigh_l'), b: B('calf_l'), c: B('foot_l'), s: -1, mano: false },
      rf: { a: B('thigh_r'), b: B('calf_r'), c: B('foot_r'), s: 1, mano: false },
    };
  }
  const L = u._trepL;
  if (Object.values(L).some((l) => !l.a || !l.b || !l.c)) return;
  g.updateMatrixWorld(true);
  const W = _tw, r = mv?.act || u._trep?.r;
  if (!r) return;
  const S = u._trep && (u._trep.r === r || !on) ? u._trep : (u._trep = { r, st, limbs: {}, t: 0 });
  const cambio = S.stPrev !== st; S.stPrev = st; S.st = st; S.t += dt;
  // la pared: normal hacia fuera (mundo x,z = juego x,y) y un punto de su cara
  const nx = mv?.nx ?? S.nx ?? 0, ny = mv?.ny ?? S.ny ?? 0; S.nx = nx; S.ny = ny;
  W.n.set(nx, 0, ny);
  const face = r.face || (r.ft ? { x: Math.max(r.ft.x0, Math.min(r.ft.x1, p.x)), y: Math.max(r.ft.y0, Math.min(r.ft.y1, p.y)) } : { x: p.x, y: p.y });
  const sc = g.scale.y || 1;
  const B0 = W.B.copy(g.position);                   // pies del personaje (mundo)
  // derecha del cuerpo, de los hombros
  wpos(L.rh.a, W.A); wpos(L.lh.a, W.R); W.R.subVectors(W.A, W.R); W.R.y = 0;
  if (W.R.lengthSq() < 1e-6) W.R.set(-ny, 0, nx); W.R.normalize();
  const enPared = (v, off) => { const d = (v.x - face.x) * nx + (v.z - face.y) * ny; return v.addScaledVector(W.n, off - d); };
  // velocidad del cuerpo según el juego (no la altura visual suavizada); sin avance de tiempo, la última
  const vel = W.V.copy(S.vel || W.V.set(0, 0, 0));
  W.S.set(p.x, p.z || 0, p.y);
  if (S.prev && dt > 1e-4) { vel.subVectors(W.S, S.prev).divideScalar(dt); if (vel.length() > 1.6) vel.setLength(1.6); }
  S.prev = (S.prev || new THREE.Vector3()).copy(W.S); S.vel = (S.vel || new THREE.Vector3()).copy(vel);
  // asideros dibujados (parkour3d climbFace): columnas a0+0.45+0.7i a lo largo de la cara, filas z=0.45+0.55j
  const ftC = r.ft, alongX = Math.abs(ny) > 0.5, torre = ftC?.style === 'tower';
  const asidero = (out, mano, off) => {
    if (!ftC) return enPared(out, off);
    const a0 = alongX ? ftC.x0 : ftC.y0, a1 = alongX ? ftC.x1 : ftC.y1;
    let a = alongX ? out.x : out.z;
    const nc = Math.max(0, Math.floor((a1 - 0.3 - (a0 + 0.45)) / 0.7 - 1e-6));
    const ci = Math.max(0, Math.min(nc, Math.round((a - a0 - 0.45) / 0.7)));
    const col = a0 + 0.45 + 0.7 * ci, half = torre ? 0.24 : 0.07;
    a = Math.max(col - half, Math.min(col + half, a));
    const nz = Math.max(0, Math.floor((ftC.h - 0.15 - 0.45) / 0.55 - 1e-6));
    const j = Math.round((out.y - 0.45) / 0.55);
    if (j >= 0 || mano) out.y = 0.45 + 0.55 * Math.max(0, Math.min(nz, j)) + (mano ? 0.03 : 0.05);
    if (alongX) out.x = a; else out.z = a;
    return enPared(out, off);
  };
  const ideal = (key, out, ahead = 0) => {
    const l = L[key];
    if (st === 'climb') {
      out.copy(B0).addScaledVector(vel, ahead).addScaledVector(W.R, l.s * (l.mano ? 0.2 : 0.15));
      out.y += (l.mano ? 1.55 : 0.45) * sc;
      return asidero(out, l.mano, l.mano ? 0.07 : 0.1);
    }
    if (st === 'hang' || st === 'ledgeUp' || st === 'mantle') {
      if (l.mano) { out.copy(B0).addScaledVector(W.R, l.s * 0.24); out.y = r.h + 0.03; return enPared(out, -0.07); }
      out.copy(B0).addScaledVector(W.R, l.s * 0.15); out.y += 0.42 * sc; return enPared(out, 0.1);
    }
    return null;
  };
  const busy = (key) => S.limbs[key]?.mov;
  // ---- trepando: cada extremidad en su asidero, por turnos y en diagonal
  if (st === 'climb') {
    const tired = p.stamina <= 0;
    for (const key of ['lh', 'rh', 'lf', 'rf']) {
      const Lm = S.limbs[key] || (S.limbs[key] = { A: wpos(L[key].c, new THREE.Vector3()), F: new THREE.Vector3(), To: new THREE.Vector3(), mov: 0, init: false });
      ideal(key, W.I);
      if (!Lm.init) { Lm.init = true; Lm.F.copy(Lm.A); Lm.To.copy(W.I); Lm.mov = 1e-4; }   // de donde esté al primer asidero
      if (Lm.mov > 0) {
        Lm.mov = Math.min(1, Lm.mov + dt / (tired ? 0.36 : 0.2));
        const e = Lm.mov * Lm.mov * (3 - 2 * Lm.mov);
        Lm.A.lerpVectors(Lm.F, Lm.To, e).addScaledVector(W.n, 0.13 * Math.sin(Math.PI * Lm.mov));
        if (Lm.mov >= 1) { Lm.mov = 0; Lm.A.copy(Lm.To); Lm.n = (Lm.n || 0) + 1; }
      }
    }
    // ¿quién se mueve? la pareja diagonal que más lejos tenga su asidero, si la otra está quieta
    // lo que falta: ir adelantado en el sentido de la marcha (hasta 0,6 m) no cuenta; quien va por delante espera
    const vl = vel.length();
    const err = (key) => {
      ideal(key, W.I); W.I.subVectors(S.limbs[key].A, W.I);
      if (vl > 0.2) { const al = W.I.dot(vel) / vl; if (al > 0) W.I.addScaledVector(vel, -Math.min(al, 0.6) / vl); }
      return W.I.length();
    };
    const moving = ['lh', 'rh', 'lf', 'rf'].some(busy);
    if (!moving && on) {
      const pairs = [['lh', 'rf'], ['rh', 'lf']].map((pr) => ({ pr, e: Math.max(err(pr[0]), err(pr[1]) * 1.15) }));
      pairs.sort((a, b) => b.e - a.e);
      // por turnos: tras mover una pareja va la otra; la misma sólo repite si la otra ya está en su sitio
      const otra = pairs.find((x) => x.pr[0] !== S.last), misma = pairs.find((x) => x.pr[0] === S.last);
      const pick = !S.last ? pairs[0] : otra.e > 0.22 ? otra : misma.e > 0.5 ? misma : { e: 0 };
      if (pick.pr && pick.e > (S.last ? 0.22 : 0.3)) {
        for (const key of pick.pr) {
          const Lm = S.limbs[key];
          Lm.F.copy(Lm.A); ideal(key, Lm.To, 0.35);   // se anticipa al movimiento, siempre a un asidero
          Lm.mov = 1e-4;
        }
        S.last = pick.pr[0];
        S.cambios = (S.cambios || 0) + 1;
      }
    }
  } else if (st === 'hang' || st === 'ledgeUp' || st === 'mantle') {
    // las manos van al canto (desde donde estén: alcanzar el borde) y se quedan; colgado, los pies buscan el muro
    for (const key of ['lh', 'rh', 'lf', 'rf']) {
      const l = L[key];
      const Lm = S.limbs[key] || (S.limbs[key] = { A: wpos(l.c, new THREE.Vector3()), F: new THREE.Vector3(), To: new THREE.Vector3(), mov: 0, init: true });
      if (on && (cambio || !Lm.borde) && (l.mano || st === 'hang')) {
        Lm.F.copy(Lm.A); ideal(key, Lm.To); Lm.mov = 1e-4; Lm.borde = true;
      }
      if (Lm.mov > 0) {
        // al subirse a una plataforma las manos se plantan enseguida (el cuerpo sube detrás de ellas)
        const tAlc = l.mano ? (st === 'mantle' ? Math.min(0.18, (mv?.dur || 0.6) * 0.12) : 0.18) : 0.25;
        Lm.mov = Math.min(1, Lm.mov + dt / tAlc);
        const e = Lm.mov * Lm.mov * (3 - 2 * Lm.mov);
        Lm.A.lerpVectors(Lm.F, Lm.To, e).addScaledVector(W.n, (l.mano ? 0.1 : 0.06) * Math.sin(Math.PI * Lm.mov));
        if (Lm.mov >= 1) { Lm.mov = 0; Lm.A.copy(Lm.To); }
      } else if (!l.mano && st === 'hang') ideal(key, Lm.A);
    }
  }
  // ---- pesos: manos en el borde hasta que el cuerpo pasa por encima; pies sólo colgado y trepando
  const kAct = mv?.dur ? Math.min(1, (mv.t || 0) / mv.dur) : st === 'ledgeUp' ? Math.min(1, (mv?.t || 0) / 0.95) : 0;
  const wMano = st === 'climb' || st === 'hang' ? 1 : st === 'ledgeUp' ? 1 - sstep(0.6, 0.85, kAct) : st === 'mantle' ? 1 - sstep(0.55, 0.8, kAct) : 0;
  const wPie = st === 'climb' ? 1 : st === 'hang' ? 0.85 : 0;
  // el esqueleto vuelve a su sitio antes de medir cuánto le falta a cada mano (si no, se medía con la corrección del
  // fotograma anterior puesta y sólo se pedía el resto: la corrección oscilaba)
  if (!u._trepBase) u._trepBase = u.root.position.clone();
  // (pisarSuelo ya repuso la altura del esqueleto este fotograma; sin suelo conocido se parte de la original)
  const baseY = u.suelo && u._rootY != null ? u.root.position.y : u._trepBase.y;
  u.root.position.set(u._trepBase.x, baseY, u._trepBase.z);
  g.updateMatrixWorld(true);
  // ---- superar un muro bajo: la mano izquierda se apoya en lo alto, junto al canto de entrada, y no se mueve
  if (st === 'vault') {
    const kv = on ? Math.min(1, (mv.t || 0) / (mv.dur || 0.5)) : 1;
    // la mano se apoya mientras el cuerpo sube (en lo más alto el hombro ya queda a 0,7 m del muro: no llegaría)
    S.wv = r.ft ? sstep(0.06, 0.2, kv) * (1 - sstep(0.42, 0.6, kv)) : 0;
    if (!S.apoyo && S.wv > 0.01 && mv?.sx != null) {
      const ft = r.ft, t = mv.entry ?? .28, mx = mv.sx + (r.to.x - mv.sx)*t, my = mv.sy + (r.to.y - mv.sy)*t;
      W.S.set(mx, 0, my).addScaledVector(W.R, -0.17);
      S.apoyo = new THREE.Vector3(Math.max(ft.x0 + 0.06, Math.min(ft.x1 - 0.06, W.S.x)), r.h + 0.03, Math.max(ft.y0 + 0.06, Math.min(ft.y1 - 0.06, W.S.z)));
    }
    // y el tronco se vuelca hacia ella desde la cintura (como al saltar una valla), con la mirada al frente
    const sp1 = u.bones?.sp1 || u.root.getObjectByName('spine_01');
    if (sp1 && S.wv > 0.01) {
      const by = p.body ?? p.dir ?? 0;
      W.A.set(Math.sin(by), 0, -Math.cos(by));
      rotAxis(sp1, W.A, 1.15 * S.wv * K);
      const nk = u.bones?.neck || u.root.getObjectByName('neck_01');
      if (nk) rotAxis(nk, W.A, -0.5 * S.wv * K);
      g.updateMatrixWorld(true);
    }
  }
  // ---- con las dos manos en un canto horizontal los hombros se nivelan: el clip de subir lleva el tronco ladeado
  //      (el hombro derecho hasta 24 cm más alto) y esa mano no llegaba; se endereza desde la cintura (sólo hasta nivelar)
  if (wMano > 0.01 && st !== 'climb') {
    const sp1 = u.bones?.sp1 || u.root.getObjectByName('spine_01');
    if (sp1) {
      wpos(L.lh.a, W.T); wpos(L.rh.a, W.S);
      const span = Math.max(0.2, Math.hypot(W.S.x - W.T.x, W.S.z - W.T.z));
      W.A.set(-nx, 0, -ny);                               // hacia la pared (delante del cuerpo)
      const vy = W.I.crossVectors(W.A, W.R).y;            // cuánto sube el hombro derecho al girar sobre ese eje
      if (Math.abs(vy) > 0.3) {
        const a = Math.max(-0.65, Math.min(0.65, -(W.S.y - W.T.y) / (span * vy)));
        rotAxis(sp1, W.A, a * wMano * K);
        g.updateMatrixWorld(true);
      }
    }
  }
  // ---- alcance: la animación base no sabe dónde está el canto. Si una mano no llega a su agarre, el cuerpo
  //      (todo el esqueleto) se desplaza lo justo hacia él: sube al colgarse, se acerca y se queda bajo al
  //      subirse a una plataforma, se agacha sobre el muro bajo al superarlo. Máx. 0,7 m y suavizado.
  const objetivo = W.I.set(0, 0, 0);
  const pide = (l, T, w) => {
    if (w < 0.01) return;
    if (!l.len) l.len = wpos(l.a, W.T).distanceTo(wpos(l.b, W.S)) + W.S.distanceTo(wpos(l.c, W.P));
    wpos(l.a, W.T);
    W.S.subVectors(T, W.T);
    const d = W.S.length(), R = l.len * 0.96;
    if (d <= R) return;
    W.S.multiplyScalar((1 - R / d) * w);
    // con dos manos, la corrección cumple las dos: eje por eje, la mayor (antes sólo la mayor de las dos y la otra
    // mano se quedaba 10 cm corta del canto)
    for (const ax of ['x', 'y', 'z']) if (Math.abs(W.S[ax]) > Math.abs(objetivo[ax])) objetivo[ax] = W.S[ax];
  };
  // al empujar (segunda mitad de plataforma y muro bajo) el cuerpo ya sube por encima de las manos: los brazos
  // se estiran hacia abajo y el esqueleto vuelve poco a poco a su sitio
  const kEmp = st === 'mantle' ? 1 - sstep(0.3, 0.65, kAct) : 1;
  // (acabada la acción ya no se pide alcance: la corrección se desvanece con la postura, sin hundir el cuerpo)
  if (!on) { /* nada */ }
  else if (st === 'vault') { if (S.apoyo) pide(L.lh, S.apoyo, (S.wv || 0) * (1 - sstep(0.45, 0.62, kAct))); }
  else for (const key of ['lh', 'rh']) if (S.limbs[key]) pide(L[key], S.limbs[key].A, wMano * kEmp);
  if (objetivo.length() > 0.7) objetivo.setLength(0.7);
  // (al saltar un muro bajo o subirse a una plataforma el hombro sube 10-14 cm por fotograma: la corrección le sigue
  // más deprisa)
  S.corr = (S.corr || new THREE.Vector3()).lerp(objetivo, Math.min(1, dt * (st === 'vault' || st === 'mantle' ? 30 : 14)));
  if (S.corr.lengthSq() > 1e-6) {
    const par = u.root.parent;
    W.T.copy(u.root.position); par.localToWorld(W.T);
    W.T.addScaledVector(S.corr, K);
    par.worldToLocal(W.T); u.root.position.copy(W.T);
    g.updateMatrixWorld(true);
  }
  if (st === 'vault') {
    if (S.apoyo && S.wv > 0.01) {
      const l = L.lh;
      W.P.copy(W.R).multiplyScalar(-1).addScaledVector(UP, -0.6);
      twoBoneIK(l.a, l.b, l.c, S.apoyo, W.P, S.wv * K);
    }
    u.trepa = { st, apoyo: S.wv * K, lift: +(S.corr.length() * K).toFixed(3) };
    return;
  }
  // ---- IK
  const info = { st, manos: [], pies: [], cambios: S.cambios || 0, lift: +(S.corr.length() * K).toFixed(3) };
  for (const key of ['lh', 'rh', 'lf', 'rf']) {
    const l = L[key], Lm = S.limbs[key]; if (!Lm) continue;
    const w = (l.mano ? wMano : wPie) * K;
    if (w < 0.01) continue;
    if (l.mano) W.P.copy(W.R).multiplyScalar(l.s * 0.9).addScaledVector(UP, -1).addScaledVector(W.n, 0.4);
    else W.P.copy(W.n).multiplyScalar(-1).addScaledVector(W.R, l.s * 0.25);
    W.T.copy(Lm.A);
    twoBoneIK(l.a, l.b, l.c, W.T, W.P, w);
    wpos(l.c, W.S);
    (l.mano ? info.manos : info.pies).push({ d: +W.S.distanceTo(W.T).toFixed(3), mov: Lm.mov > 0, pared: +(((W.S.x - face.x) * nx + (W.S.z - face.y) * ny)).toFixed(3) });
  }
  if (u._fingers?.l) { /* la capa de agarre cierra los dedos cuando hay arma; aquí no hay */ }
  u.trepa = info;
}

/* ------------------------------------------------------------ golpes */

// [clip, desde, hasta] (fracción del clip) para carga, impacto y recuperación.
// Los tres tajos del machete son el combo de la librería (A → B y su
// recuperación); el hachazo es el golpe pesado; la lanza, estocadas.
const ATK = {
  slashR: { wind: ['Sword_Regular_A', 0, 0.3], act: ['Sword_Regular_A', 0.3, 1], rec: ['Sword_Regular_A_Rec', 0, 0.75] },
  // M7B: posturas de las habilidades (clips de la misma biblioteca gratuita)
  cast: { wind: ['OverhandThrow', 0.05, 0.42], act: ['OverhandThrow', 0.42, 0.6], rec: ['OverhandThrow', 0.6, 0.95] },
  brace: { wind: ['Sword_Block', 0, 0.35], act: ['Sword_Block', 0.35, 0.6], rec: ['Sword_Block', 0.6, 0.95] },
  dash: { wind: ['Sword_Dash_RM', 0, 0.25], act: ['Sword_Dash_RM', 0.25, 0.7], rec: ['Sword_Dash_RM', 0.7, 0.98] },
  spin: { wind: ['Sword_Regular_C', 0, 0.25], act: ['Sword_Regular_C', 0.25, 0.85], rec: ['Sword_Regular_C', 0.85, 1] },
  kneel: { wind: ['Fixing_Kneeling', 0, 0.2], act: ['Fixing_Kneeling', 0.2, 0.45], rec: ['Fixing_Kneeling', 0.45, 0.6] },
  breath: { wind: ['Consume', 0, 0.3], act: ['Consume', 0.3, 0.6], rec: ['Consume', 0.6, 0.95] },
  kick: { wind: ['Melee_Hook', 0, 0.4], act: ['Melee_Hook', 0.4, 1], rec: ['Melee_Hook_Rec', 0, 0.7] },
  rise: { wind: ['Sword_Regular_B', 0, 0.3], act: ['Sword_Regular_B', 0.3, 1], rec: ['Sword_Regular_B_Rec', 0, 0.75] },
  chop: { wind: ['Sword_Attack', 0.04, 0.34], act: ['Sword_Attack', 0.34, 0.5], rec: ['Sword_Attack', 0.5, 0.86] },
  // M6A: hachazo a dos manos: la carga no llega tan atrás (con un arco a la
  // espalda, el brazo izquierdo lo atravesaba en lo más alto)
  chop2h: { wind: ['Sword_Attack', 0.04, 0.27], act: ['Sword_Attack', 0.27, 0.5], rec: ['Sword_Attack', 0.5, 0.86] },
  // M5A: la estocada de lanza toma las piernas y el giro del tronco del directo (el
  // tronco mira al frente; Sword_Regular_C lo giraba 90° y el asta lo atravesaba);
  // los brazos los pone la capa de agarre (src/data/grips.js polearm.attack.moves).
  // La estocada 2 usa el mismo directo con otro ritmo: el amago con carrera
  // (Sword_Dash_RM) adelantaba la pierna contra el asta.
  thrust: { wind: ['Punch_Cross', 0.04, 0.3], act: ['Punch_Cross', 0.3, 0.45], rec: ['Punch_Cross', 0.45, 0.88] },
  thrust2: { wind: ['Punch_Cross', 0.08, 0.3], act: ['Punch_Cross', 0.3, 0.45], rec: ['Punch_Cross', 0.45, 0.8] },
  // G2: el barrido carga a la derecha y acaba a la izquierda, como el arma (src/strikes.js);
  // con Sword_Regular_B el cuerpo cargaba al revés que el arma
  sweep: { wind: ['Sword_Regular_A', 0, 0.3], act: ['Sword_Regular_A', 0.3, 1], rec: ['Sword_Regular_A_Rec', 0, 0.75] },
  jab: { wind: ['Punch_Jab', 0, 0.16], act: ['Punch_Jab', 0.16, 0.3], rec: ['Punch_Jab', 0.3, 0.78] },
  cross: { wind: ['Punch_Cross', 0.04, 0.3], act: ['Punch_Cross', 0.3, 0.45], rec: ['Punch_Cross', 0.45, 0.88] },
  hook: { wind: ['Melee_Hook', 0, 0.45], act: ['Melee_Hook', 0.45, 1], rec: ['Melee_Hook_Rec', 0, 0.8] },
};

/* G2: los tajos de la biblioteca giran la cadera hasta 119° y los hombros hasta
   170°: en el impacto el corredor daba la espalda a quien golpeaba. Se conserva
   el gesto, pero comprimido: cadera hasta CADERA y hombros hasta HOMBROS del
   frente. El impacto no depende de esto (src/strikes.js usa el cuerpo fijo). */
const TAJOS = new Set(['slashR', 'rise', 'chop', 'chop2h', 'sweep']), CADERA = 0.7, HOMBROS = 1.05;
const _tq = new THREE.Quaternion(), _ta = new THREE.Vector3(), _tb = new THREE.Vector3(), _ty = new THREE.Vector3(0, 1, 0), _tx = new THREE.Vector3(), _tr = new THREE.Quaternion();
function giroDe(u, r, l, antes) {
  r.getWorldPosition(_ta).sub(l.getWorldPosition(_tb)).applyQuaternion(_tq);
  let a = Math.atan2(_ta.z, -_ta.x);
  while (a - antes > Math.PI) a -= 2 * Math.PI; while (a - antes < -Math.PI) a += 2 * Math.PI;   // sin saltos al pasar de 180°
  return a;
}
function daLaCara(u, anim, k, dos) {
  const B = u.bones, H = u.caderas ||= [u.root.getObjectByName('thigh_r'), u.root.getObjectByName('thigh_l')], AR = u.armR?.bones?.[0], AL = u.armL?.bones?.[0];
  if (!H[0] || !H[1] || !AR || !AL || !B.pelvis || !B.sp2) return;
  const G = u.giros ||= { c: 0, h: 0, anim: '' };
  if (anim && G.anim !== anim) { G.anim = anim; G.c = G.h = 0; }
  if (!TAJOS.has(G.anim)) return;
  u.root.updateWorldMatrix(true, true);
  u.root.getWorldQuaternion(_tq).invert();
  const c = G.c = giroDe(u, H[0], H[1], G.c), h = G.h = giroDe(u, AR, AL, G.h);
  const lim = dos && G.anim !== 'sweep' && G.anim !== 'slashR' ? 0.4 : HOMBROS;   // hachazo a dos manos: el tronco baja de frente, las dos manos en el mango
  const dc = (CADERA * Math.tanh(c / CADERA) - c) * k, dh = (lim * Math.tanh(h / lim) - h) * k - dc;
  // el tronco conserva su inclinación del clip (hacia el golpe): sólo se le quita giro
  const cuello = B.neck || B.sp3, eje = (o) => cuello.getWorldPosition(o).sub(B.pelvis.getWorldPosition(_tb)).normalize();
  eje(_tx);
  rotAxis(B.pelvis, _ty, dc);
  if (B.sp1) { rotWorld(B.sp1, _tr.setFromUnitVectors(eje(_ta), _tx)); eje(_tx); }
  rotAxis(B.sp2, _tx, dh * 0.5); if (B.sp3) rotAxis(B.sp3, _tx, dh * 0.5);
}

// zancada (m por ciclo completo) de cada marcha: compartida con la lógica
// del jugador y el audio de pisadas (src/gait.js)

/** v19.1: velocidad para animar. El jugador da su velocidad REAL medida
    (player.speedNow): empujando un muro no corre en el sitio. Los NPC del
    campamento sólo dicen si andan. */
function actorSpeed(p, u) {
  if (!u.look && typeof p.speedNow === 'number' && p.vx !== undefined) return p.speedNow;
  return p.moving ? (p.speedNow || (u.look ? 1.3 : p.running ? 5.8 : 1.4)) : 0;
}

/** Pesos objetivo de la capa base según lo que hace el personaje. */
function baseTargets(u, p, out) {
  out.clear();
  if (p.health !== undefined && p.health <= 0) { out.set('Death01', 1); return 'death'; }
  const v = actorSpeed(p, u);
  if (u.look) {
    const look = u.look, talking = p.sayT > 0;
    u.script = null;
    if (p.moving) { out.set('Walk_Loop', 1); return 'loco'; }
    // C0: sentarse y levantarse con sus clips (antes saltaba de una pose a otra)
    if (p.pose === 'sit' && (u.sitT ?? 9) < 1.25) {
      u.script = { clip: 'Sitting_Enter', t: Math.min(0.98, u.sitT / 1.25) }; out.set('Sitting_Enter', 1); return 'script';
    }
    if (p.pose === 'rise') {
      u.script = { clip: 'Sitting_Exit', t: Math.min(0.97, 0.12 + 0.85 * Math.min(1, (u.riseK || 0))) }; out.set('Sitting_Exit', 1); return 'script';
    }
    if (p.pose === 'sit') { out.set(talking ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop', 1); return 'auto'; }
    if (p.pose === 'work') {
      const c = { hammer: 'TreeChopping_Loop', mortar: 'Farm_Harvest', whittle: 'Fixing_Kneeling', map: 'Idle_Loop' }[look.prop] || 'Idle_Loop';
      out.set(c, 1); return 'auto';
    }
    out.set(talking ? 'Idle_Talking_Loop' : look.prop === 'hammer' ? 'Idle_FoldArms_Loop' : 'Idle_Loop', 1);
    return 'auto';
  }
  // M5B: saltos, superar, trepar, colgarse, escalar, caer y sentarse junto al fuego
  const sc = scriptPose(p, u);
  u.script = sc;
  if (sc) { out.set(sc.clip, 1); return 'script'; }
  if (p.crouch) { out.set(v > 0.05 ? 'Crouch_Fwd_Loop' : 'Crouch_Idle_Loop', 1); return v > 0.05 ? 'loco' : 'auto'; }
  if (v > 0.05) {
    const wJ = sstep(2.3, 3.2, v), wS = sstep(4.7, 6.3, v);
    out.set('Walk_Loop', 1 - wJ); out.set('Jog_Fwd_Loop', wJ * (1 - wS)); out.set('Sprint_Loop', wJ * wS);
    return 'loco';
  }
  // M5A: explorando, reposo relajado (el arma la lleva la capa de agarre);
  // la guardia agachada del clip sólo en guardia
  const armed = (p.weapon === 'machete' || p.weapon === 'spear') && !(p.draw > 0) && p.stance;
  out.set(armed ? 'Sword_Idle' : 'Idle_Loop', 1);
  return 'auto';
}

/** M5B: clip y momento (0–1; null = en bucle) de las acciones de movimiento.
    Clips de la biblioteca gratuita (CC0): Jump_*, NinjaJump_*, ClimbUp_1m_RM, Roll, Sitting_*. */
export function scriptPose(p, u) {
  if (p.resting) {
    const t = p.resting.t || 0;
    return t < 1.2 ? { clip: 'Sitting_Enter', t: Math.min(0.98, t / 1.25) } : { clip: 'Sitting_Idle_Loop', t: null };
  }
  if (p.standT > 0 && !p.moving) return { clip: 'Sitting_Exit', t: Math.min(0.97, 0.2 + 0.8 * (1 - p.standT / 0.6)) };
  const mv = p.mv; if (!mv) return null;
  const ma = moveAnim(p); if (!ma) return null;
  const k = mv.dur ? Math.min(1, mv.t / mv.dur) : 0;
  switch (ma) {
    case 'jumpUp': return { clip: 'Jump_Start', t: Math.min(0.97, 0.42 + mv.t * 0.9) };
    case 'fall': return mv.t < 0.12 && !mv.jumped ? null : { clip: 'Jump_Loop', t: null };
    case 'vault': return { clip: 'NinjaJump_Start', t: 0.15 + 0.8 * k };
    case 'mantle': return { clip: 'ClimbUp_1m_RM', t: 0.1 + 0.88 * k };
    case 'ledgeUp': return { clip: 'ClimbUp_1m_RM', t: 0.25 + 0.73 * Math.min(1, mv.t / (mv.dur || 0.95)) };
    case 'hang': return { clip: 'ClimbUp_1m_RM', t: 0.06 + .19 * Math.min(1,mv.t/.29) };
    // M14 §5: postura fija de pared; manos y pies los pone treparPose sobre asideros reales (antes el clip oscilaba)
    case 'climb': return { clip: 'ClimbUp_1m_RM', t: 0.06 };
    case 'roll': return { clip: 'Roll', t: 0.08 + 0.85 * (1 - mv.landT / (mv.landDur || 0.24)) };
    case 'land': case 'landHard': return { clip: 'Jump_Land', t: Math.min(0.97, 0.05 + 0.9 * (1 - mv.landT / (mv.landDur || 0.2))) };
  }
  return null;
}

const _targets = new Map();
const _bw = { F: new THREE.Vector3(), A: new THREE.Vector3(), H: new THREE.Vector3(), R: new THREE.Vector3(), t: new THREE.Vector3(),
  pL: new THREE.Vector3(), pR: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion() };
const _AX = new THREE.Vector3(1, 0, 0), _AY = new THREE.Vector3(0, 1, 0), _AZ = new THREE.Vector3(0, 0, 1);

/** Pone pesos y tiempos y evalúa el mezclador. */
function applyMixer(u, dt, mode, v, first) {
  const fade = first ? 1 : Math.min(1, dt * 9);
  // capa base: cada peso se acerca a su objetivo (transición) y se normaliza
  for (const [n] of _targets) u.act(n);
  let sum = 0;
  for (const [n, a] of u.actions) {
    const tgt = _targets.get(n) || 0;
    if (!u.base.has(n) && !tgt) continue;
    const w = (u.base.get(n) || 0) + (tgt - (u.base.get(n) || 0)) * fade;
    if (w < 0.002 && !tgt) u.base.delete(n); else { u.base.set(n, w); sum += w; }
  }
  // fase compartida de la marcha
  let stride = 0, sw = 0;
  for (const [n, w] of u.base) if (STRIDE[n]) { stride += STRIDE[n] * w; sw += w; }
  // el jugador trae su propia fase (lógica): el esqueleto la sigue tal cual
  if (u.extPhi != null) u.phi = ((u.extPhi % 1) + 1) % 1;
  else if (sw > 0.01) u.phi = (u.phi + dt * Math.max(0.6, v) / (stride / sw)) % 1;
  u.autoT += dt;
  const O = u.over, ov = Math.min(1, O.atk + O.dodge + O.hit);
  const baseK = (1 - ov) / (sum || 1);
  for (const [n, a] of u.actions) {
    let w = (u.base.get(n) || 0) * baseK;
    if (n === u.atkClip) w += O.atk;
    if (n === u.dodgeClip) w += O.dodge;
    if (n === 'Hit_Chest') w += O.hit;
    a.setEffectiveWeight(w);
    if (w <= 0) continue;
    const D = a.userData.dur;
    if (n === u.atkClip) a.time = u.atkT * D;
    else if (n === u.dodgeClip) a.time = u.dodgeT * D;
    else if (n === 'Hit_Chest') a.time = u.hitT * D;
    else if (u.script && n === u.script.clip && u.script.t != null) a.time = Math.min(D - 0.02, u.script.t * D);
    else if (STRIDE[n]) a.time = u.phi * D;
    else if (n === 'Death01') { u.deathT = Math.min(D - 0.02, (u.deathT || 0) + dt); a.time = u.deathT; }
    else a.time = u.autoT % D;
  }
  if (mode !== 'death') u.deathT = 0;
  // el mezclador sólo escribe un hueso si su valor cambió desde la vez
  // anterior: devolvemos los retocados (IK, torsión…) a lo que él dejó para
  // que los retoques no se acumulen
  for (const s of u.touched) { s.b.quaternion.copy(s.q); s.b.position.copy(s.p); }
  u.mixer.update(0);
  for (const s of u.touched) { s.q.copy(s.b.quaternion); s.p.copy(s.b.position); }
}

/** Anima un personaje con esqueleto (mismo contrato que animateCharacter). */
export function animateActor(g, p, t) {
  g.userData.face05?.(t, !!(p.stance || p.pose === "rise"));
  const u = g.userData;
  const first = u._t === undefined;
  const dt = Math.min(0.1, Math.max(0, t - (u._t ?? t)));
  u._t = t;
  // C0: reloj de las transiciones sentarse / levantarse de los Primeros
  if (u.look) {
    const sit = p.pose === 'sit', rise = p.pose === 'rise';
    if (sit && !u._wasSit) u.sitT = 0;
    if (sit) u.sitT = (u.sitT || 0) + dt;
    if (rise && !u._wasRise) u.riseK = 0;
    if (rise) u.riseK = Math.min(1, (u.riseK || 0) + dt / 1.05);
    u._wasSit = sit; u._wasRise = rise;
  }
  const mode = baseTargets(u, p, _targets);
  const v = actorSpeed(p, u);

  // ---- golpe en curso
  const aph = !u.look && p.atk ? atkPhase(p) : null;
  u.aph = aph;                     // la capa de agarre lo lee (golpes propios de cada familia)
  const seg = aph && ATK[aph.anim] ? ATK[aph.anim][aph.ph] : null;
  if (seg) {
    u.atkClip = seg[0]; u.act(seg[0]);
    u.atkT = Math.min(0.999, seg[1] + (seg[2] - seg[1]) * aph.u);
    u.over.atk = Math.min(1, u.over.atk + dt * 16);
  } else u.over.atk = Math.max(0, u.over.atk - dt * 6);

  // ---- esquiva: voltereta hacia donde vas, o paso atrás
  if (!u.look && p.dodge) {
    const by = p.body ?? p.dir;
    const fx = Math.cos(by), fy = Math.sin(by);
    const fwd = p.dodge.dx * fx + p.dodge.dy * fy, str = -fy * p.dodge.dx + fx * p.dodge.dy;
    // M7A: paso atrás y paso lateral (en guardia) sin rodar; voltereta si no
    const back = fwd < -0.6 || p.dodge.kind === 'back' || p.dodge.kind === 'side';
    u.dodgeClip = back ? 'Hit_Knockback' : 'Roll'; u.act(u.dodgeClip);
    const k = Math.min(1, p.dodge.t / (p.dodge.dur || DODGE.dur));
    u.dodgeT = back ? 0.05 + 0.5 * k : 0.06 + 0.6 * k;
    u.yawT = back ? 0 : Math.atan2(-str, fwd);
    // el paso lateral es corto: apenas un amago del clip, el resto lo pone el desplazamiento
    u.over.dodge = Math.min(p.dodge.kind === 'side' ? 0.4 : 1, u.over.dodge + dt * 20);
  } else {
    if (u.over.dodge > 0 && u.dodgeT !== undefined) u.dodgeT = Math.min(0.95, u.dodgeT + dt * 0.9);
    u.over.dodge = Math.max(0, u.over.dodge - dt * 7);
    u.yawT = 0;
  }
  let dy = (u.yawT || 0) - u.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  u.yaw += dy * Math.min(1, dt * 22);

  // ---- golpe recibido
  if (!u.look && p.hitT > 0) { u.hitT = Math.min(0.99, 1 - p.hitT / 0.35); u.over.hit = Math.min(0.75, p.hitT / 0.35 * 1.6); u.act('Hit_Chest'); }
  else u.over.hit = Math.max(0, u.over.hit - dt * 8);
  // no pasar de 1 entre todas las capas superpuestas
  const tot = u.over.atk + u.over.dodge + u.over.hit;
  if (tot > 1) { u.over.atk /= tot; u.over.dodge /= tot; u.over.hit /= tot; }

  u.extPhi = !u.look && typeof p.gaitPhi === 'number' ? p.gaitPhi : null;
  applyMixer(u, dt, mode, v, first);

  // ---- inclinación en las curvas y orientación de la voltereta
  const yawNow = p.body ?? p.dir ?? 0;   // M4.1: el cuerpo, no la cámara
  if (u._lastDir === undefined) u._lastDir = yawNow;
  let dd = yawNow - u._lastDir; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
  u._lastDir = yawNow;
  // giro por segundo (independiente de los FPS), suavizado
  const turnRate = dt > 0 ? dd / dt : 0;
  u._turn = (u._turn || 0) + (turnRate - (u._turn || 0)) * Math.min(1, dt * 9);
  const lean = Math.max(-0.2, Math.min(0.2, -u._turn * (p.running ? 0.05 : 0.03)));
  u.root.rotation.set(0, u.yaw, lean * 0.6);
  // M4.1: en guardia (apuntando o peleando) se puede ir de lado o hacia
  // atrás. No hay clips de lado/atrás en la biblioteca gratuita, así que
  // las caderas giran hacia donde se va (o al revés, al retroceder) y el
  // tronco vuelve a mirar al frente; la zancada sigue el desplazamiento
  // real (hacia atrás, la fase retrocede: los pies no patinan).
  let legW = 0;
  if (!u.look && p.stance && v > 0.2 && typeof p.moveRel === 'number') {
    const r = p.moveRel, back = Math.cos(r) < -0.34;
    legW = Math.max(-1.1, Math.min(1.1, back ? Math.atan2(Math.sin(r - Math.PI), Math.cos(r - Math.PI)) : r));
  }
  u.legYaw = (u.legYaw || 0) + (legW - (u.legYaw || 0)) * Math.min(1, dt * 10);
  if (!u.look && Math.abs(u.legYaw) > 0.005 && u.bones.pelvis) {
    rotAxis(u.bones.pelvis, UP, -u.legYaw);
    rotAxis(u.bones.sp1, UP, u.legYaw * 0.45);
    rotAxis(u.bones.sp3, UP, u.legYaw * 0.4);
    rotAxis(u.bones.neck, UP, u.legYaw * 0.15);
  }
  // Contrapeso cervical al cambiar la dirección del paso. El mezclador
  // restaura neck_01 al comienzo de cada fotograma. Sin alterar la puntería.
  if (!u.look && u.bones.neck && !p.stance && !p.crouch && !p.aiming && !p.attack && !p.mv?.act) {
    rotAxis(u.bones.neck, UP, Math.max(-.105,Math.min(.105,(u._turn || 0)*.043)));
  }
  // M14 §3: traspaso de peso adelante-atrás: al arrancar y acelerar el tronco se adelanta; al frenar se echa atrás
  // (aceleración real del cuerpo, suavizada; sin ella, la marcha empezaba y paraba sin peso)
  if (!u.look && u.bones.sp1) {
    const vNow = p.speedNow || 0;
    const acc = dt > 1e-4 && u._vPrev != null ? (vNow - u._vPrev) / dt : 0;
    u._vPrev = vNow;
    const libre = !p.stance && !p.crouch && !p.attack && !p.atk && !p.dodge && !(p.mv?.act) && (p.mv?.st ?? 'ground') === 'ground';
    const want = libre ? Math.max(-0.11, Math.min(0.14, acc * 0.016)) : 0;
    // fuera de la marcha libre (saltar un muro, trepar, atacar…) se suelta deprisa: esas poses ya traen su peso y
    // las manos buscan su agarre (con el tronco aún adelantado, la mano no llegaba al canto)
    u._peso = (u._peso || 0) + (want - (u._peso || 0)) * Math.min(1, dt * (libre ? 7 : 22));
    if (Math.abs(u._peso) > 0.002) {
      _v5.set(Math.sin(yawNow), 0, -Math.cos(yawNow));   // eje que inclina hacia delante (cuerpo mirando a yawNow)
      rotAxis(u.bones.sp1, _v5, u._peso);
      rotAxis(u.bones.neck || u.bones.sp3, _v5, -0.5 * u._peso);   // la mirada se mantiene
    }
  }
  // en los golpes, el cuerpo se adelanta la mitad de lo que marca el clip
  // (el combate ya desplaza al jugador con el "lunge")
  if (u.over.atk > 0.01) {
    const pe = u.bones.pelvis, r = u.pelvisRest, k = 1 - 0.55 * u.over.atk;
    pe.position.x = r.x + (pe.position.x - r.x) * k;
    pe.position.y = r.y + (pe.position.y - r.y) * k;
  }
  if (u.over.atk > 0.01) daLaCara(u, aph?.anim, Math.min(1, u.over.atk * 1.2), !!(u.weapons?.[p.weapon] && gripFor(u.gripIds?.[p.weapon] || p.weapon)?.off)); else if (u.giros) u.giros.anim = '';
  // C0: respiración y mirada (src/actorlife.js), por encima de los clips
  {
    const sitting = p.pose === 'sit' || p.pose === 'rise' || !!p.resting;
    const lifeK = mode === 'death' || (mode === 'script' && !sitting) ? 0
      : (1 - u.over.atk) * (1 - u.over.dodge) * (1 - 0.7 * u.over.hit) * (sitting ? 0.7 : 1);
    applyLife(g, u, p, v, dt, lifeK);
  }
  g.updateMatrixWorld(true);

  // ---- ropa, armadura, mochila, carcaj
  u.bag.visible = !!p.hasBackpack;
  // M13: la mochila de Tripo baja la primera vez que se lleva (no antes)
  if (u.bag.visible && u.bag.userData.t2 === undefined && !u.look) vestirMochila(u.bag);
  if (u.armor) syncArmor(u.armor, p.armor);
  const A = p.armor || {};
  u.art07?.(t,A,p);
  for (const h of u.meshes.hair) if (h.name !== 'Hair_Beard') h.visible = !A.head;
  const P = u.meshes.parts;
  const br = P.Male_Ranger_Arms_Bracer || P.Female_Ranger_Arms_Bracer;
  if (br) br.visible = !A.arms;
  // con botas de armadura, las botas altas del explorador dejan sitio a
  // un calzado bajo (si no, se ven dos botas una encima de otra)
  const boots = P.Male_Ranger_Feet_Boots, shoes = u.meshes.shoes;
  if (boots && shoes) { boots.visible = !A.feet; shoes.visible = !!A.feet; }
  if (u.quiver) u.quiver.visible = !!(p.weapons && p.weapons.includes('bow'));

  if (u.look) { npcExtras(g, u, p, t); return; }
  // el arma empuñada va en su encaje de la mano; las demás que lleva, en su
  // vaina o a la espalda (M5A). Sin encajes (otros personajes): sólo la activa.
  // M5B: trepando, colgado, superando un obstáculo o sentado, el arma va a su vaina
  const stowAll = handsBusy(p) || !!p.resting;
  // M13: con mochila, lo guardado a la espalda va por fuera de ella (sobre su cara exterior)
  const fuera = !u.bag.visible ? 0 : u.bag.userData.t2 ? u.bag.userData.t2.fondo : 0.08;
  for (const st of Object.values(u.stows || {})) if (st?.userData.atras) st.position.copy(st.userData.base).addScaledVector(st.userData.atras, fuera);
  // M14 §5: bajo un paso bajo, lo largo que va a la espalda (lanza, arco, espada a dos manos) se tumba hacia su lado
  const tumba = u._bajo?.t || 0;
  for (const st of Object.values(u.stows || {})) {
    const D = st?.userData;
    if (!D?.qBase || !D.eje) continue;
    // el giro que más baja esa pieza (lo busca agacharseBajo), sobre los ejes adelante-atrás y de lado del tronco
    if (!(tumba > 0.001 && D.cur)) { if (D._tumb) { st.quaternion.copy(D.qBase); D._tumb = false; } continue; }
    tumbarPieza(st, D.cur.f * tumba, D.cur.l * tumba); D._tumb = true;
  }
  for (const [k, w] of Object.entries(u.weapons)) {
    const active = p.weapon === k && !stowAll;
    const home = active ? u.sockets?.[k] : (p.weapons?.includes(k) ? u.stows?.[k] : null);
    if (home && w.parent !== home) home.add(w);
    w.visible = active || !!home;
  }

  // M6A: escudo: en el antebrazo con un arma de una mano o los puños; si no, a la espalda
  const shOn = !!(u.shield && p.shieldId && u.shield.children.length);
  const shUse = shOn && !stowAll && (p.weapon === 'fists' || (p.weapon === 'machete' && u.gripIds?.machete && gripFor(u.gripIds.machete).hand === 'r' && !gripFor(u.gripIds.machete).off));
  if (u.shield) {
    const home = shUse ? u.sockets.shield : shOn ? u.stows?.shield : null;
    if (home && u.shield.parent !== home) home.add(u.shield);
    u.shield.visible = !!home;
  }

  // ---- M5A: agarre y capa del tren superior (src/grips.js)
  const slot = u.weapons[p.weapon] && !stowAll ? p.weapon : null;
  if (slot) {
    const id = u.gripIds[slot] || slot;
    const cfg = gripFor(id);
    const aim = slot === 'bow' ? Math.min(1, (p.draw || 0) * 3) : 0;
    // golpes con postura propia (src/data/grips.js attack.moves): manda la
    // capa de agarre; si no, el clip de ataque con la capa a `layer`
    // M7A: TODOS los golpes con arma tienen su arco (src/strikes.js): manda la
    // capa de agarre (el clip pone piernas y tronco); el arco no golpea
    const ownMove = !!(aph && !aph.pose && slot !== 'bow');
    const layerT = ownMove ? 1 : (cfg.attack?.layer || 0);
    u._atkLayer = (u._atkLayer ?? layerT) + (layerT - (u._atkLayer ?? layerT)) * Math.min(1, dt * 12);
    const atkK = 1 - u.over.atk * (1 - u._atkLayer);
    const k = atkK * (1 - u.over.dodge) * (1 - 0.6 * u.over.hit) * (1 - aim);
    applyGripLayer(g, u, p, id, slot, v, dt, k);
    if (slot === 'bow') bowPose(g, u, p);
    // la otra mano en el mango: siempre en armas a dos manos; en las de asta,
    // sólo en guardia y al golpear (explorando se lleva con una)
    const offW = !cfg.off ? 0 : !cfg.off.states ? 1
      : Math.max(u.over.atk, cfg.off.states.reduce((a, st) => a + (u.grip?.weights?.[st] || 0), 0));
    u._offW = (u._offW ?? offW) + (offW - (u._offW ?? offW)) * Math.min(1, dt * 8);
    applyOffHand(g, u, id, slot, u._offW * (1 - u.over.dodge));
    // dedos cerrados sobre el mango (la mano que tensa la cuerda, no)
    const main = cfg.hand === 'l' ? u.fingers?.l : u.fingers?.r;
    curlFingers(main, cfg.curl ?? 1, 1);
    if (cfg.off) curlFingers(cfg.hand === 'l' ? u.fingers?.r : u.fingers?.l, cfg.curl ?? 1, (u._offW || 0) * (1 - u.over.dodge));
  }
  // M6A: el brazo del escudo (su propia capa y estado); al parar un golpe, en alto
  if (shUse) {
    const was = p.blocking;
    p.blocking = (p.shieldUpT || 0) > 0 || !!p.guard || (p.stance && !p.atk && !p.moving);
    const kS = (1 - u.over.dodge) * (1 - 0.6 * u.over.hit);   // al golpear con la otra mano, el escudo se queda en su sitio
    applyGripLayer(g, u, p, 'escudo_tablas', 'shield', v, dt, kS, 'gripSh');
    p.blocking = was;
    curlFingers(u.fingers?.l, 1, 1);
  }
}

/** Arquero diestro: de perfil al blanco, brazo del arco extendido en la
    línea de tiro y la mano de la cuerda anclada bajo la mandíbula. */
function bowPose(g, u, p) {
  const d = p.draw || 0, aim = Math.min(1, d * 3);
  if (aim < 0.001) return;
  const pt = (p.pitch || 0) * aim;
  const Bn = u.bones;
  rotAxis(Bn.pelvis, UP, -0.8 * aim);
  rotAxis(Bn.sp1, UP, -0.3 * aim);
  rotAxis(Bn.sp3, UP, -0.32 * aim);
  rotAxis(Bn.neck, UP, 0.62 * aim);
  rotAxis(Bn.head, UP, 0.7 * aim);
  // la cabeza acompaña la inclinación de la mira
  g.getWorldQuaternion(_bw.q);
  const right = _bw.t.set(1, 0, 0).applyQuaternion(_bw.q);
  rotAxis(Bn.head, right, -pt * 0.55);
  const B = _bw;
  B.F.set(0, Math.sin(pt), Math.cos(pt)).applyQuaternion(_bw.q);           // línea de tiro (mundo)
  B.A.set(-0.05, -0.06, 0.05); u.head.localToWorld(B.A);                     // ancla: mandíbula derecha
  const SL = wpos(u.armL.bones[0], _v1);
  B.t.subVectors(B.A, SL);
  const reach = 0.475;
  const bq = B.t.dot(B.F), cq = B.t.lengthSq() - reach * reach;
  const tt = -bq + Math.sqrt(Math.max(0, bq * bq - cq));
  B.H.copy(B.A).addScaledVector(B.F, Math.max(0.28, tt));
  const span = B.H.distanceTo(B.A);
  const pull = 0.18 + (span - 0.18) * Math.min(1, d);
  B.R.copy(B.H).addScaledVector(B.F, -pull - 0.09);
  // polos: codo del arco girado hacia fuera; codo de tensar detrás, en la
  // línea de la flecha
  const side = _v2.crossVectors(UP, B.F).normalize();
  B.pL.copy(side).multiplyScalar(-0.5).addScaledVector(UP, -0.45).addScaledVector(B.F, -0.1);
  B.pR.copy(B.F).multiplyScalar(-0.25).addScaledVector(side, 0.1 + 0.45 * (1 - Math.min(1, d)));
  B.pR.y += 0.05 - 0.15 * (1 - Math.min(1, d));
  // M5A: la mano del arco lleva el ENCAJE del arco a la línea de tiro (el
  // arco vertical, apenas ladeado), y la muñeca sale de ahí; antes se giraba
  // el arco aparte de la mano
  const sock = u.sockets?.bow;
  if (sock) {
    B.t.copy(UP).addScaledVector(side, -0.12).addScaledVector(B.F, -UP.dot(B.F)).normalize();   // lomo: arriba, un poco ladeado
    _bw.q.setFromRotationMatrix(_bwM.makeBasis(_v3.crossVectors(B.t, _v4.copy(B.F).negate()), B.t, _v4));
    placeGrip(u.armL, sock, B.H, _bw.q, B.pL, aim);
  } else twoBoneIK(...u.armL.bones, B.H, B.pL, aim);
  twoBoneIK(...u.armR.bones, B.R, B.pR, aim);
}
const _bwM = new THREE.Matrix4();

/** Primeros: utensilios, beber sentado, mapa sostenido, espalda encorvada. */
function npcExtras(g, u, p, t) {
  const look = u.look, props = u.props || {};
  if (props.mug) props.mug.visible = p.pose === 'sit';
  if (props.tool) props.tool.visible = p.pose === 'work' && !u.parcel06;
  g.getWorldQuaternion(_bw.q);
  const right = _bw.t.set(1, 0, 0).applyQuaternion(_bw.q).clone();
  if (look.stoop && p.pose !== 'sit') rotAxis(u.bones.sp1, right, look.stoop);
  if (p.inspect06) {
    rotAxis(u.bones.sp1, right, 0.125);
    rotAxis(u.bones.head, right, 0.31 + Math.sin(t * 2.2) * 0.066);
  }
  if (u.parcel06) {
    // Recogida y marcha con dos asas. Estado visual efímero, ajeno a la mochila.
    const box = u.parcel06;
    if (box.userData.start06 == null) box.userData.start06 = t;
    const k = sstep(0, 0.56, t - box.userData.start06);
    box.position.set(0, 0.94 + 0.15 * k + (p.moving ? Math.sin(t * 9) * 0.014 : 0), 0.46 - 0.105 * k);
    box.updateMatrixWorld(true);
    const L = _bw.H.set(0.232, -0.02, 0).applyMatrix4(box.matrixWorld);
    const R = _bw.A.set(-0.232, -0.02, 0).applyMatrix4(box.matrixWorld);
    twoBoneIK(...u.armL.bones, L, _bw.pL.set(0,-1,0).addScaledVector(right, 0.4), 1);
    twoBoneIK(...u.armR.bones, R, _bw.pR.set(0,-1,0).addScaledVector(right, -0.4), 1);
    return;
  }
  if (p.pose === 'sit' && p.drink > 0) {
    // sube la jarra a la boca
    const k = Math.sin(Math.min(1, (1.6 - p.drink) / 1.6) * Math.PI);
    const T = _bw.H.set(0.02, -0.07, 0.13); u.head.localToWorld(T);
    rotAxis(u.bones.head, right, -0.35 * k);
    _bw.pL.set(0, -1, 0).addScaledVector(right, 0.6);
    twoBoneIK(...u.armL.bones, T, _bw.pL, k);
  }
  if (p.pose === 'work' && look.prop === 'map') {
    // mapa abierto delante del pecho, con las dos manos
    const k = 1;
    const c = _bw.R.set(0, 1.12, 0.36).applyMatrix4(g.matrixWorld);
    const L = _bw.H.copy(c).addScaledVector(right, 0.15), R = _bw.A.copy(c).addScaledVector(right, -0.15);
    rotAxis(u.bones.head, right, 0.45 + Math.sin(t * 0.7) * 0.05);
    _bw.pL.set(0, -1, 0).addScaledVector(right, 0.5);
    twoBoneIK(...u.armL.bones, L, _bw.pL, k);
    _bw.pR.set(0, -1, 0).addScaledVector(right, -0.5);
    twoBoneIK(...u.armR.bones, R, _bw.pR, k);
  }
}
