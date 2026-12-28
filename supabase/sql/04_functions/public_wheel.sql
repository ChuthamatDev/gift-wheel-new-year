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
