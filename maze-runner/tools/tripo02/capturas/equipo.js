// M13 · Mochila de Tripo y espada de brasa con Mateo e Iria (partida de ensayo; no guarda nada).
//   node tools/m11/juego.mjs <carpeta> tools/tripo02/capturas/equipo.js
const T = await import('/src/tripo01.js');
const ex = await import('/src/examinar.js');
const p = g.player;
p.health = p.maxHealth = 1e6;
for (const o of g.grievers || []) { o.sleep?.(); o.parked = true; }
await wait(1500);
R.setProfile?.('alto', { auto: false });
const waitGame = (sec) => new Promise((res) => { const t0 = g.time; const tick = () => (g.time - t0 >= sec ? res() : setTimeout(tick, 50)); tick(); });
const set = async (ident) => { T.elegir(g, { identidad: ident, marea: false }); for (let i = 0; i < 80; i++) { await frames(2); const c = T.cuerpoTripo(R.charGroup); if (c && c.k.startsWith(ident === 'mateo' ? 'Mateo' : 'Iria')) break; await wait(100); } await frames(6); };
const bagOk = async () => { for (let i = 0; i < 100; i++) { await frames(2); const b = R.charGroup.getObjectByName('t2mochila'); if (b) return true; await wait(100); } return false; };
const log = [];
p.hasBackpack = true;
equip('lanza_tosca');      // queda guardada a la espalda: por fuera de la mochila
equip('espada_brasa');     // en la mano
for (let i = 0; i < 60; i++) { await frames(2); await wait(50); }
for (const who of ['mateo', 'iria']) {
  await set(who);
  log.push([who, 'mochila', await bagOk()]);
  ex.abrirExamen(g);
  const cam = async (name, yaw, pitch, dist) => { Object.assign(R.inspect, { yaw: p.dir + yaw, pitch, dist, focus: 'cuerpo' }); await frames(30); await shot(who + '_' + name); };
  // cara (M13.6): de frente y tres cuartos, a la altura de los ojos
  p.weapon = 'fists'; await frames(8);
  const camF = async (name, yaw, pitch, dist, focus) => { Object.assign(R.inspect, { yaw: p.dir + yaw, pitch, dist, focus }); await frames(30); await shot(who + '_' + name); };
  await camF('cara', 0, 0.02, 0.75, 'cabeza');
  await camF('cara34', 0.6, 0.05, 0.8, 'cabeza');
  // empuñada (equip() la deja enfundada: se saca a la mano)
  p.weapon = 'machete'; await frames(12);
  await camF('arma', 0.5, 0.1, 1.2, 'arma');
  await cam('espalda', Math.PI, 0.12, 2.3);
  await cam('lado', Math.PI / 2, 0.08, 2.1);
  await cam('frente', 0, 0.08, 2.2);
  await cam('tresq', 2.4, 0.25, 1.6);
  // guardada: puños → la espada a su vaina de la cadera, la lanza a la espalda
  p.weapon = 'fists'; await frames(12);
  await cam('guardada_lado', -Math.PI / 2, 0.08, 2.1);
  await cam('guardada_espalda', Math.PI, 0.12, 2.3);
  p.weapon = 'machete'; await frames(6);
  ex.cerrarExamen?.(g);
  g.ui.resumeFromOverlay?.(); await frames(6);
}
// en marcha (Iria): andar, correr, agacharse, girar junto al muro
const sp = g.world.spawn; p.x = sp.x; p.y = sp.y; p.dir = 0.4 + Math.PI; await waitGame(1.0);
const k = g.input.keys;
k.add('KeyW'); await waitGame(1.0); await shot('m_andar');
k.add('ShiftLeft'); await waitGame(1.0); await shot('m_correr');
k.delete('ShiftLeft'); k.delete('KeyW');
p.crouch = true; await waitGame(0.8); await shot('m_agachada'); p.crouch = false;
k.add('KeyW'); k.add('ShiftLeft'); await waitGame(4); k.add('KeyD'); await waitGame(1.0); await shot('m_muro_giro');
for (const c of ['KeyW', 'ShiftLeft', 'KeyD']) k.delete(c);
const bag = R.charGroup.getObjectByName('t2mochila');
return { log, mochila: !!bag, tris: bag && bag.geometry.index.count / 3, arma: p.gear?.on?.weapon?.def || Object.values(p.gear?.on || {}).map((x) => x?.def) };
