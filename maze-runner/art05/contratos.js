// IDs locales de exposición y claves del juego se mantienen separados.
// El llamador suministra la política de desbloqueo, IA, nivel y botín.
export const native05 = Object.freeze({
  silas: 'models/silas05.glb',
  teo: 'models/teo05.glb',
  brann: 'models/brann05.glb',
  lobo: 'models/lobo05.glb',
  jabali: 'models/jabali05.glb',
  zorro: 'models/zorro05.glb',
  lince: 'models/lince05.glb',
  oso: 'models/oso05.glb',
  caiman: 'models/caiman05.glb',
  mara: 'models/mara05.glb',
  baculo_brasas: 'src/designs/focos.js',
  vara_cristal: 'src/designs/focos.js',
  baston_aprendiz: 'src/designs/focos.js',
  arana: 'src/beast3d.js',
  log: 'src/parkour3d.js',
  espada_bronce: 'src/designs/arsenal.js',
  escudo_tablas: 'src/designs/arsenal.js',
  casco_brann: 'src/designs/cascos.js',
  alpha: 'src/designs/petos.js',
});
export const prototypes = {
  'a04.salvaje.01': ['art05/lince-h.glb', 'art05/lince-m.glb', 'nuca', 0.66, 'baja', 'pigmento y microfibra'],
  'a04.alfa.06': ['art05/alacran.js', null, 'metasoma', 1.45, 'media'],
  'a04.guardian.01': ['art05/nhal-h.glb', 'art05/nhal-m.glb', 'semilla', 3.42, 'alta'],
  'a04.guardian.02': ['art05/ossia-h.glb', 'art05/ossia-m.glb', 'manto', 5.18, 'baja'],
  'a04.guardian.03': ['art05/urd-h.glb', 'art05/urd-m.glb', 'badajo', 4.44, 'media'],
  'a04.guardian.04': ['art05/veyra-h.glb', 'art05/veyra-m.glb', 'branquias', 6.21, 'aérea'],
};
export function identify(d) {
  const spec = prototypes[d.id];
  if (spec) {
    const [file, mobile, node, clearance, plane, material = 'atlas04'] = spec;
    return {
      file,
      material: d.category === 'guardian' ? 'Pátina al vértice y microrelieve' : material,
      status: 'Estudio 05 · sin IA',
      visual05: {
        mobile: mobile || file,
        node,
        clearance,
        plane,
        poses: ['reposo', 'marcha', 'carrera', 'ataque'],
      },
    };
  }
  if (
    (d.category === 'traje' && [8, 9, 11].includes(d.i)) ||
    (d.category === 'casco' && [7, 8, 10, 25, 27].includes(d.i))
  )
    return { status: 'Sastrería 05 · probador', detail: 'art05/sastreria.js' };
  if (d.category === 'bioma') return { file: 'art05/suelos.js', status: 'Ruta 05 · sin progresión' };
  if (d.id === 'a04.persona.02')
    return { file: 'art05/mara.glb', status: 'Mara · retrato móvil en partida', native: 'mara' };
  if (d.category === 'persona') return { status: 'Estudio de rostro 05' };
  if (d.base === 'arana') return { native: d.base, status: 'Tejedora · en partida' };
  if (native05[d.base]) return { native: d.base, status: 'Arte 04 · alterna con la versión en partida' };
  return {};
}
export async function connectVisual(entry, quality = 0) {
  const meta = entry.visual05;
  if (!meta) throw Error('Sin contrato de representación para ' + entry.id);
  const { specimen } = await import('./fauna.js');
  const view = await specimen(entry, quality);
  const socket = view.obj.getObjectByName(meta.node);
  if (!socket) throw Error('Anclaje ausente ' + meta.node);
  const { dispose } = await import('../art04/taller.js');
  return {
    root: view.obj,
    socket,
    clearance: meta.clearance,
    update({ time, pose, x, y, z, heading, atk }) {
      view.obj.position.set(x, y, z);
      view.obj.rotation.y = heading;
      view.tick(time, Math.max(0, meta.poses.indexOf(pose)), atk);
    },
    release() {
      view.obj.removeFromParent();
      view.dispose?.();
      dispose(view.obj);
    },
  };
}
