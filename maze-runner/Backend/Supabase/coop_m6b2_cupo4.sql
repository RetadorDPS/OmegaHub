-- =============================================================
-- Maze Runner · M6B-2 §37 · cupo de 4 jugadores en el cooperativo privado
-- PREPARADA, NO APLICADA. Aplicarla junto con el cliente que lo anuncie
-- (src/coop.js: mensaje room_full; src/coopui.js: «Máximo 3 jugadores»)
-- y con tools/test-coop.mjs adaptado (el 5.º rechazado).
-- Vuelta atrás: coop_m6b2_cupo4_rollback.sql
-- =============================================================

alter table coop.players drop constraint if exists players_seat_check;
alter table coop.players add constraint players_seat_check check (seat between 1 and 4);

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
      if n >= 4 then raise exception 'room_full'; end if;
      if exists (select 1 from coop.players where room_id = r.id and left_at is null and seat = pl.seat) then
        select min(s) into free from generate_series(1, 4) s
         where not exists (select 1 from coop.players where room_id = r.id and left_at is null and seat = s);
        update coop.players set seat = free where room_id = r.id and player_id = pl.player_id;
      end if;
    end if;
    update coop.players set left_at = null, last_seen = now(), name = left(p_name, 16), character = p_character
     where room_id = r.id and player_id = pl.player_id;
  else
    select count(*) into n from coop.players where room_id = r.id and left_at is null;
    if n >= 4 then raise exception 'room_full'; end if;
    select min(s) into free from generate_series(1, 4) s
     where not exists (select 1 from coop.players where room_id = r.id and left_at is null and seat = s);
    insert into coop.players (room_id, key_hash, name, character, seat) values (r.id, kh, left(p_name, 16), p_character, free)
    returning * into pl;
  end if;
  update coop.rooms set updated_at = now() where id = r.id;
  select * into pl from coop.players where room_id = r.id and key_hash = kh;
  return jsonb_build_object('room_id', r.id, 'code', r.code, 'topic', r.topic, 'player_id', pl.player_id, 'seat', pl.seat,
    'host_player', r.host_player, 'seed', r.seed, 'state', r.state, 'players', coop.roster(r.id));
end $$;
