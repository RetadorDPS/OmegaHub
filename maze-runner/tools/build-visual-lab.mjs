// Portátil y sin modificar el empaquetador de producción. Sólo dependencias del laboratorio.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const js = {},
  bin = {};
function visit(f) {
  if (f in js) return;
  js[f] = '';
  js[f] = read(f).replace(
    /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g,
    (m, pre, q, spec) => {
      const file = path.posix.join(path.posix.dirname(f), spec.split('?')[0]);
      visit(file);
      return pre + q + 'mr:' + file + q;
    },
  );
}
const entry = 'visual-lab/lab.js';
visit(entry);
for (const dir of ['visual-lab', 'models', 'textures']) {
  for (const name of fs.readdirSync(path.join(root, dir))) {
    if (
      !/^(?:aliso(?:-lod)?|Fox|actor_[mf]|anims|foliage|palido)\.glb$|^(?:(?:floor_stone|wall_stone|rock)_(?:moss_diff|diff|nor)|metal_rust_rough)\.jpg$/.test(
        name,
      )
    )
      continue;
    const f = dir + '/' + name;
    bin[f] = [
      name.endsWith('.jpg') ? 'image/jpeg' : 'model/gltf-binary',
      fs.readFileSync(path.join(root, f)).toString('base64'),
    ];
  }
}
// El cargador de build-single no contiene interpolaciones. Conservamos sus redirecciones de URL.
const boot = read('tools/build-single.mjs')
  .split('const boot = `')[1]
  .split('`;')[0]
  .replace('mr:src/main.js', 'mr:' + entry);
if (!boot.includes(entry) || boot.includes('${')) throw new Error('Revisar el cargador de build-single');
const data = JSON.stringify({ js, bin }).replaceAll('</', '<\\/');
const tag = '<script type="module" src="' + entry + '"></script>';
const html = read('visual-lab.html');
if (!html.includes(tag)) throw new Error('Entrada HTML desconocida');
const output = process.argv[2] || 'docs/codex/visual-lab/Visual-Lab.html';
fs.writeFileSync(
  output,
  html.replace(
    tag,
    () =>
      '<!--' +
      read('visual-lab/NOTICE.txt') +
      '-->\n<script type="application/json" id="mr-fs">' +
      data +
      '</script><script>' +
      boot +
      '</script>',
  ),
);
console.log(
  output,
  fs.statSync(output).size,
  Object.keys(js).length,
  'módulos',
  Object.keys(bin).length,
  'recursos',
);
