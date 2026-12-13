// M7C (§14): ¿patinan las patas? Con el bestiario andando, mide cuánto se desliza cada pie mientras está apoyado
// (el punto más bajo de la pata durante la mitad del ciclo en que se apoya) frente a lo que avanza el cuerpo.
// 0 = el pie no se mueve del sitio; 1 = el pie va con el cuerpo (patina).
// Uso: [BASE=http://localhost:8010/] node tools/test-pisada.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:8010/';
const IDS = (process.env.IDS || 'lobo,jabali,carronero,liebre,ariete,rata').split(',');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
await page.goto(`${BASE}tools/bestiario.html?pose=walk&ids=${IDS.join(',')}&close=1&x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const R = await page.evaluate(async () => {
  const THREE = await import('/vendor/three.module.js');
  const out = {}, box = new THREE.Box3(), v = new THREE.Vector3();
  for (const it of window.__items) {
    const P = it.m.p, legs = ['flk', 'frk', 'blk', 'brk'].filter((n) => P[n]);
    if (!legs.length) continue;
    let slip = 0, sgn = 0, body = 0, n = 0, prev = null;
    const track = [];
    for (let f = 0; f < 160; f++) {
      const x0 = it.gv.x; window.__frames(1); const dxBody = it.gv.x - x0;
      if (Math.abs(dxBody) > 0.2) { prev = null; continue; }   // vuelta del bucle del banco
      it.m.root.updateMatrixWorld(true);
      const feet = legs.map((nm) => {   // centro de la «huella»: los vértices a menos de 3 cm del punto más bajo de la pata
        const pts = []; P[nm].traverse((o) => { if (!o.isMesh) return; const pos = o.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); pts.push([v.x, v.y]); } });
        const lo = Math.min(...pts.map((q) => q[1])), pad = pts.filter((q) => q[1] < lo + 0.03);
        return { x: pad.reduce((a, q) => a + q[0], 0) / pad.length, y: lo };
      });
      const w = it.m.walk; if (prev) track.push({ feet, prev, dxBody, stance: legs.map((_, i) => Math.cos(it.m.meta.gait === 'hop' ? w * 0.8 + (i < 2 ? 0 : Math.PI * 0.6) : w + (i === 0 || i === 3 ? 0 : Math.PI)) < -0.2) });
      prev = feet;
    }
    // apoyo = la mitad del ciclo en la que _quad no levanta la pata (cos(fase) < 0), sin los bordes
    for (const t of track) t.feet.forEach((p, i) => { if (t.stance[i]) { slip += Math.abs(p.x - t.prev[i].x); sgn += p.x - t.prev[i].x; body += Math.abs(t.dxBody); n++; } });
    out[it.gv.spec] = { apoyos: n, desliz: n ? +(slip / body).toFixed(2) : null, neto: n ? +(sgn / body).toFixed(2) : null };   // neto > 0: el pie va con el cuerpo; < 0: barre hacia atrás de más
  }
  return out;
});
console.log(JSON.stringify(R));
const bad = Object.entries(R).filter(([, r]) => r.neto == null || Math.abs(r.neto) >= 0.3);
for (const [k, r] of Object.entries(R)) console.log(`${Math.abs(r.neto) < 0.3 ? '✅' : '❌'} ${k}: el pie apoyado se desliza ${(r.neto * 100).toFixed(0)} % de lo que avanza el cuerpo (oscilación de la huella ${(r.desliz * 100).toFixed(0)} %)`);
console.log(bad.length ? `${bad.length} FALLOS` : 'TODO CORRECTO: sin patinaje neto (|neto| < 0,3)');
await browser.close();
process.exit(bad.length ? 1 : 0);
