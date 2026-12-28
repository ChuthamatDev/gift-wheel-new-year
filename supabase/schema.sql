-- =====================================================================
-- AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY
-- Source of truth: supabase/sql/** (modular PostgreSQL schema)
-- Rebuild command: npm run db:build
-- Verify drift:    npm run db:check
-- =====================================================================

-- >>> Source: supabase/sql/01_extensions.sql
-- =====================================================================
-- Extensions & Search Path
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;
set search_path = public, extensions;

-- >>> Source: supabase/sql/02_tables/wheel_state.sql
-- =====================================================================
-- Table: public.wheel_state
-- Stores shared New Year wheel room state (participants, color assignments,
-- gift exchange draws, grand prize eliminations, and host rev counter).
-- =====================================================================
create table if not exists public.wheel_state (
  id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- >>> Source: supabase/sql/02_tables/admin_auth.sql
-- =====================================================================
-- Tables: public.app_admin_credentials & public.app_admin_sessions
-- Single-role, single-person Admin auth (enforced by single_admin_guard UNIQUE)
-- with bcrypt password hashes and server-issued opaque session tokens.
-- =====================================================================
create table if not exists public.app_admin_credentials (
  username text primary key,
  password_hash text not null,
  role text not null default 'admin' check (role = 'admin'),
  single_admin_guard boolean not null default true unique check (single_admin_guard = true),
  updated_at timestamptz not null default now()
);

create table if not exists public.app_admin_sessions (
  token text primary key,
  username text not null references public.app_admin_credentials(username) on update cascade on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- >>> Source: supabase/sql/03_policies/rls_policies.sql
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

-- >>> Source: supabase/sql/03_policies/realtime.sql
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

-- >>> Source: supabase/sql/04_functions/helpers.sql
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

-- >>> Source: supabase/sql/04_functions/admin_auth.sql
-- =====================================================================
-- Admin Authentication RPCs (Login / Verify Session / Logout)
-- Uses pgcrypto bcrypt verification and 30-day opaque server-issued tokens.
-- =====================================================================

create or replace function public.admin_login(
  p_username text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_admin record;
  v_token text;
begin
  select username, password_hash, role
  into v_admin
  from public.app_admin_credentials
  where lower(username) = lower(btrim(coalesce(p_username, '')))
    and role = 'admin'
  limit 1;

  if v_admin is null or v_admin.password_hash <> crypt(coalesce(p_password, ''), v_admin.password_hash) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_credentials');
  end if;

  -- Clean up expired sessions before issuing a new token
  delete from public.app_admin_sessions where expires_at <= now();

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.app_admin_sessions (token, username, expires_at)
  values (v_token, v_admin.username, now() + interval '30 days');

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'username', v_admin.username,
    'role', v_admin.role
  );
end;
$$;

grant execute on function public.admin_login(text, text) to anon, authenticated;

create or replace function public.admin_verify_session(p_token text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(p_token, '') <> ''
    and exists (
      select 1
      from public.app_admin_sessions s
      join public.app_admin_credentials a on a.username = s.username
      where s.token = p_token
        and s.expires_at > now()
        and a.role = 'admin'
    );
$$;

grant execute on function public.admin_verify_session(text) to anon, authenticated;

create or replace function public.admin_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(p_token, '') <> '' then
    delete from public.app_admin_sessions where token = p_token;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.admin_logout(text) to anon, authenticated;

-- >>> Source: supabase/sql/04_functions/admin_participants.sql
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

-- >>> Source: supabase/sql/04_functions/admin_gift_draws.sql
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

-- >>> Source: supabase/sql/04_functions/admin_careers.sql
-- =====================================================================
-- Admin Career Costume Wheel Management RPCs (Reset Career Assignments)
-- Requires valid Admin session token (public.admin_verify_session).
-- Clears careerAssignments AND removes the nested 'career' key from every
-- entry in assignments (preserving color fields intact; dropping entries
-- that had no color assigned).
-- =====================================================================

create or replace function public.admin_reset_careers(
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
  v_assignments jsonb;
  v_clean_assignments jsonb;
  v_next jsonb;
begin
  if not public.admin_verify_session(p_admin_token) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  v_state := public._ensure_and_lock_wheel_room(p_room_id);
  v_assignments := coalesce(v_state->'assignments', '{}'::jsonb);

  -- Strip 'career' key from each user's assignment; keep only entries that still have a color id
  select coalesce(jsonb_object_agg(k, val - 'career'), '{}'::jsonb)
  into v_clean_assignments
  from jsonb_each(v_assignments) as a(k, val)
  where coalesce(val->>'id', '') <> '';

  v_next := v_state || jsonb_build_object(
    'assignments', v_clean_assignments,
    'careerAssignments', '{}'::jsonb
  );

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'state', v_next);
end;
$$;

grant execute on function public.admin_reset_careers(text, text) to anon, authenticated;

-- >>> Source: supabase/sql/04_functions/admin_prize.sql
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

-- >>> Source: supabase/sql/04_functions/public_wheel.sql
-- =====================================================================
-- Public Wheel RPCs
-- - commit_color_assignment: 1 permanent color spin per participant (12-color pool)
-- - commit_career_assignment: 1 permanent costume career spin per participant (20-career pool)
-- - eliminate_prize_participant: open Grand Prize Last-Person-Standing elimination
-- - increment_host_rev: atomic host motorcycle rev counter
-- - get_party_summary: aggregate count-only summary for the Host Welcome Gate
-- =====================================================================

create or replace function public.commit_color_assignment(
  p_room_id text,
  p_person text,
  p_preferred_color jsonb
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
  v_all_colors jsonb := '[
    {"id":"red","name":"สีแดง","hex":"#DC2626","text":"#FFFFFF"},
    {"id":"blue_primary","name":"สีน้ำเงิน","hex":"#1D4ED8","text":"#FFFFFF"},
    {"id":"yellow","name":"สีเหลือง","hex":"#EAB308","text":"#18181B"},
    {"id":"green","name":"สีเขียว","hex":"#16A34A","text":"#FFFFFF"},
    {"id":"orange","name":"สีส้ม","hex":"#EA580C","text":"#FFFFFF"},
    {"id":"purple","name":"สีม่วง","hex":"#9333EA","text":"#FFFFFF"},
    {"id":"pink","name":"สีชมพู","hex":"#DB2777","text":"#FFFFFF"},
    {"id":"sky","name":"สีฟ้า","hex":"#0284C7","text":"#FFFFFF"},
    {"id":"white","name":"สีขาว","hex":"#FFFFFF","text":"#18181B"},
    {"id":"black","name":"สีดำ","hex":"#18181B","text":"#FFFFFF"},
    {"id":"brown","name":"สีน้ำตาล","hex":"#92400E","text":"#FFFFFF"},
    {"id":"gray","name":"สีเทา","hex":"#64748B","text":"#FFFFFF"}
  ]'::jsonb;
  v_preferred_id text;
  v_final_color jsonb;
  v_existing_career jsonb;
  v_merged_entry jsonb;
  v_next jsonb;
begin
  v_state := public._ensure_and_lock_wheel_room(p_room_id);
  v_participants := coalesce(v_state->'participants', '[]'::jsonb);
  v_assignments := coalesce(v_state->'assignments', '{}'::jsonb);

  if not exists (
    select 1
    from jsonb_array_elements_text(v_participants) as elem
    where elem = p_person
  ) then
    return jsonb_build_object('ok', false, 'reason', 'removed_participant', 'state', v_state);
  end if;

  -- Check color id specifically so career-only entries never block color spin
  if coalesce(v_assignments->p_person->>'id', '') <> '' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'already_spun',
      'assignedColor', (v_assignments->p_person) - 'career',
      'state', v_state
    );
  end if;

  v_preferred_id := coalesce(p_preferred_color->>'id', '');
  if v_preferred_id = 'blue' then
    v_preferred_id := 'sky';
  end if;

  with color_usage as (
    select
      c as color_obj,
      c->>'id' as cid,
      (
        select count(*)
        from jsonb_each(v_assignments) as a(k, val)
        where coalesce(val->>'id', '') <> ''
          and (
            (val->>'id' = c->>'id')
            or (val->>'id' = 'blue' and c->>'id' = 'sky')
            or (val->>'name' = c->>'name')
          )
      ) as used_count
    from jsonb_array_elements(v_all_colors) as c
  ),
  min_usage as (
    select min(used_count) as m from color_usage
  ),
  available as (
    select color_obj, cid
    from color_usage, min_usage
    where used_count = m
  )
  select color_obj into v_final_color
  from available
  order by (cid = v_preferred_id) desc, random()
  limit 1;

  -- Preserve existing career if person spun career before spinning color
  v_existing_career := coalesce(
    v_assignments->p_person->'career',
    v_state->'careerAssignments'->p_person
  );
  if v_existing_career is not null and jsonb_typeof(v_existing_career) = 'object' then
    v_merged_entry := v_final_color || jsonb_build_object('career', v_existing_career);
  else
    v_merged_entry := v_final_color;
  end if;

  v_next := v_state || jsonb_build_object(
    'assignments',
    v_assignments || jsonb_build_object(p_person, v_merged_entry)
  );

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'assignedColor', v_final_color, 'state', v_next);
end;
$$;

grant execute on function public.commit_color_assignment(text, text, jsonb) to anon, authenticated;

create or replace function public.commit_career_assignment(
  p_room_id text,
  p_person text,
  p_preferred_career jsonb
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
  v_career_assignments jsonb;
  v_existing_career jsonb;
  v_all_careers jsonb := '[
    {"id":"roti_bang","wheelLabel":"อาบังโรตี","title":"อาบังขายโรตี-ถั่วตัด","weight":5},
    {"id":"bollywood_maharaja","wheelLabel":"อินเดียสายแดนซ์","title":"มหาราชาอินเดียสายแดนซ์","weight":5},
    {"id":"song_a_kratom","wheelLabel":"ทรงเอน้ำท่อม","title":"ทรงเอพ่อค้าน้ำท่อมในตำนาน","weight":1},
    {"id":"dubai_sheikh","wheelLabel":"เศรษฐีดูไบ","title":"ชีคเศรษฐีดูไบ บ่อน้ำมัน","weight":1},
    {"id":"arab_tycoon","wheelLabel":"อาหรับสายเปย์","title":"ท่านชีคอาหรับสายเปย์","weight":1},
    {"id":"soldier","wheelLabel":"ทหาร","title":"พลทหารสุดตึง แห่งบ้านแปดอุ้ม","weight":1},
    {"id":"somtam_queen","wheelLabel":"แม่ค้ารถเข็น","title":"แม่ค้ารถเข็นผลไม้-ส้มตำปากแจ๋ว","weight":1},
    {"id":"rich_young_boss","wheelLabel":"เสี่ยสายเปย์","title":"เสี่ยสายเปย์ขับรถหรู","weight":1},
    {"id":"night_guard","wheelLabel":"รปภ. กะดึก","title":"ยามกะดึกผู้พิทักษ์หมู่บ้าน","weight":1},
    {"id":"spirit_medium","wheelLabel":"ร่างทรง 4.0","title":"ร่างทรงกุมารทอง 4.0","weight":1},
    {"id":"amulet_guru","wheelLabel":"เซียนพระ","title":"เซียนพระตลาดนัดส่องยันเช้า","weight":1},
    {"id":"nai_hoi","wheelLabel":"นายฮ้อย","title":"นายฮ้อยทมิฬบ้านแปดอุ้ม","weight":1},
    {"id":"morlam_star","wheelLabel":"หมอลำซิ่ง","title":"นักร้องหมอลำซิ่งหน้าฮ้าน","weight":1},
    {"id":"leaky_chef","wheelLabel":"เชฟกระทะรั่ว","title":"เชฟมิชลินกระทะรั่ว","weight":1},
    {"id":"monk","wheelLabel":"หลวงพี่","title":"หลวงพี่สายบุญ","weight":1},
    {"id":"truant_student","wheelLabel":"เด็กนักเรียน","title":"นักเรียนมัธยมสายโดดเรียน","weight":1},
    {"id":"prime_minister","wheelLabel":"ท่านนายก","title":"ท่านนายกรัฐมนตรีสุดตึง","weight":1},
    {"id":"m_or_new","wheelLabel":"เอ็มออนิว","title":"เอ็มออนิว ตัวตึงกระบะซิ่ง","weight":5},
    {"id":"liverpool_fan","wheelLabel":"เด็กหงส์","title":"แฟนหงส์แดง ลิเวอร์พูล (YNWA)","weight":1},
    {"id":"manutd_fan","wheelLabel":"เด็กผี","title":"แฟนผีแดง แมนเชสเตอร์ ยูไนเต็ด","weight":5},
    {"id":"rapper","wheelLabel":"แร็พเปอร์","title":"แร็พเปอร์เมืองอุดร","weight":1}
  ]'::jsonb;
  v_preferred_id text;
  v_final_career jsonb;
  v_user_assignment jsonb;
  v_next jsonb;
begin
  v_state := public._ensure_and_lock_wheel_room(p_room_id);
  v_participants := coalesce(v_state->'participants', '[]'::jsonb);
  v_assignments := coalesce(v_state->'assignments', '{}'::jsonb);
  v_career_assignments := coalesce(v_state->'careerAssignments', '{}'::jsonb);

  if not exists (
    select 1
    from jsonb_array_elements_text(v_participants) as elem
    where elem = p_person
  ) then
    return jsonb_build_object('ok', false, 'reason', 'removed_participant', 'state', v_state);
  end if;

  v_existing_career := coalesce(
    v_assignments->p_person->'career',
    v_career_assignments->p_person
  );
  if v_existing_career is not null and jsonb_typeof(v_existing_career) = 'object' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'already_spun',
      'assignedCareer', v_existing_career,
      'state', v_state
    );
  end if;

  v_preferred_id := coalesce(p_preferred_career->>'id', '');

  with used_careers as (
    select k as person, coalesce(v_assignments->k->'career', v_career_assignments->k) as career_val
    from (
      select key as k from jsonb_object_keys(v_assignments) as key
      union
      select key as k from jsonb_object_keys(v_career_assignments) as key
    ) as keys
    where coalesce(v_assignments->k->'career', v_career_assignments->k) is not null
      and jsonb_typeof(coalesce(v_assignments->k->'career', v_career_assignments->k)) = 'object'
  ),
  career_usage as (
    select
      c as career_obj,
      c->>'id' as cid,
      (
        select count(*)
        from used_careers u
        where (u.career_val->>'id' = c->>'id')
           or (u.career_val->>'wheelLabel' = c->>'wheelLabel')
      ) as used_count
    from jsonb_array_elements(v_all_careers) as c
  ),
  min_usage as (
    select min(used_count) as m from career_usage
  ),
  available as (
    select career_obj, cid
    from career_usage, min_usage
    where used_count = m
  )
  select (career_obj - 'weight') into v_final_career
  from available
  order by
    (cid = v_preferred_id) desc,
    (-ln(greatest(random(), 1e-9)) / greatest(coalesce((career_obj->>'weight')::double precision, 1), 1)) asc
  limit 1;

  -- Store nested under assignments[person].career AND keep careerAssignments mirrored in sync
  v_user_assignment := coalesce(v_assignments->p_person, '{}'::jsonb)
    || jsonb_build_object('career', v_final_career);

  v_next := v_state || jsonb_build_object(
    'assignments',
    v_assignments || jsonb_build_object(p_person, v_user_assignment),
    'careerAssignments',
    v_career_assignments || jsonb_build_object(p_person, v_final_career)
  );

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'assignedCareer', v_final_career, 'state', v_next);
end;
$$;

grant execute on function public.commit_career_assignment(text, text, jsonb) to anon, authenticated;

-- Remove legacy 4-argument overload (before server-side time-lock & Admin test guard)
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

  -- Enforce server-side unlock time (configurable via state->>'prizeUnlockAt')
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

create or replace function public.increment_host_rev(p_room_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_next_count int;
  v_next jsonb;
begin
  v_state := public._ensure_and_lock_wheel_room(p_room_id);
  v_next_count := coalesce((v_state->>'hostRevCount')::int, 0) + 1;
  v_next := jsonb_set(v_state, '{hostRevCount}', to_jsonb(v_next_count), true);

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'hostRevCount', v_next_count, 'state', v_next);
end;
$$;

grant execute on function public.increment_host_rev(text) to anon, authenticated;

create or replace function public.get_party_summary(p_room_id text default 'new_year_2026')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_total int;
  v_assigned int;
  v_rev int;
begin
  select state into v_state
  from public.wheel_state
  where id = p_room_id;

  if v_state is null then
    return jsonb_build_object(
      'ok', true,
      'totalParticipants', 9,
      'assignedCount', 0,
      'remainingToSpin', 9,
      'hostRevCount', 0
    );
  end if;

  v_total := coalesce(jsonb_array_length(v_state->'participants'), 0);
  select count(*) into v_assigned
  from jsonb_each(coalesce(v_state->'assignments', '{}'::jsonb)) as a(k, val)
  where coalesce(val->>'id', '') <> '';
  v_rev := coalesce((v_state->>'hostRevCount')::int, 0);

  return jsonb_build_object(
    'ok', true,
    'totalParticipants', v_total,
    'assignedCount', v_assigned,
    'remainingToSpin', greatest(0, v_total - v_assigned),
    'hostRevCount', v_rev
  );
end;
$$;

grant execute on function public.get_party_summary(text) to anon, authenticated;

-- >>> Source: supabase/sql/05_seeds/initial_data.sql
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
