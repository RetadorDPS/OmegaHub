// Se muestrea al finalizar render, nunca con un segundo bucle de rAF.
export function sample05() {
  let previous = null,
    elapsed = 0,
    frames = [],
    calls = 0,
    triangles = 0,
    losses = 0;
  const profiles = new Set();
  return {
    pause() {
      previous = null;
    },
    lost() {
      losses++;
      previous = null;
    },
    get seconds() {
      return Math.floor(elapsed / 1000);
    },
    frame(now, profile, info) {
      if (elapsed >= 600000) return;
      if (previous !== null && now > previous) {
        frames.push(now - previous);
        elapsed += now - previous;
        profiles.add(profile);
        calls = Math.max(calls, info.calls);
        triangles = Math.max(triangles, info.tris);
      }
      previous = now;
    },
    report() {
      const a = frames.slice().sort((x, y) => x - y),
        p = (f) => a[Math.ceil(f * a.length) - 1] ?? null;
      return {
        complete: elapsed >= 600000,
        seconds: elapsed / 1000,
        frames: a.length,
        fpsMedian: p(0.5) ? 1000 / p(0.5) : null,
        fpsAverage: elapsed ? (a.length * 1000) / elapsed : null,
        ms: { p50: p(0.5), p95: p(0.95), p99: p(0.99), max: p(1) },
        maxCalls: calls,
        maxTriangles: triangles,
        contextLosses: losses,
        profiles: [...profiles],
      };
    },
  };
}
export function attach(game) {
  const meter = sample05(),
    button = document.createElement('button');
  const canvas = game.renderer.renderer.domElement;
  canvas.addEventListener('webglcontextlost', () => meter.lost());
  window.addEventListener('visibilitychange', () => meter.pause());
  window.addEventListener('pagehide', () => meter.pause());
  Object.assign(button.style, {
    position: 'fixed',
    top: 'max(2px, env(safe-area-inset-top))',
    right: '15%',
    padding: '5px',
    background: '#142230eb',
    color: '#f9df97',
    font: '12px monospace',
    zIndex: 99999,
  });
  document.body.append(button);
  let last = -1;
  function status() {
    const t = meter.seconds;
    if (t !== last) {
      last = t;
      button.textContent = t >= 600 ? '600 s · JSON' : t + ' / 600 s ↓';
    }
  }
  status();
  game.renderer.onFrame05 = (r) => {
    if (document.hidden || game.state !== 'play' || game.intro) {
      meter.pause();
      return;
    }
    meter.frame(
      performance.now(),
      [canvas.width + '×' + canvas.height, game.settings?.quality ?? game.quality ?? r.quality ?? 'auto'].join(
        ' · ',
      ),
      r.frameInfo,
    );
    status();
  };
  const report = () => ({
    ...meter.report(),
    renderer: game.renderer.renderer.info.memory,
    heapJS: performance.memory?.usedJSHeapSize ?? null,
    transfer: performance.getEntriesByType('resource').reduce((n, r) => n + r.transferSize, 0),
  });
  window.__maze.diagnostico05 = report;
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(report(), null, 2)], { type: 'application/json' }));
    link.download = 'maze-' + meter.seconds + 's.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
}
