-- =====================================================================
-- Admin Grand Prize Management RPCs (Reset Prize Board)
-- Requires valid Admin session token (public.admin_verify_session).
-- Clears only prizeEliminated and prizeWinner without touching participants,
-- color assignments, gift draws, or host rev counter.
-- =====================================================================

create or replace function public.admin_reset_prize(
  p_room_id text,
  p_admin_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_next jsonb;
begin
  if not public.admin_verify_session(p_admin_token) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  v_state := public._ensure_and_lock_wheel_room(p_room_id);
  v_next := v_state || jsonb_build_object(
    'prizeEliminated', '[]'::jsonb,
    'prizeWinner', 'null'::jsonb
  );

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'state', v_next);
end;
$$;

grant execute on function public.admin_reset_prize(text, text) to anon, authenticated;
