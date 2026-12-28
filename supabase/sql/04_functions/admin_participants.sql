-- =====================================================================
-- Admin Participant Management RPCs (Add / Remove)
-- Requires valid Admin session token (public.admin_verify_session).
-- Locks add/remove once Gift Exchange or Grand Prize has started so
-- mid-game mutations can never cause gift deadlocks or stuck prize state.
-- (Allowed while only Color Wheel assignments exist.)
-- =====================================================================

-- Remove legacy 2-argument overloads from earlier schema versions
drop function if exists public.admin_add_participant(text, text);
drop function if exists public.admin_remove_participant(text, text);

create or replace function public.admin_add_participant(
  p_room_id text,
  p_name text,
  p_admin_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_state jsonb;
  v_participants jsonb;
  v_next jsonb;
begin
  if not public.admin_verify_session(p_admin_token) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  v_name := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  if char_length(v_name) = 0 or char_length(v_name) > 24 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;

  v_state := public._ensure_and_lock_wheel_room(p_room_id);

  -- Lock mutations once Gift Exchange or Grand Prize has started
  if exists (select 1 from jsonb_each(coalesce(v_state->'giftDraws', '{}'::jsonb)))
    or jsonb_array_length(coalesce(v_state->'prizeEliminated', '[]'::jsonb)) > 0
    or (v_state->'prizeWinner' is not null and jsonb_typeof(v_state->'prizeWinner') = 'object')
  then
    return jsonb_build_object('ok', false, 'reason', 'game_in_progress', 'state', v_state);
  end if;

  v_participants := coalesce(v_state->'participants', '[]'::jsonb);

  if exists (
    select 1
    from jsonb_array_elements_text(v_participants) as elem
    where lower(regexp_replace(btrim(elem), '\s+', ' ', 'g')) = lower(v_name)
  ) then
    return jsonb_build_object('ok', false, 'reason', 'duplicate', 'state', v_state);
  end if;

  v_next := jsonb_set(
    v_state,
    '{participants}',
    v_participants || jsonb_build_array(v_name),
    true
  );

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'name', v_name, 'state', v_next);
end;
$$;

grant execute on function public.admin_add_participant(text, text, text) to anon, authenticated;

create or replace function public.admin_remove_participant(
  p_room_id text,
  p_name text,
  p_admin_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_participants jsonb;
  v_new_participants jsonb;
  v_assignments jsonb;
  v_career_assignments jsonb;
  v_gift_draws jsonb;
  v_new_gift_draws jsonb;
  v_eliminated jsonb;
  v_new_eliminated jsonb;
  v_winner jsonb;
  v_remaining_survivors text[];
  v_next jsonb;
begin
  if not public.admin_verify_session(p_admin_token) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  v_state := public._ensure_and_lock_wheel_room(p_room_id);

  -- Lock mutations once Gift Exchange or Grand Prize has started
  if exists (select 1 from jsonb_each(coalesce(v_state->'giftDraws', '{}'::jsonb)))
    or jsonb_array_length(coalesce(v_state->'prizeEliminated', '[]'::jsonb)) > 0
    or (v_state->'prizeWinner' is not null and jsonb_typeof(v_state->'prizeWinner') = 'object')
  then
    return jsonb_build_object('ok', false, 'reason', 'game_in_progress', 'state', v_state);
  end if;

  v_participants := coalesce(v_state->'participants', '[]'::jsonb);

  if jsonb_array_length(v_participants) <= 2 then
    return jsonb_build_object('ok', false, 'reason', 'min_participants', 'state', v_state);
  end if;

  if not exists (
    select 1
    from jsonb_array_elements_text(v_participants) as elem
    where elem = p_name
  ) then
    return jsonb_build_object('ok', false, 'reason', 'not_found', 'state', v_state);
  end if;

  select coalesce(jsonb_agg(elem), '[]'::jsonb)
  into v_new_participants
  from jsonb_array_elements_text(v_participants) as elem
  where elem <> p_name;

  v_assignments := coalesce(v_state->'assignments', '{}'::jsonb) - p_name;
  v_career_assignments := coalesce(v_state->'careerAssignments', '{}'::jsonb) - p_name;

  v_gift_draws := coalesce(v_state->'giftDraws', '{}'::jsonb);
  select coalesce(jsonb_object_agg(k, val), '{}'::jsonb)
  into v_new_gift_draws
  from jsonb_each(v_gift_draws) as g(k, val)
  where k <> p_name
    and coalesce(val->>'from', '') <> p_name;

  v_eliminated := coalesce(v_state->'prizeEliminated', '[]'::jsonb);
  select coalesce(jsonb_agg(elem), '[]'::jsonb)
  into v_new_eliminated
  from jsonb_array_elements(v_eliminated) as elem
  where elem->>'name' <> p_name;

  v_winner := v_state->'prizeWinner';
  if v_winner is not null and jsonb_typeof(v_winner) = 'object' and v_winner->>'name' = p_name then
    v_winner := 'null'::jsonb;
  end if;

  -- Defensive guard: never leave Grand Prize stuck with 1 survivor and no winner
  if (v_winner is null or jsonb_typeof(v_winner) <> 'object')
    and jsonb_array_length(v_new_eliminated) > 0
  then
    select array_agg(p)
    into v_remaining_survivors
    from jsonb_array_elements_text(v_new_participants) as p
    where not exists (
      select 1
      from jsonb_array_elements(v_new_eliminated) as e
      where e->>'name' = p
    );

    if coalesce(array_length(v_remaining_survivors, 1), 0) = 1 then
      v_winner := jsonb_build_object(
        'name', v_remaining_survivors[1],
        'time', to_char(now() at time zone 'Asia/Bangkok', 'HH24:MI')
      );
    end if;
  end if;

  v_next := v_state
    || jsonb_build_object(
      'participants', v_new_participants,
      'assignments', v_assignments,
      'careerAssignments', v_career_assignments,
      'giftDraws', v_new_gift_draws,
      'prizeEliminated', v_new_eliminated,
      'prizeWinner', coalesce(v_winner, 'null'::jsonb)
    );

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'state', v_next);
end;
$$;

grant execute on function public.admin_remove_participant(text, text, text) to anon, authenticated;
