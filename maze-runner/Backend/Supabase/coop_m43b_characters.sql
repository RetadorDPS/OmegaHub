-- M4.3b (aplicada como migración `maze_runner_coop_m43b_characters`):
-- personajes propios del juego para el cooperativo. Si ya aplicaste
-- coop_m43.sql desde este repositorio, ya trae esta restricción y este
-- archivo no cambia nada.
alter table coop.players drop constraint if exists players_character_check;
update coop.players set character = 'rastreador' where character not in ('rastreador', 'corredora', 'vigia', 'forjador');
alter table coop.players add constraint players_character_check check (character in ('rastreador', 'corredora', 'vigia', 'forjador'));
