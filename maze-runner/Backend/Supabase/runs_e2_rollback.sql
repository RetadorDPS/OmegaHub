-- Deshace Backend/Supabase/runs_e2.sql (borra el registro de corredores).
-- El juego sigue funcionando sin él: las comprobaciones de servidor fallan
-- en silencio y quedan sólo las protecciones locales.
drop function if exists public.mr_run_register(text, uuid, text, text, bigint);
drop function if exists public.mr_run_checkpoint(text, uuid, bigint);
drop function if exists public.mr_run_death(text, uuid, bigint, jsonb);
drop schema if exists mr cascade;
