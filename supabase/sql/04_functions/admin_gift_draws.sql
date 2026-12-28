-- =====================================================================
-- Admin Gift Exchange RPCs (Commit Draw with Derangement Guard / Reset)
-- Requires valid Admin session token (public.admin_verify_session).
-- =====================================================================

-- Remove legacy overloads from earlier schema versions
drop function if exists public.admin_commit_gift_draw(text, text, text, text);
drop function if exists public.admin_reset_gift_draws(text);

create or replace function public.admin_commit_gift_draw(
  p_room_id text,
  p_receiver text,
  p_preferred_giver text,
  p_time text,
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
  v_assignments jsonb;
  v_gift_draws jsonb;
  v_used_givers text[];
  v_undrawn_others text[];
  v_valid_givers text[];
  v_last_other text;
  v_chosen_giver text;
  v_giver_color jsonb;
  v_draw jsonb;
  v_next jsonb;
begin
  if not public.admin_verify_session(p_admin_token) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  v_state := public._ensure_and_lock_wheel_room(p_room_id);
  v_participants := coalesce(v_state->'participants', '[]'::jsonb);
  v_assignments := coalesce(v_state->'assignments', '{}'::jsonb);
  v_gift_draws := coalesce(v_state->'giftDraws', '{}'::jsonb);

  if not exists (
    select 1
    from jsonb_array_elements_text(v_participants) as elem
    where elem = p_receiver
  ) then
    return jsonb_build_object('ok', false, 'reason', 'removed_participant', 'state', v_state);
  end if;

  if v_gift_draws ? p_receiver then
    return jsonb_build_object(
      'ok', false,
      'reason', 'already_drawn',
      'draw', v_gift_draws->p_receiver,
      'state', v_state
    );
  end if;

  select coalesce(array_agg(val->>'from'), '{}'::text[])
  into v_used_givers
  from jsonb_each(v_gift_draws) as g(k, val)
  where val->>'from' is not null;

  select coalesce(array_agg(p), '{}'::text[])
  into v_undrawn_others
  from jsonb_array_elements_text(v_participants) as p
  where p <> p_receiver
    and not (v_gift_draws ? p);

  select coalesce(array_agg(p), '{}'::text[])
  into v_valid_givers
  from jsonb_array_elements_text(v_participants) as p
  where p <> p_receiver
    and not (p = any(v_used_givers));

  if coalesce(array_length(v_valid_givers, 1), 0) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'no_gifts_left', 'state', v_state);
  end if;

  -- Deadlock guard: when only 1 other receiver remains and their gift is still
  -- in the pool, force the current receiver to draw it so the final person
  -- cannot be left with only their own gift.
  if coalesce(array_length(v_undrawn_others, 1), 0) = 1 then
    v_last_other := v_undrawn_others[1];
    if v_last_other = any(v_valid_givers) then
      v_valid_givers := array[v_last_other];
    end if;
  end if;

  if p_preferred_giver is not null and p_preferred_giver = any(v_valid_givers) then
    v_chosen_giver := p_preferred_giver;
  else
    select g into v_chosen_giver
    from unnest(v_valid_givers) as g
    order by random()
    limit 1;
  end if;

  v_giver_color := case
    when coalesce(v_assignments->v_chosen_giver->>'id', '') <> '' then
      (v_assignments->v_chosen_giver) - 'career'
    else
      null
  end;
  v_draw := jsonb_build_object(
    'from', v_chosen_giver,
    'color', coalesce(v_giver_color, 'null'::jsonb),
    'time', coalesce(p_time, '')
  );

  v_next := v_state || jsonb_build_object(
    'giftDraws',
    v_gift_draws || jsonb_build_object(p_receiver, v_draw)
  );

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object(
    'ok', true,
    'receiver', p_receiver,
    'draw', v_draw,
    'state', v_next
  );
end;
$$;

grant execute on function public.admin_commit_gift_draw(text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_reset_gift_draws(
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
  v_next := v_state || jsonb_build_object('giftDraws', '{}'::jsonb);

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'state', v_next);
end;
$$;

grant execute on function public.admin_reset_gift_draws(text, text) to anon, authenticated;
