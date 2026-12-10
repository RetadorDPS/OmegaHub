/* M6B-2 — Simulación del botín (Node, sin navegador).
   Tira miles de veces cada fuente en cada etapa territorial y dificultad
   (src/loot.js rollLootAt + src/data/territory.js) y comprueba:
     1. etapa temprana (8 sectores de siempre): nada por encima de raro y
        lo común manda; tras el primer guardián (Legado) llega a épico pero
        nunca a legendario;
     2. Fácil sin legendarias; el mítico sólo en Pesadilla y nunca en la
        etapa temprana; Normal sin míticos;
     3. el nivel medio de las piezas sube de etapa en etapa;
     4. las armas únicas no se repiten (miles de tiradas de guardián);
     5. frecuencia: cuántas piezas da cada fuente cada 100 tiradas
        (para que el botín sea frecuente pero no regalado);
     6. bolsas físicas (src/lootdrop.js): fusión de bolsas cercanas, tope,
        caducidad sólo de lo común, recogida sin duplicar ni perder.
   Uso: node tools/test-loot.mjs [tiradas=4000] */
import { rollLootAt } from '../src/loot.js';
import { STAGES, stageAt } from '../src/data/territory.js';
import { RARITY_ORDER, WEAPON_DEFS, UNIQUE_IDS } from '../src/data/items.js';
import { defOf, ensureGear } from '../src/inventory.js';
import { dropLoot, takeBag, enforceCap, MAX_BAGS, LOOT_DAYS, bagStats } from '../src/lootdrop.js';

const N = Number(process.argv[2]) || 4000;
let fail = 0;
const ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) fail++; return c; };

// sitios reales: sector de siempre (3), subsuelo, y regiones nuevas por peligro
const SITES = {
  temprana: { floor: 0, n: 3 }, subsuelo: { floor: 1, n: 5 }, media: { floor: 0, n: 10 },
  avanzada: { floor: 0, n: 12 }, profunda: { floor: 0, n: 14 },
};
function fakeGame(diff, level = 6, legacy = 0) {
  const site = { n: 3 };
  const g = {
    difficulty: diff, dayCount: 1, time: 0, items: [], legacy: { stage: legacy },
    player: { level, weapons: ['machete', 'bow', 'spear'], mats: {}, coins: 0, arrows: 0 },
    world: { regionAt: () => site.n, nearestFloor: (f, x, y) => ({ x, y }) },
    toast() {}, addToBag() { return true; }, audio: {}, progress: { discover() {}, addDiary() {} },
    _site: site,
  };
  ensureGear(g.player);
  return g;
}
function sim(diff, stage, source, opts = {}) {
  const g = fakeGame(diff, opts.level ?? 6, opts.legacy || 0);
  const S = SITES[stage];
  g._site.n = S.n;
  const st = stageAt(g, S.floor, 0, 0);
  const rar = {}, out = [];
  let items = 0, tierSum = 0;
  for (let i = 0; i < N; i++) {
    const got = [];
    rollLootAt(g, source, S.floor, 0, 0, { ...opts.ctx, to: (inst) => { got.push(inst); return true; } });
    for (const inst of got) {
      items++; rar[inst.rar] = (rar[inst.rar] || 0) + 1;
      tierSum += defOf(inst.def)?.tier || 1;
      out.push(inst);
    }
  }
  return { st, rar, items, per100: (items / N) * 100, avgTier: items ? tierSum / items : 0, out, g };
}
const pct = (r, k, n) => ((r[k] || 0) / Math.max(1, n)) * 100;
const maxRarOf = (r) => RARITY_ORDER.filter((k) => r[k]).pop() || '—';

console.log(`Tiradas por caso: ${N}\n`);
// 1) tabla de etapas
console.log('Etapas:', STAGES.map((s) => `${s.id} (n${s.tier.join('–')}, máx ${s.maxRar})`).join(' · '));
const rows = [];
for (const stage of Object.keys(SITES)) for (const source of ['beast', 'kill', 'remains', 'chest', 'vault']) {
  const r = sim('normal', stage, source, { ctx: { force: source === 'vault' } });
  rows.push({ stage, source, ...r });
  console.log(`  ${stage.padEnd(9)} ${source.padEnd(7)} piezas/100=${r.per100.toFixed(1).padStart(5)}  nivel medio=${r.avgTier.toFixed(2)}  común=${pct(r.rar, 'comun', r.items).toFixed(0)} %  máx=${maxRarOf(r.rar)}`);
}
// 1) temprana
const early = rows.filter((r) => r.stage === 'temprana');
ok(early.every((r) => !r.rar.epico && !r.rar.legendario && !r.rar.mitico), 'Etapa temprana: nada por encima de raro (5 fuentes, Normal)');
ok(early.filter((r) => r.source !== 'vault').every((r) => pct(r.rar, 'comun', r.items) >= 55), 'Etapa temprana: lo común es la mayoría (≥ 55 %)');
ok(early.every((r) => r.out.every((i) => (defOf(i.def)?.tier || 1) <= 2)), 'Etapa temprana: sólo piezas de nivel 1–2');
const leg = sim('normal', 'temprana', 'kill', { legacy: 1, ctx: { force: true } });
ok(!leg.rar.legendario && !leg.rar.mitico && leg.st.maxRar === 'epico', `Tras el primer guardián la etapa temprana sube a épico, nunca a legendario (máx ${maxRarOf(leg.rar)})`);
// 2) dificultad
const fac = sim('facil', 'profunda', 'vault', { level: 20, ctx: { force: true } });
ok(!fac.rar.legendario && !fac.rar.mitico, `Fácil: sin legendarias ni míticas (máx ${maxRarOf(fac.rar)})`);
const nor = sim('normal', 'profunda', 'vault', { level: 20, ctx: { force: true } });
ok(!nor.rar.mitico, `Normal: sin míticos (legendarias ${pct(nor.rar, 'legendario', nor.items).toFixed(1)} %)`);
ok(pct(nor.rar, 'legendario', nor.items) < 12, 'Normal: las legendarias no son indiscriminadas (< 12 % incluso en cámara de la etapa profunda)');
const pes = sim('pesadilla', 'profunda', 'kill', { level: 20, ctx: { force: true } });
const pesE = sim('pesadilla', 'temprana', 'kill', { level: 20, ctx: { force: true } });
ok((pes.rar.mitico || 0) > 0 && (pes.rar.mitico / pes.items) < 0.05, `Pesadilla: el mítico existe y es rarísimo (${pct(pes.rar, 'mitico', pes.items).toFixed(2)} %)`);
ok(!pesE.rar.mitico && !pesE.rar.epico, 'Pesadilla: ni mítico ni épico en la etapa temprana');
ok(pes.out.filter((i) => i.rar === 'mitico').every((i) => i.only === 'pesadilla'), 'Los míticos llevan la marca de Pesadilla (no se transfieren)');
// 3) nivel por etapa
const avg = (st) => rows.filter((r) => r.stage === st && r.source === 'chest')[0].avgTier;
ok(avg('temprana') < avg('media') && avg('media') < avg('avanzada') && avg('avanzada') < avg('profunda'),
  `El nivel medio sube por etapas (cofre: ${['temprana', 'media', 'avanzada', 'profunda'].map((s) => avg(s).toFixed(2)).join(' < ')})`);
