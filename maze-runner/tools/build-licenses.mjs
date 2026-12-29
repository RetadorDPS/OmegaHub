/* v20 — Registro consolidado de licencias: un renglón por CADA archivo que
   se publica (web y APK) con autor, origen, enlace, licencia, cambios,
   atribución, restricciones y ubicación. Comprueba además que no quede
   ningún archivo publicado sin registrar.

   Fuentes:
   - assets-originales/terceros/audio-cc0/ORIGEN.tsv (originales de sonido)
   - _tmp/audio-sources.json o docs/licencias-audio-fuentes.json: archivo
     publicado → originales (lo genera make-audio.py con AUDIO_SOURCES=…)
   - la tabla PACKS de abajo (modelos, texturas, bibliotecas, fuentes),
     copiada de assets-originales/terceros/CREDITOS.md y comprobada.

   Uso: node tools/build-licenses.mjs   → docs/LICENCIAS.md + docs/licencias.csv */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ORIG = path.join(ROOT, '..', 'assets-originales');

// ---------------------------------------------------------------- packs (no sonido)
// M5A (P-M4-6): pista sin verificar dentro del .blend y sustituto propio ya preparado
const PENDIENTE_NAT = 'PENDIENTE: aportado por el dueño del proyecto. Pista sin verificar: las rutas internas del .blend citan «_FreeModels\\Nature\\Ultimate Stylized Nature - May 2022»; los buscadores atribuyen un pack con ese nombre a Quaternius (2022), sin poder leer su licencia (ver docs/fase5/PREGUNTAS_M5A.md). No se pudo comprobar autor ni licencia desde el entorno de los agentes. Sustituto propio listo: ?natura=0 (árboles y texturas generados por el juego). Confirmar antes de cualquier uso comercial.';
const PENDIENTE = 'PENDIENTE: aportado por el dueño del proyecto; el repositorio no documenta autor ni licencia. Confirmar antes de cualquier uso comercial.';
const Q = (pack, url) => ({ author: 'Quaternius', source: `${pack} (versión gratuita «Standard»)`, link: url, license: 'CC0 1.0', attribution: 'No obligatoria (se acredita igualmente)', restrictions: 'Ninguna' });
const localArt = (match, source, orig, changes) => ({
  match, author: 'Maze Runner', source, orig, changes, link: 'docs/codex/arte-07/NOTICE.txt',
  license: 'Propio', attribution: '—', restrictions: 'Sin dependencias comerciales de terceros'
});
const PACKS = [
  { match: /^models\/(?:(?:brann|silas|teo|mara)05|viajero07)\.glb$/,
    author: 'MakeHuman Community y Maze Runner', source: 'Base y objetivos anatómicos MakeHuman',
    link: 'https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data',
    license: 'Base CC0 1.0 + trabajo propio', attribution: 'No obligatoria para la base',
    restrictions: 'Consultar art04/CC0-MakeHuman.md', changes: 'Escultura, color, reducción, tarjetas y Meshopt según personaje',
    orig: 'art05/NOTICE.txt y docs/codex/arte-07/NOTICE.txt' },
  localArt(/^models\/(lobo|caiman|lince|jabali|oso|zorro)05\.glb$/, 'Fauna original', 'tools/art05 y tools/art07/tegumento.py', 'Dos resoluciones, escultura local y oclusión'),
  localArt(/^models\/oficios\/(brann|mara|teo(-ew)?|silas(-ew)?|lonja(-ew)?|lateral|fardo|torno)\.glb$/, 'Interiores, elevador y carga', 'tools/art06', 'Geometría horneada, Meshopt'),
  localArt(/^textures\/humus(_nor)?\.webp$/, 'Sustrato del bosque', 'tools/art05/humus.py', 'Color y relieve'),
  localArt(/^textures\/(curtido|fresno|tejido|tablones|oficios|suministros)06\.webp$/, 'Materiales y atlas', 'tools/art06', 'Texturas y composición propia'),
  { ...localArt(/^textures\/g2s03\/[\w-]+\.webp$/, 'G2 · Sector 3: atlas de latón, telas, hojas, detalle y agua', 'tools/g2-s03/texturas.py', 'Mapas procedimentales'), link: 'docs/G2-S03/AVANCE-2.md' },
  { ...localArt(/^models\/g2s03\/juramentado\.glb$/, 'G2 · Sector 3: estatua «Juramentado», escultura propia', 'tools/g2-s03/estatua.py', 'Esculpida desde cero con Blender, reducida y con oclusión horneada'), link: 'docs/G2-S03/AVANCE-2.md' },
  localArt(/^textures\/(buril|sarga)07\.webp$/, 'Acabados y tejido del viajero', 'tools/art07/telar.mjs', 'Mapas procedimentales'),
  { ...localArt(/^(textures\/umbral06\.jpg|video\/umbral06\.mp4)$/, 'Rodaje WebGL de los recintos', 'tools/art06/rodaje.mjs', 'Cartel y vídeo sin sonido'),
    license: 'Propio + CC0 1.0', source: 'Recintos propios con wall_stone_moss_diff y floor_stone_diff de Poly Haven (ver fichas)' },
  { match: /^models\/actor_[mf]\.glb$/, ...Q('Universal Base Characters + Modular Character Outfits – Fantasy', 'https://quaternius.com/packs/universalbasecharacters.html'),
    changes: 'tools/make-actors.py: unión en un esqueleto, simplificación, texturas a 1024 px, meshopt', orig: 'assets-originales/terceros/quaternius-universal-base-characters/, …-modular-character-outfits-fantasy/' },
  { match: /^models\/anims\.glb$/, ...Q('Universal Animation Library 1 y 2', 'https://quaternius.com/packs/universalanimationlibrary.html'),
    changes: 'tools/make-anims.mjs: 41 animaciones, renombradas, cuantizadas', orig: 'assets-originales/terceros/quaternius-universal-animation-library(-2)/' },
  { match: /^models\/foliage\.glb$/, ...Q('Stylized Nature MegaKit', 'https://quaternius.com/packs/stylizednaturemegakit.html'),
    changes: 'tools/make-foliage.mjs: 12 piezas, simplificadas, atlas WebP', orig: 'assets-originales/terceros/quaternius-stylized-nature-megakit/' },
  { match: /^models\/animals\.glb$/, ...Q('Ultimate Animated Animals', 'https://quaternius.com/packs/ultimatedanimatedanimals.html'),
    changes: 'tools/make-animals.mjs: vaca y burro, 7 animaciones, comprimidos', orig: 'assets-originales/terceros/quaternius-ultimate-animated-animals/' },
  { match: /^models\/palido\.glb$/, author: 'Čestmír Dammer (CDmir); texturas derivadas de Rick Hoppmann', source: '«Forest Monster» (OpenGameArt, CC0 – 3D Creatures)', link: 'https://opengameart.org/ (copia verificada: github.com/oosawak/cc0-monsters @2e7d717)',
    license: 'CC0', attribution: 'No obligatoria (se acredita igualmente)', restrictions: 'Ninguna',
    changes: 'tools/make-palido.py: sin copa de árbol, joroba alisada, garras, piel nueva, 5 acciones, meshopt', orig: 'assets-originales/terceros/cdmir-forest-monster/' },
  { match: /^textures\/metal_rust_/, author: 'Rob Tuytel', source: 'Poly Haven · Rusty Metal 02', link: 'https://polyhaven.com/a/rusty_metal_02', license: 'CC0 1.0',
    attribution: 'No obligatoria', restrictions: 'Ninguna', changes: '1k → 512 px (sharp)', orig: 'assets-originales/terceros/polyhaven-rusty-metal-02/' },
  { match: /^textures\/wall_stone_/, author: 'Charlotte Baglioni', source: 'Poly Haven · Old Stone Wall (4K aportado por el dueño; nombre y mapas coinciden con el recurso de Poly Haven, comprobado en api.polyhaven.com)', link: 'https://polyhaven.com/a/old_stone_wall',
    license: 'CC0 1.0', attribution: 'No obligatoria', restrictions: 'Ninguna', changes: 'tools/make-textures.py: 4K → 1024 px sin costuras, musgo pintado', orig: 'assets-originales/texturas-pbr/old_stone_wall/' },
  { match: /^textures\/(rock_|floor_stone_)/, author: 'Amal Kumar', source: 'Poly Haven · Rock Surface / Monastery Stone Floor (4K aportado por el dueño; coinciden con Poly Haven, comprobado en api.polyhaven.com)', link: 'https://polyhaven.com/a/rock_surface · https://polyhaven.com/a/monastery_stone_floor',
    license: 'CC0 1.0', attribution: 'No obligatoria', restrictions: 'Ninguna', changes: 'tools/make-textures.py: 4K → 1024 px sin costuras', orig: 'assets-originales/texturas-pbr/rock_surface/, monastery_stone_floor/' },
  { match: /^(models\/nature\.glb|textures\/nat_)/, author: 'Desconocido', source: 'Pack «AllModels.blend» de naturaleza estilizada aportado por el dueño del proyecto', link: '—',
    license: 'Sin documentar', attribution: 'Desconocida', restrictions: PENDIENTE_NAT, changes: 'tools/make-models.py: árboles/arbustos seleccionados, texturas reducidas', orig: 'assets-originales/naturaleza/AllModels.blend.zip', pending: true },
  { match: /^models\/weapons\.glb$/, author: 'Desconocido', source: '20 armas y escudos low-poly aportados por el dueño del proyecto', link: '—',
    license: 'Sin documentar', attribution: 'Desconocida', restrictions: PENDIENTE, changes: 'tools/make-models.py: selección, colores planos, compresión', orig: 'assets-originales/modelos-armas/', pending: true },
  { match: /^vendor\/(three\.module|GLTFLoader|BufferGeometryUtils|SkeletonUtils)\.js$/, author: 'three.js authors', source: 'three.js r169 (núcleo y addons)', link: 'https://github.com/mrdoob/three.js',
    license: 'MIT', attribution: 'Obligatorio conservar el aviso de copyright y la licencia (va en la cabecera del archivo)', restrictions: 'Mantener el aviso MIT', changes: 'Ninguno (copia del paquete)', orig: '—' },
  { match: /^vendor\/meshopt_decoder\.module\.js$/, author: 'Arseny Kapoulkine', source: 'meshoptimizer (decodificador)', link: 'https://github.com/zeux/meshoptimizer',
    license: 'MIT', attribution: 'Obligatorio conservar el aviso (cabecera del archivo)', restrictions: 'Mantener el aviso MIT', changes: 'Ninguno', orig: '—' },
  { match: /^models\/tripo0[12]\/.*\.glb$/, author: 'Generado con Tripo Studio desde la cuenta del dueño del proyecto (lotes Tripo 01 de Codex y Tripo 02)', source: 'Tripo Studio (IA de imagen/texto a 3D); procesado en tools/tripo01/',
    link: 'docs/tripo01/README.md · models/tripo02/README.md', license: 'Sin documentar', attribution: 'Desconocida',
    restrictions: 'PENDIENTE: la licencia de lo que genera Tripo depende del plan de la cuenta que lo generó; el repositorio no lo documenta. Confirmar con el dueño antes de cualquier uso comercial.',
    changes: 'Reducción, piel sobre el esqueleto del protagonista, Meshopt', orig: 'models/tripo01/, models/tripo02/', pending: true },
  { match: /^models\/tripo0[12]\//, author: 'Proyecto (propio)', source: 'Fichas, guiones de comprobación y vistas de los lotes Tripo', link: '—', license: 'Propio', attribution: '—', restrictions: 'Ninguna', changes: '—', orig: '—' },
  { match: /^icons\//, author: 'Proyecto (propio)', source: 'Icono de la aplicación', link: '—', license: 'Propio', attribution: '—', restrictions: 'Ninguna', changes: '—', orig: '—' },
  { match: /^audio\/(music\/(area_ambient|sting_discovery_soft)|sfx\/(pickup_soft|resource_soft|coin_soft|reward_soft|levelup_soft)(_\d+)?)\.mp3$/, author: 'Proyecto (propio)', source: 'Generado por código (numpy + ffmpeg) en tools/gen-soft-audio.py · EXTRA', link: '—', license: 'Propio', attribution: '—', restrictions: 'Ninguna', changes: 'Síntesis aditiva, reverberación sintética, MP3', orig: '—' },
  { match: /^audio\/manifest\.json$/, author: 'Proyecto (propio)', source: 'Índice generado por tools/make-audio.py', link: '—', license: 'Propio', attribution: '—', restrictions: 'Ninguna', changes: '—', orig: '—' },
];
const REMOTE = [
  { file: '(remoto) Google Fonts: Cinzel, Cormorant Garamond', author: 'Natanael Gama (Cinzel); Christian Thalmann (Cormorant)', source: 'Google Fonts (se cargan en línea, no se redistribuyen)', link: 'https://fonts.google.com', license: 'SIL Open Font License 1.1', attribution: 'No obligatoria al no redistribuirse', restrictions: 'No vender la fuente suelta', changes: 'Ninguno', orig: '—' },
];

// ---------------------------------------------------------------- sonido
const tsv = fs.readFileSync(path.join(ORIG, 'terceros/audio-cc0/ORIGEN.tsv'), 'utf8').trim().split('\n');
const head = tsv.shift().split('\t');
const origById = new Map();
for (const line of tsv) {
  const r = Object.fromEntries(line.split('\t').map((v, i) => [head[i], v]));
  origById.set(r['uso_en_tools/make-audio.py'], r);
  origById.set('musica/' + path.basename(r.archivo), r);
}
let srcMap = null;
for (const p of [path.join(ROOT, '_tmp/audio-sources.json'), path.join(ROOT, 'docs/licencias-audio-fuentes.json')]) if (fs.existsSync(p)) { srcMap = JSON.parse(fs.readFileSync(p, 'utf8')); break; }
if (!srcMap) throw new Error('Falta el mapa archivo→originales: AUDIO_OUT=_tmp/x AUDIO_SOURCES=_tmp/audio-sources.json python3 -I tools/make-audio.py');
// se guarda junto al registro para que sea reproducible sin regenerar el sonido
fs.writeFileSync(path.join(ROOT, 'docs/licencias-audio-fuentes.json'), JSON.stringify(srcMap, null, 1));

// ---------------------------------------------------------------- archivos publicados
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = ['models', 'textures', 'audio', 'vendor', 'icons', 'video'].flatMap(walk).sort();
const rows = [], missing = [];
const uniq = (a) => [...new Set(a.filter(Boolean))];
// EXP-01C: biblioteca PBR (textures/pbr/<tamaño>/<nombre>_{d,n,arm}.webp), ficha en docs/exp01c/recursos-pbr.json
const PBR_LIB = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/exp01c/recursos-pbr.json'), 'utf8'));
for (const f of files) {
  const pb = f.match(/^textures\/pbr\/(512|1k|2k)\/([a-z_]+)_(d|n|arm)\.webp$/);
  if (pb && PBR_LIB[pb[2]]) {
    const r = PBR_LIB[pb[2]];
    rows.push({ file: f, author: r.autores.join(', '), source: `Poly Haven · ${r.id} (${r.uso})`, link: r.url, license: 'CC0 1.0',
      attribution: 'No obligatoria (se acredita igualmente)', restrictions: 'Ninguna',
      changes: `tools/exp01c/fetch-pbr.py: ${{ d: 'color', n: 'normal OpenGL', arm: 'AO/rugosidad/metal' }[pb[3]]}, ${pb[1]} px, WebP`, orig: 'Poly Haven (api.polyhaven.com/files/' + r.id + ')' });
    continue;
  }
  const p = PACKS.find((x) => x.match.test(f));
  if (p) { rows.push({ file: f, ...p }); continue; }
  const m = f.match(/^audio\/(.+)\.mp3$/);
  if (m) {
    const ids = srcMap[m[1]];
    if (!ids) { missing.push(f); continue; }
    if (!ids.length) {
      rows.push({ file: f, author: 'Proyecto (propio)', source: 'Sintetizado en tools/make-audio.py', link: '—', license: 'Propio', attribution: '—', restrictions: 'Ninguna', changes: 'Síntesis procedural', orig: '—' });
      continue;
    }
    const src = ids.map((id) => origById.get(id)).filter(Boolean);
    if (src.length !== ids.length) { missing.push(f + ' (original sin registrar: ' + ids.filter((id) => !origById.get(id)).join(', ') + ')'); continue; }
    const lic = uniq(src.map((s) => s.licencia));
    rows.push({ file: f, author: uniq(src.map((s) => s.autor)).join('; '), source: uniq(src.map((s) => `${s.titulo} (espejo ${s.repositorio_espejo})`)).join('; '),
      link: uniq(src.map((s) => s.pagina_original)).join(' · '), license: lic.join(' + '),
      attribution: lic.every((l) => /CC0/.test(l)) ? 'No obligatoria (se acredita igualmente)' : 'REVISAR',
      restrictions: lic.every((l) => /CC0/.test(l)) ? 'Ninguna' : 'REVISAR',
      changes: m[1].startsWith('music/') ? 'loudnorm, recorte/fundido, MP3 80–96 kbps' : 'make-audio.py: recorte, capas, tono, filtros, normalización, MP3 64 kbps',
      orig: ids.map((id) => 'assets-originales/terceros/audio-cc0/' + (origById.get(id)?.archivo || id)).join(', ') });
    continue;
  }
  missing.push(f);
}
const single = { file: 'tools/art05/fflate/fflate-0.8.2.min.js y MazeRunner.html', author: 'Arjun Barrett',
  source: 'fflate 0.8.2 UMD', link: 'https://www.npmjs.com/package/fflate/v/0.8.2', license: 'MIT',
  changes: 'Incluido en el archivo único', attribution: 'tools/art05/fflate/LICENSE y en el HTML',
  restrictions: 'Conservar aviso de licencia', orig: 'tools/art05/fflate/' };
const all = [...rows, ...REMOTE, single];

// ---------------------------------------------------------------- salida
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const csvEsc = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
const COLS = [['file', 'Archivo (ubicación en el proyecto)'], ['author', 'Autor'], ['source', 'Origen'], ['link', 'Enlace'], ['license', 'Licencia'], ['changes', 'Modificaciones'], ['attribution', 'Atribución'], ['restrictions', 'Restricciones'], ['orig', 'Original guardado en']];
fs.writeFileSync(path.join(ROOT, 'docs/licencias.csv'), [COLS.map((c) => csvEsc(c[1])).join(','), ...all.map((r) => COLS.map((c) => csvEsc(r[c[0]])).join(','))].join('\n') + '\n');
const byLic = {};
for (const r of all) byLic[r.license] = (byLic[r.license] || 0) + 1;
const pend = all.filter((r) => r.pending);
let md = `# Registro consolidado de licencias (v20)

El generador \`tools/build-licenses.mjs\` cubre models, textures, audio, vendor, icons y video.
Originales y procedencia en \`assets-originales/\`, las herramientas de arte y los avisos de cada lote.
[Anexo de Arte 07 y guardianes opcionales](codex/arte-07/NOTICE.txt) · [CSV](licencias.csv).

- Archivos publicados registrados: **${rows.length}** (+ ${REMOTE.length} recurso remoto y fflate en el autónomo)
- Sin registrar: **${missing.length}**${missing.length ? ' → ' + missing.join(', ') : ''}
- Por licencia: ${Object.entries(byLic).map(([k, v]) => `${k}: ${v}`).join(' · ')}
- **Pendientes de confirmar: ${pend.length}** (${uniq(pend.map((r) => r.source)).join('; ') || '—'})

## Uso comercial

- **CC0 1.0** (dominio público): uso comercial, modificación y venta permitidos sin
  atribución. Se acredita igualmente en \`assets-originales/terceros/CREDITOS.md\`.
- **MIT** (three.js, meshoptimizer): uso comercial permitido; hay que conservar el
  aviso de copyright, que va en la cabecera de cada archivo de \`vendor/\`.
- **SIL OFL 1.1** (fuentes de Google, remotas): uso en el juego permitido; no se
  redistribuyen los archivos de fuente.
- **Sin documentar** (${pend.length} archivos): los **modelos Tripo** (\`models/tripo01/\`,
  \`models/tripo02/\`; su licencia depende del plan de Tripo con que se generaron) y el **pack de naturaleza** que aportó el
  dueño del proyecto (las armas de \`models/weapons.glb\` ya no se publican desde la M7C:
  ninguna parte del juego las cargaba desde la M6A; el original sigue en \`assets-originales/\`). El repositorio no guarda su autor ni su
  licencia. No se ha podido verificar el uso comercial: **hay que confirmarlo** (o
  sustituirlos por equivalentes CC0) antes de vender el juego.
- Nada de Sonniss, Freesound, Pixabay, Archive.org ni bandas sonoras o voces de
  criaturas de películas/juegos comerciales (ver \`CREDITOS.md\`).

## Registro por archivo

| ${COLS.map((c) => c[1]).join(' | ')} |
|${COLS.map(() => '---').join('|')}|
${all.map((r) => '| ' + COLS.map((c) => esc(c[0] === 'file' ? '`' + r.file + '`' : r[c[0]])).join(' | ') + ' |').join('\n')}
`;
fs.writeFileSync(path.join(ROOT, 'docs/LICENCIAS.md'), md);
console.log(`registrados ${rows.length} archivos + ${REMOTE.length} remoto · sin registrar ${missing.length} · pendientes ${pend.length}`);
console.log('por licencia:', JSON.stringify(byLic));
if (missing.length) { console.log('SIN REGISTRAR:', missing.join('\n  ')); process.exit(1); }
