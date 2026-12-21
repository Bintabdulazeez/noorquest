-- =====================================================================
-- Noor Quest — Parent & admin APIs
-- =====================================================================

-- ---------------------------------------------------------------------
-- Parent ↔ child linking (child generates a code, parent redeems it)
-- ---------------------------------------------------------------------
create or replace function public.generate_link_code()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _p public.profiles := private.require_active_user();
  _alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  _code text;
begin
  if _p.account_type <> 'student' then
    raise exception 'Only learner accounts can generate a family link code' using errcode = '42501';
  end if;
  if (select count(*) from public.parent_child_links where child_id = _p.id) >= 2 then
    raise exception 'This account already has two linked parents' using errcode = 'P0001';
  end if;
  delete from public.link_codes where child_id = _p.id;
  loop
    _code := '';
    for i in 1..8 loop
      _code := _code || substr(_alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.link_codes where code = _code);
  end loop;
  insert into public.link_codes (code, child_id, expires_at) values (_code, _p.id, now() + interval '24 hours');
  return jsonb_build_object('code', _code, 'expires_at', now() + interval '24 hours');
end $$;

create or replace function public.link_child(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _p public.profiles := private.require_active_user();
  _lc public.link_codes;
  _limit int := coalesce((private.setting('limits') ->> 'link_failures_per_hour')::int, 10);
  _child public.profiles;
begin
  if _p.account_type <> 'parent' then
    raise exception 'Only parent accounts can link a child' using errcode = '42501';
  end if;
  if (select count(*) from public.link_attempts where parent_id = _p.id and not success and attempted_at > now() - interval '1 hour') >= _limit then
    raise exception 'Too many incorrect codes. Please try again in an hour.' using errcode = 'P0001';
  end if;
  select * into _lc from public.link_codes
   where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
     and used_at is null and expires_at > now() for update;
  if _lc.code is null then
    insert into public.link_attempts (parent_id, success) values (_p.id, false);
    return jsonb_build_object('ok', false, 'error', 'That code is not valid or has expired. Ask your child to create a new one.');
  end if;
  insert into public.parent_child_links (parent_id, child_id) values (_p.id, _lc.child_id) on conflict do nothing;
  update public.link_codes set used_at = now() where code = _lc.code;
  update public.profiles set parental_consent = 'parent_verified', consent_at = now() where id = _lc.child_id
    returning * into _child;
  insert into public.link_attempts (parent_id, success) values (_p.id, true);
  perform private.notify(_lc.child_id, 'system', 'A parent account was linked', 'A parent can now see your learning progress.', '/app/settings', 'linked:' || _p.id);
  return jsonb_build_object('ok', true, 'child', jsonb_build_object('id', _child.id, 'display_name', _child.display_name));
end $$;

create or replace function public.get_my_family()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'parents', (select coalesce(jsonb_agg(jsonb_build_object('display_name', p.display_name, 'linked_at', l.created_at)), '[]')
                  from public.parent_child_links l join public.profiles p on p.id = l.parent_id where l.child_id = (select auth.uid())),
    'active_code', (select jsonb_build_object('code', code, 'expires_at', expires_at) from public.link_codes
                     where child_id = (select auth.uid()) and used_at is null and expires_at > now() limit 1));
$$;

create or replace function private.child_summary(_child uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'display_name', p.display_name, 'nickname', p.nickname, 'avatar', p.avatar, 'status', p.status,
    'age_group_id', p.age_group_id, 'leaderboard_visible', p.leaderboard_visible,
    'age_group', (select name from public.age_groups where id = p.age_group_id),
    'total_points', p.total_points, 'level', private.level_for_points(p.total_points),
    'quizzes_completed', (select count(distinct quiz_id) from public.quiz_results where user_id = p.id),
    'average_score', (select round(avg(percentage), 1) from public.quiz_results where user_id = p.id),
    'streak', private.effective_streak(p.id),
    'last_active', (select max(created_at) from public.quiz_results where user_id = p.id),
    'this_week', (select count(*) from public.quiz_results where user_id = p.id and created_at > date_trunc('week', now())),
    'badges', (select count(*) from public.student_badges where user_id = p.id))
  from public.profiles p where p.id = _child;
$$;

