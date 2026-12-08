-- =============================================================
-- Maze Runner — M4.3 cooperativo privado (2–3 jugadores)
-- Todo en el esquema `coop` (no expuesto por la API REST) + funciones
-- públicas `coop_*` (SECURITY DEFINER) como única puerta de entrada.
-- Identidad sin cuentas: cada móvil genera una llave secreta aleatoria
-- (256 bits); aquí sólo se guarda su SHA-256.
-- Canales de Realtime privados: RLS en realtime.messages que sólo admite
-- temas de salas existentes y no cerradas (temas aleatorios de 128 bits).
-- Rollback: Backend/Supabase/coop_m43_rollback.sql
-- =============================================================
create schema if not exists coop;
revoke all on schema coop from public;

create table if not exists coop.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  secret_hash text not null,
  topic text not null unique,
  host_player uuid,
  seed text not null check (length(seed) <= 40),
  state text not null default 'lobby' check (state in ('lobby', 'playing', 'paused', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists coop.players (
  room_id uuid not null references coop.rooms(id) on delete cascade,
  player_id uuid not null default gen_random_uuid(),
  key_hash text not null,
  name text not null check (length(name) between 1 and 16),
  character text not null check (character in ('rastreador', 'corredora', 'vigia', 'forjador')),
  seat int not null check (seat between 1 and 3),
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, player_id),
  unique (room_id, key_hash)
);
create unique index if not exists players_active_seat on coop.players (room_id, seat) where left_at is null;

-- XP sin duplicados: cada abate/evento compartido tiene un op_id único por sala
create table if not exists coop.xp_awards (
  room_id uuid not null references coop.rooms(id) on delete cascade,
  op_id text not null check (length(op_id) <= 64),
  amount int not null check (amount between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (room_id, op_id)
);

-- intercambio atómico con identificador de operación (idempotente)
create table if not exists coop.trades (
  op_id uuid primary key,
  room_id uuid not null references coop.rooms(id) on delete cascade,
  from_player uuid not null,
  to_player uuid not null,
  item text not null check (length(item) <= 32),
  qty int not null check (qty between 1 and 99),
  created_at timestamptz not null default now()
);

-- límite de llamadas por llave (anti-abuso)
create table if not exists coop.rate (
  key_hash text primary key,
  win timestamptz not null default now(),
  n int not null default 0
);

-- medición del uso de Realtime que informan los clientes
create table if not exists coop.usage (
  room_id uuid not null references coop.rooms(id) on delete cascade,
  player_id uuid not null,
  day date not null default current_date,
  msgs_out bigint not null default 0,
  msgs_in bigint not null default 0,
  bytes_out bigint not null default 0,
  peak_hz real not null default 0,
  primary key (room_id, player_id, day)
);

alter table coop.rooms enable row level security;
alter table coop.players enable row level security;
alter table coop.xp_awards enable row level security;
alter table coop.trades enable row level security;
alter table coop.rate enable row level security;
alter table coop.usage enable row level security;
-- (sin políticas: nadie lee ni escribe las tablas directamente)

-- ---------------------------------------------------------------- utilidades
create or replace function coop.h(k text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(convert_to(k, 'UTF8'), 'sha256'), 'hex')
$$;

create or replace function coop.check_key(k text) returns text
language plpgsql set search_path = '' as $$
declare kh text; r coop.rate;
begin
  if k is null or k !~ '^[0-9a-f]{64}$' then raise exception 'bad_key'; end if;
  kh := coop.h(k);
  insert into coop.rate as t (key_hash, win, n) values (kh, now(), 1)
  on conflict (key_hash) do update
    set n = case when t.win < now() - interval '1 minute' then 1 else t.n + 1 end,
        win = case when t.win < now() - interval '1 minute' then now() else t.win end
  returning * into r;
  if r.n > 40 then raise exception 'rate_limited'; end if;
  return kh;
end $$;

create or replace function coop.me(p_room uuid, k text) returns coop.players
language plpgsql set search_path = '' as $$
declare kh text := coop.check_key(k); pl coop.players;
begin
  select * into pl from coop.players where room_id = p_room and key_hash = kh and left_at is null;
  if not found then raise exception 'not_in_room'; end if;
  update coop.players set last_seen = now() where room_id = p_room and player_id = pl.player_id;
  return pl;
end $$;

create or replace function coop.roster(p_room uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', player_id, 'name', name, 'character', character, 'seat', seat,
    'online', last_seen > now() - interval '45 seconds') order by seat), '[]'::jsonb)
  from coop.players where room_id = p_room and left_at is null
