/* =============================================================
   Maze Runner Mobile — backend por defecto
   La anon/publishable key está pensada para usarse en el cliente
   (la seguridad la definen las políticas RLS del esquema SQL).
   Se puede sobrescribir desde el menú Supabase del juego o
   desactivando el backend (guardando los dos campos vacíos).
   ============================================================= */

/** M4.3: cooperativo privado. De momento en el proyecto Supabase de pruebas
    (RETADOR-STAGING, esquema propio `coop`, aislado de todo lo demás); se
    moverá a un proyecto sólo del juego. Son claves PÚBLICAS de cliente
    (publishable / anon): el acceso real lo limitan las funciones coop_* y
    la RLS de Realtime. Nunca va aquí una clave secreta ni service_role. */
export const COOP_BACKEND = {
  url: 'https://lrgggrcxviseapzxydha.supabase.co',
  key: 'sb_publishable_KC0TZ8mgTkG4hz9MrqC0OQ_mwmfMjYe',
  // JWT público del rol anon: Realtime lo pide como access_token en canales privados
  jwt: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxyZ2dncmN4dmlzZWFwenh5ZGhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE2ODE1MzEsImV4cCI6MjEwNzI1NzUzMX0.G80Lzgyat_dTr0OK31JfcBdzk4jOJL31MxiZiDSFDyY',
};

export const DEFAULT_BACKEND = {
  url: 'https://ccapdpiqawpnqlyumgqh.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNjYXBkcGlxYXdwbnFseXVtZ3FoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI5NTEwMzcsImV4cCI6MjEwODUyNzAzN30.aSczrFf4IDT-vqnxG-nAlfL5jOfmdr0FiWTSWN72eKQ',
};
