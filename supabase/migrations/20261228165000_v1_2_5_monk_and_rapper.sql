-- =====================================================================
-- Migration v1.2.5: Remove Pirate (mekong_pirate), add Monk (หลวงพี่สายบุญ)
-- & Rapper (แร็พเปอร์เมืองอุดร) — 21 careers total, preserving 5x weights.
-- =====================================================================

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

notify pgrst, 'reload schema';
