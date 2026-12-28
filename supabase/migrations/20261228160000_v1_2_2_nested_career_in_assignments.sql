-- =====================================================================
-- Migration v1.2.2: Store nested 'career' key inside assignments[person]
-- + Safe backfill of existing careerAssignments into assignments[person].career
-- Keeps careerAssignments mirrored in sync for zero-downtime compatibility.
-- =====================================================================

-- 1. Update commit_color_assignment (ignore career-only entries & preserve nested career)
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

-- 2. Update commit_career_assignment (write nested assignments[person].career + careerAssignments)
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
    {"id":"roti_bang","wheelLabel":"อาบังโรตี","title":"อาบังขายโรตี-ถั่วตัด"},
    {"id":"bollywood_maharaja","wheelLabel":"อินเดียสายแดนซ์","title":"มหาราชาอินเดียสายแดนซ์"},
    {"id":"song_a_kratom","wheelLabel":"ทรงเอน้ำท่อม","title":"ทรงเอพ่อค้าน้ำท่อมในตำนาน"},
    {"id":"dubai_sheikh","wheelLabel":"เศรษฐีดูไบ","title":"ชีคเศรษฐีดูไบ บ่อน้ำมัน"},
    {"id":"arab_tycoon","wheelLabel":"อาหรับสายเปย์","title":"ท่านชีคอาหรับสายเปย์"},
    {"id":"village_exorcist","wheelLabel":"หมอดูสายมู","title":"อาจารย์คง หมอดูไพ่ทาโรต์สายมู"},
    {"id":"somtam_queen","wheelLabel":"แม่ค้ารถเข็น","title":"แม่ค้ารถเข็นผลไม้-ส้มตำปากแจ๋ว"},
    {"id":"rich_young_boss","wheelLabel":"เสี่ยสายเปย์","title":"เสี่ยสายเปย์ขับรถหรู"},
    {"id":"night_guard","wheelLabel":"รปภ. กะดึก","title":"ยามกะดึกผู้พิทักษ์หมู่บ้าน"},
    {"id":"spirit_medium","wheelLabel":"ร่างทรง 4.0","title":"ร่างทรงกุมารทอง 4.0"},
    {"id":"amulet_guru","wheelLabel":"เซียนพระ","title":"เซียนพระตลาดนัดส่องยันเช้า"},
    {"id":"nai_hoi","wheelLabel":"นายฮ้อย","title":"นายฮ้อยทมิฬบ้านแปดอุ้ม"},
    {"id":"morlam_star","wheelLabel":"หมอลำซิ่ง","title":"นักร้องหมอลำซิ่งหน้าฮ้าน"},
    {"id":"leaky_chef","wheelLabel":"เชฟกระทะรั่ว","title":"เชฟมิชลินกระทะรั่ว"},
    {"id":"mekong_pirate","wheelLabel":"โจรสลัด","title":"กัปตันโจรสลัดลุ่มน้ำโขง"},
    {"id":"truant_student","wheelLabel":"เด็กนักเรียน","title":"นักเรียนมัธยมสายโดดเรียน"},
    {"id":"shady_doctor","wheelLabel":"หมอเถื่อน","title":"คุณหมอคลินิกเถื่อนข้างวัด"},
    {"id":"m_or_new","wheelLabel":"เอ็มออนิว","title":"เอ็มออนิว ตัวตึงกระบะซิ่ง"},
    {"id":"liverpool_fan","wheelLabel":"เด็กหงส์","title":"แฟนหงส์แดง ลิเวอร์พูล (YNWA)"},
    {"id":"manutd_fan","wheelLabel":"เด็กผี","title":"แฟนผีแดง แมนเชสเตอร์ ยูไนเต็ด"}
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
  select career_obj into v_final_career
  from available
  order by (cid = v_preferred_id) desc, random()
  limit 1;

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

-- 3. Update admin_reset_careers (clear careerAssignments AND strip nested 'career' from assignments)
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

-- 4. Update admin_commit_gift_draw (strip 'career' key from giver color snapshot)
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

-- 5. Update get_party_summary (count only entries with color id)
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

-- 6. Safe Idempotent Backfill: copy every existing careerAssignments[person]
--    into state->'assignments'->[person]->'career' without losing any color field
do $$
declare
  v_row record;
  v_assignments jsonb;
  v_careers jsonb;
  v_key text;
  v_val jsonb;
begin
  for v_row in
    select id, state
    from public.wheel_state
    where jsonb_typeof(state->'careerAssignments') = 'object'
    for update
  loop
    v_assignments := coalesce(v_row.state->'assignments', '{}'::jsonb);
    v_careers := coalesce(v_row.state->'careerAssignments', '{}'::jsonb);

    for v_key, v_val in
      select key, value from jsonb_each(v_careers)
    loop
      if jsonb_typeof(v_val) = 'object' then
        v_assignments := v_assignments || jsonb_build_object(
          v_key,
          coalesce(v_assignments->v_key, '{}'::jsonb) || jsonb_build_object('career', v_val)
        );
      end if;
    end loop;

    update public.wheel_state
    set state = v_row.state || jsonb_build_object('assignments', v_assignments),
        updated_at = now()
    where id = v_row.id;
  end loop;
end $$;

notify pgrst, 'reload schema';
