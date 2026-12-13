/* =============================================================
   M6B-2 §20 — El diario del explorador.

   Una pestaña más de la Bitácora (📖 → «Exploración»): lo que llevas
   descubierto, ordenado por regiones y sectores, criaturas, reliquias,
   guardianes, secretos y «El legado de los exploradores».

   Regla de oro: no revela lo que no conoces. De lo desconocido sólo se
   dice cuánto queda (sectores, criaturas) o nada en absoluto (guardianes
   y secretos que aún no has encontrado). Sólo LEE el estado de la
   partida: lo único que apunta es qué reliquias has tenido alguna vez
   (`player.relicSeen`), para no olvidarlas cuando las gastas.
   ============================================================= */
import { REGIONS } from './data/regions.js';
import { regionSectors } from './sectors.js';
import { SPECIES, SPECIES_IDS } from './data/species.js';
import { VARIANTS } from './entities.js';
import { MATS, RELIC_ORDER } from './explore.js';
import { ensureGear } from './inventory.js';
import { LORE } from './legacy.js';
import { BOSS } from './boss.js';
import { speciesEntry } from './encyclopedia.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Los datos del diario (también para las pruebas). */
export function journalData(game) {
  const p = game.player, wx = game.wx?.state, kills = ensureGear(p).kills || {};
  const out = { regions: [], creatures: { known: [], unknown: 0 }, relics: { known: [], unknown: 0 }, guardians: [], secrets: 0, legacy: [] };
  // regiones y sectores
  for (const R of Object.values(REGIONS)) {
    const secs = regionSectors(R.id);
    if (!secs.length) continue;
    const known = [];
    for (const s of secs) {
      const legacy = s.n >= 0 && s.n <= 8;
      const seen = legacy ? s.n === 0 || game.visited?.has?.(s.n) : wx?.disc?.[s.id] != null;
      if (seen) known.push({ id: s.id, name: s.name, danger: s.danger | 0, day: legacy ? null : wx.disc[s.id] });
    }
    if (!known.length && R.gen !== 'legacy') { out.regions.push({ id: R.id, name: '???', known: [], unknown: secs.length, hidden: true }); continue; }
    out.regions.push({ id: R.id, name: R.name, lore: known.length ? R.lore || '' : '', known, unknown: secs.length - known.length });
  }
  // criaturas: los Griever de siempre (por bajas) y las especies (bestiario: vistas)
  for (const [k, V] of Object.entries(VARIANTS)) {
    if (kills[k] > 0) out.creatures.known.push({ id: k, name: V.name, kills: kills[k], kind: 'griever' });
    else out.creatures.unknown++;
  }
  const best = wx?.best || {};
  for (const id of SPECIES_IDS) {
    // Arte 05 L3: la capa 3 (zorro, lince, oso) sólo existe en partidas con wx.art053; en las demás no cuenta como «por descubrir»
    if (SPECIES[id].layer === 3 && !game.world?.art053 && best[id] == null && !(kills[id] > 0)) continue;
    if (best[id] != null || kills[id] > 0) {
      // M6C (§22): enciclopedia progresiva: lo que has aprendido de ella (lo demás, «???»)
      const al = Object.values(game.world?.pop?.alphas || {}).find((x) => x.spec === id);
      const E = speciesEntry(id, wx?.know?.[id], { kills: kills[id] | 0, alpha: al?.name });
      out.creatures.known.push({ id, name: SPECIES[id].name, kills: kills[id] | 0, day: best[id] ?? null, desc: SPECIES[id].desc, kind: 'species', notes: E.lines, learned: E.known, facets: E.total });
    }
    else out.creatures.unknown++;
  }
  // reliquias (las que has tenido alguna vez)
  const seen = p.relicSeen || (p.relicSeen = {});
  for (const k of RELIC_ORDER) if ((p.mats?.[k] || 0) > 0) seen[k] = 1;
  for (const k of RELIC_ORDER) {
    if (seen[k]) out.relics.known.push({ id: k, name: MATS[k].name, icon: MATS[k].icon, n: p.mats?.[k] || 0, desc: MATS[k].desc });
    else out.relics.unknown++;
  }
  // guardianes: sólo los que has visto
  const L = game.legacy;
  if (L?.reached) {
    const won = L.won?.[BOSS.id];
    out.guardians.push({ id: BOSS.id, name: BOSS.name, where: 'Cámara del Custodio, bajo los túneles de CRUEL', state: won ? `Vencido el día ${won}` : L.fight ? 'Despierto' : 'Arrodillado, esperando', won: !!won });
  }
  // secretos encontrados (sin decir cuántos quedan)
  const dst = game.disc?.st;
  out.secrets = (dst ? Object.keys(dst.done || {}).length : 0) + (wx?.secrets ? Object.keys(wx.secrets).length : 0);
  // el legado de los exploradores
  if (L?.reached) {
    out.legacy.push(LORE.door);
    if (L.read?.remains) out.legacy.push(LORE.remains);
    if (L.read?.mural) out.legacy.push(...LORE.mural);
    if (L.sealOpen) out.legacy.push(LORE.seal);
    if (L.won?.[BOSS.id]) out.legacy.push(LORE.win);
    if (L.lifted) out.legacy.push(LORE.next);
  }
  out.stage = L?.stage || 0;
  return out;
}

