-- =====================================================================
-- Migration v1.0.3: QA Hardening (Server Time-Lock, Admin Prize Reset,
-- Mid-Game Participant Mutation Guard & Safe Round Numbering)
-- Safe delta migration for existing production databases — does NOT modify
-- tables, wheel_state data, or admin credentials.
-- =====================================================================

-- 1. Admin Participant Management (lock during Gift Exchange / Grand Prize)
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

-- 2. Admin Reset Grand Prize RPC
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

-- 3. Grand Prize Elimination with Server-Side Time-Lock & Admin Test Guard
drop function if exists public.eliminate_prize_participant(text, text, jsonb, text);

create or replace function public.eliminate_prize_participant(
  p_room_id text,
  p_eliminated_name text,
  p_roast jsonb,
  p_time text,
  p_admin_token text default null,
  p_test_unlock boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_unlock_at timestamptz;
  v_is_admin_test boolean;
  v_participants jsonb;
  v_eliminated jsonb;
  v_winner jsonb;
  v_survivors_before text[];
  v_survivors_after text[];
  v_round int;
  v_entry jsonb;
  v_final_winner jsonb := 'null'::jsonb;
  v_next jsonb;
begin
  v_state := public._ensure_and_lock_wheel_room(p_room_id);

  v_unlock_at := coalesce(
    nullif(v_state->>'prizeUnlockAt', '')::timestamptz,
    timestamptz '2026-12-31 22:00:00+07'
  );
  v_is_admin_test := coalesce(p_test_unlock, false)
    and public.admin_verify_session(p_admin_token);

  if now() < v_unlock_at and not v_is_admin_test then
    return jsonb_build_object(
      'ok', false,
      'reason', 'prize_locked',
      'unlockAt', v_unlock_at,
      'serverNow', now(),
      'state', v_state
    );
  end if;

  v_participants := coalesce(v_state->'participants', '[]'::jsonb);
  v_eliminated := coalesce(v_state->'prizeEliminated', '[]'::jsonb);
  v_winner := v_state->'prizeWinner';

  if v_winner is not null and jsonb_typeof(v_winner) = 'object' then
    return jsonb_build_object('ok', false, 'reason', 'already_finished', 'state', v_state);
  end if;

  select array_agg(p)
  into v_survivors_before
  from jsonb_array_elements_text(v_participants) as p
  where not exists (
    select 1
    from jsonb_array_elements(v_eliminated) as e
    where e->>'name' = p
  );

  if coalesce(array_length(v_survivors_before, 1), 0) <= 1 then
    return jsonb_build_object('ok', false, 'reason', 'already_finished', 'state', v_state);
  end if;

  if not (p_eliminated_name = any(v_survivors_before)) then
    return jsonb_build_object('ok', false, 'reason', 'already_eliminated', 'state', v_state);
  end if;

  select array_agg(s)
  into v_survivors_after
  from unnest(v_survivors_before) as s
  where s <> p_eliminated_name;

  select coalesce(max((elem->>'round')::int), 0) + 1
  into v_round
  from jsonb_array_elements(v_eliminated) as elem
  where (elem->>'round') ~ '^\d+$';

  v_entry := jsonb_build_object(
    'round', v_round,
    'name', p_eliminated_name,
    'time', coalesce(p_time, ''),
    'roastBadge', coalesce(p_roast->>'badge', 'ตกรอบ'),
    'roastTitle', coalesce(p_roast->>'title', 'ตกรอบแล้วจ้า'),
    'roastBody', coalesce(p_roast->>'body', '')
  );

  if coalesce(array_length(v_survivors_after, 1), 0) = 1 then
    v_final_winner := jsonb_build_object(
      'name', v_survivors_after[1],
      'time', coalesce(p_time, '')
    );
  end if;

  v_next := v_state
    || jsonb_build_object(
      'prizeEliminated', jsonb_build_array(v_entry) || v_eliminated,
      'prizeWinner', v_final_winner
    );

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object(
    'ok', true,
    'entry', v_entry,
    'finalWinner', case when v_final_winner = 'null'::jsonb then null else v_final_winner end,
    'survivorsLeft', coalesce(array_length(v_survivors_after, 1), 0),
    'state', v_next
  );
end;
$$;

grant execute on function public.eliminate_prize_participant(text, text, jsonb, text, text, boolean) to anon, authenticated;

-- 4. Force Supabase PostgREST to reload schema cache immediately
notify pgrst, 'reload schema';
