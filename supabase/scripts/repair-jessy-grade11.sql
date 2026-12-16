-- One-time, idempotent repair of Jessy's seeded Grade 11 enrollments.
-- Existing non-seed purchases and other students are left untouched.
do $repair$
declare
  v_student uuid;
  v_teacher uuid;
  v_course uuid;
  v_lecture uuid;
  v_quiz uuid;
  v_question uuid;
  v_purchase uuid;
  v_entitlement uuid;
  v_old uuid;
  v_item jsonb;
  v_topic jsonb;
  v_q jsonb;
  v_i integer;
  v_index integer := 28;
  v_key text;
  v_data jsonb := $data$[{"subject":"Biology","title":"Thanaweya Biology: Cell Structure Foundations","description":"Explore cell structures, membrane transport and the organization of living organisms through introductory examples.","source":"186265d2-3aaf-4de4-9595-35da26b55802","topics":[["Cell structures","Identify the functions of common cell organelles.",["The nucleus contains genetic material.","Ribosomes synthesize proteins.","Mitochondria release energy through respiration."]],["Membrane transport","Compare diffusion, osmosis and active transport.",["Diffusion moves particles down a concentration gradient.","Osmosis is the movement of water across a partially permeable membrane.","Active transport requires energy."]],["Levels of organization","Connect cells to tissues, organs and organ systems.",["Similar cells can form tissues.","Organs contain different tissues.","Organ systems work together."]]],"questions":[["Which organelle synthesizes proteins?",["Ribosome","Nucleus","Vacuole","Cell wall"],0],["What is osmosis?",["Water movement across a partially permeable membrane","Movement of proteins into a nucleus","Cell division","Movement of blood"],0]]},{"subject":"Chemistry","title":"Thanaweya Chemistry: Atomic Structure Foundations","description":"Build introductory chemistry skills by studying atomic structure, the periodic table and simple chemical bonding.","source":"4777dd04-0fe0-41d6-8700-913213151ff5","topics":[["Atoms and isotopes","Describe protons, neutrons, electrons and isotopes.",["Protons have positive charge.","Isotopes have the same proton number.","Electrons have negative charge."]],["Periodic patterns","Read groups and periods in the periodic table.",["Groups are vertical columns.","Periods are horizontal rows.","Elements in a group often have similar properties."]],["Chemical bonding","Compare ionic and covalent bonding.",["Ionic bonding involves attraction between oppositely charged ions.","Covalent bonds involve shared electrons.","Valence electrons participate in bonding."]]],"questions":[["What determines an element's atomic number?",["Number of protons","Number of neutrons","Number of bonds","Number of shells"],0],["What is shared in a covalent bond?",["Electrons","Protons","Neutrons","Nuclei"],0]]},{"subject":"Mathematics","title":"Thanaweya Mathematics: Algebra Foundations","description":"Develop Grade 11 algebra skills with linear equations, functions and graphical representations.","source":"f3631fc2-3503-471d-88e0-3c5f08afbf1b","topics":[["Linear equations","Solve equations using equivalent operations.",["Apply the same operation to both sides.","Collect like terms.","Check solutions by substitution."]],["Functions","Interpret input, output and function notation.",["A function assigns one output to each input.","The domain contains permitted inputs.","Evaluate f(x) by substituting for x."]],["Graphs and gradients","Connect linear equations to straight-line graphs.",["Gradient is change in y divided by change in x.","The y-intercept is the value at x = 0.","A positive gradient rises from left to right."]]],"questions":[["If 2x + 3 = 11, what is x?",["4","3","7","8"],0],["What is the gradient of y = 3x + 2?",["3","2","5","0"],0]]}]$data$::jsonb;
