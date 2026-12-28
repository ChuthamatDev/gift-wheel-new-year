-- =====================================================================
-- Initial Seed Data & PostgREST Schema Cache Reload
-- Safe to run repeatedly (idempotent ON CONFLICT clauses).
-- =====================================================================
set search_path = public, extensions;

-- 1. Default New Year 2026 room state
insert into public.wheel_state (id, state)
values (
  'new_year_2026',
  '{
    "participants": ["ตี๋", "ฟิว", "ต่อ", "ไนท์", "แป๊บ", "ฟ้า", "แพรว", "ป๋อ", "โบ้"],
    "assignments": {},
    "careerAssignments": {},
    "giftDraws": {},
    "prizeEliminated": [],
    "prizeWinner": null,
    "hostRevCount": 0
  }'::jsonb
)
on conflict (id) do nothing;

-- 2. Fixed single-role, single-person Admin account (bcrypt hashed)
insert into public.app_admin_credentials (username, password_hash, role)
values ('admin', crypt('P@ssw0rd', gen_salt('bf')), 'admin')
on conflict (single_admin_guard) do update
  set username = excluded.username,
      password_hash = excluded.password_hash,
      updated_at = now();

-- 3. Force Supabase PostgREST to reload schema cache immediately
notify pgrst, 'reload schema';
