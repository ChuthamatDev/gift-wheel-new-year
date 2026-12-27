-- 1. สร้างตารางเก็บข้อมูลวงล้อกลางของทุกคน
create table if not exists public.wheel_state (
  id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. เพิ่มข้อมูลเริ่มต้น (ห้อง new_year_2026)
insert into public.wheel_state (id, state)
values (
  'new_year_2026',
  '{
    "participants": ["ตี๋", "ฟิว", "ต่อ", "ไนท์", "แป๊บ", "ฟ้า", "แพรว", "ป๋อ", "โบ้"],
    "assignments": {},
    "prizeEliminated": [],
    "prizeWinner": null,
    "hostRevCount": 0
  }'::jsonb
)
on conflict (id) do nothing;

-- 3. เปิด Row Level Security (RLS) และอนุญาตให้ผู้ร่วมสนุกอ่าน/อัปเดตได้
alter table public.wheel_state enable row level security;

drop policy if exists "Allow public read wheel_state" on public.wheel_state;
create policy "Allow public read wheel_state"
  on public.wheel_state for select
  using (true);

drop policy if exists "Allow public insert wheel_state" on public.wheel_state;
create policy "Allow public insert wheel_state"
  on public.wheel_state for insert
  with check (true);

drop policy if exists "Allow public update wheel_state" on public.wheel_state;
create policy "Allow public update wheel_state"
  on public.wheel_state for update
  using (true)
  with check (true);

-- 4. เปิด Realtime ให้ทุกเครื่องได้รับข้อมูลอัปเดตทันทีผ่าน WebSocket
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
