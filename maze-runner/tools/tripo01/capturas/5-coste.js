// Coste por cuerpo con la misma vista (SwiftShader: sólo sirve para comparar, no para certificar el móvil)
const T = await import('/src/tripo01.js');
const p = g.player;
g.skipIntro?.(true); p.health = p.maxHealth = 1e6;
for (const o of g.grievers || []) { o.sleep?.(); o.parked = true; }
await wait(1500);
const sp = g.world.spawn; p.x = sp.x; p.y = sp.y; p.dir = 0.4 + Math.PI;
const res = {};
for (const prof of ['alto', 'medio']) {
  R.setProfile?.(prof, { auto: false });
  await frames(10);
  for (const [ident, marea] of [['mateo', false], ['explorador', false], ['iria', false], ['iria', true], ['explorador', false]]) {
    const t0 = performance.now();
    T.elegir(g, { identidad: ident, marea });
    let ok = false;
    for (let i = 0; i < 300; i++) { await frames(1); const c = T.cuerpoTripo(R.charGroup); if (ident === 'explorador' ? !c : c && c.k.startsWith(marea ? 'Marea' : ident === 'mateo' ? 'Mateo' : 'Iria')) { ok = true; break; } }
    const carga = Math.round(performance.now() - t0);
    p.x = sp.x; p.y = sp.y; p.dir = 0.4 + Math.PI; await frames(12);
    let c = 0, t = 0; const n = 8;
    for (let i = 0; i < n; i++) { await frames(1); c += R.frameInfo.calls; t += R.frameInfo.tris; }
    const m = R.renderer.info.memory;
    let pm = 0, pt = 0; const vis = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    R.charGroup.traverse((o) => { if (o.isMesh && vis(o)) { pm++; const gg = o.geometry; pt += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; } });
    const cu = T.cuerpoTripo(R.charGroup);
    res[`${prof}·${marea ? 'marea' : ident}`] = { ok, carga_ms: carga, calls: Math.round(c / n), tris: Math.round(t / n), cuerpo: cu ? `${cu.k} ${cu.tris}` : 'explorador', geos: m.geometries, tex: m.textures, pj_mallas: pm, pj_tris: Math.round(pt) };
  }
}
// liberar: tras volver al explorador no deben quedar texturas del cuerpo
T.elegir(g, { identidad: 'explorador', marea: false }); await frames(20);
res.fin = { tex: R.renderer.info.memory.textures, geos: R.renderer.info.memory.geometries };
return res;