create or replace function public.get_parent_overview()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare _uid uuid := (select auth.uid()); _c record; _week text := to_char(date_trunc('week', now()), 'YYYY-MM-DD'); _s jsonb;
begin
  if _uid is null then raise exception 'Please sign in' using errcode = '42501'; end if;
  -- Weekly progress summary notification per child (once per week)
  for _c in select l.child_id from public.parent_child_links l where l.parent_id = _uid loop
    _s := private.child_summary(_c.child_id);
    perform private.notify(_uid, 'parent_summary', 'Weekly summary: ' || (_s ->> 'display_name'),
      (_s ->> 'display_name') || ' completed ' || (_s ->> 'this_week') || ' quiz(zes) so far this week, with a ' ||
      coalesce(_s ->> 'streak', '0') || '-day streak.', '/parent/child/' || _c.child_id, 'summary:' || _c.child_id || ':' || _week);
  end loop;
  return jsonb_build_object(
    'children', (select coalesce(jsonb_agg(private.child_summary(l.child_id) order by l.created_at), '[]')
                   from public.parent_child_links l where l.parent_id = _uid));
end $$;

create or replace function public.get_child_report(p_child uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_parent_of(p_child) and not private.is_admin() then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'summary', private.child_summary(p_child),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('slug', c.slug, 'name', c.name, 'icon', c.icon,
                      'attempts', coalesce(s.n, 0), 'average', s.avg_pct) order by s.avg_pct nulls last), '[]')
                   from public.categories c
                   left join (select category_id, count(*) n, round(avg(percentage), 1) avg_pct from public.quiz_results
                               where user_id = p_child group by category_id) s on s.category_id = c.id
                   where not c.is_archived),
    'history', (select coalesce(jsonb_agg(x order by x ->> 'created_at' desc), '[]') from (
                 select jsonb_build_object('attempt_id', r.attempt_id, 'title', q.title, 'category_name', c.name,
                          'percentage', r.percentage, 'passed', r.passed, 'points_earned', r.points_earned,
                          'time_taken_seconds', r.time_taken_seconds, 'created_at', r.created_at) x
                 from public.quiz_results r join public.quizzes q on q.id = r.quiz_id join public.categories c on c.id = r.category_id
                 where r.user_id = p_child order by r.created_at desc limit 30) t),
    'trend', (select coalesce(jsonb_agg(jsonb_build_object('date', d, 'average', a, 'count', n) order by d), '[]') from (
               select r.created_at::date d, round(avg(r.percentage), 1) a, count(*) n from public.quiz_results r
               where r.user_id = p_child and r.created_at > now() - interval '30 days' group by 1) t),
    'badges', (select coalesce(jsonb_agg(jsonb_build_object('name', b.name, 'icon', b.icon, 'tier', b.tier, 'awarded_at', sb.awarded_at)
                 order by sb.awarded_at desc), '[]') from public.student_badges sb join public.badges b on b.id = sb.badge_id where sb.user_id = p_child));
end $$;