$$;

-- Realtime: ¿es el tema de una sala viva?
create or replace function coop.topic_ok(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from coop.rooms where topic = t and state <> 'closed')
$$;
grant usage on schema coop to anon, authenticated;
revoke all on function coop.topic_ok(text) from public;
grant execute on function coop.topic_ok(text) to anon, authenticated;

drop policy if exists coop_rt_read on realtime.messages;
create policy coop_rt_read on realtime.messages for select to anon, authenticated
  using (realtime.topic() like 'mrcoop:%' and coop.topic_ok(realtime.topic()));
drop policy if exists coop_rt_write on realtime.messages;
create policy coop_rt_write on realtime.messages for insert to anon, authenticated
  with check (realtime.topic() like 'mrcoop:%' and coop.topic_ok(realtime.topic()));

-- ---------------------------------------------------------------- API pública
create or replace function public.coop_create_room(p_key text, p_name text, p_character text, p_seed text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare kh text := coop.check_key(p_key); rid uuid; c text; sec text; tp text; pid uuid; i int := 0;
begin
  -- salas abandonadas (sin nadie en 6 h) se cierran solas
  update coop.rooms r set state = 'closed', updated_at = now()
   where r.state <> 'closed' and r.updated_at < now() - interval '6 hours'
     and not exists (select 1 from coop.players p where p.room_id = r.id and p.last_seen > now() - interval '6 hours');
  sec := encode(extensions.gen_random_bytes(16), 'hex');
  tp := 'mrcoop:' || encode(extensions.gen_random_bytes(16), 'hex');
  loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, n) % 32), 1), '')
          from (select extensions.gen_random_bytes(6) b) x, generate_series(0, 5) n);
    exit when not exists (select 1 from coop.rooms where code = c);
    i := i + 1; if i > 8 then raise exception 'code_space'; end if;
  end loop;
  insert into coop.rooms (code, secret_hash, topic, seed) values (c, coop.h(sec), tp, left(coalesce(p_seed, ''), 40)) returning id into rid;
  insert into coop.players (room_id, key_hash, name, character, seat) values (rid, kh, left(p_name, 16), p_character, 1) returning player_id into pid;
  update coop.rooms set host_player = pid where id = rid;
  return jsonb_build_object('room_id', rid, 'code', c, 'secret', sec, 'topic', tp, 'player_id', pid, 'seat', 1,
    'host_player', pid, 'seed', p_seed, 'state', 'lobby', 'players', coop.roster(rid));
end $$;

