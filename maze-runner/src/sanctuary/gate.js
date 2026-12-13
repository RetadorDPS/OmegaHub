/* =============================================================
   Maze Runner — Santuario de Irión: la entrada (URG E2)

   El santuario experimental de Codex (codex/santuario-guardian-01) integrado
   en la partida individual normal. El sello está en el sector 1, al otro lado
   de la puerta norte del Área (mismo punto que eligió Codex). Junto al sello
   aparece «✧ Entrar al Santuario»; la sala (room.js) se abre DENTRO de la
   partida y, al salir, todo vuelve a estar como estaba.

   Estado guardado con la partida en wx.state.irion = { seen, won, day }:
     · seen: el jugador ya ha visto el sello (desde entonces sale en el mapa)
     · won:  Irión vencido; la recompensa ya está en la mochila (una vez)
   La partida de ensayo lo enseña en el mapa desde el principio y su victoria
   no se guarda (no se guarda nada de esa partida). Cooperativo y expedición,
   sin santuario.
   ============================================================= */

import * as T from '../../vendor/three.module.js';
import { DIL } from '../world.js';

const NEAR = 9;       // m: distancia para entrar
const SEEN = 30;      // m: a esta distancia el sello queda «visto» (mapa)

export function sanctuaryState(g) {
  if (!g.wx?.state) return null;
  return g.wx.state.irion || (g.wx.state.irion = {});
}