create or replace function public.parent_update_child(p_child uuid, p_settings jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_active_user();
  if not private.is_parent_of(p_child) then raise exception 'Not found' using errcode = 'P0002'; end if;
  if p_settings ? 'status' and p_settings ->> 'status' not in ('active', 'paused') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  if (select status from public.profiles where id = p_child) = 'suspended' then
    raise exception 'This account is suspended by an administrator' using errcode = 'P0001';
  end if;
  update public.profiles set
    age_group_id = case when p_settings ? 'age_group_id' then (p_settings ->> 'age_group_id')::smallint else age_group_id end,
    leaderboard_visible = case when p_settings ? 'leaderboard_visible' then (p_settings ->> 'leaderboard_visible')::boolean else leaderboard_visible end,
    status = case when p_settings ? 'status' then (p_settings ->> 'status')::public.user_status else status end,
    notification_prefs = case when p_settings ? 'notification_prefs' and jsonb_typeof(p_settings -> 'notification_prefs') = 'object'
                              then notification_prefs || (p_settings -> 'notification_prefs') else notification_prefs end
  where id = p_child;
  perform private.log_audit('parent_update_child', 'profiles', p_child::text, p_settings);
  return private.child_summary(p_child);
end $$;

create or replace function public.parent_unlink_child(p_child uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.parent_child_links where parent_id = (select auth.uid()) and child_id = p_child;
  if not found then raise exception 'Not found' using errcode = 'P0002'; end if;
end $$;

-- A verified parent may permanently delete their child's account and data.
create or replace function public.parent_delete_child_account(p_child uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_active_user();
  if not private.is_parent_of(p_child) then raise exception 'Not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.user_roles where user_id = p_child and role in ('admin', 'reviewer')) then
    raise exception 'Staff accounts cannot be deleted this way' using errcode = '42501';
  end if;
  perform private.log_audit('parent_delete_child', 'profiles', p_child::text, '{}'::jsonb);
  delete from auth.users where id = p_child;
end $$;

-- ---------------------------------------------------------------------
-- Admin helpers
-- ---------------------------------------------------------------------
create or replace function private.require_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Administrator access required' using errcode = '42501'; end if;
end $$;

create or replace function private.require_staff()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
end $$;

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return jsonb_build_object(
    'users_total', (select count(*) from public.profiles),
    'students', (select count(*) from public.profiles where account_type = 'student'),
    'parents', (select count(*) from public.profiles where account_type = 'parent'),
    'active_students_7d', (select count(distinct user_id) from public.quiz_results where created_at > now() - interval '7 days'),
    'quizzes_total', (select count(*) from public.quizzes where status <> 'archived'),
    'quizzes_published', (select count(*) from public.quizzes where status = 'published'),
    'questions_total', (select count(*) from public.questions where status <> 'archived'),
    'questions_pending_review', (select count(*) from public.questions where status = 'under_review'),
    'attempts_total', (select count(*) from public.quiz_attempts),
    'attempts_submitted', (select count(*) from public.quiz_results),
    'average_score', (select round(avg(percentage), 1) from public.quiz_results),
    'category_performance', (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'slug', c.slug,
                               'attempts', coalesce(s.n, 0), 'average', s.a) order by c.sort_order), '[]')
                             from public.categories c left join (
                               select category_id, count(*) n, round(avg(percentage), 1) a from public.quiz_results group by 1) s
                             on s.category_id = c.id where not c.is_archived),
    'trend', (select coalesce(jsonb_agg(jsonb_build_object('date', d, 'attempts', n, 'average', a) order by d), '[]') from (
               select created_at::date d, count(*) n, round(avg(percentage), 1) a from public.quiz_results
               where created_at > now() - interval '30 days' group by 1) t));
end $$;

create or replace function public.admin_list_users(p_search text default null, p_account_type text default null,
  p_status text default null, p_role text default null, p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare _rows jsonb; _total int;
begin
  perform private.require_admin();
  with filtered as (
    select p.*, u.email, u.email_confirmed_at, u.last_sign_in_at,
           (select coalesce(array_agg(ur.role::text order by ur.role), '{}') from public.user_roles ur where ur.user_id = p.id) roles
    from public.profiles p join auth.users u on u.id = p.id
    where (p_search is null or p_search = '' or p.display_name ilike '%' || p_search || '%'
           or p.nickname ilike '%' || p_search || '%' or u.email ilike '%' || p_search || '%')
      and (p_account_type is null or p_account_type = '' or p.account_type::text = p_account_type)
      and (p_status is null or p_status = '' or p.status::text = p_status)
      and (p_role is null or p_role = '' or exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role::text = p_role))
  )
  select (select count(*) from filtered),
         (select coalesce(jsonb_agg(jsonb_build_object(
            'id', f.id, 'email', f.email, 'display_name', f.display_name, 'nickname', f.nickname, 'account_type', f.account_type,
            'status', f.status, 'roles', to_jsonb(f.roles), 'age_group_id', f.age_group_id, 'total_points', f.total_points,
            'email_confirmed', f.email_confirmed_at is not null, 'last_sign_in_at', f.last_sign_in_at, 'created_at', f.created_at,
            'parental_consent', f.parental_consent) order by f.created_at desc), '[]')
          from (select * from filtered order by created_at desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)) f)
    into _total, _rows;
  return jsonb_build_object('total', _total, 'rows', _rows);
end $$;

