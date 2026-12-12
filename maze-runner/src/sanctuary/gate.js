import * as T from '../../vendor/three.module.js';
import { DIL } from '../world.js';
import { refreshPlayerStats } from '../rules.js';

export function installGate(g, ui) {
  const panel = document.createElement('div');
  panel.id = 'san';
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
  const trial = !!window.sanIsolated;
  const launch = () => location.assign('?santuario=1');
  document.querySelector('#sanTrial').onclick = launch;
  let portal, point, oldWorld;
  function gate() {
    if (g.state !== 'play' || g.intro || g._coopRun || g._expRun || !g.player) {
      if (portal) portal.visible = false;
      g.sanPoint = null;
      if (!panel.className) panel.hidden = true;
      return;
    }
    if (oldWorld !== g.world) {
      point = null;
      oldWorld = g.world;
      const d = g.world.doors.find((d) => d.glade && d.axis === 'v' && d.y < g.world.spawn.y);
      if (!d) return;
      point = { x: d.x + DIL / 2, y: d.y - 2.7 };
      if (!portal) {
        portal = new T.Group();
        for (const [r, col] of [
          [1.63, 0xffbc53],
          [1.45, 0x68fff0],
        ]) {
          const o = new T.Mesh(new T.TorusGeometry(r, 0.052, 6, 56), new T.MeshBasicMaterial({ color: col }));
          portal.add(o);
        }
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6,
            o = new T.Mesh(new T.OctahedronGeometry(0.2), portal.children[0].material);
          o.position.set(1.63 * Math.sin(a), 1.63 * Math.cos(a), 0);
          o.rotation.z = -a;
          o.scale.y = i % 3 ? 1.5 : 2.6;
          portal.add(o);
        }
      }
      portal.position.set(point.x, 1.8, point.y);
      g.renderer.scene.add(portal);
    }
    if (!point) return;
    const p = g.player,
      d = Math.hypot(p.x - point.x, p.y - point.y);
    g.sanPoint = point;
    portal.visible = p.floor === 0 && d < 52;
    portal.rotation.z = g.time * 0.18;
    panel.hidden = p.floor !== 0 || (!trial && d > 9);
    if (panel.hidden) return;
    const msg = d < 9 ? '✧ Entrar al Santuario' : '✧ Puerta norte · ' + Math.round(d) + ' m';
    if (panel.dataset.msg !== msg) {
      panel.dataset.msg = msg;
      panel.innerHTML = '<button>' + msg + '</button>';
      panel.querySelector('button').onclick = async () => {
        if (d >= 9 || g.state !== 'play') return;
        if (!trial) {
          window.open('?santuario=1', '_blank', 'noopener');
          return;
        }
        panel.hidden = true;
        g.sanGate = null;
        g.state = 'paused';
        try {
          const { Room } = await import('./room.js');
          g.sanRoom = new Room(g, panel);
          g.state = 'play';
          panel.hidden = false;
        } catch (e) {
          console.error(e);
          panel.hidden = false;
          panel.innerHTML = '<button>No se pudo abrir la sala · Reintentar</button>';
          panel.querySelector('button').onclick = () => location.reload();
        }
      };
    }
  }
  g.sanGate = gate;
  if (!trial) return;
  g.sanTrial = true;
  const q = new URLSearchParams(location.search);
  document.querySelector('#menus').inert = true;
  panel.className = 'center';
  panel.style.zIndex = 9999;
  panel.innerHTML =
    '<div class="card"><h2>Prueba del Santuario</h2><p>SECTOR I · EL SOL SUMERGIDO<br>Partida temporal de nivel 14. Nada sale del santuario.</p><div>' +
    ['Guerrero', 'Arquero', 'Mago']
      .map((c) => '<button data-c="' + c.toLowerCase() + '">' + c + '</button>')
      .join('') +
    '</div><p><label><input id="sanWalk" type="checkbox"> Caminar desde el Área</label></p><button id="sanBack">Volver</button></div>';
  panel.querySelector('#sanBack').onclick = () => location.replace(location.pathname);
  panel.querySelectorAll('[data-c]').forEach(
    (b) =>
      (b.onclick = async () => {
        const walk = panel.querySelector('input').checked;
        panel.innerHTML = '<div class="card">Despertando el astrolabio…</div>';
        document.querySelector('#menus').inert = false;
        ui.showPanel(null);
        ui.toggleFullscreenOnStart();
        await g.startRun({ seedMode: 'manual', seed: 2471, cls: b.dataset.c, difficulty: 'normal', sound: true });
        g.skipIntro(true);
        g.hints = [];
        g.toast('✧ Sector I · Cruza la puerta norte del Área', 3);
        const p = g.player;
        p.level = 14;
        g.cls.onLevel(14);
        refreshPlayerStats(g);
        g.syncGear(true);
        p.health = p.maxHealth;
        p.arrows = 60;
        p.mana = p.maxMana;
        panel.className = '';
        panel.innerHTML = '';
        panel.dataset.msg = '';
        gate();
        if (!walk) {
          p.x = point.x;
          p.y = point.y + 5;
          p.dir = p.body = -Math.PI / 2;
        }
        if (q.get('perfil') === 'bajo' || q.get('perfil') === 'alto')
          g.renderer.setProfile(q.get('perfil'), { auto: false, adaptive: false });
        gate();
      }),
  );
}
