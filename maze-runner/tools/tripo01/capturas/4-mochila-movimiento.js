const T = await import('/src/tripo01.js');
const p = g.player;
g.skipIntro?.(true); p.health = p.maxHealth = 1e6; p.maxStamina = p.stamina = 1e6;
for (const o of g.grievers || []) { o.sleep?.(); o.parked = true; }
await wait(1500);
R.setProfile?.('alto', { auto: false });
const waitGame = (sec) => new Promise((res) => { const t0 = g.time; const tick = () => (g.time - t0 >= sec ? res() : setTimeout(tick, 50)); tick(); });
const body = async (k) => { for (let i = 0; i < 150; i++) { await frames(2); const c = T.cuerpoTripo(R.charGroup); if (k ? c && c.k.startsWith(k) : !c) return true; await wait(100); } return false; };
const log = [];
// 1 · interfaz: mochila → fila Tripo
g.ui.openBag(); await frames(10);
const row = () => document.querySelector('#panelBag .bag-sets.tripo01');
const click = (sel) => { const b = row().querySelector(sel); b.click(); };
document.querySelector('#bagSets')?.scrollIntoView({ block: 'center' }); await frames(4);
await shot('u_fila');
click('[data-ident="mateo"]'); log.push(['mateo', await body('Mateo'), row().querySelector('.on')?.textContent]);
click('[data-marea]'); log.push(['marea', await body('Marea'), [...row().querySelectorAll('.on')].map((b) => b.textContent)]);
await shot('u_marea');
click('[data-ident="iria"]'); log.push(['iria con marea', await body('Marea'), p.tripo]);
click('[data-marea]'); log.push(['quitar marea → iria', await body('Iria'), p.tripo]);
click('[data-ident="explorador"]'); log.push(['explorador', await body(null), p.tripo]);
click('[data-ident="mateo"]'); log.push(['mateo', await body('Mateo')]);
g.ui.resumeFromOverlay();
await frames(10); log.push(['estado', g.state]);
// 2 · movimiento en campo abierto
const sp = g.world.spawn; p.x = sp.x; p.y = sp.y; p.dir = 0.4 + Math.PI; await waitGame(1.0);
const k = g.input.keys;
k.add('KeyW'); await waitGame(1.0); await shot('v_andar');
k.add('ShiftLeft'); await waitGame(1.0); await shot('v_correr');
g.input.press.jump = true; await waitGame(0.22); await shot('v_salto'); log.push(['salto z', +(p.z || 0).toFixed(2)]);
k.delete('ShiftLeft'); await waitGame(0.8);
g.input.press.dodge = true; await waitGame(0.12); await shot('v_esquiva');
k.delete('KeyW'); await waitGame(1.0);
// 3 · colisión con el muro del Área: empujar hacia delante 6 s
const x0 = p.x, y0 = p.y;
k.add('KeyW'); k.add('ShiftLeft'); await waitGame(6); await shot('v_muro'); k.delete('KeyW'); k.delete('ShiftLeft');
log.push(['avance', +Math.hypot(p.x - x0, p.y - y0).toFixed(1), 'celda', g.world.cellAt?.(p.x, p.y) ?? null]);
p.crouch = true; await waitGame(0.8); await shot('v_agachado'); p.crouch = false;
return log;