begin
  select s.user_id into v_student from public.student_profiles s
    join auth.users u on u.id=s.user_id
    where lower(u.email)='jessynasr@gmail.com'
      and s.curriculum='Egyptian Thanaweya Amma' and s.grade='Grade 11';
  if v_student is null then raise exception 'Expected Jessy Grade 11 profile not found'; end if;

  for v_item in select value from jsonb_array_elements(v_data) loop
    select t.user_id into v_teacher from public.teacher_profiles t
      where t.user_id=(v_item->>'source')::uuid and t.verification_status='verified';
    if v_teacher is null then raise exception 'Verified source teacher missing for %',v_item->>'subject'; end if;
    v_course := md5('ilearn-grade11-v1:course:'||(v_item->>'subject'))::uuid;
    v_key := 'course:'||v_index;
    if exists(select 1 from public.demo_seed_records where record_key=v_key and record_id<>v_course) then
      raise exception 'Seed key already belongs to another course: %',v_key;
    end if;
    insert into public.courses(id,teacher_id,title,description,subject,curriculum,grade,delivery_type,status,course_price,starts_at,ends_at)
      values(v_course,v_teacher,v_item->>'title',v_item->>'description',v_item->>'subject','Egyptian Thanaweya Amma','Grade 11','recorded','draft',950,now()-interval '21 days',now()+interval '180 days')
      on conflict(id) do nothing;
    if not exists(select 1 from public.courses where id=v_course and title=v_item->>'title' and grade='Grade 11' and curriculum='Egyptian Thanaweya Amma') then
      raise exception 'Course ID collision';
    end if;
    insert into public.demo_seed_records(record_key,record_id) values(v_key,v_course) on conflict(record_key) do nothing;
    v_i := 0;
    for v_topic in select value from jsonb_array_elements(v_item->'topics') loop
      v_lecture := md5('ilearn-grade11-v1:lecture:'||v_index||':'||v_i)::uuid;
      insert into public.lectures(id,course_id,title,description,sequence_number,published_at,completion_window_hours,status,price)
        values(v_lecture,v_course,v_topic->>0,v_topic->>1,v_i+1,now()-interval '2 days',168,'published',0)
        on conflict(id) do nothing;
      insert into public.lecture_assets(lecture_id,materials) values(v_lecture,'[]'::jsonb) on conflict(lecture_id) do nothing;
      insert into public.demo_seed_records(record_key,record_id) values('lecture:'||v_index||':'||v_i,v_lecture) on conflict(record_key) do nothing;
      v_i := v_i+1;
    end loop;
    v_quiz := md5('ilearn-grade11-v1:quiz:'||v_index)::uuid;
    insert into public.quizzes(id,course_id,title,is_prerequisite,passing_score,retakes_allowed,published)
      values(v_quiz,v_course,(v_item->>'title')||' - Prerequisite Check',true,70,2,true) on conflict(id) do nothing;
    insert into public.demo_seed_records(record_key,record_id) values('quiz:'||v_index,v_quiz) on conflict(record_key) do nothing;
    v_i := 0;
    for v_q in select value from jsonb_array_elements(v_item->'questions') loop
      v_question := md5('ilearn-grade11-v1:question:'||v_index||':'||v_i)::uuid;
      insert into public.quiz_questions(id,quiz_id,prompt,options,points,sequence_number)
        values(v_question,v_quiz,v_q->>0,v_q->1,1,v_i+1) on conflict(id) do nothing;
      insert into public.quiz_answer_keys(question_id,correct_option) values(v_question,(v_q->>2)::integer) on conflict(question_id) do nothing;
      insert into public.demo_seed_records(record_key,record_id) values('question:'||v_index||':'||v_i,v_question) on conflict(record_key) do nothing;
      v_i := v_i+1;
    end loop;
    update public.courses set status='published' where id=v_course and status='draft';
    v_purchase := md5('ilearn-grade11-v1:purchase:'||v_student||':'||v_course)::uuid;
    v_entitlement := md5('ilearn-grade11-v1:entitlement:'||v_purchase)::uuid;
    insert into public.purchases(id,student_id,course_id,purchase_type,amount,currency,payment_status,provider,provider_reference,paid_at)
      values(v_purchase,v_student,v_course,'course',950,'EGP','paid','simulated','DEMO-'||upper(left(v_purchase::text,8)),now()) on conflict(id) do nothing;
    insert into public.entitlements(id,purchase_id,student_id,course_id) values(v_entitlement,v_purchase,v_student,v_course) on conflict(purchase_id) do nothing;
    insert into public.demo_seed_records(record_key,record_id) values
      ('purchase:'||v_student||':'||v_course||':course',v_purchase),
      ('entitlement:'||v_purchase,v_entitlement) on conflict(record_key) do nothing;
    v_index := v_index+1;
  end loop;

  -- Refund only the original mismatched simulated purchases created by the seed.
  for v_old in
    select p.id from public.purchases p
      join public.courses c on c.id=p.course_id
      join public.demo_seed_records r on r.record_id=p.id and r.record_key like 'purchase:%'
      join public.entitlements e on e.purchase_id=p.id and e.revoked_at is null
      where p.student_id=v_student and p.provider='simulated' and p.payment_status='paid'
        and (c.curriculum<>'Egyptian Thanaweya Amma' or c.grade<>'Grade 11')
  loop
    update public.purchases set payment_status='refunded' where id=v_old;
    update public.entitlements set revoked_at=now() where purchase_id=v_old and revoked_at is null;
  end loop;
end;
$repair$;

