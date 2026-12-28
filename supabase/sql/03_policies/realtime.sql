-- =====================================================================
-- Supabase Realtime Publication
-- Broadcasts wheel_state row updates over WebSocket to all connected clients.
-- =====================================================================
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'wheel_state'
  ) then
    alter publication supabase_realtime add table public.wheel_state;
  end if;
end $$;
