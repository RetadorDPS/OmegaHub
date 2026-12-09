// Animaciones del personaje (v18): selecciona clips de la Universal Animation
// Library 1 y 2 de Quaternius (CC0), les quita lo que no sirve y los junta en
// models/anims.glb (sin mallas ni texturas).
//
//   npm install            (dev: @gltf-transform/*, meshoptimizer)
//   node tools/make-anims.mjs [carpeta-de-originales]
//
// - Sólo rotaciones de los huesos (+ posición de la pelvis): así cada cuerpo
//   conserva sus proporciones aunque la librería se grabara con otro maniquí.
// - Sin pistas de escala (todas valían 1).
// - Sin la raíz (el juego mueve y gira al personaje).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, dedup, mergeDocuments, meshopt, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// M5B: por defecto, los originales que ya viven en el repositorio
// (assets-originales/terceros/, con su License.txt CC0)
const ORIG = path.join(HERE, '..', '..', 'assets-originales', 'terceros');
const EXT = process.argv[2] || null;
const UAL1 = EXT ? path.join(EXT, 'rel/UAL1_Standard.glb') : path.join(ORIG, 'quaternius-universal-animation-library/UAL1_Standard.glb');
const UAL2 = EXT ? path.join(EXT, 'FreeModels/Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb') : path.join(ORIG, 'quaternius-universal-animation-library-2/UAL2_Standard.glb');
const SRC = [
  [UAL1, [
    'Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Roll',
    'Sword_Idle', 'Sword_Attack', 'Punch_Jab', 'Punch_Cross', 'Hit_Chest', 'Hit_Head', 'Death01',
    'Idle_Talking_Loop', 'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Fixing_Kneeling', 'Interact',
    'PickUp_Table', 'Idle_Torch_Loop',
    // M5B: salto, aterrizaje y sentarse junto al fuego
    'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Sitting_Enter', 'Sitting_Exit',
  ]],
  [UAL2, [
    'Sword_Regular_A', 'Sword_Regular_A_Rec', 'Sword_Regular_B', 'Sword_Regular_B_Rec', 'Sword_Regular_C',
    'Sword_Dash_RM', 'Sword_Block', 'Melee_Hook', 'Melee_Hook_Rec', 'Consume', 'OverhandThrow', 'TreeChopping_Loop',
    'Farm_Harvest', 'Idle_FoldArms_Loop', 'Idle_Lantern_Loop', 'Hit_Knockback', 'LayToIdle', 'Walk_Carry_Loop',
    'Idle_No_Loop', 'Yes',
    // M5B: trepar a un borde, saltos ágiles (superar obstáculos) y deslizarse agachado
    'ClimbUp_1m_RM', 'NinjaJump_Start', 'NinjaJump_Idle_Loop', 'NinjaJump_Land', 'Slide_Start', 'Slide_Loop', 'Slide_Exit',
  ]],
];
const KEEP_POS = new Set(['pelvis']);

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});

function clean(doc, keep) {
  const root = doc.getRoot();
  for (const a of root.listAnimations()) {
    if (!keep.includes(a.getName())) { a.dispose(); continue; }
    for (const ch of a.listChannels()) {
      const p = ch.getTargetPath(), n = ch.getTargetNode()?.getName();
      const drop = p === 'scale' || (p === 'translation' && !KEEP_POS.has(n)) || n === 'root';
      if (drop) { ch.getSampler()?.dispose(); ch.dispose(); }
    }
  }
  for (const m of root.listMeshes()) m.dispose();
  for (const s of root.listSkins()) s.dispose();
  for (const t of root.listTextures()) t.dispose();
  for (const m of root.listMaterials()) m.dispose();
}

let out = null;
for (const [file, keep] of SRC) {
  const doc = await io.read(file);
  clean(doc, keep);
  const missing = keep.filter((k) => !doc.getRoot().listAnimations().some((a) => a.getName() === k));
  if (missing.length) console.log('  ! no encontradas en', path.basename(file), missing);
  if (!out) out = doc; else mergeDocuments(out, doc);
}
// al juntar dos librerías quedan dos esqueletos con los mismos nombres: todas
// las pistas pasan al primero (el otro se va con prune)
{
  const byName = new Map();
  for (const n of out.getRoot().listNodes()) if (!byName.has(n.getName())) byName.set(n.getName(), n);
  for (const a of out.getRoot().listAnimations()) for (const ch of a.listChannels()) {
    const n = ch.getTargetNode(); const first = n && byName.get(n.getName());
    if (first && first !== n) ch.setTargetNode(first);
  }
  for (const sc of out.getRoot().listScenes()) if (sc !== out.getRoot().listScenes()[0]) sc.dispose();
}
await out.transform(unpartition(), resample({ tolerance: 0.0005 }), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const dst = process.env.MR_ANIMS_OUT || path.join(HERE, '..', 'models', 'anims.glb');
await io.write(dst, out);
// gltfpack (meshoptimizer) comprime las curvas de animación mucho mejor
// (cuaterniones a 12 bits, tiempos y posiciones cuantizados): ~5 veces menos
import { execFileSync } from 'node:child_process';
const tmp = dst.replace(/\.glb$/, '.raw.glb');
(await import('node:fs')).renameSync(dst, tmp);
execFileSync('npx', ['--yes', 'gltfpack@0.25', '-i', tmp, '-o', dst, '-c', '-kn', '-at', '14', '-ar', '12', '-af', '30'], { stdio: 'inherit' });
(await import('node:fs')).unlinkSync(tmp);
const anims = out.getRoot().listAnimations();
const { size } = await import('node:fs').then((fs) => fs.statSync(dst));
console.log(`anims.glb: ${anims.length} clips, ${(size / 1024).toFixed(0)} KB`);
console.log(anims.map((a) => a.getName()).join(' '));
