-- =====================================================================
-- Migration v1.2.0: Sync 20-Career Roster (#8 เสี่ยสายเปย์ขับรถหรู,
-- #18 เอ็มออนิว, #19 เด็กหงส์ ลิเวอร์พูล, #20 เด็กผี แมนยู)
-- Safe delta migration — updates commit_career_assignment only.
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
  v_career_assignments jsonb;
  v_all_careers jsonb := '[
    {"id":"roti_bang","wheelLabel":"อาบังโรตี","title":"อาบังขายโรตี-ถั่วตัด"},
    {"id":"bollywood_maharaja","wheelLabel":"อินเดียสายแดนซ์","title":"มหาราชาอินเดียสายแดนซ์"},
    {"id":"song_a_kratom","wheelLabel":"ทรงเอน้ำท่อม","title":"ทรงเอพ่อค้าน้ำท่อมในตำนาน"},
    {"id":"dubai_sheikh","wheelLabel":"เศรษฐีดูไบ","title":"ชีคเศรษฐีดูไบ บ่อน้ำมัน"},
    {"id":"arab_tycoon","wheelLabel":"อาหรับสายเปย์","title":"ท่านชีคอาหรับสายเปย์"},
    {"id":"village_exorcist","wheelLabel":"หมอผีสายมู","title":"อาจารย์คง หมอผีบ้านแปดอุ้ม"},
    {"id":"somtam_queen","wheelLabel":"แม่ค้าส้มตำ","title":"แม่ค้าส้มตำปูปลาร้าปากแจ๋ว"},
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

notify pgrst, 'reload schema';
