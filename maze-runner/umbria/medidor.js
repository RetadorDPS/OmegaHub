// Histograma acotado. Solo se consulta el percentil al abrir el inventario.
export function medidor(canvas) {
  const bins = new Uint32Array(2001);
  let count = 0,
    time = 0,
    max = 0,
    lost = 0;
  canvas.addEventListener('webglcontextlost', () => lost++);
  return {
    reset() {
      count = time = max = 0;
      bins.fill(0);
    },
    frame(ms) {
      count++;
      time += ms;
      max = Math.max(ms, max);
      bins[Math.min(2000, Math.round(ms))]++;
    },
    report() {
      const p = (q) => {
        let n = 0;
        for (let i = 0; i < bins.length; i++) if ((n += bins[i]) >= count * q) return i;
      };
      return count
        ? 'Umbría · ' +
            canvas.width +
            ' × ' +
            canvas.height +
            ' · ' +
            (time / 1000).toFixed(1) +
            ' s de juego · ' +
            count +
            ' cuadros · ' +
            ((1000 * count) / time).toFixed(1) +
            ' FPS medios · p50 / p95 / pico en ms ' +
            [p(0.5), p(0.95), Math.round(max)].join(' / ') +
            ' · pérdidas WebGL ' +
            lost
        : 'Empieza a jugar para medir';
    },
  };
}