create or replace function public.admin_set_user_status(p_user uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_user = (select auth.uid()) then raise exception 'You cannot change your own status' using errcode = 'P0001'; end if;
  if p_status not in ('active', 'suspended') then raise exception 'Invalid status' using errcode = '22023'; end if;
  update public.profiles set status = p_status::public.user_status where id = p_user;
  if not found then raise exception 'User not found' using errcode = 'P0002'; end if;
  -- Enforce at the auth layer too: suspended users cannot sign in or refresh sessions.
  update auth.users set banned_until = case when p_status = 'suspended' then 'infinity'::timestamptz else null end where id = p_user;
  perform private.log_audit('set_user_status', 'profiles', p_user::text, jsonb_build_object('status', p_status));
end $$;

create or replace function public.admin_set_role(p_user uuid, p_role text, p_grant boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_role not in ('admin', 'reviewer') then
    raise exception 'Only admin and reviewer roles can be assigned here' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'User not found' using errcode = 'P0002'; end if;
  if p_grant then
    insert into public.user_roles (user_id, role, granted_by) values (p_user, p_role::public.app_role, (select auth.uid()))
    on conflict do nothing;
  else
    if p_user = (select auth.uid()) and p_role = 'admin' then
      raise exception 'You cannot remove your own admin role' using errcode = 'P0001';
    end if;
    delete from public.user_roles where user_id = p_user and role = p_role::public.app_role;
  end if;
  perform private.log_audit(case when p_grant then 'grant_role' else 'revoke_role' end, 'user_roles', p_user::text,
                            jsonb_build_object('role', p_role));
end $$;

create or replace function public.admin_adjust_points(p_user uuid, p_amount int, p_note text)
returns int language plpgsql security definer set search_path = '' as $$
declare _r int;
begin
  perform private.require_admin();
  if p_amount = 0 or abs(p_amount) > 10000 then raise exception 'Invalid amount' using errcode = '22023'; end if;
  _r := private.award_points(p_user, p_amount, 'admin_adjustment', gen_random_uuid()::text, left(coalesce(p_note, 'Adjustment'), 200));
  perform private.log_audit('adjust_points', 'profiles', p_user::text, jsonb_build_object('amount', p_amount, 'note', p_note));
  return _r;
end $$;

-- ---------------------------------------------------------------------
-- Question authoring (atomic upsert of question + options, validated)
-- payload: {id?, category_id, subcategory_id?, type, prompt, prompt_arabic?, explanation, reference?,
--           difficulty, status?, image_path?, audio_path?,
--           options: [{text, is_correct, is_arabic?, match_text?}]}
-- ---------------------------------------------------------------------
create or replace function public.admin_save_question(p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  _id uuid := nullif(p_payload ->> 'id', '')::uuid;
  _status public.content_status := coalesce(nullif(p_payload ->> 'status', ''), 'draft')::public.content_status;
  _opt jsonb; _pos int := 0; _probs text[];
begin
  perform private.require_admin();
  if jsonb_typeof(p_payload -> 'options') <> 'array' or jsonb_array_length(p_payload -> 'options') > 12 then
    raise exception 'Options must be a list of at most 12 items' using errcode = '22023';
  end if;

  if _id is null then
    insert into public.questions (category_id, subcategory_id, type, prompt, prompt_arabic, explanation, reference,
                                  difficulty, status, image_path, audio_path, created_by)
    values ((p_payload ->> 'category_id')::uuid, nullif(p_payload ->> 'subcategory_id', '')::uuid,
            (p_payload ->> 'type')::public.question_type, trim(p_payload ->> 'prompt'), nullif(trim(p_payload ->> 'prompt_arabic'), ''),
            coalesce(trim(p_payload ->> 'explanation'), ''), nullif(trim(p_payload ->> 'reference'), ''),
            coalesce(nullif(p_payload ->> 'difficulty', ''), 'beginner')::public.difficulty_level, 'draft',
            nullif(p_payload ->> 'image_path', ''), nullif(p_payload ->> 'audio_path', ''), (select auth.uid()))
    returning id into _id;
  else
    update public.questions set
      category_id = (p_payload ->> 'category_id')::uuid, subcategory_id = nullif(p_payload ->> 'subcategory_id', '')::uuid,
      type = (p_payload ->> 'type')::public.question_type, prompt = trim(p_payload ->> 'prompt'),
      prompt_arabic = nullif(trim(p_payload ->> 'prompt_arabic'), ''), explanation = coalesce(trim(p_payload ->> 'explanation'), ''),
      reference = nullif(trim(p_payload ->> 'reference'), ''),
      difficulty = coalesce(nullif(p_payload ->> 'difficulty', ''), 'beginner')::public.difficulty_level,
      image_path = nullif(p_payload ->> 'image_path', ''), audio_path = nullif(p_payload ->> 'audio_path', ''),
      status = 'draft'
    where id = _id;
    if not found then raise exception 'Question not found' using errcode = 'P0002'; end if;
    delete from public.answer_options where question_id = _id;
  end if;

  for _opt in select * from jsonb_array_elements(p_payload -> 'options') loop
    _pos := _pos + 1;
    insert into public.answer_options (question_id, text, is_arabic, is_correct, match_text, position)
    values (_id, trim(_opt ->> 'text'), coalesce((_opt ->> 'is_arabic')::boolean, false),
            case when p_payload ->> 'type' = 'fill_blank' then true else coalesce((_opt ->> 'is_correct')::boolean, false) end,
            nullif(trim(_opt ->> 'match_text'), ''), _pos);
  end loop;

  _probs := private.question_problems(_id);
  if _status <> 'draft' then
    if array_length(_probs, 1) > 0 then
      raise exception 'Question is not valid: %', array_to_string(_probs, '; ') using errcode = '22023';
    end if;
    update public.questions set status = _status where id = _id;
  end if;
  return _id;
end $$;

-- Review workflow transitions
create or replace function public.admin_set_question_status(p_question uuid, p_status text, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare _cur public.content_status;
begin
  perform private.require_staff();
  select status into _cur from public.questions where id = p_question;
  if _cur is null then raise exception 'Question not found' using errcode = 'P0002'; end if;
  -- Reviewers may only move between review states; admins can do everything.
  if not private.is_admin() and p_status not in ('draft', 'under_review', 'approved') then
    raise exception 'Reviewers can only approve or return questions' using errcode = '42501';
  end if;
  update public.questions set status = p_status::public.content_status,
         review_notes = coalesce(nullif(trim(p_notes), ''), review_notes)
   where id = p_question;
  perform private.log_audit('question_status', 'questions', p_question::text,
                            jsonb_build_object('from', _cur, 'to', p_status, 'notes', p_notes));
end $$;

-- Bulk import (validated server-side; all-or-nothing)
create or replace function public.admin_import_questions(p_rows jsonb, p_quiz_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _row jsonb; _i int := 0; _id uuid; _ids uuid[] := '{}'; _errors jsonb := '[]';
  _next_pos int;
begin
  perform private.require_admin();
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 500 then
    raise exception 'Provide between 1 and 500 rows' using errcode = '22023';
  end if;
  for _row in select * from jsonb_array_elements(p_rows) loop
    _i := _i + 1;
    begin
      _id := public.admin_save_question(_row);
      _ids := _ids || _id;
    exception when others then
      _errors := _errors || jsonb_build_object('row', _i, 'error', sqlerrm);
    end;
  end loop;
  if jsonb_array_length(_errors) > 0 then
    raise exception 'Import failed: %', _errors::text using errcode = '22023';
  end if;
  if p_quiz_id is not null then
    select coalesce(max(position), 0) into _next_pos from public.quiz_questions where quiz_id = p_quiz_id;
    insert into public.quiz_questions (quiz_id, question_id, position)
    select p_quiz_id, q, _next_pos + ord from unnest(_ids) with ordinality as t(q, ord)
    on conflict do nothing;
  end if;
  perform private.log_audit('import_questions', 'questions', null, jsonb_build_object('count', _i, 'quiz_id', p_quiz_id));
  return jsonb_build_object('imported', cardinality(_ids), 'ids', to_jsonb(_ids));
end $$;

-- Quiz save (quiz + age groups atomically)
create or replace function public.admin_save_quiz(p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare _id uuid := nullif(p_payload ->> 'id', '')::uuid; _q public.quizzes;
begin
  perform private.require_admin();
  _q := jsonb_populate_record(null::public.quizzes, p_payload);
  if _id is null then
    insert into public.quizzes (category_id, subcategory_id, title, description, difficulty, mode, feedback_mode, question_count,
      time_limit_seconds, passing_score, shuffle_questions, shuffle_options, show_explanations, allow_retry, max_attempts,
      scholarly_approach, estimated_minutes, cover_image_path, created_by, status)
    values (_q.category_id, _q.subcategory_id, _q.title, coalesce(_q.description, ''), coalesce(_q.difficulty, 'beginner'),
      coalesce(_q.mode, 'test'), coalesce(_q.feedback_mode, 'end_of_quiz'), _q.question_count, _q.time_limit_seconds,
      coalesce(_q.passing_score, 60), coalesce(_q.shuffle_questions, true), coalesce(_q.shuffle_options, true),
      coalesce(_q.show_explanations, true), coalesce(_q.allow_retry, true), _q.max_attempts, _q.scholarly_approach,
      coalesce(_q.estimated_minutes, 5), _q.cover_image_path, (select auth.uid()), 'draft')
    returning id into _id;
  else
    update public.quizzes set category_id = _q.category_id, subcategory_id = _q.subcategory_id, title = _q.title,
      description = coalesce(_q.description, ''), difficulty = coalesce(_q.difficulty, 'beginner'), mode = coalesce(_q.mode, 'test'),
      feedback_mode = coalesce(_q.feedback_mode, 'end_of_quiz'), question_count = _q.question_count,
      time_limit_seconds = _q.time_limit_seconds, passing_score = coalesce(_q.passing_score, 60),
      shuffle_questions = coalesce(_q.shuffle_questions, true), shuffle_options = coalesce(_q.shuffle_options, true),
      show_explanations = coalesce(_q.show_explanations, true), allow_retry = coalesce(_q.allow_retry, true),
      max_attempts = _q.max_attempts, scholarly_approach = _q.scholarly_approach,
      estimated_minutes = coalesce(_q.estimated_minutes, 5), cover_image_path = _q.cover_image_path
    where id = _id;
    if not found then raise exception 'Quiz not found' using errcode = 'P0002'; end if;
  end if;
  if p_payload ? 'age_group_ids' then
    delete from public.quiz_age_groups where quiz_id = _id;
    insert into public.quiz_age_groups (quiz_id, age_group_id)
    select _id, v::smallint from jsonb_array_elements_text(p_payload -> 'age_group_ids') v on conflict do nothing;
  end if;
  return _id;
end $$;

create or replace function public.admin_set_quiz_questions(p_quiz uuid, p_question_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if (select status from public.quizzes where id = p_quiz) = 'published'
     and not exists (select 1 from public.questions where id = any (p_question_ids) and status in ('approved', 'published')) then
    raise exception 'A published quiz must keep at least one approved question' using errcode = 'P0001';
  end if;
  delete from public.quiz_questions where quiz_id = p_quiz;
  insert into public.quiz_questions (quiz_id, question_id, position)
  select p_quiz, q, ord from unnest(p_question_ids) with ordinality as t(q, ord);
  perform private.log_audit('set_quiz_questions', 'quizzes', p_quiz::text, jsonb_build_object('count', cardinality(p_question_ids)));
end $$;

-- Admin preview of a question including answer key
create or replace function public.admin_get_question(p_question uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return (select to_jsonb(q) || jsonb_build_object(
            'options', (select coalesce(jsonb_agg(to_jsonb(o) order by o.position), '[]') from public.answer_options o where o.question_id = q.id),
            'problems', to_jsonb(private.question_problems(q.id)),
            'quizzes', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'title', z.title)), '[]')
                          from public.quiz_questions qq join public.quizzes z on z.id = qq.quiz_id where qq.question_id = q.id))
          from public.questions q where q.id = p_question);
end $$;

-- ---------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------
create or replace function public.admin_reports()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return jsonb_build_object(
    'quiz_completion', (select coalesce(jsonb_agg(x order by (x ->> 'started')::int desc), '[]') from (
        select jsonb_build_object('quiz_id', q.id, 'title', q.title, 'category', c.name,
                 'started', count(a.id), 'submitted', count(a.id) filter (where a.status = 'submitted'),
                 'completion_rate', case when count(a.id) = 0 then null else round(100.0 * count(a.id) filter (where a.status = 'submitted') / count(a.id), 1) end,
                 'average', (select round(avg(r.percentage), 1) from public.quiz_results r where r.quiz_id = q.id),
                 'pass_rate', (select round(100.0 * count(*) filter (where r.passed) / nullif(count(*), 0), 1) from public.quiz_results r where r.quiz_id = q.id)) x
        from public.quizzes q join public.categories c on c.id = q.category_id
        left join public.quiz_attempts a on a.quiz_id = q.id
        where q.status <> 'archived' group by q.id, c.name limit 200) t),
    'missed_questions', (select coalesce(jsonb_agg(x order by (x ->> 'miss_rate')::numeric desc, (x ->> 'answered')::int desc), '[]') from (
        select jsonb_build_object('question_id', aq.question_id, 'prompt', max(aq.snapshot ->> 'prompt'),
                 'answered', count(*), 'missed', count(*) filter (where not coalesce(sa.is_correct, false)),
                 'miss_rate', round(100.0 * count(*) filter (where not coalesce(sa.is_correct, false)) / count(*), 1)) x
        from public.attempt_questions aq join public.quiz_attempts a on a.id = aq.attempt_id and a.status = 'submitted'
        left join public.student_answers sa on sa.attempt_id = aq.attempt_id and sa.question_id = aq.question_id
        group by aq.question_id having count(*) >= 1 order by 5 desc limit 20) t),
    'top_students', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('nickname', p.nickname, 'display_name', p.display_name, 'points', p.total_points,
                 'quizzes', (select count(*) from public.quiz_results r where r.user_id = p.id),
                 'average', (select round(avg(r.percentage), 1) from public.quiz_results r where r.user_id = p.id)) x
        from public.profiles p where p.account_type = 'student' order by p.total_points desc limit 20) t),
    'struggling_students', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('nickname', p.nickname, 'display_name', p.display_name, 'average', round(avg(r.percentage), 1), 'quizzes', count(*)) x
        from public.quiz_results r join public.profiles p on p.id = r.user_id
        group by p.id having count(*) >= 2 and avg(r.percentage) < 50 order by avg(r.percentage) limit 20) t),
    'trends', (select coalesce(jsonb_agg(jsonb_build_object('date', d, 'attempts', n, 'learners', u, 'average', a) order by d), '[]') from (
        select created_at::date d, count(*) n, count(distinct user_id) u, round(avg(percentage), 1) a from public.quiz_results
        where created_at > now() - interval '60 days' group by 1) t));
