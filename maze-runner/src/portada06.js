// Portada sin escena WebGL. El cartel permanece debajo hasta que el navegador
// entregue el primer fotograma, incluso si bloquea la reproducción automática.
export function portada(mode) {
  const layer = document.createElement('div'),
    poster = new Image(),
    reduce = matchMedia('(prefers-reduced-motion: reduce)');
  layer.id = 'portada06';
  layer.setAttribute('aria-hidden', 'true');
  poster.src = 'textures/umbral06.jpg';
  layer.append(poster);
  document.getElementById('view').after(layer);
  let video = null;
  function stop() {
    if (!video) return;
    const old = video;
    video = null;
    old.pause();
    old.remove();
    old.removeAttribute('src');
    old.load();
  }
  function sync() {
    if (mode === 'off' || window.__mrSingleFile || reduce.matches || navigator.connection?.saveData) {
      stop();
      return;
    }
    if (document.hidden) {
      video?.pause();
      return;
    }
    if (!video) {
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.loop = true;
      v.onplaying = () => {
        v.style.opacity = '1';
      };
      v.onerror = () => {
        if (v === video) stop();
      };
      v.src = 'video/umbral06.mp4';
      video = v;
      layer.append(v);
    }
    const current = video;
    current.playbackRate = mode === 'reduced' ? 0.65 : 1;
    current.play().catch(() => {
      if (video === current && !document.hidden && current.paused) stop();
    });
  }
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener?.('change', sync);
  navigator.connection?.addEventListener?.('change', sync);
  sync();
  return {
    setMode(value) {
      mode = value;
      sync();
    },
    dispose() {
      document.removeEventListener('visibilitychange', sync);
      reduce.removeEventListener?.('change', sync);
      navigator.connection?.removeEventListener?.('change', sync);
      stop();
      layer.remove();
    },
  };
}