export function installGate(g, ui) {
  const panel = document.createElement('div');
  panel.id = 'san';
  panel.hidden = true;
  document.body.append(panel);
  const css = document.createElement('style');
  css.textContent = `
    #san{position:fixed;top:max(5px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:44;color:#ffe4a8;text-align:center;pointer-events:none;font:600 12px system-ui;letter-spacing:1px;text-shadow:0 2px 3px #000;width:min(46vw,500px)}
    #san button{font:600 12px system-ui;pointer-events:auto;color:#ffdf97;background:#0a1828ed;border:1px solid #bb914c;border-radius:6px;padding:8px;margin:2px;touch-action:manipulation;min-height:32px}
    #san .card{padding:16px;background:linear-gradient(145deg,#172e3bfa,#090e1bfa);border:1px solid #b9965e;border-radius:12px;box-shadow:0 12px 60px #000a;pointer-events:auto}
    #san h2{font:23px Georgia;margin:4px}
    #san p{color:#c6e7ea;line-height:1.55;letter-spacing:.3px}
    #san.center{top:50%;transform:translate(-50%,-50%);width:min(90vw,480px)}
    #san .bar{height:6px;background:#1a131a;border:1px solid #d6ae6e;margin:4px 0}
    #san .bar i{display:block;height:100%;background:linear-gradient(90deg,#c74424,#ffcd77)}
    #san .caption{background:linear-gradient(90deg,transparent,#081421dd 18% 82%,transparent);padding:4px}
    body.inHall :is(.hud-tc,#interactHint,#toast,#threat,.sector-box,#squadBar,#vbBattery,.vflares,#btnLore,#btnMore,.qslot,#btnAction,#btnFlash,#btnFlare,#btnJump,#minimapWrap,#btnPause,#btnBag,#objective,#compass,#mapFull,#doorRun){display:none!important}
    body.inHall:has(#san.center) :is(#buttons,#skillSlots,#stickHint,#hud),body.showDial :is(#buttons,#skillSlots,#stickHint,#hud){visibility:hidden!important}
    body.inHall #san{width:min(40vw,420px)}
    body.inHall #san.center{width:min(90vw,480px)}
    body.inHall #san:not(.center) button{padding:5px 8px;font-size:11px}
  `;
  document.head.append(css);
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  let portal = null, point = null, oldWorld = null, opening = false;

  const allowed = () => g.state === 'play' && !g.intro && !g._coopRun && !g._expRun && !g.coop?.active && g.player && g.world && !g.sanRoom;

  function place() {
    point = null;
    oldWorld = g.world;
    const d = g.world.doors?.find((q) => q.glade && q.axis === 'v' && q.y < g.world.spawn.y);
    if (!d) return;
    point = { x: d.x + DIL / 2, y: d.y - 2.7 };
    if (!portal) {
      portal = new T.Group();
      portal.name = 'irionSeal';
      for (const [r, col] of [[1.63, 0xffbc53], [1.45, 0x68fff0]]) portal.add(new T.Mesh(new T.TorusGeometry(r, 0.052, 6, 56), new T.MeshBasicMaterial({ color: col })));
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6, o = new T.Mesh(new T.OctahedronGeometry(0.2), portal.children[0].material);
        o.position.set(1.63 * Math.sin(a), 1.63 * Math.cos(a), 0);
        o.rotation.z = -a;
        o.scale.y = i % 3 ? 1.5 : 2.6;
        portal.add(o);
      }
    }
    portal.position.set(point.x, 1.8, point.y);
    if (portal.parent !== g.renderer.scene) g.renderer.scene.add(portal);
  }

  async function enter() {
    if (opening || !allowed() || !point) return;
    const st = sanctuaryState(g);
    if (st?.won && !g._trialRun) return;
    opening = true;
    panel.hidden = true;
    const prev = g.state;
    g.state = 'paused';
    try {
      const { Room } = await import('./room.js');
      g.state = prev;
      g.sanRoom = new Room(g, panel, { point, onLeave: (res) => leave(res) });
    } catch (e) {
      console.error(e);
      g.state = prev;
      g.toast?.('⚠ No se pudo abrir el santuario', 3);
    }
    opening = false;
  }

  function leave(res) {
    g.sanRoom = null;
    const st = sanctuaryState(g);
    if (res?.won && st && !st.won) {
      st.won = 1; st.day = (g.dayCount || 0) + 1;
      g.events?.emit?.('irion.won', {});
      g.progress?.addDiary?.('✧ Irión, el último meridiano, cayó en el Santuario del Sol Sumergido. La Aguja del Alba y su manto son tuyos.');
      g.saveNow();
    }
    panel.hidden = true;
    panel.className = '';
    panel.dataset.msg = '';
  }

  function gate() {
    if (!allowed()) {
      if (portal && !g.sanRoom) portal.visible = false;
      if (!g.sanRoom) { g.sanPoint = null; if (!panel.className) panel.hidden = true; }
      return;
    }
    if (oldWorld !== g.world) place();
    if (!point) return;
    const p = g.player, st = sanctuaryState(g) || {};
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d < SEEN && p.floor === 0 && !st.seen && !g._trialRun) { st.seen = 1; g.toast?.('✧ Un sello dorado gira en el muro: el Santuario del Sol Sumergido (marcado en el mapa)', 4); }
    // en el mapa: en la partida de ensayo siempre; en la normal, una vez visto (y hasta vencerlo)
    g.sanPoint = g._trialRun || (st.seen && !st.won) ? point : null;
    portal.visible = p.floor === 0 && d < 52;
    const won = st.won && !g._trialRun;
    portal.children[1].visible = !won;            // vencido: sólo el anillo dorado, quieto
    if (!won) portal.rotation.z = g.time * 0.18;
    panel.hidden = p.floor !== 0 || (d > NEAR && !(g._trialRun && d < 400));
    if (panel.hidden) return;
    const msg = won ? '✧ Santuario de Irión · vencido' : d < NEAR ? '✧ Entrar al Santuario' : '✧ Santuario (prueba) · ' + Math.round(d) + ' m al norte';
    if (panel.dataset.msg !== msg) {
      panel.dataset.msg = msg;
      panel.innerHTML = '<button>' + msg + '</button>';
      panel.querySelector('button').onclick = () => { if (Math.hypot(g.player.x - point.x, g.player.y - point.y) < NEAR) enter(); };
    }
  }
  g.sanGate = gate;
  g.sanSealPoint = () => { if (g._coopRun || g._expRun || !g.world) return null; if (oldWorld !== g.world) place(); return point; };   // modo desarrollador: ir al sello
  g.sanEnter = enter;   // pruebas automáticas
}
