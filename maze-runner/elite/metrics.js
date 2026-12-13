export function monitor(renderer) {
  let start,
    last,
    deltas,
    lost = 0,
    longest = 0;
  const canvas = renderer.domElement;
  canvas.addEventListener('webglcontextlost', () => lost++);
  function reset() {
    last = 0;
    start = performance.now();
    deltas = [];
    longest = 0;
  }
  reset();
  function frame(time) {
    if (last && time > last) {
      const dt = time - last;
      deltas.push(dt);
      longest = Math.max(dt, longest);
      if (deltas.length > 18000) deltas.shift();
    }
    last = time;
  }
  document.addEventListener('visibilitychange', () => {
    last = 0;
  });
  function report() {
    const a = [...deltas].sort((a, b) => a - b),
      p = (k) => +(a[Math.min(a.length - 1, Math.floor(a.length * k))] || 0).toFixed(2);
    const { calls, triangles } = renderer.info.render;
    return {
      segundos: +((performance.now() - start) / 1000).toFixed(1),
      muestras: a.length,
      calidad: document.querySelector('#quality').value,
      escena: document.body.classList.contains('exam') ? document.querySelector('#view').value : 'Recorrido',
      resolución: canvas.width + ' × ' + canvas.height,
      FPS_mediana: p(0.5) ? +(1000 / p(0.5)).toFixed(2) : 0,
      p50_ms: p(0.5),
      p95_ms: p(0.95),
      p99_ms: p(0.99),
      máximo_ms: Math.round(longest),
      triángulos: triangles,
      envíos: calls,
      geometrías: renderer.info.memory.geometries,
      texturas: renderer.info.memory.textures,
      heap_MiB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
      pérdidas_WebGL: lost,
    };
  }
  return { report, reset, frame };
}