end $$;

-- ---------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------
grant execute on function public.generate_link_code(), public.link_child(text), public.get_my_family(),
  public.get_parent_overview(), public.get_child_report(uuid), public.parent_update_child(uuid, jsonb),
  public.parent_unlink_child(uuid), public.parent_delete_child_account(uuid),
  public.admin_overview(), public.admin_list_users(text, text, text, text, int, int), public.admin_set_user_status(uuid, text),
  public.admin_set_role(uuid, text, boolean), public.admin_adjust_points(uuid, int, text), public.admin_save_question(jsonb),
  public.admin_set_question_status(uuid, text, text), public.admin_import_questions(jsonb, uuid), public.admin_save_quiz(jsonb),
  public.admin_set_quiz_questions(uuid, uuid[]), public.admin_get_question(uuid), public.admin_reports()
  to authenticated;

revoke execute on function public.generate_link_code(), public.link_child(text), public.get_my_family(),
  public.get_parent_overview(), public.get_child_report(uuid), public.parent_update_child(uuid, jsonb),
  public.parent_unlink_child(uuid), public.parent_delete_child_account(uuid),
  public.admin_overview(), public.admin_list_users(text, text, text, text, int, int), public.admin_set_user_status(uuid, text),
  public.admin_set_role(uuid, text, boolean), public.admin_adjust_points(uuid, int, text), public.admin_save_question(jsonb),
  public.admin_set_question_status(uuid, text, text), public.admin_import_questions(jsonb, uuid), public.admin_save_quiz(jsonb),
  public.admin_set_quiz_questions(uuid, uuid[]), public.admin_get_question(uuid), public.admin_reports()
  from anon, public;

-- Defence in depth: internal helpers are not executable by API roles,
-- except the boolean predicates RLS policies need.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.has_role(public.app_role), private.is_admin(), private.is_staff(),
  private.is_parent_of(uuid) to anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;
