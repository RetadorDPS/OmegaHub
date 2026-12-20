import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] }); const p = await b.newPage(); await p.setBypassServiceWorker(true);
p.on('console', m => { if (m.type()==='error') console.log('ERR', m.text()); });
await p.goto('http://127.0.0.1:8010/index.html?noop', { waitUntil: 'domcontentloaded' });
const out = await p.evaluate(async () => {
  const A = await import('/src/actor3d.js'); const T = await import('/vendor/three.module.js');
  await A.loadActors();
  const W = await import('/src/weaponmodels.js');
  const g = A.buildActor('player', { main07: true, makeWeapon: W.makeWeapon });
  g.updateMatrixWorld(true);
  const root = g.userData.root;
  const bones = [];
  root.traverse(o => { if (o.isBone) bones.push({ name: o.name, parent: o.parent?.isBone ? o.parent.name : null, pos: o.position.toArray(), quat: o.quaternion.toArray(), scale: o.scale.toArray(), world: o.matrixWorld.toArray() }); });
  const chain = []; let o = bones.length && root.getObjectByName('root'); while (o && o !== g) { chain.push({ name: o.name, type: o.type, pos: o.position.toArray(), quat: o.quaternion.toArray(), scale: o.scale.toArray() }); o = o.parent; }
  const box = new T.Box3(); const vis = [];
  g.traverse(o => { if (o.isMesh && o.visible) { o.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(o, true); box.union(bb); vis.push([o.name, bb.min.toArray().map(v=>+v.toFixed(3)), bb.max.toArray().map(v=>+v.toFixed(3))]); } });
  return { bones, chain, box: [box.min.toArray(), box.max.toArray()], vis, gscale: g.scale.toArray() };
});
const fs = await import('fs'); fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log('bones', out.bones.length, 'box', JSON.stringify(out.box), 'chain', JSON.stringify(out.chain)); console.log(out.vis.map(v=>v.join(' ')).join('\n'));
await b.close();