// 4) únicas
{
  const g = fakeGame('normal', 12); g._site.n = 14;
  const seen = {};
  for (let i = 0; i < N; i++) rollLootAt(g, 'kill', 0, 0, 0, { guardian: true, force: true, to: (inst) => { if (UNIQUE_IDS.includes(inst.def)) seen[inst.def] = (seen[inst.def] || 0) + 1; return true; } });
  ok(Object.values(seen).every((n) => n === 1), `Armas únicas: como mucho una por partida (${Object.keys(seen).join(', ') || 'ninguna'} en ${N} tiradas de guardián)`);
}
// 5) frecuencia razonable
const beastE = rows.find((r) => r.stage === 'temprana' && r.source === 'beast');
const killM = rows.find((r) => r.stage === 'media' && r.source === 'kill');
ok(beastE.per100 > 0 && beastE.per100 < 20, `Criatura (×1): ${beastE.per100.toFixed(1)} piezas cada 100 (frecuente sin regalar; las especies lo multiplican)`);
ok(killM.per100 >= 20 && killM.per100 <= 45, `Bruto/élite abatido (etapa media): ${killM.per100.toFixed(1)} piezas cada 100`);
ok(Object.values(WEAPON_DEFS).every((d) => d.tier >= 1 && d.tier <= 5), 'Todas las armas tienen nivel 1–5');

// 6) bolsas físicas
{
  const g = fakeGame('normal', 6);
  const inst = (def, rar) => ({ uid: Math.random(), def, rar, dur: 10, durMax: 10, aff: [] });
  dropLoot(g, 10, 10, 0, [{ k: 'inst', inst: inst('hachuela', 'comun') }]);
  dropLoot(g, 11, 10.5, 0, [{ k: 'inst', inst: inst('garrote', 'comun') }, { k: 'mat', id: 'cuero', n: 2 }]);
  ok(bagStats(g).n === 1 && bagStats(g).entries === 3, 'Dos botines a menos de 2,2 u van a la misma bolsa');
  dropLoot(g, 40, 40, 0, [{ k: 'inst', inst: inst('espada_bronce', 'raro') }]);
  const vb = g.items.find((it) => it.rar === 'raro');
  ok(!!vb && vb.show === 'espada_bronce', 'Bolsa con una sola pieza valiosa: rareza «raro» y se ve la pieza en el suelo');
  g.dayCount = 1 + LOOT_DAYS; enforceCap(g);
  ok(bagStats(g).n === 1 && !vb.taken, `A los ${LOOT_DAYS} días lo común caduca; lo raro sigue`);
  for (let i = 0; i < MAX_BAGS + 10; i++) dropLoot(g, 100 + i * 5, 5, 0, [{ k: 'mat', id: 'hierro', n: 1 }]);
  ok(bagStats(g).n === MAX_BAGS && !vb.taken, `Tope de ${MAX_BAGS} bolsas: se van las comunes más antiguas, nunca la valiosa`);
  // recogida: nada se duplica
  const before = ensureGear(g.player).bag.length + Object.keys(ensureGear(g.player).on).filter((k) => g.player.gear.on[k]).length;
  g.addToBag = () => true;
  const empty = takeBag(g, vb);
  const after = ensureGear(g.player).bag.length + Object.keys(g.player.gear.on).filter((k) => g.player.gear.on[k]).length;
  ok(empty && vb.pack.length === 0 && after === before + 1, 'Recoger la bolsa: la pieza pasa una vez al inventario y la bolsa queda vacía');
  const again = takeBag(g, vb);
  const after2 = ensureGear(g.player).bag.length + Object.keys(g.player.gear.on).filter((k) => g.player.gear.on[k]).length;
  ok(again && after2 === after, 'Recoger dos veces no duplica nada');
  const full = dropLoot(g, 300, 300, 0, [{ k: 'item', id: 'medkit', n: 3 }]);
  g.addToBag = () => false;
  ok(!takeBag(g, full) && full.pack[0].n === 3, 'Si no cabe, lo que sobra se queda en la bolsa (no se pierde)');
}

console.log(fail ? `\n❌ ${fail} comprobaciones fallidas` : '\n✅ Botín: todo correcto');
process.exit(fail ? 1 : 0);
