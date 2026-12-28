-- =====================================================================
-- Internal Helper Functions (not callable directly by anon/authenticated)
-- =====================================================================

-- Locks the room row (FOR UPDATE) and initializes default state if missing.
create or replace function public._ensure_and_lock_wheel_room(p_room_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_default jsonb := '{
    "participants": ["ตี๋", "ฟิว", "ต่อ", "ไนท์", "แป๊บ", "ฟ้า", "แพรว", "ป๋อ", "โบ้"],
    "assignments": {},
    "careerAssignments": {},
    "giftDraws": {},
    "prizeEliminated": [],
    "prizeWinner": null,
    "hostRevCount": 0
  }'::jsonb;
begin
  insert into public.wheel_state (id, state)
  values (p_room_id, v_default)
  on conflict (id) do nothing;

  select state into v_state
  from public.wheel_state
  where id = p_room_id
  for update;

  return coalesce(v_state, v_default);
end;
$$;

revoke all on function public._ensure_and_lock_wheel_room(text) from public, anon, authenticated;
