// M13 · El farol de cintura (src/designs/lantern.js, colgado de la cadera) sobre Mateo e Iria, encendido.
//   node tools/m11/juego.mjs <carpeta> tools/tripo02/capturas/farol.js
const T = await import('/src/tripo01.js');
const ex = await import('/src/examinar.js');
const p = g.player;
for (const o of g.grievers || []) { o.sleep?.(); o.parked = true; }
await wait(1500);
R.setProfile?.('alto', { auto: false });
p.lampOn = true; p.battery = 100;
const set = async (ident) => { T.elegir(g, { identidad: ident, marea: false }); const k0 = ident === 'mateo' ? 'Mateo' : 'Iria'; for (let i = 0; i < 80; i++) { await frames(2); const c = T.cuerpoTripo(R.charGroup); if (c && c.k.startsWith(k0)) break; await wait(100); } await frames(6); };
const out = {};
for (const who of ['mateo', 'iria']) {
  await set(who);
  ex.abrirExamen(g);
  const cam = async (name, yaw, pitch, dist) => { Object.assign(R.inspect, { yaw: p.dir + yaw, pitch, dist, focus: 'cuerpo' }); await frames(30); await shot(who + '_' + name); };
  await cam('farol_lado', 1.5708, 0.05, 1.3);
  await cam('farol_tresq', 2.3, 0.1, 1.4);
  const arm = { ...p.armor }; for (const k in p.armor) p.armor[k] = null; await frames(12);
  await cam('farol_lado_sin', 1.5708, 0.05, 1.3);
  await cam('farol_espalda_sin', 3.1416, 0.05, 1.5);
  Object.assign(p.armor, arm); await frames(6);
  const lt = R.charGroup.userData.lanternObj;
  const wp = lt?.getWorldPosition(lt.position.clone()); R.charGroup.worldToLocal(wp);
  out[who] = lt ? { visible: lt.visible, padre: lt.parent?.name, local: wp.toArray().map((v) => +v.toFixed(3)) } : null;
  ex.cerrarExamen(g);
}
return out;
