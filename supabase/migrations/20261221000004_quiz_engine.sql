-- =====================================================================
-- Noor Quest — Quiz engine RPCs (server-side scoring)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Text normalisation for typed answers (English + Arabic)
-- ---------------------------------------------------------------------
create or replace function private.normalize_answer(_t text)
returns text language sql immutable set search_path = '' as $$
  select trim(regexp_replace(
           regexp_replace(
             translate(
               regexp_replace(lower(coalesce(_t, '')), '[\u064B-\u065F\u0670\u0640\u06E1]', '', 'g'),
               'أإآٱى', 'ااااي'),
             '[.,!?;:''"()\[\]\-‐–—،؛؟`’‘]', ' ', 'g'),
           '\s+', ' ', 'g'));
$$;

-- ---------------------------------------------------------------------
-- Scoring a single answer against the attempt's snapshot
-- ---------------------------------------------------------------------
create or replace function private.score_answer(_snap jsonb, _answer jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  _type text := _snap ->> 'type';
  _correct text[];
  _given text[];
  _opt jsonb;
begin
  if _answer is null or _answer = 'null'::jsonb or _answer = '{}'::jsonb then
    return null;
  end if;

  if _type in ('single_choice', 'true_false', 'arabic_completion') then
    if coalesce(_answer ->> 'option_id', '') = '' then return null; end if;
    return exists (select 1 from jsonb_array_elements(_snap -> 'options') o
                   where o ->> 'id' = _answer ->> 'option_id' and (o ->> 'is_correct')::boolean);

  elsif _type = 'multiple_choice' then
    select coalesce(array_agg(o ->> 'id' order by o ->> 'id'), '{}') into _correct
      from jsonb_array_elements(_snap -> 'options') o where (o ->> 'is_correct')::boolean;
    select coalesce(array_agg(distinct v order by v), '{}') into _given
      from jsonb_array_elements_text(coalesce(_answer -> 'option_ids', '[]'::jsonb)) v;
    if cardinality(_given) = 0 then return null; end if;
    return _given = _correct;

  elsif _type = 'fill_blank' then
    if private.normalize_answer(_answer ->> 'text') = '' then return null; end if;
    return exists (select 1 from jsonb_array_elements(_snap -> 'options') o
                   where private.normalize_answer(o ->> 'text') = private.normalize_answer(_answer ->> 'text'));

  elsif _type = 'matching' then
    if coalesce(jsonb_typeof(_answer -> 'pairs'), '') <> 'object' or _answer -> 'pairs' = '{}'::jsonb then return null; end if;
    for _opt in select * from jsonb_array_elements(_snap -> 'options') loop
      if private.normalize_answer(_answer -> 'pairs' ->> (_opt ->> 'id'))
         is distinct from private.normalize_answer(_opt ->> 'match_text') then
        return false;
      end if;
    end loop;
    return true;
  end if;
  return false;
end $$;

-- The correct answer, in a client-friendly shape (only shown after
-- submission, or immediately in practice mode).
create or replace function private.correct_answer_view(_snap jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case _snap ->> 'type'
    when 'fill_blank' then jsonb_build_object('accepted_answers',
      (select coalesce(jsonb_agg(o ->> 'text'), '[]') from jsonb_array_elements(_snap -> 'options') o))
    when 'matching' then jsonb_build_object('pairs',
      (select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text', 'match_text', o ->> 'match_text')), '[]')
         from jsonb_array_elements(_snap -> 'options') o))
    else jsonb_build_object('option_ids',
      (select coalesce(jsonb_agg(o ->> 'id'), '[]') from jsonb_array_elements(_snap -> 'options') o
        where (o ->> 'is_correct')::boolean))
  end;
$$;

-- Answer shape validation (prevents junk / oversized payloads)
create or replace function private.validate_answer(_aq public.attempt_questions, _answer jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare
  _type text := _aq.snapshot ->> 'type';
  _key text; _val text;
begin
  if _answer is null or jsonb_typeof(_answer) <> 'object' or octet_length(_answer::text) > 4000 then
    raise exception 'Invalid answer format' using errcode = '22023';
  end if;
  if _type in ('single_choice', 'true_false', 'arabic_completion') then
    if (_answer ->> 'option_id') is null or not ((_answer ->> 'option_id')::uuid = any (_aq.option_order)) then
      raise exception 'Invalid option' using errcode = '22023';
    end if;
  elsif _type = 'multiple_choice' then
    if coalesce(jsonb_typeof(_answer -> 'option_ids'), '') <> 'array' then
      raise exception 'Invalid options' using errcode = '22023';
    end if;
    for _val in select jsonb_array_elements_text(_answer -> 'option_ids') loop
      if not (_val::uuid = any (_aq.option_order)) then
        raise exception 'Invalid option' using errcode = '22023';
      end if;
    end loop;
  elsif _type = 'fill_blank' then
    if coalesce(jsonb_typeof(_answer -> 'text'), '') <> 'string' or char_length(_answer ->> 'text') > 200 then
      raise exception 'Invalid text answer' using errcode = '22023';
    end if;
  elsif _type = 'matching' then
    if coalesce(jsonb_typeof(_answer -> 'pairs'), '') <> 'object' then
      raise exception 'Invalid matching answer' using errcode = '22023';
    end if;
    for _key, _val in select key, value #>> '{}' from jsonb_each(_answer -> 'pairs') loop
      if not (_key::uuid = any (_aq.option_order)) or not (_val = any (_aq.match_choices)) then
        raise exception 'Invalid matching pair' using errcode = '22023';
      end if;
    end loop;
  end if;
exception when invalid_text_representation then
  raise exception 'Invalid answer format' using errcode = '22023';
end $$;

-- ---------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------
create or replace function private.require_active_user()
returns public.profiles language plpgsql stable security definer set search_path = '' as $$
declare _p public.profiles;
begin
  if (select auth.uid()) is null then
    raise exception 'Please sign in to continue' using errcode = '42501';
  end if;
  select * into _p from public.profiles where id = (select auth.uid());
  if _p.id is null then raise exception 'Profile not found' using errcode = '42501'; end if;
  if _p.status = 'suspended' then
    raise exception 'This account is suspended. Please contact support.' using errcode = '42501';
  elsif _p.status = 'paused' then
    raise exception 'Learning is paused on this account by a parent.' using errcode = '42501';
  end if;
  return _p;
end $$;

create or replace function private.user_today(_uid uuid)
returns date language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce((select timezone from public.profiles where id = _uid), 'UTC'))::date;
$$;

-- Questions of a quiz that are eligible to be served (approved only)
create or replace function private.eligible_question_count(_quiz uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.quiz_questions qq join public.questions q on q.id = qq.question_id
  where qq.quiz_id = _quiz and q.status in ('approved', 'published');
$$;

-- ---------------------------------------------------------------------
-- start_attempt: creates (or resumes) an attempt and snapshots questions
-- ---------------------------------------------------------------------
create or replace function public.start_attempt(p_quiz_id uuid, p_daily_challenge_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  _p        public.profiles;
  _quiz     public.quizzes;
  _cat      public.categories;
  _open     public.quiz_attempts;
  _attempt  uuid;
  _n_prev   int;
  _limit    int;
  _pos      int := 0;
  _q        record;
  _opts     uuid[];
  _matches  text[];
  _snap     jsonb;
begin
  _p := private.require_active_user();

  select * into _quiz from public.quizzes where id = p_quiz_id and status = 'published';
  if _quiz.id is null then raise exception 'This quiz is not available' using errcode = 'P0002'; end if;
  select * into _cat from public.categories where id = _quiz.category_id;

  -- Resume an interrupted attempt if one is still open
  select * into _open from public.quiz_attempts
    where user_id = _p.id and quiz_id = p_quiz_id and status = 'in_progress' for update;
  if _open.id is not null then
    if _open.expires_at is null or _open.expires_at > now() then
      return _open.id;
    end if;
    perform public.submit_attempt(_open.id);
  end if;

  -- Retry rules
  select count(*) into _n_prev from public.quiz_attempts where user_id = _p.id and quiz_id = p_quiz_id and status = 'submitted';
  if _n_prev > 0 and not _quiz.allow_retry then
    raise exception 'Retries are not enabled for this quiz' using errcode = 'P0001';
  end if;
  if _quiz.max_attempts is not null and _n_prev >= _quiz.max_attempts then
    raise exception 'You have used all % attempts for this quiz', _quiz.max_attempts using errcode = 'P0001';
  end if;

  -- Rate limit
  select coalesce((value ->> 'attempt_starts_per_hour')::int, 60) into _limit from public.platform_settings where key = 'limits';
  if (select count(*) from public.quiz_attempts where user_id = _p.id and created_at > now() - interval '1 hour') >= coalesce(_limit, 60) then
    raise exception 'You have started a lot of quizzes this hour. Take a short break and come back soon!' using errcode = 'P0001';
  end if;

  -- Daily challenge must be today's challenge for this quiz
  if p_daily_challenge_id is not null and not exists (
      select 1 from public.daily_challenges dc
      where dc.id = p_daily_challenge_id and dc.quiz_id = p_quiz_id
        and dc.challenge_date = private.user_today(_p.id)) then
    p_daily_challenge_id := null;
  end if;

  if private.eligible_question_count(p_quiz_id) = 0 then
    raise exception 'This quiz has no questions yet' using errcode = 'P0001';
  end if;

  insert into public.quiz_attempts (user_id, quiz_id, attempt_number, daily_challenge_id, quiz_snapshot, expires_at)
  values (_p.id, p_quiz_id, _n_prev + 1, p_daily_challenge_id,
          jsonb_build_object(
            'title', _quiz.title, 'category_id', _cat.id, 'category_name', _cat.name, 'category_slug', _cat.slug,
            'difficulty', _quiz.difficulty, 'mode', _quiz.mode, 'feedback_mode', _quiz.feedback_mode,
            'passing_score', _quiz.passing_score, 'show_explanations', _quiz.show_explanations,
            'time_limit_seconds', _quiz.time_limit_seconds, 'allow_retry', _quiz.allow_retry,
            'scholarly_approach', _quiz.scholarly_approach),
          case when _quiz.time_limit_seconds is not null then now() + make_interval(secs => _quiz.time_limit_seconds) end)
  returning id into _attempt;

  for _q in
    select q.* from public.quiz_questions qq join public.questions q on q.id = qq.question_id
    where qq.quiz_id = p_quiz_id and q.status in ('approved', 'published')
    order by case when _quiz.shuffle_questions then random() else qq.position end, qq.position
    limit coalesce(_quiz.question_count, 1000)
  loop
    _pos := _pos + 1;
    select jsonb_build_object(
      'id', _q.id, 'type', _q.type, 'prompt', _q.prompt, 'prompt_arabic', _q.prompt_arabic,
      'explanation', _q.explanation, 'reference', _q.reference, 'difficulty', _q.difficulty,
      'image_path', _q.image_path, 'audio_path', _q.audio_path,
      'options', coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'text', o.text, 'is_arabic', o.is_arabic,
                   'is_correct', o.is_correct, 'match_text', o.match_text) order by o.position, o.id), '[]'))
      into _snap
      from public.answer_options o where o.question_id = _q.id;

    select coalesce(array_agg(o.id order by
             case when _quiz.shuffle_options and _q.type <> 'true_false' then random() else o.position end, o.position), '{}')
      into _opts from public.answer_options o where o.question_id = _q.id;

    _matches := '{}';
    if _q.type = 'matching' then
      select coalesce(array_agg(o.match_text order by random()), '{}') into _matches
        from public.answer_options o where o.question_id = _q.id;
    end if;

    insert into public.attempt_questions (attempt_id, position, question_id, snapshot, option_order, match_choices)
    values (_attempt, _pos, _q.id, _snap, _opts, _matches);
  end loop;

  return _attempt;
end $$;

-- ---------------------------------------------------------------------
-- Owner check helper
-- ---------------------------------------------------------------------
create or replace function private.own_attempt(_attempt uuid, _for_update boolean default false)
returns public.quiz_attempts language plpgsql security definer set search_path = '' as $$
declare _a public.quiz_attempts;
begin
  if _for_update then
    select * into _a from public.quiz_attempts where id = _attempt for update;
  else
    select * into _a from public.quiz_attempts where id = _attempt;
  end if;
  if _a.id is null or _a.user_id is distinct from (select auth.uid()) then
    raise exception 'Attempt not found' using errcode = 'P0002';
  end if;
  return _a;
end $$;

create or replace function private.feedback_for(_aq public.attempt_questions, _sa public.student_answers, _show_expl boolean)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'is_correct', _sa.is_correct,
    'correct', private.correct_answer_view(_aq.snapshot),
    'explanation', case when _show_expl then _aq.snapshot ->> 'explanation' end,
    'reference', _aq.snapshot ->> 'reference');
