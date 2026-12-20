const T = await import('/src/tripo01.js');
const ex = await import('/src/examinar.js');
const THREE = await import('/vendor/three.module.js');
const p = g.player;
g.skipIntro?.(true); p.health = p.maxHealth = 1e6; p.maxStamina = p.stamina = 1e6;
for (const o of g.grievers || []) { o.sleep?.(); o.parked = true; }
await wait(1500);
R.setProfile?.('alto', { auto: false });
const waitGame = (sec) => new Promise((res) => { const t0 = g.time; const tick = () => (g.time - t0 >= sec ? res() : setTimeout(tick, 50)); tick(); });
const want = (ident, marea) => marea ? 'Marea' : ident === 'mateo' ? 'Mateo' : 'Iria';
const set = async (ident, marea) => { T.elegir(g, { identidad: ident, marea }); for (let i = 0; i < 120; i++) { await frames(2); const c = T.cuerpoTripo(R.charGroup); if (ident === 'explorador' ? !c : c && c.k.startsWith(want(ident, marea))) break; await wait(100); } await frames(6); };
const cam = async (name, yaw, pitch, dist, focus) => { Object.assign(R.inspect, { yaw: p.dir + yaw, pitch, dist, focus }); await frames(30); await shot(name); };
const info = () => { const fi = R.frameInfo || {}; return { calls: fi.calls, tris: fi.tris }; };
const out = {};
// 1 · Mateo con Fragua (examinar)
await set('mateo', false);
equip('fragua'); await frames(20);
for (let i = 0; i < 60 && !R.charGroup.getObjectByName?.('fragua') ; i++) await wait(100);
ex.abrirExamen(g);
await cam('f_arma', 0.6, 0.15, 1.4, 'arma');
await cam('f_cuerpo', 0.3, 0.1, 2.6, 'cuerpo');
ex.cerrarExamen(g); await frames(10);
// 2 · combate en tercera persona
const sp = g.world.spawn; p.x = sp.x; p.y = sp.y; p.dir = 0.4; await waitGame(1.0);
await shot('g_reposo'); out.mateoFragua = info();
g.combat.startMove(0);
await new Promise((res) => { const tick = () => (!p.atk || p.atk.t >= p.atk.move.wind + p.atk.move.act * 0.5 ? res() : setTimeout(tick, 20)); tick(); });
await shot('g_golpe');
await waitGame(1.2);
g.renderer.orbit = 1; await waitGame(0.6);
g.combat.startMove(0);
await new Promise((res) => { const tick = () => (!p.atk || p.atk.t >= p.atk.move.wind + p.atk.move.act * 0.4 ? res() : setTimeout(tick, 20)); tick(); });
await shot('g_golpe_lado'); g.renderer.orbit = 0;
await waitGame(1.0);
// 3 · Iria andando y corriendo
await set('iria', false);
const k = g.input.keys;
k.add('KeyW'); await waitGame(1.0); await shot('i_andar');
k.add('ShiftLeft'); await waitGame(1.0); await shot('i_correr');
g.input.press.jump = true; await waitGame(0.25); await shot('i_salto');
k.delete('ShiftLeft'); k.delete('KeyW'); await waitGame(1.0);
out.iria = info();
// 4 · Marea
await set('iria', true);
ex.abrirExamen(g);
await cam('m_frente', 0, 0.1, 2.5, 'cuerpo');
await cam('m_espalda', Math.PI, 0.1, 2.5, 'cuerpo');
await cam('m_brazo', 1.0, 0.15, 1.3, 'cuerpo');
ex.cerrarExamen(g); await frames(10); await waitGame(0.6);
out.marea = info();
g.combat.startMove(0);
await new Promise((res) => { const tick = () => (!p.atk || p.atk.t >= p.atk.move.wind + p.atk.move.act * 0.5 ? res() : setTimeout(tick, 20)); tick(); });
await shot('m_golpe'); await waitGame(1.0);
// 5 · noche con farol
g.cycleT = 600 + 60; await waitGame(2.0); await shot('n_marea');
await set('mateo', false); await waitGame(1.0); await shot('n_mateo');
// 6 · explorador (comparación de coste)
await set('explorador', false); await waitGame(1.0); out.explorador = info();
const c = T.cuerpoTripo(R.charGroup);
return { out, sigueTripo: !!c, noche: g.isNight, arma: p.weapon, blade: p.bladeId };
