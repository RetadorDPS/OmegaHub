-- =============================================================
-- Maze Runner — Fase 2 · Entrega 2: registro de corredores (dificultad,
-- muerte permanente y anti-retroceso de Pesadilla).
-- Esquema `mr` (no expuesto por la API REST) + funciones públicas
-- `mr_run_*` (SECURITY DEFINER) como única puerta de entrada.
-- Identidad: la misma llave del dispositivo que usa el cooperativo
-- (sólo se guarda su SHA-256, vía coop.check_key, con su límite de ritmo).
-- Reglas que el servidor hace cumplir aunque el cliente mienta:
--   · la dificultad de un corredor no cambia nunca;
--   · un corredor muerto no vuelve a la vida;
--   · el número de guardado (seq) sólo sube;
--   · un corredor pertenece a la llave que lo registró.
-- Rollback: Backend/Supabase/runs_e2_rollback.sql
-- =============================================================
create schema if not exists mr;
revoke all on schema mr from public;

create table if not exists mr.runs (
  run_id uuid primary key,
  key_hash text not null,
  difficulty text not null check (difficulty in ('facil', 'normal', 'dificil', 'pesadilla')),
  seed text not null check (length(seed) <= 40),
  status text not null default 'alive' check (status in ('alive', 'dead')),
  seq bigint not null default 0 check (seq >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  died_at timestamptz,
  death jsonb check (death is null or length(death::text) <= 1000)
);
create index if not exists runs_key on mr.runs (key_hash, created_at);
alter table mr.runs enable row level security;
-- (sin políticas: nadie lee ni escribe la tabla directamente)

-- guardia: lo irreversible es irreversible, venga de donde venga el UPDATE
create or replace function mr.runs_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.run_id <> old.run_id or new.key_hash <> old.key_hash then raise exception 'immutable_owner'; end if;
  if new.difficulty <> old.difficulty then raise exception 'immutable_difficulty'; end if;
  if old.status = 'dead' and new.status <> 'dead' then raise exception 'no_revive'; end if;
  if new.seq < old.seq then raise exception 'seq_backwards'; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists runs_guard on mr.runs;
create trigger runs_guard before update on mr.runs for each row execute function mr.runs_guard();

create or replace function mr.out(r mr.runs) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('run', r.run_id, 'difficulty', r.difficulty, 'status', r.status, 'seq', r.seq, 'died_at', r.died_at)
$$;

-- ---------------------------------------------------------------- API pública
-- Registrar o consultar (idempotente). Si ya existe, NO cambia la
-- dificultad: la devuelve para que el cliente compare.
create or replace function public.mr_run_register(p_key text, p_run uuid, p_diff text, p_seed text, p_seq bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare kh text := coop.check_key(p_key); r mr.runs; n int;
begin
  if p_run is null then raise exception 'bad_run'; end if;
  select * into r from mr.runs where run_id = p_run;
  if found then
    if r.key_hash <> kh then raise exception 'not_owner'; end if;
    if r.status = 'alive' and coalesce(p_seq, 0) > r.seq and r.difficulty = p_diff then
      update mr.runs set seq = p_seq where run_id = p_run returning * into r;
    end if;
    return mr.out(r);
  end if;
  if p_diff is null or p_diff not in ('facil', 'normal', 'dificil', 'pesadilla') then raise exception 'bad_difficulty'; end if;
  select count(*) into n from mr.runs where key_hash = kh and created_at > now() - interval '1 day';
  if n >= 60 then raise exception 'too_many_runs'; end if;
  insert into mr.runs (run_id, key_hash, difficulty, seed, seq)
  values (p_run, kh, p_diff, left(coalesce(p_seed, ''), 40), greatest(coalesce(p_seq, 0), 0))
  returning * into r;
  return mr.out(r);
end $$;

-- Punto de control: el servidor recuerda el guardado más reciente
create or replace function public.mr_run_checkpoint(p_key text, p_run uuid, p_seq bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare kh text := coop.check_key(p_key); r mr.runs;
begin
  select * into r from mr.runs where run_id = p_run;
  if not found then raise exception 'unknown_run'; end if;
  if r.key_hash <> kh then raise exception 'not_owner'; end if;
  if r.status = 'alive' and coalesce(p_seq, 0) > r.seq then
    update mr.runs set seq = p_seq where run_id = p_run returning * into r;
  end if;
  return mr.out(r);
end $$;

-- Muerte permanente: irreversible. Si el corredor no estaba registrado
-- (se jugó sin red), se registra ya muerto.
create or replace function public.mr_run_death(p_key text, p_run uuid, p_seq bigint, p_report jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare kh text := coop.check_key(p_key); r mr.runs; rep jsonb;
begin
  if p_run is null then raise exception 'bad_run'; end if;
  rep := case when p_report is null or length(p_report::text) > 1000 then '{}'::jsonb else p_report end;
  select * into r from mr.runs where run_id = p_run;
  if not found then
    insert into mr.runs (run_id, key_hash, difficulty, seed, status, seq, died_at, death)
    values (p_run, kh, 'pesadilla', '', 'dead', greatest(coalesce(p_seq, 0), 0), now(), rep)
    returning * into r;
    return mr.out(r);
  end if;
  if r.key_hash <> kh then raise exception 'not_owner'; end if;
  -- sólo Pesadilla tiene muerte permanente: en otra dificultad no se marca
  if r.status = 'dead' or r.difficulty <> 'pesadilla' then return mr.out(r); end if;
  update mr.runs set status = 'dead', died_at = now(), death = rep, seq = greatest(r.seq, coalesce(p_seq, 0))
  where run_id = p_run returning * into r;
  return mr.out(r);
end $$;

revoke all on function public.mr_run_register(text, uuid, text, text, bigint) from public;
revoke all on function public.mr_run_checkpoint(text, uuid, bigint) from public;
revoke all on function public.mr_run_death(text, uuid, bigint, jsonb) from public;
grant execute on function public.mr_run_register(text, uuid, text, text, bigint) to anon, authenticated;
grant execute on function public.mr_run_checkpoint(text, uuid, bigint) to anon, authenticated;
grant execute on function public.mr_run_death(text, uuid, bigint, jsonb) to anon, authenticated;
