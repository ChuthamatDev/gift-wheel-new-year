-- =====================================================================
-- Row Level Security (RLS) Policies
-- - Admin credential & session tables: zero direct client access.
-- - wheel_state: public SELECT only; all writes go through SECURITY DEFINER RPCs.
-- =====================================================================
alter table public.app_admin_credentials enable row level security;
alter table public.app_admin_sessions enable row level security;
alter table public.wheel_state enable row level security;

drop policy if exists "Allow public read wheel_state" on public.wheel_state;
create policy "Allow public read wheel_state"
  on public.wheel_state for select
  using (true);

drop policy if exists "Allow public insert wheel_state" on public.wheel_state;
drop policy if exists "Allow public update wheel_state" on public.wheel_state;
