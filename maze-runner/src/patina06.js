// Una textura local por familia. Si falla la red queda el pigmento de base.
// Las dos bibliotecas de equipo ya mantienen sus materiales durante la sesión.
const maps = new Map();
export function patina(T, material, type) {
  if (typeof document === 'undefined' || material.map || material.userData.patinaPending) return;
  if (!maps.has(type)) {
    maps.set(
      type,
      new T.TextureLoader()
        .loadAsync('textures/' + type + '06.webp')
        .then((map) => {
          map.colorSpace = T.SRGBColorSpace;
          map.wrapS = map.wrapT = T.RepeatWrapping;
          map.anisotropy = 2;
          return map;
        })
        .catch(() => null),
    );
  }
  material.userData.patinaPending = true;
  maps.get(type).then((map) => {
    delete material.userData.patinaPending;
    if (map) {
      material.map = map;
      material.needsUpdate = true;
    }
  });
}
