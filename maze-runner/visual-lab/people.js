import * as T from '../vendor/three.module.js';
import { loadActors, buildActor, animateActor } from '../src/actor3d.js';
import { makeWeapon, bowDraw } from '../src/weaponmodels.js';
import {
  weld,
  forge,
  grips,
  gold,
  brass,
  blue,
  dark,
  hide,
  gem,
  silver,
  metal,
  pi,
  group,
  line,
  cut,
  shell,
  plate,
  thorn,
  block,
  relic,
} from './forge.js';
export const cast = [
  'Guerrero · Arel',
  'Arquera · Mirna',
  'Mago · Oren',
  'Exploradora · Enna',
  'Superviviente · Kai',
  'Veterano · Einar',
];
export const suits = [
  'Cuero del rastreador',
  'Guardabosques',
  'Coraza del puerto',
  'Hábitos del oráculo',
  'Orden del ocaso',
];
export const motions = [
  'Respirar',
  'Caminar',
  'Correr',
  'Saltar',
  'Agacharse',
  'Escalar',
  'En guardia',
  'Tensar arco',
  'Atacar',
  'Bloquear',
  'Esquivar',
  'Recibir daño',
];
const looks = [
  [0xbd815c, 0x2a1812, 0x384759, ['Hair_SimpleParted', 'Hair_Beard']],
  [0xc88658, 0x702d16, 0x284e43, ['Hair_Long']],
  [0x885032, 0x96948a, 0x483568, ['Hair_Long', 'Hair_Beard']],
  [0x945d43, 0x251920, 0x953c25, ['Hair_Buns']],
  [0xd69c70, 0x392119, 0x466573, ['Hair_Buzzed']],
  [0xc68968, 0xada593, 0x563732, ['Hair_Beard', 'Hair_SimpleParted']],
];
function dress(u, i, style) {
  const heavy = i === 2 || i === 4,
    mage = i === 3,
    royal = i === 4;
  const a = group(u.spine),
    metallic = style === 1 ? dark : royal ? gold : blue;
  const cloth = metal(
    style === 0 ? 0x635240 : style === 1 ? 0x41141a : [0x97402a, 0x2e5a4b, 0x77272a, 0x423565, 0x153941][i],
    0.91,
    0.02,
  );
  const edge = style === 0 ? brass : gold;
  cloth.bumpMap = hide.bumpMap;
  cloth.bumpScale = 0.003;
  const body = heavy ? (style === 0 ? hide : metallic) : mage ? cloth : hide;
  if (heavy && style === 0) {
    // Brigantina de cuero cosido con remaches sobre la línea de cada placa interior.
    for (let j = 0; j < 4; j++)
      for (let k = -6; k <= 6; k++) {
        const az = k * 0.226;
        cut(
          a,
          brass,
          Math.sin(az) * (0.207 + j * 0.006),
          0.26 + j * 0.046,
          Math.cos(az) * (0.171 + j * 0.003),
          0.007,
          0.007,
          0.007,
        );
      }
    for (let k = 0; k < 2; k++)
      line(
        a,
        hide,
        [
          [-0.156, 0.15, 0.112],
          [-0.016, 0.303, 0.201 + k * 0.001],
          [0.162, 0.446, 0.14 - k * 0.024],
        ],
        0.019,
      );
    block(a, brass, 0.012, 0.327, 0.218, 0.048, 0.045, 0.009).rotation.z = 0.76;
  }
  shell(
    a,
    body,
    [
      [0.048, 0.164, 0.135],
      [0.18, 0.181, 0.14],
      [0.36, 0.222, 0.168],
      [0.435, 0.205, 0.135],
      [0.49, 0.103, 0.112],
    ],
    0.012,
  );
  for (let j = 0; j < (heavy ? 4 : 2); j++) {
    const h = 0.085 + j * 0.051,
      r = 0.17 + j * 0.009,
      z = 0.143 + j * 0.01;
    shell(
      a,
      heavy && style !== 0 ? (j % 2 ? dark : blue) : hide,
      [
        [h, r, z, 0.039],
        [h + 0.058, r + 0.006, z - 0.001, 0.041],
      ],
      0.016,
    );
    shell(a, j === 0 || heavy ? edge : brass, [
      [h, r + 0.002, z + 0.002, 0.039],
      [h + 0.007, r + 0.002, z + 0.002, 0.039],
    ]);
  }
  for (let s of [-1, 1]) {
    const side = group(a);
    side.scale.x = s;
    const shoulder = group(s > 0 ? u.armL.sh : u.armR.sh);
    if ((heavy && style !== 0) || mage || (i === 1 && s === 1)) {
      for (let j = 0; j < (heavy ? 3 : 2); j++) {
        const f = group(shoulder, 0, -0.038 * j, 0);
        f.rotation.z = s * 0.19;
        const r = (heavy ? 0.139 : 0.11) - j * 0.008;
        shell(
          f,
          j === 0 ? body : dark,
          [
            [-0.055, r, 0.13, 0.017],
            [0.02, r * 0.92, 0.122],
            [0.068, r * 0.58, 0.07],
            [0.087, 0.015, 0.011],
          ],
          0.032,
        );
        shell(f, edge, [
          [-0.056, r + 0.003, 0.132, 0.017],
          [-0.045, r + 0.003, 0.132, 0.017],
        ]);
      }
      if (royal || mage || style === 1)
        for (let j = 0; j < 4; j++)
          thorn(
            shoulder,
            j % 2 ? edge : blue,
            [
              [s * 0.06, 0.035, 0.075 - j * 0.049],
              [s * 0.14, 0.073, 0.08 - j * 0.068],
              [s * (0.17 + j * 0.022), 0.14 + j * 0.033, 0.08 - j * 0.092],
            ],
            0.034,
          );
    }
    if ((heavy || mage) && style !== 0) {
      for (let j = 0; j < 3; j++) {
        const b = group(side, 0, 0.305 + j * 0.041, 0.188 - j * 0.006);
        line(
          b,
          j ? edge : brass,
          [
            [0.014, 0, 0],
            [0.083, 0.022, -0.012],
            [0.147, 0.052, -0.051],
            [0.183, 0.095, -0.108],
          ],
          0.006,
        );
      }
      const br = group(s > 0 ? u.armL.elbow : u.armR.elbow);
      shell(
        br,
        heavy ? blue : cloth,
        [
          [-0.222, 0.047, 0.049],
          [-0.056, 0.065, 0.064],
        ],
        0.036,
      );
      for (let h of [-0.22, -0.084])
        shell(br, edge, [
          [h, 0.067, 0.067],
          [h + 0.012, 0.066, 0.066],
        ]);
    } else if (s === 1 || i === 0) {
      const path = [
        [-0.12, 0.07, 0.11],
        [0, 0.25, 0.178],
        [0.126, 0.429, 0.117],
        [0.14, 0.49, 0],
        [0, 0.27, -0.157],
        [-0.11, 0.1, -0.114],
      ];
      line(side, hide, path, 0.024);
      line(
        side,
        edge,
        path.map(([x, y, z]) => [x - 0.013, y, z * 1.14]),
        0.002,
      );
      for (let j = 0; j < 4; j++)
        cut(side, brass, 0.036 + j * 0.023, 0.301 + j * 0.032, 0.194 - j * 0.008, 0.006, 0.007, 0.006);
    }
    const belt = group(u.hips, 0.157 * s, 0.01, 0.054);
    belt.rotation.y = s * 0.8;
    if (i < 2) {
      block(belt, hide, 0, 0, 0, 0.094, 0.096, 0.083);
      block(belt, brass, 0, 0.023, 0.042, 0.084, 0.013, 0.008);
    }
    if (royal)
      thorn(
        side,
        edge,
        [
          [0.067, 0.48, 0],
          [0.136, 0.554, -0.049],
          [0.176, 0.675, -0.092],
        ],
        0.024,
      );
  }
  // A rolled, layered collar hides the join between neck and breastplate.
  for (let k = 0; k < 3; k++) {
    let h = 0.461 + k * 0.028,
      x = 0.218 - k * 0.047,
      z = 0.173 - k * 0.026;
    const cuff = group(a);
    cuff.rotation.y = k * 0.45;
    shell(
      cuff,
      cloth,
      [
        [h - 0.034, x, z, 0.042],
        [h - 0.016, x + 0.012, z + 0.013, 0.034],
        [h + 0.029, x - 0.03, z - 0.025, 0.01],
      ],
      0.028,
    );
    shell(
      cuff,
      k === 0 ? edge : body,
      [
        [h - 0.034, x + 0.003, z + 0.003, 0.042],
        [h - 0.027, x + 0.009, z + 0.009, 0.04],
      ],
      0.028,
    );
  }
  if (mage || i === 1 || i === 0 || royal) {
    shell(
      a,
      cloth,
      [
        [0.399, 0.264, 0.198, 0.054],
        [0.46, 0.233, 0.185, 0.04],
        [0.49, 0.18, 0.145],
        [0.512, 0.108, 0.096],
      ],
      0.046,
    );
    shell(
      a,
      edge,
      [
        [0.398, 0.268, 0.203, 0.054],
        [0.409, 0.263, 0.203, 0.054],
      ],
      0.046,
    );
    for (let k = -8; k <= 8; k++) {
      const a0 = k * 0.143,
        x = 0.261 * Math.sin(a0),
        z = 0.203 * Math.cos(a0),
        y = 0.417 - 0.048 * Math.cos(a0) ** 6;
      cut(a, edge, x, y, z, 0.004, 0.008, 0.004);
    }
    const cape = group(a, 0, 0, -0.04);
    const h = mage ? -0.64 : royal ? -0.48 : -0.21;
    shell(
      cape,
      cloth,
      [
        [h, 0.325, 0.174, 0.064, -0.208],
        [0.09, 0.238, 0.172, 0, -0.086],
        [0.431, 0.22, 0.144, 0, -0.016],
      ],
      0.089,
      2.44,
      -1.22 + pi,
    );
    shell(
      cape,
      edge,
      [
        [h, 0.327, 0.177, 0.064, -0.21],
        [h + 0.024, 0.326, 0.177, 0.064, -0.21],
      ],
      0.089,
      2.44,
      -1.22 + pi,
    );
    relic(cape, 0.273, -0.216, 0.066);
  }
  if (style !== 0)
    relic(a, heavy ? 0.336 : 0.286, 0.202, royal ? 0.077 : heavy ? 0.059 : 0.031, royal ? gem : silver);
  if (style === 1 && heavy && !royal) {
    const c = group(u.head);
    for (let s of [-1, 1]) {
      const f = group(c);
      f.scale.x = s;
      thorn(
        f,
        brass,
        [
          [0.068, 0.114, 0.003],
          [0.169, 0.151, -0.016],
          [0.196, 0.244, -0.073],
          [0.161, 0.346, -0.04],
          [0.116, 0.434, 0.047],
        ],
        0.048,
      );
      plate(
        f,
        dark,
        0,
        0,
        0.098,
        [
          [0.011, 0.036],
          [0.075, 0.061],
          [0.111, 0.108],
          [0.087, -0.026],
          [0.033, -0.067],
        ],
        0.033,
      );
      line(
        f,
        gold,
        [
          [0.008, 0.035, 0.134],
          [0.077, 0.059, 0.131],
          [0.116, 0.104, 0.129],
        ],
        0.004,
      );
    }
    shell(c, dark, [
      [0.128, 0.117, 0.141],
      [0.19, 0.112, 0.129],
      [0.232, 0.068, 0.084],
      [0.244, 0.02, 0.025],
    ]);
    cut(c, gold, 0, 0.149, 0.143, 0.016, 0.079, 0.014);
  }
  if (royal || mage) {
    const crown = group(u.head, 0, 0.178, 0);
    shell(
      crown,
      edge,
      [
        [-0.018, 0.102, 0.127, 0.029],
        [0.003, 0.104, 0.129, 0.026],
      ],
      0,
      pi * 1.28,
      -pi * 0.64,
    );
    for (let k = -2; k <= 2; k++)
      cut(
        crown,
        k === 0 ? gem : gold,
        k * 0.039,
        0.009,
        0.13 - k * k * 0.011,
        0.014,
        0.078 - 0.015 * Math.abs(k),
        0.011,
      );
  }
  return weld(a);
}
export async function human(
  i,
  { style = 2, old = false, cat, suit = [2, 1, 3, 0, -1, 4][i], arm = [0, 6, 8, 2, -1, 1][i], only = false } = {},
) {
  await loadActors();
  const [skin, hair, shirt, hairStyle] = looks[i];
  const kind = i === 1 || i === 3 ? 'player_f' : i === 4 ? 'teo' : 'player';
  const slot = arm === 6 ? 'bow' : arm === 4 ? 'spear' : arm < 0 || arm === 7 ? 'fists' : 'machete';
  const obj = buildActor(old ? 'player' : kind, {
    runner: true,
    look: old ? {} : { skin, hair, shirt, pants: 0x353137, hairStyle },
    makeWeapon: (k) => (k === slot ? forge(arm, old) : makeWeapon(k)),
  });
  const u = obj.userData;
  if (!old) {
    portrait(u, i, style);
    obj.scale.x = style === 0 ? 1 : [1.075, 0.96, 0.96, 0.98, 0.92, 1.08][i];
    u.bones.head.scale.x *= i === 2 ? 0.94 : i === 0 ? 1.05 : 1;
    if (suit >= 0) dress(u, suit, style);
    if (only)
      u.root.traverse((o) => {
        if (o.isSkinnedMesh) o.visible = false;
      });
  }
  if (slot === 'machete') u.weapons.machete?.userData.onBlade?.(grips[arm]);
  if (arm === 7) u.shield?.add(forge(7, old));
  const p = {
    health: 100,
    stamina: 100,
    dir: pi / 2,
    body: pi / 2,
    x: 0,
    y: 0,
    pitch: 0,
    weapon: slot,
    weapons: [slot],
    shieldId: arm === 7 ? 'escudo_tablas' : null,
    armor: old && cat === 1 && suit >= 0 ? { torso: 'plate', arms: 'bracers' } : {},
  };
  u.autoT = 0;
  u.phi = 0;
  function tick(t, action = 0) {
    const phase = t % 2.1,
      speed = action === 1 ? 1.48 : action === 2 ? 6.6 : 0;
    Object.assign(p, {
      moving: speed > 0,
      speedNow: speed,
      running: action === 2,
      crouch: action === 4,
      stance: [6, 8, 9].includes(action),
      draw: action === 7 ? Math.min(1, phase * 1.4, (2.1 - phase) * 2) : 0,
      atk:
        action === 8 || action === 9
          ? {
              id: 1,
              t: Math.min(1, phase),
              move: {
                anim: action === 9 ? 'brace' : 'slashR',
                wind: 0.34,
                act: 0.28,
                rec: 0.38,
                pose: action === 9,
              },
            }
          : null,
      dodge: action === 10 && phase < 0.78 ? { dx: 0, dy: 1, t: phase, dur: 0.78 } : null,
      hitT: action === 11 ? 0.35 - phase * 0.55 : 0,
      mv:
        action === 5
          ? { st: 'mantle', t: phase, dur: 2.1 }
          : action === 3 && phase < 1
            ? { st: 'air', t: phase, jumped: true }
            : null,
      vz: 4.2 - 8.4 * phase,
    });
    obj.position.y =
      action === 3 && phase < 1 ? 3.5 * phase * (1 - phase) : action === 5 ? Math.min(1, phase * 0.68) : 0;
    animateActor(obj, p, t);
    if (slot === 'bow') {
      obj.updateMatrixWorld(true);
      bowDraw(u.weapons.bow.userData.inner, p.draw, u.armR.hand.getWorldPosition(new T.Vector3()));
    }
    if (only) {
      u.root.traverse((o) => {
        if (o.isSkinnedMesh) o.visible = false;
      });
      if (u.quiver) u.quiver.visible = false;
    }
  }
  return { obj, tick, head: u.head };
}

