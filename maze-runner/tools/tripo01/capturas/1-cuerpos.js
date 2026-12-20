const T = await import('/src/tripo01.js');
const p = g.player;
await wait(1500);
R.setProfile?.('alto', { auto: false });
const look = async (name, ident, marea) => {
  T.elegir(g, { identidad: ident, marea });
  for (let i = 0; i < 80; i++) { await frames(2); if (ident === 'explorador' || T.cuerpoTripo(R.charGroup)) break; await wait(100); }
  await frames(10);
  const ex = await import('/src/examinar.js');
  ex.abrirExamen?.(g);
  await frames(30);
  await shot(name);
  return T.cuerpoTripo(R.charGroup);
};
const out = {};
out.ex = await look('a_explorador', 'explorador', false);
out.mateo = await look('b_mateo', 'mateo', false);
out.iria = await look('c_iria', 'iria', false);
out.marea = await look('d_marea', 'mateo', true);
return out;
