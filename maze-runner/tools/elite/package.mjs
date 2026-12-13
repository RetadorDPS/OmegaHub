// Desde maze-runner/ empaqueta sólo la demo y sus dependencias en un directorio estático nuevo.
// Uso: node tools/elite/package.mjs /tmp/elite-site
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url)),
  site = path.resolve(process.argv[2] || '/tmp/elite-site');
if (fs.existsSync(site) && fs.readdirSync(site).length) throw Error('Escoge una carpeta vacía para la demo.');
const deps = new Set();
function visit(f) {
  if (deps.has(f)) return;
  deps.add(f);
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  for (const match of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\1/g)) {
    const rel = path.posix.join(path.posix.dirname(f), match[2].split('?')[0]);
    visit(rel);
  }
}
visit('elite/main.js');
for (let file of fs.readdirSync(path.join(root, 'elite')))
  if (/\.(glb|jpg|md|txt)$/i.test(file)) deps.add('elite/' + file);
for (let file of ['actor_m', 'actor_f', 'anims', 'foliage']) deps.add('models/' + file + '.glb');
for (let file of ['aliso.glb', 'aliso-lod.glb', 'Fox.glb', 'NOTICE.txt']) deps.add('visual-lab/' + file);
for (let file of [
  'rock_moss_diff',
  'rock_diff',
  'rock_nor',
  'floor_stone_nor',
  'floor_stone_diff',
  'wall_stone_moss_diff',
  'wall_stone_nor',
  'metal_rust_rough',
])
  deps.add('textures/' + file + '.jpg');
for (let f of deps) {
  const target = path.join(site, f);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, f), target);
}
fs.copyFileSync(path.join(root, 'elite.html'), path.join(site, 'index.html'));
console.log(site, deps.size + 1, 'archivos');

// Tercer argumento opcional para abrir la misma escena sin red en un navegador de escritorio.
if (process.argv[3]) {
  const js = {},
    bin = {};
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  for (const file of deps) {
    if (file.endsWith('.js'))
      js[file] = read(file).replace(
        /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g,
        (_, prefix, quote, spec) =>
          prefix + quote + 'mr:' + path.posix.join(path.posix.dirname(file), spec.split('?')[0]) + quote,
      );
    if (/\.(glb|jpg)$/.test(file))
      bin[file] = [
        file.endsWith('.jpg') ? 'image/jpeg' : 'model/gltf-binary',
        fs.readFileSync(path.join(root, file)).toString('base64'),
      ];
  }
  const boot = read('tools/build-single.mjs')
    .split('const boot = `')[1]
    .split('`;')[0]
    .replace('mr:src/main.js', 'mr:elite/main.js');
  const html = read('elite.html');
  const entry = '<script type="module" src="elite/main.js"></script>';
  if (!boot.includes('mr:elite/main.js') || boot.includes('${') || !html.includes(entry))
    throw Error('Revisar el cargador de build-single');
  const notice = read('elite/NOTICE.txt') + '\n' + read('elite/CC0-MakeHuman.md');
  const data = JSON.stringify({ js, bin }).replaceAll('</', '<\\/');
  fs.writeFileSync(
    process.argv[3],
    html
      .replace(
        'href="elite/NOTICE.txt"',
        'href="data:text/plain;charset=utf-8,' + encodeURIComponent(notice) + '"',
      )
      .replace(
        entry,
        () => '<script type="application/json" id="mr-fs">' + data + '</script><script>' + boot + '</script>',
      ),
    { flag: 'wx' },
  );
}
