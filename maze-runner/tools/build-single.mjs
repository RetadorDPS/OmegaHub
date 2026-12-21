/* Empaqueta todo el juego en UN SOLO ARCHIVO HTML que se abre con doble clic
   (file://), sin servidor y sin internet.
   Uso: node tools/build-single.mjs   ->  MazeRunner.html

   P-16 (relevo 2 de la M4): el empaquetador antiguo concatenaba una lista fija
   de módulos de 2025 y quitaba los `import`; desde que el juego usa three.js
   (vendor/), modelos .glb, texturas y el banco de audio, aquello ya no
   arrancaba. Este empaquetador no reescribe el juego:

   1. Mete TODOS los módulos ES de src/ y vendor/ tal cual, salvo sus
      especificadores relativos, que pasan a ser nombres «mr:<ruta>».
   2. Mete los recursos (models/, textures/, audio/, icons/) en base64.
   3. Un guion clásico de arranque convierte cada archivo en una URL blob:,
      declara un importmap («mr:src/game.js» → blob:…) y redirige fetch,
      Image.src, Audio/HTMLMediaElement.src y los cargadores de three.js a
      esas URLs. Después importa «mr:src/main.js», el mismo arranque que la web.

   Lo que depende de red (cooperativo, registro de corredores, fuentes de
   Google) sigue intentándolo y, sin conexión, falla como en la web. */
import fs from 'fs';
import { gzipSync } from 'node:zlib';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (abs) => path.relative(root, abs).split(path.sep).join('/');

function walk(dir, filter) {
  const out = [];
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...walk(p, filter));
    else if (filter(p)) out.push(p);
  }
  return out.sort();
}

// 1) módulos: reescribe los especificadores relativos a «mr:<ruta normalizada>»
const SPEC_RE = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;
// Misión 11: el original usa también el equipo élite (elite/equipo.js + elite/actors.js)
const ELITE_JS = ['elite/actors.js', 'elite/equipo.js'];
const jsFiles = [...walk('src', (p) => p.endsWith('.js')), ...walk('vendor', (p) => p.endsWith('.js')), ...ELITE_JS];
const modules = {};
const missing = [];
for (const f of jsFiles) {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  modules[f] = code.replace(SPEC_RE, (m, pre, q, spec) => {
    const target = rel(path.resolve(path.join(root, path.dirname(f)), spec.replace(/\?.*$/, '')));
    if (!jsFiles.includes(target)) missing.push(`${f} → ${spec}`);
    return `${pre}${q}mr:${target}${q}`;
  });
}
if (missing.length) throw new Error('Importaciones que no se encuentran:\n' + missing.join('\n'));