$$;

-- ---------------------------------------------------------------------
-- get_attempt: sanitized questions (no answer keys) + saved answers
-- ---------------------------------------------------------------------
create or replace function public.get_attempt(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _a  public.quiz_attempts;
  _qs jsonb;
  _ans jsonb;
begin
  _a := private.own_attempt(p_attempt_id);

  if _a.status = 'in_progress' and _a.expires_at is not null and _a.expires_at < now() - interval '5 seconds' then
    perform public.submit_attempt(_a.id);
    select * into _a from public.quiz_attempts where id = p_attempt_id;
  end if;

  if _a.status = 'submitted' then
    return jsonb_build_object('id', _a.id, 'status', _a.status, 'quiz_id', _a.quiz_id);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'position', aq.position,
      'question_id', aq.question_id,
      'type', aq.snapshot ->> 'type',
      'prompt', aq.snapshot ->> 'prompt',
      'prompt_arabic', aq.snapshot ->> 'prompt_arabic',
      'image_path', aq.snapshot ->> 'image_path',
      'audio_path', aq.snapshot ->> 'audio_path',
      'options', case when aq.snapshot ->> 'type' in ('fill_blank', 'matching') then '[]'::jsonb else (
          select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text', 'is_arabic', (o ->> 'is_arabic')::boolean)
                 order by array_position(aq.option_order, (o ->> 'id')::uuid)), '[]')
          from jsonb_array_elements(aq.snapshot -> 'options') o) end,
      'match_left', case when aq.snapshot ->> 'type' = 'matching' then (
          select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text', 'is_arabic', (o ->> 'is_arabic')::boolean)
                 order by array_position(aq.option_order, (o ->> 'id')::uuid)), '[]')
          from jsonb_array_elements(aq.snapshot -> 'options') o) else '[]'::jsonb end,
      'match_choices', to_jsonb(aq.match_choices)
    ) order by aq.position), '[]')
    into _qs
    from public.attempt_questions aq where aq.attempt_id = _a.id;

  select coalesce(jsonb_object_agg(sa.question_id, jsonb_build_object(
      'answer', sa.answer,
      'locked', sa.locked,
      'feedback', case when sa.locked then private.feedback_for(aq, sa, (_a.quiz_snapshot ->> 'show_explanations')::boolean) end)), '{}')
    into _ans
    from public.student_answers sa
    join public.attempt_questions aq on aq.attempt_id = sa.attempt_id and aq.question_id = sa.question_id
    where sa.attempt_id = _a.id;

  return jsonb_build_object(
    'id', _a.id, 'status', _a.status, 'quiz_id', _a.quiz_id, 'quiz', _a.quiz_snapshot,
    'attempt_number', _a.attempt_number, 'started_at', _a.started_at, 'expires_at', _a.expires_at,
    'server_now', now(), 'is_daily_challenge', _a.daily_challenge_id is not null,
    'questions', _qs, 'answers', _ans);
