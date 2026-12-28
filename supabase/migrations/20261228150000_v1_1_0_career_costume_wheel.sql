-- =====================================================================
-- Migration v1.1.0: Costume Career Wheel (20 Hilarious Careers)
-- Safe delta migration for existing production databases — does NOT modify
-- tables, wheel_state data, or admin credentials.
-- =====================================================================

-- 1. Update default room state helper to include careerAssignments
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

-- 2. Update admin_remove_participant to also remove careerAssignments[p_name]
--    (Adding/removing participants remains ALLOWED while only color/career spins exist.)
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

-- 3. Admin-only Reset Careers RPC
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
  v_next jsonb;
begin
  if not public.admin_verify_session(p_admin_token) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  v_state := public._ensure_and_lock_wheel_room(p_room_id);
  v_next := v_state || jsonb_build_object('careerAssignments', '{}'::jsonb);

  update public.wheel_state
  set state = v_next, updated_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'state', v_next);
end;
$$;

grant execute on function public.admin_reset_careers(text, text) to anon, authenticated;

-- 4. Public Career Assignment RPC (1 permanent spin per person, 20-career unique pool)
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
  v_career_assignments jsonb;
  v_all_careers jsonb := '[
    {"id":"roti_bang","wheelLabel":"อาบังโรตี","title":"อาบังขายโรตี-ถั่วตัด"},
    {"id":"bollywood_maharaja","wheelLabel":"อินเดียสายแดนซ์","title":"มหาราชาอินเดียสายแดนซ์"},
    {"id":"song_a_kratom","wheelLabel":"ทรงเอน้ำท่อม","title":"ทรงเอพ่อค้าน้ำท่อมในตำนาน"},
    {"id":"dubai_sheikh","wheelLabel":"เศรษฐีดูไบ","title":"ชีคเศรษฐีดูไบ บ่อน้ำมัน"},
    {"id":"arab_tycoon","wheelLabel":"อาหรับสายเปย์","title":"ท่านชีคอาหรับสายเปย์"},
    {"id":"village_exorcist","wheelLabel":"หมอผีสายมู","title":"อาจารย์คง หมอผีบ้านแปดอุ้ม"},
    {"id":"somtam_queen","wheelLabel":"แม่ค้าส้มตำ","title":"แม่ค้าส้มตำปูปลาร้าปากแจ๋ว"},
    {"id":"win_moto","wheelLabel":"พี่วินซิ่ง","title":"พี่วินมอเตอร์ไซค์ปากซอย"},
    {"id":"night_guard","wheelLabel":"รปภ. กะดึก","title":"ยามกะดึกผู้พิทักษ์หมู่บ้าน"},
    {"id":"spirit_medium","wheelLabel":"ร่างทรง 4.0","title":"ร่างทรงกุมารทอง 4.0"},
    {"id":"amulet_guru","wheelLabel":"เซียนพระ","title":"เซียนพระตลาดนัดส่องยันเช้า"},
    {"id":"nai_hoi","wheelLabel":"นายฮ้อย","title":"นายฮ้อยทมิฬบ้านแปดอุ้ม"},
    {"id":"morlam_star","wheelLabel":"หมอลำซิ่ง","title":"นักร้องหมอลำซิ่งหน้าฮ้าน"},
    {"id":"leaky_chef","wheelLabel":"เชฟกระทะรั่ว","title":"เชฟมิชลินกระทะรั่ว"},
    {"id":"mekong_pirate","wheelLabel":"โจรสลัด","title":"กัปตันโจรสลัดลุ่มน้ำโขง"},
    {"id":"truant_student","wheelLabel":"เด็กนักเรียน","title":"นักเรียนมัธยมสายโดดเรียน"},
    {"id":"shady_doctor","wheelLabel":"หมอเถื่อน","title":"คุณหมอคลินิกเถื่อนข้างวัด"},
    {"id":"lotto_auntie","wheelLabel":"เจ๊หวย","title":"เจ๊สายมูขายลอตเตอรี่แผงแตก"},
    {"id":"namyuen_ninja","wheelLabel":"นินจา","title":"นินจาฝึกหัดแห่งน้ำยืน"},
    {"id":"undercover_ceo","wheelLabel":"ท่านประธาน","title":"ท่านประธานปลอมตัวมาดูงาน"}
  ]'::jsonb;
  v_preferred_id text;
  v_final_career jsonb;
  v_next jsonb;
begin
  v_state := public._ensure_and_lock_wheel_room(p_room_id);
  v_participants := coalesce(v_state->'participants', '[]'::jsonb);
  v_career_assignments := coalesce(v_state->'careerAssignments', '{}'::jsonb);

  if not exists (
    select 1
    from jsonb_array_elements_text(v_participants) as elem
    where elem = p_person
  ) then
    return jsonb_build_object('ok', false, 'reason', 'removed_participant', 'state', v_state);
  end if;

  if v_career_assignments ? p_person then
    return jsonb_build_object(
      'ok', false,
      'reason', 'already_spun',
      'assignedCareer', v_career_assignments->p_person,
      'state', v_state
    );
  end if;

  v_preferred_id := coalesce(p_preferred_career->>'id', '');

  with career_usage as (
    select
      c as career_obj,
      c->>'id' as cid,
      (
        select count(*)
        from jsonb_each(v_career_assignments) as a(k, val)
        where (val->>'id' = c->>'id')
           or (val->>'wheelLabel' = c->>'wheelLabel')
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

  v_next := v_state || jsonb_build_object(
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

-- 5. Force Supabase PostgREST to reload schema cache immediately
notify pgrst, 'reload schema';