create or replace function public.coop_join_room(p_code text, p_secret text, p_key text, p_name text, p_character text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare kh text := coop.check_key(p_key); r coop.rooms; pl coop.players; free int; n int;
begin
  -- bloqueo de la sala: dos uniones a la vez no pueden pasar del cupo
  select * into r from coop.rooms where code = upper(p_code) for update;
  if not found or r.secret_hash <> coop.h(coalesce(p_secret, '')) then raise exception 'room_not_found'; end if;
  if r.state = 'closed' then raise exception 'room_closed'; end if;
  -- quien lleva 2 min sin dar señales libera su plaza (salvo el anfitrión)
  update coop.players set left_at = now()
   where room_id = r.id and left_at is null and player_id <> r.host_player and last_seen < now() - interval '2 minutes';
  select * into pl from coop.players where room_id = r.id and key_hash = kh;
  if found then -- reconexión: misma plaza si sigue libre
    if pl.left_at is not null then
      select count(*) into n from coop.players where room_id = r.id and left_at is null;
      if n >= 3 then raise exception 'room_full'; end if;
      if exists (select 1 from coop.players where room_id = r.id and left_at is null and seat = pl.seat) then
        select min(s) into free from generate_series(1, 3) s
         where not exists (select 1 from coop.players where room_id = r.id and left_at is null and seat = s);
        update coop.players set seat = free where room_id = r.id and player_id = pl.player_id;
      end if;
    end if;
    update coop.players set left_at = null, last_seen = now(), name = left(p_name, 16), character = p_character
     where room_id = r.id and player_id = pl.player_id;
  else
    select count(*) into n from coop.players where room_id = r.id and left_at is null;
    if n >= 3 then raise exception 'room_full'; end if;
    select min(s) into free from generate_series(1, 3) s
     where not exists (select 1 from coop.players where room_id = r.id and left_at is null and seat = s);
    insert into coop.players (room_id, key_hash, name, character, seat) values (r.id, kh, left(p_name, 16), p_character, free)
    returning * into pl;
  end if;
  update coop.rooms set updated_at = now() where id = r.id;
  select * into pl from coop.players where room_id = r.id and key_hash = kh;
  return jsonb_build_object('room_id', r.id, 'code', r.code, 'topic', r.topic, 'player_id', pl.player_id, 'seat', pl.seat,
    'host_player', r.host_player, 'seed', r.seed, 'state', r.state, 'players', coop.roster(r.id));
end $$;

create or replace function public.coop_heartbeat(p_room uuid, p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pl coop.players := coop.me(p_room, p_key); r coop.rooms;
begin
  select * into r from coop.rooms where id = p_room;
  return jsonb_build_object('state', r.state, 'host_player', r.host_player, 'players', coop.roster(p_room),
    'host_online', exists (select 1 from coop.players where room_id = p_room and player_id = r.host_player and left_at is null and last_seen > now() - interval '45 seconds'));
end $$;

create or replace function public.coop_set_state(p_room uuid, p_key text, p_state text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pl coop.players := coop.me(p_room, p_key); r coop.rooms;
begin
  select * into r from coop.rooms where id = p_room for update;
  if r.host_player <> pl.player_id then raise exception 'host_only'; end if;
  if p_state not in ('lobby', 'playing', 'paused', 'closed') then raise exception 'bad_state'; end if;
  update coop.rooms set state = p_state, updated_at = now() where id = p_room;
  return jsonb_build_object('state', p_state);
end $$;

create or replace function public.coop_leave(p_room uuid, p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pl coop.players := coop.me(p_room, p_key); r coop.rooms;
begin
  select * into r from coop.rooms where id = p_room for update;
  update coop.players set left_at = now() where room_id = p_room and player_id = pl.player_id;
  -- sin migración de anfitrión: si se va el anfitrión, la partida queda en pausa
  if r.host_player = pl.player_id and r.state <> 'closed' then update coop.rooms set state = 'paused', updated_at = now() where id = p_room; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.coop_award_xp(p_room uuid, p_key text, p_op text, p_amount int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pl coop.players := coop.me(p_room, p_key); r coop.rooms; cnt int;
begin
  select * into r from coop.rooms where id = p_room;
  if r.host_player <> pl.player_id then raise exception 'host_only'; end if;
  insert into coop.xp_awards (room_id, op_id, amount) values (p_room, p_op, p_amount) on conflict do nothing;
  get diagnostics cnt = row_count;
  return jsonb_build_object('awarded', cnt > 0, 'op_id', p_op);
end $$;

create or replace function public.coop_trade(p_room uuid, p_key text, p_op uuid, p_to uuid, p_item text, p_qty int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pl coop.players := coop.me(p_room, p_key); cnt int;
begin
  if not exists (select 1 from coop.players where room_id = p_room and player_id = p_to and left_at is null) or p_to = pl.player_id then
    raise exception 'bad_target';
  end if;
  insert into coop.trades (op_id, room_id, from_player, to_player, item, qty) values (p_op, p_room, pl.player_id, p_to, p_item, p_qty)
  on conflict (op_id) do nothing;
  get diagnostics cnt = row_count;
  return jsonb_build_object('op_id', p_op, 'new', cnt > 0);
end $$;

create or replace function public.coop_report_usage(p_room uuid, p_key text, p_out bigint, p_in bigint, p_bytes bigint, p_hz real)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pl coop.players := coop.me(p_room, p_key);
begin
  insert into coop.usage as u (room_id, player_id, msgs_out, msgs_in, bytes_out, peak_hz)
  values (p_room, pl.player_id, greatest(0, p_out), greatest(0, p_in), greatest(0, p_bytes), greatest(0, p_hz))
  on conflict (room_id, player_id, day) do update
    set msgs_out = u.msgs_out + excluded.msgs_out, msgs_in = u.msgs_in + excluded.msgs_in,
        bytes_out = u.bytes_out + excluded.bytes_out, peak_hz = greatest(u.peak_hz, excluded.peak_hz);
  return jsonb_build_object('ok', true);
end $$;

do $$ declare f text; begin
  foreach f in array array['coop_create_room(text,text,text,text)', 'coop_join_room(text,text,text,text,text)',
    'coop_heartbeat(uuid,text)', 'coop_set_state(uuid,text,text)', 'coop_leave(uuid,text)', 'coop_award_xp(uuid,text,text,int)',
    'coop_trade(uuid,text,uuid,uuid,text,int)', 'coop_report_usage(uuid,text,bigint,bigint,bigint,real)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