// 2) recursos binarios y de texto que el juego pide por URL relativa
const MIME = { '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.json': 'application/json', '.ktx2': 'image/ktx2' };
const assetFiles = ['models', 'textures', 'audio', 'icons']
  .filter((d) => fs.existsSync(path.join(root, d)))
  .flatMap((d) => walk(d, (p) => MIME[path.extname(p).toLowerCase()]))
  // Tripo 01: M12, Mateo, Iria, Marea y Fragua son los protagonistas: dentro sus versiones de juego
  // (models/tripo01/juego/); fuera los originales de Codex (models/tripo01/*.glb)
  .filter((p) => !p.startsWith('models/tripo01/') || p.startsWith('models/tripo01/juego/'))
  // M13: del lote Tripo 02 sólo las copias derivadas de juego (models/tripo02/juego/); los 61 originales, fuera
  .filter((p) => !p.startsWith('models/tripo02/') || p.startsWith('models/tripo02/juego/'))
  // EXP-01C: de la biblioteca PBR sólo las fotos de 512 (las de 1K/2K, ~52 MB, dejarían el archivo por encima de 100 MB);
  // el juego baja a 512 si no encuentra las grandes
  .filter((p) => !/^textures\/pbr\/(1k|2k)\//.test(p))
  // élite: texturas y modelos de equipo; fuera rostro, bestia y marea (sólo de la experiencia estilizada)
  .concat(walk('elite', (p) => /\.(jpg|glb)$/.test(p) && !/\/(face|beast|tide)(-m)?\.glb$/.test(p)));
const assets = {};
let assetBytes = 0;
for (const f of assetFiles) {
  const buf = fs.readFileSync(path.join(root, f));
  assetBytes += buf.length;
  const zipped = f.endsWith('.glb') ? gzipSync(buf, {level: 9}) : buf;
  const useZip = zipped.length < buf.length * 0.96;
  assets[f] = [MIME[path.extname(f).toLowerCase()], (useZip ? zipped : buf).toString('base64'), +useZip];
}

// 3) arranque clásico: blobs, importmap, redirecciones y main.js
const boot = `
(function () {
  'use strict';
  var FS = JSON.parse(document.getElementById('mr-fs').textContent);
  var z = atob(FS.js), bytes = new Uint8Array(z.length);
  for (var j = 0; j < z.length; j++) bytes[j] = z.charCodeAt(j);
  FS.js = JSON.parse(new TextDecoder().decode(fflate.gunzipSync(bytes)));
  var URLS = Object.create(null), imports = {};
  Object.keys(FS.js).forEach(function (p) {
    var u = URL.createObjectURL(new Blob([FS.js[p]], { type: 'text/javascript' }));
    imports['mr:' + p] = u;
  });
  Object.keys(FS.bin).forEach(function (p) {
    var e = FS.bin[p], s = atob(e[1]), n = s.length, a = new Uint8Array(n);
    for (var i = 0; i < n; i++) a[i] = s.charCodeAt(i);
    if(e[2]) a = fflate.gunzipSync(a);
    URLS[p] = URL.createObjectURL(new Blob([a], { type: e[0] }));
  });
  FS = null;
  // ruta relativa al documento, sin consulta (?v=…) ni ./ inicial
  var base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
  function map(u) {
    if (typeof u !== 'string' && !(u instanceof URL)) return u;
    var s = String(u);
    if (/^(blob:|data:)/.test(s)) return s;
    var abs;
    try { abs = new URL(s, base).href; } catch (e) { return s; }
    if (abs.indexOf(base) !== 0) return s;
    var key = decodeURIComponent(abs.slice(base.length).replace(/[#?].*$/, ''));
    return URLS[key] || s;
  }
  window.__mrSingleFile = { map: map, files: Object.keys(URLS).length };
  var ofetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    if (input && typeof input === 'object' && !(input instanceof URL) && input.url) {
      var m = map(input.url);
      return m !== input.url ? ofetch(m, init) : ofetch(input, init);
    }
    return ofetch(map(input), init);
  };
  function hookSrc(proto) {
    var d = Object.getOwnPropertyDescriptor(proto, 'src');
    if (!d || !d.set) return;
    Object.defineProperty(proto, 'src', { configurable: true, enumerable: d.enumerable,
      get: function () { return d.get.call(this); },
      set: function (v) { d.set.call(this, map(v)); } });
  }
  hookSrc(HTMLImageElement.prototype);
  hookSrc(HTMLMediaElement.prototype);
  var OAudio = window.Audio;
  window.Audio = function (src) { var a = new OAudio(); if (src !== undefined) a.src = src; return a; };
  window.Audio.prototype = OAudio.prototype;
  var im = document.createElement('script');
  im.type = 'importmap';
  im.textContent = JSON.stringify({ imports: imports });
  document.head.appendChild(im);
  var ms = document.createElement('script');
  ms.type = 'module';
  ms.textContent = "import 'mr:src/main.js';";
  document.body.appendChild(ms);
})();
`;

// 4) inyecta CSS y arranque en index.html; fuera manifiesto y service worker
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/^[ \t]*<a id="umbria08"[^>]*>.*?<\/a>\r?\n/m, ''); // sector web independiente
html = html.replace(/^[ \t]*<div class="t-exps"[^\n]*<\/div>\r?\n/m, ''); // experiencia estilizada: sólo en la web
const swap = (re, to, what) => { if (!re.test(html)) throw new Error(`index.html: no se encontró ${what}`); html = html.replace(re, to); };
swap(/<link rel="manifest"[^>]*>\n?/, '', 'el manifiesto');
swap(/  if \('serviceWorker' in navigator[\s\S]*?\n  \}\n/, '', 'el registro del service worker');
swap(/<link rel="stylesheet" href="styles\.css">/, () => `<style>\n${css}\n</style>`, 'la hoja de estilos');
// el JSON va en un <script type="application/json">: «</» se escapa para no cerrar la etiqueta
const decoder = fs.readFileSync(path.join(root, 'tools/art05/fflate/fflate-0.8.2.min.js'), 'utf8');
const notice = fs.readFileSync(path.join(root, 'tools/art05/fflate/LICENSE'), 'utf8');
const sources = gzipSync(JSON.stringify(modules), { level: 9 }).toString('base64');
const fsJson = JSON.stringify({ js: sources, bin: assets }).replace(/<\//g, '<\\/');
swap(/<script type="module" src="src\/main\.js(\?v=[\w.]+)?"><\/script>/,
  () => `<script id="mr-fs" type="application/json">${fsJson}</script>\n<script>/* fflate 0.8.2\n${notice} */\n${decoder}\n;${boot}</script>`, 'el guion src/main.js');
html = html.replace('<title>', '<title>▶ ');

const out = path.join(root, 'MazeRunner.html');
fs.writeFileSync(out, html);
const mb = (fs.statSync(out).size / 1048576).toFixed(1);
console.log(`✅ ${rel(out)} (${mb} MB): ${jsFiles.length} módulos y ${assetFiles.length} recursos (${(assetBytes / 1048576).toFixed(1)} MB). Se abre con doble clic; no necesita servidor ni internet.`);