// Coordinates from the bind pose, so pigment stays on the skin during animation.
function portrait(u, i, style) {
  const skin = u.meshes.parts.Head_Skin.material;
  const before = skin.onBeforeCompile;
  skin.customProgramCacheKey = () => 'lab-portrait-' + i + '-' + style;
  skin.onBeforeCompile = function (sh, r) {
    before.call(this, sh, r);
    sh.vertexShader =
      'varying vec3 restLab;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrestLab=position;');
    sh.fragmentShader =
      'varying vec3 restLab;\n' +
      sh.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
   vec3 q=restLab;
   float x=abs(q.x);
   float pore=fract(sin(dot(floor(q.xy*390.),vec2(16.34,48.2)))*4142.);
   float cheek=smoothstep(.35,.52,q.z)*(1.-smoothstep(.07,.24,length(vec2(x-.255,q.y-.19))));
   float stripe=abs(q.y-.095-x*.36+.006*sin(45.*q.x));
   diffuseColor.rgb*=1.+(pore-.5)*.135;
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.13,.77,.71),cheek);
   float freckles=step(.951,fract(sin(dot(floor(q.xy*97.),vec2(19.2,45.4)))*937.5));
   diffuseColor.rgb*=1.-cheek*freckles*.39;
   float scar=abs(q.x-.192-.29*(q.y-.31)-.004*sin(58.*q.y));
   if(q.z>.36 && q.y>.1 && q.y<.56 && ${[0, 5].includes(i) ? 'true' : 'false'})
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.087,.039),.65*(1.-smoothstep(.004,.012,scar)));
   if(${style !== 0 && i !== 4 ? 'true' : 'false'} && x>.124 && q.z>.31 && q.y<.355){
    float mask=(1.-smoothstep(.024,.037,stripe))+.7*(1.-smoothstep(.004,.008,abs(stripe-.057)));
    diffuseColor.rgb=mix(diffuseColor.rgb,${style === 1 ? 'vec3(.09,.009,.006)' : i % 2 ? 'vec3(.009,.058,.066)' : 'vec3(.231,.036,.009)'},mask*(.76+.18*pore));
   }`,
      );
  };
  for (const h of u.meshes.hair) {
    const m = h.material;
    m.customProgramCacheKey = () => 'lab-fibre';
    m.onBeforeCompile = (sh) => {
      sh.vertexShader =
        'varying vec3 hLab;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhLab=position;');
      sh.fragmentShader =
        'varying vec3 hLab;\n' +
        sh.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
      float strand=atan(hLab.x,hLab.z+.01)+.18*hLab.y+.03*sin(hLab.y*11.);
      diffuseColor.rgb*=1.+.23*sin(235.*strand)+.14*sin(142.*strand);
    `,
        );
    };
  }
}
