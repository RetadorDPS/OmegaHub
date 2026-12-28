/* Texturas propias, generadas en un lienzo (M5A, P-M4-6).

   Sustituyen a textures/nat_bark.jpg y textures/nat_leaves.png cuando no
   llegan (sin red) o cuando se desactiva el paquete de naturaleza de origen
   sin verificar (?natura=0 o localStorage mr_natura = '0', ver nature3d.js).
   Son deterministas (mismo dibujo en todos los aparatos) y no gastan el azar
   del mundo: usan su propio generador. */

function rand(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function canvas(n) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  return [c, c.getContext('2d')];
}

/** Corteza: vetas verticales y grietas, tono medio pardo (se tiñe con el color de vértice). */
export function barkCanvas(n = 256) {
  const [c, x] = canvas(n), r = rand(0xba4c);
  x.fillStyle = 'rgb(150,136,124)'; x.fillRect(0, 0, n, n);   // más clara que nat_bark: el árbol propio se tiñe más oscuro
  // vetas: tiras verticales que se repiten sin costura en horizontal
  for (let i = 0; i < 140; i++) {
    const px = r() * n, w = 1 + r() * 5, l = 0.6 + r() * 0.5;
    const v = 110 + r() * 70 | 0;
    x.fillStyle = `rgba(${v + 8},${v},${v - 6},${0.35 + r() * 0.4})`;
    for (const o of [0, -n, n]) x.fillRect(px + o, r() * n * (1 - l), w, n * l);
  }
  // grietas oscuras onduladas, verticales y continuas (enlazan arriba y abajo)
  x.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    let px = r() * n;
    x.strokeStyle = `rgba(52,42,34,${0.5 + r() * 0.4})`; x.lineWidth = 1 + r() * 2.5;
    const start = px;
    x.beginPath(); x.moveTo(px, 0);
    for (let y = 8; y < n; y += 8) {
      px += (r()-.5)*5;
      x.lineTo(start+(px-start)*Math.sin(Math.PI*y/n), y);
    }
    x.lineTo(start,n);
    x.stroke();
  }
  return c;
}

/** Follaje: racimos de hojas con transparencia recortada (alphaTest 0.45). */
export function leavesCanvas(n = 256) {
  const [c, x] = canvas(n), r = rand(0x1eaf);
  x.clearRect(0, 0, n, n);
  const leaf = (cx, cy, len, ang, g) => {
    x.save(); x.translate(cx, cy); x.rotate(ang);
    const grad = x.createLinearGradient(0,-len*.14,len*.27,len*.15);
    grad.addColorStop(0, `rgb(84,${108+g|0},47)`);
    grad.addColorStop(.52, `rgb(57,${84+g|0},32)`);
    grad.addColorStop(1, `rgb(34,${55+g|0},23)`);
    x.fillStyle = grad;
    x.beginPath(); x.moveTo(0, 0);
    x.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
    x.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
    x.fill();
    x.strokeStyle = 'rgba(207,211,118,.46)'; x.lineWidth = .65;
    x.beginPath(); x.moveTo(0,0); x.lineTo(len*.91,0); x.stroke(); x.restore();
  };
  // masa redondeada: más densa en el centro, irregular en los bordes
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * n * 0.46;
    const cx = n / 2 + Math.cos(a) * d, cy = n / 2 + Math.sin(a) * d * 0.92;
    const g = 20 + r() * 60 - d / n * 40;   // más oscuro hacia el borde
    leaf(cx, cy, 10 + r() * 14, r() * Math.PI * 2, g);
  }
  return c;
}
