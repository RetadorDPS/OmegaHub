// M13 · Primeros planos de Mateo, Iria y Marea (mirada, cuello y gola de la armadura élite). Partida de ensayo.
//   node tools/m11/juego.mjs <carpeta> tools/tripo02/capturas/caras.js
const T = await import('/src/tripo01.js');
const ex = await import('/src/examinar.js');
const p = g.player;
for (const o of g.grievers || []) { o.sleep?.(); o.parked = true; }
await wait(1500);
R.setProfile?.('alto', { auto: false });
const set = async (ident) => { const marea = ident === 'marea'; T.elegir(g, marea ? { marea: true } : { identidad: ident, marea: false }); const k0 = marea ? 'Marea' : ident === 'mateo' ? 'Mateo' : 'Iria'; for (let i = 0; i < 80; i++) { await frames(2); const c = T.cuerpoTripo(R.charGroup); if (c && c.k.startsWith(k0)) break; await wait(100); } await frames(6); };
const out = {};
for (const who of ['mateo', 'iria', 'marea']) {
  await set(who);
  ex.abrirExamen(g);
  const cam = async (name, yaw, pitch, dist) => { Object.assign(R.inspect, { yaw: p.dir + yaw, pitch, dist, focus: 'cabeza' }); await frames(30); await shot(who + '_' + name); };
  await cam('cara_armadura', 0, 0.02, 0.75);
  await cam('cara34_armadura', 0.6, 0.05, 0.8);
  const gola = R.charGroup.children.filter((c) => c.name.endsWith('#cuello')).map((c) => [c.name, c.visible]);
  const torso = p.armor?.torso; p.armor.torso = null; await frames(12);
  await cam('cara_sin', 0, 0.02, 0.75);
  await cam('perfil_sin', 1.5708, 0.02, 0.9);
  p.armor.torso = torso; await frames(6);
  ex.cerrarExamen(g);
  out[who] = gola;
}
return out;
