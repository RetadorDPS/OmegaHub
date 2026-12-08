-- Deshace M4.3 (cooperativo): borra funciones, políticas de Realtime y el esquema coop.
drop policy if exists coop_rt_read on realtime.messages;
drop policy if exists coop_rt_write on realtime.messages;
drop function if exists public.coop_create_room(text,text,text,text);
drop function if exists public.coop_join_room(text,text,text,text,text);
drop function if exists public.coop_heartbeat(uuid,text);
drop function if exists public.coop_set_state(uuid,text,text);
drop function if exists public.coop_leave(uuid,text);
drop function if exists public.coop_award_xp(uuid,text,text,int);
drop function if exists public.coop_trade(uuid,text,uuid,uuid,text,int);
drop function if exists public.coop_report_usage(uuid,text,bigint,bigint,bigint,real);
drop schema if exists coop cascade;