end $$;

-- ---------------------------------------------------------------------
-- save_answer
-- ---------------------------------------------------------------------
create or replace function public.save_answer(p_attempt_id uuid, p_question_id uuid, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _a  public.quiz_attempts;
  _aq public.attempt_questions;
  _existing public.student_answers;
begin
  perform private.require_active_user();
  _a := private.own_attempt(p_attempt_id);
  if _a.status <> 'in_progress' then
    raise exception 'This quiz has already been submitted' using errcode = 'P0001';
  end if;
  if _a.expires_at is not null and now() > _a.expires_at + interval '5 seconds' then
    raise exception 'Time is up for this quiz' using errcode = 'P0001';
  end if;
  select * into _aq from public.attempt_questions where attempt_id = _a.id and question_id = p_question_id;
  if _aq.attempt_id is null then raise exception 'Question is not part of this attempt' using errcode = 'P0002'; end if;

  select * into _existing from public.student_answers where attempt_id = _a.id and question_id = p_question_id;
  if _existing.locked then
    raise exception 'This answer has already been checked' using errcode = 'P0001';
  end if;

  if p_answer is null or p_answer = '{}'::jsonb then
    delete from public.student_answers where attempt_id = _a.id and question_id = p_question_id;
    return jsonb_build_object('saved', true, 'cleared', true);
  end if;

  perform private.validate_answer(_aq, p_answer);
  insert into public.student_answers (attempt_id, question_id, answer)
  values (_a.id, p_question_id, p_answer)
  on conflict (attempt_id, question_id) do update set answer = excluded.answer, answered_at = now();
  return jsonb_build_object('saved', true);
end $$;

-- ---------------------------------------------------------------------
-- check_answer: immediate feedback — ONLY for practice-mode quizzes
-- ---------------------------------------------------------------------
create or replace function public.check_answer(p_attempt_id uuid, p_question_id uuid, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _a  public.quiz_attempts;
  _aq public.attempt_questions;
  _sa public.student_answers;
begin
  perform private.require_active_user();
  _a := private.own_attempt(p_attempt_id);
  if _a.quiz_snapshot ->> 'feedback_mode' <> 'immediate' or _a.quiz_snapshot ->> 'mode' <> 'practice' then
    raise exception 'Instant feedback is only available in practice quizzes' using errcode = '42501';
  end if;
  if _a.status <> 'in_progress' then
    raise exception 'This quiz has already been submitted' using errcode = 'P0001';
  end if;
  select * into _aq from public.attempt_questions where attempt_id = _a.id and question_id = p_question_id;
  if _aq.attempt_id is null then raise exception 'Question is not part of this attempt' using errcode = 'P0002'; end if;

  select * into _sa from public.student_answers where attempt_id = _a.id and question_id = p_question_id;
  if not coalesce(_sa.locked, false) then
    perform private.validate_answer(_aq, p_answer);
    insert into public.student_answers (attempt_id, question_id, answer, is_correct, locked)
    values (_a.id, p_question_id, p_answer, coalesce(private.score_answer(_aq.snapshot, p_answer), false), true)
    on conflict (attempt_id, question_id) do update
      set answer = excluded.answer, is_correct = excluded.is_correct, locked = true, answered_at = now()
    returning * into _sa;
  end if;
  return private.feedback_for(_aq, _sa, (_a.quiz_snapshot ->> 'show_explanations')::boolean);
end $$;

-- ---------------------------------------------------------------------
-- submit_attempt: idempotent, transactional scoring
-- ---------------------------------------------------------------------
create or replace function public.submit_attempt(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _a        public.quiz_attempts;
  _total    int; _correct int; _incorrect int; _unanswered int;
  _pct      numeric(5, 2);
  _passed   boolean;
  _time     int;
  _rewards  jsonb;
begin
  _a := private.own_attempt(p_attempt_id, true); -- row lock prevents double submission

  if _a.status = 'submitted' then
    return (select jsonb_build_object('attempt_id', r.attempt_id, 'already_submitted', true,
                     'percentage', r.percentage, 'passed', r.passed, 'points_earned', r.points_earned)
            from public.quiz_results r where r.attempt_id = _a.id);
  end if;

  -- Score every answer from the snapshot (never trusting the client)
  update public.student_answers sa
     set is_correct = coalesce(private.score_answer(aq.snapshot, sa.answer), false)
    from public.attempt_questions aq
   where sa.attempt_id = _a.id and aq.attempt_id = sa.attempt_id and aq.question_id = sa.question_id;

  select count(*),
         count(*) filter (where sa.is_correct),
         count(*) filter (where sa.question_id is not null and not sa.is_correct),
         count(*) filter (where sa.question_id is null)
    into _total, _correct, _incorrect, _unanswered
    from public.attempt_questions aq
    left join public.student_answers sa on sa.attempt_id = aq.attempt_id and sa.question_id = aq.question_id
   where aq.attempt_id = _a.id;

  _pct := case when _total = 0 then 0 else round(_correct * 100.0 / _total, 2) end;
  _passed := _pct >= (_a.quiz_snapshot ->> 'passing_score')::int;
  _time := greatest(0, extract(epoch from (least(now(), coalesce(_a.expires_at, now())) - _a.started_at))::int);

  update public.quiz_attempts set status = 'submitted', submitted_at = now() where id = _a.id;

  insert into public.quiz_results (attempt_id, user_id, quiz_id, category_id, total_questions, correct_count,
                                   incorrect_count, unanswered_count, percentage, passed, time_taken_seconds)
  values (_a.id, _a.user_id, _a.quiz_id, (_a.quiz_snapshot ->> 'category_id')::uuid, _total, _correct,
          _incorrect, _unanswered, _pct, _passed, _time);

  _rewards := private.process_completion(_a.id);

  update public.quiz_results set points_earned = (_rewards ->> 'points_earned')::int, rewards = _rewards where attempt_id = _a.id;

  return jsonb_build_object('attempt_id', _a.id, 'already_submitted', false, 'percentage', _pct,
                            'passed', _passed, 'points_earned', (_rewards ->> 'points_earned')::int,
                            'rewards', _rewards);
end $$;

-- ---------------------------------------------------------------------
-- get_attempt_review: full corrections after submission
-- (owner, linked parent, or admin)
-- ---------------------------------------------------------------------
create or replace function public.get_attempt_review(p_attempt_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  _a  public.quiz_attempts;
  _r  public.quiz_results;
  _qs jsonb;
  _show boolean;
  _rewards jsonb;
begin
  select * into _a from public.quiz_attempts where id = p_attempt_id;
  if _a.id is null or not (_a.user_id = (select auth.uid()) or private.is_parent_of(_a.user_id) or private.is_admin()) then
    raise exception 'Attempt not found' using errcode = 'P0002';
  end if;
  if _a.status <> 'submitted' then
    raise exception 'Corrections are available after you submit the quiz' using errcode = 'P0001';
  end if;
  select * into _r from public.quiz_results where attempt_id = _a.id;
  _show := coalesce((_a.quiz_snapshot ->> 'show_explanations')::boolean, true);

  select coalesce(jsonb_agg(jsonb_build_object(
      'position', aq.position,
      'question_id', aq.question_id,
      'type', aq.snapshot ->> 'type',
      'prompt', aq.snapshot ->> 'prompt',
      'prompt_arabic', aq.snapshot ->> 'prompt_arabic',
      'image_path', aq.snapshot ->> 'image_path',
      'audio_path', aq.snapshot ->> 'audio_path',
      'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text',
                         'is_arabic', (o ->> 'is_arabic')::boolean, 'is_correct', (o ->> 'is_correct')::boolean,
                         'match_text', o ->> 'match_text')
                   order by array_position(aq.option_order, (o ->> 'id')::uuid)), '[]')
                  from jsonb_array_elements(aq.snapshot -> 'options') o),
      'your_answer', sa.answer,
      'status', case when sa.question_id is null then 'unanswered' when sa.is_correct then 'correct' else 'incorrect' end,
      'correct', private.correct_answer_view(aq.snapshot),
      'explanation', case when _show then aq.snapshot ->> 'explanation' end,
      'reference', aq.snapshot ->> 'reference'
    ) order by aq.position), '[]')
    into _qs
    from public.attempt_questions aq
    left join public.student_answers sa on sa.attempt_id = aq.attempt_id and sa.question_id = aq.question_id
   where aq.attempt_id = _a.id;

  _rewards := _r.rewards;

  return jsonb_build_object(
    'attempt_id', _a.id, 'quiz_id', _a.quiz_id, 'quiz', _a.quiz_snapshot, 'attempt_number', _a.attempt_number,
    'started_at', _a.started_at, 'submitted_at', _a.submitted_at,
    'result', to_jsonb(_r) - 'user_id' - 'rewards', 'questions', _qs, 'rewards', _rewards,
    'is_daily_challenge', _a.daily_challenge_id is not null);
end $$;

grant execute on function public.start_attempt(uuid, uuid), public.get_attempt(uuid), public.save_answer(uuid, uuid, jsonb),
  public.check_answer(uuid, uuid, jsonb), public.submit_attempt(uuid), public.get_attempt_review(uuid) to authenticated;
revoke execute on function public.start_attempt(uuid, uuid), public.get_attempt(uuid), public.save_answer(uuid, uuid, jsonb),
  public.check_answer(uuid, uuid, jsonb), public.submit_attempt(uuid), public.get_attempt_review(uuid) from anon, public;