/** La pestaña «Exploración» de la Bitácora. */
export function renderJournal(el, game) {
  if (!el) return;
  const J = journalData(game);
  const h = [];
  h.push(`<p class="tiny-note">Etapa del Laberinto: <b>${J.stage ? `${J.stage} (un guardián vencido)` : 'la primera'}</b>.</p>`);
  h.push('<h3 class="bag-h">🗺 Regiones y sectores</h3>');
  for (const R of J.regions) {
    if (R.hidden) { h.push(`<div class="lore-entry"><b>Una región sin explorar</b> <small>(${R.unknown} sectores)</small></div>`); continue; }
    h.push(`<div class="lore-entry"><b>${esc(R.name)}</b>${R.lore ? `<br><small>${esc(R.lore)}</small>` : ''}<br>${R.known.map((s) => `${esc(s.name)}${s.danger ? ` <small>· peligro ${s.danger}</small>` : ''}`).join(' · ') || '<small>nada aún</small>'}${R.unknown ? ` <small>· ${R.unknown} sin descubrir</small>` : ''}</div>`);
  }
  h.push(`<h3 class="bag-h">🐾 Criaturas <small>${J.creatures.known.length} conocidas · ${J.creatures.unknown} por conocer</small></h3>`);
  h.push(J.creatures.known.map((c) => `<div class="lore-entry"><b>${esc(c.name)}</b>${c.kills ? ` <small>· ${c.kills} abatidos</small>` : ''}${c.facets ? ` <small>· ${c.learned}/${c.facets} apuntado</small>` : ''}${c.desc ? `<br><small>${esc(c.desc)}</small>` : ''}${c.notes?.length ? `<ul class="enc-notes">${c.notes.map((l) => l === '???' ? '<li style="opacity:.45">???</li>' : `<li><small>${esc(l)}</small></li>`).join('')}</ul>` : ''}</div>`).join('') || '<div class="tiny-note">Aún no has apuntado ninguna.</div>');
  h.push(`<h3 class="bag-h">✧ Reliquias</h3>`);
  h.push(J.relics.known.map((r) => `<div class="lore-entry">${r.icon} <b>${esc(r.name)}</b> <small>· tienes ${r.n}</small><br><small>${esc(r.desc)}</small></div>`).join('') + (J.relics.unknown ? `<div class="tiny-note">${J.relics.unknown} reliquia${J.relics.unknown > 1 ? 's' : ''} sin descubrir.</div>` : ''));
  if (J.guardians.length) {
    h.push('<h3 class="bag-h">⚔ Guardianes</h3>');
    h.push(J.guardians.map((g) => `<div class="lore-entry"><b>${esc(g.name)}</b> <small>· ${esc(g.state)}</small><br><small>${esc(g.where)}</small></div>`).join(''));
  }
  h.push(`<h3 class="bag-h">🔍 Secretos</h3><div class="tiny-note">${J.secrets ? `Has encontrado ${J.secrets}.` : 'Ninguno todavía. El Laberinto esconde más de lo que enseña.'}</div>`);
  if (J.legacy.length) {
    h.push(`<h3 class="bag-h">📜 ${esc(LORE.title)}</h3>`);
    h.push(J.legacy.map((l) => `<div class="lore-entry">${esc(l)}</div>`).join(''));
  }
  el.innerHTML = h.join('');
}
