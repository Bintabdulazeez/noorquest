-- =====================================================================
-- Noor Quest — Gamification & student read models
-- =====================================================================

-- Levels: level n is reached at 50·n·(n−1) points (0, 100, 300, 600, 1000…)
create or replace function private.level_for_points(_pts int)
returns int language sql immutable set search_path = '' as $$
  select greatest(1, floor((1 + sqrt(1 + 8.0 * greatest(_pts, 0) / 100)) / 2)::int);
$$;

create or replace function private.setting(_key text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select value from public.platform_settings where key = _key), '{}'::jsonb);
$$;

-- ---------------------------------------------------------------------
-- Notifications (respects user preferences)
-- ---------------------------------------------------------------------
create or replace function private.notify(_uid uuid, _type text, _title text, _body text, _link text, _dedupe text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare _prefs jsonb; _pref_key text;
begin
  select notification_prefs into _prefs from public.profiles where id = _uid;
  _pref_key := case _type when 'daily_challenge' then 'daily_challenge' when 'achievement' then 'achievements'
                          when 'milestone' then 'milestones' when 'new_quiz' then 'new_quizzes'
                          when 'parent_summary' then 'parent_summaries' else null end;
  if _pref_key is not null and coalesce((_prefs ->> _pref_key)::boolean, true) = false then
    return;
  end if;
  insert into public.notifications (user_id, type, title, body, link, dedupe_key)
  values (_uid, _type, _title, coalesce(_body, ''), _link, _dedupe)
  on conflict (user_id, dedupe_key) do nothing;
end $$;

-- ---------------------------------------------------------------------
-- Points ledger (idempotent per user/reason/ref)
-- ---------------------------------------------------------------------
create or replace function private.award_points(_uid uuid, _amount int, _reason public.points_reason, _ref text, _desc text)
returns int language plpgsql security definer set search_path = '' as $$
declare _inserted int; _week date := date_trunc('week', now() at time zone 'UTC')::date;
begin
  if _amount = 0 then return 0; end if;
  insert into public.points_transactions (user_id, amount, reason, ref_id, description)
  values (_uid, _amount, _reason, _ref, _desc)
  on conflict (user_id, reason, ref_id) do nothing
  returning amount into _inserted;
  if _inserted is null then return 0; end if;

  update public.profiles set total_points = greatest(0, total_points + _amount) where id = _uid;
  insert into public.leaderboard_entries (user_id, period, period_start, points)
  values (_uid, 'all_time', '1970-01-01', greatest(0, _amount)), (_uid, 'weekly', _week, greatest(0, _amount))
  on conflict (user_id, period, period_start)
  do update set points = greatest(0, public.leaderboard_entries.points + _amount), updated_at = now();
  return _amount;
end $$;

-- ---------------------------------------------------------------------
-- Streaks (in the learner's own timezone)
-- ---------------------------------------------------------------------
create or replace function private.touch_streak(_uid uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  _today date := private.user_today(_uid);
  _s public.learning_streaks;
  _new int;
begin
  select * into _s from public.learning_streaks where user_id = _uid for update;
  if _s.user_id is null then
    insert into public.learning_streaks (user_id, current_streak, longest_streak, last_activity_date)
    values (_uid, 1, 1, _today);
    return 1;
  end if;
  if _s.last_activity_date = _today then
    return _s.current_streak;
  end if;
  _new := case when _s.last_activity_date = _today - 1 then _s.current_streak + 1 else 1 end;
  update public.learning_streaks
     set current_streak = _new, longest_streak = greatest(longest_streak, _new),
         last_activity_date = _today, updated_at = now()
   where user_id = _uid;
  return _new;
end $$;

-- Effective streak for display (0 if a day was missed)
create or replace function private.effective_streak(_uid uuid)
returns int language sql stable security definer set search_path = '' as $$
  select coalesce((select case when last_activity_date >= private.user_today(_uid) - 1 then current_streak else 0 end
                   from public.learning_streaks where user_id = _uid), 0);
$$;

-- ---------------------------------------------------------------------
-- Badges
-- ---------------------------------------------------------------------
create or replace function private.badge_metric(_uid uuid, _criteria jsonb)
returns int language plpgsql stable security definer set search_path = '' as $$
begin
  return case _criteria ->> 'type'
    when 'quizzes_completed' then (select count(distinct quiz_id) from public.quiz_results where user_id = _uid)
    when 'quizzes_passed' then (select count(distinct quiz_id) from public.quiz_results where user_id = _uid and passed)
    when 'category_quizzes' then (select count(distinct r.quiz_id) from public.quiz_results r
                                    join public.categories c on c.id = r.category_id
                                   where r.user_id = _uid and r.passed and c.slug = _criteria ->> 'category')
    when 'perfect_scores' then (select count(distinct quiz_id) from public.quiz_results where user_id = _uid and percentage = 100)
    when 'streak' then (select coalesce(max(longest_streak), 0) from public.learning_streaks where user_id = _uid)
    when 'total_points' then (select total_points from public.profiles where id = _uid)
    when 'daily_challenges' then (select count(*) from public.challenge_attempts where user_id = _uid)
    else 0 end;
end $$;

create or replace function private.evaluate_badges(_uid uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare _b public.badges; _earned jsonb := '[]';
begin
  for _b in select * from public.badges b where b.is_active
            and not exists (select 1 from public.student_badges sb where sb.user_id = _uid and sb.badge_id = b.id)
            order by b.sort_order loop
    if private.badge_metric(_uid, _b.criteria) >= (_b.criteria ->> 'threshold')::int then
      insert into public.student_badges (user_id, badge_id) values (_uid, _b.id) on conflict do nothing;
      perform private.award_points(_uid, _b.points_reward, 'badge', _b.id::text, 'Badge: ' || _b.name);
      perform private.notify(_uid, 'achievement', 'New badge: ' || _b.name, _b.description, '/app/achievements', 'badge:' || _b.id);
      _earned := _earned || jsonb_build_object('slug', _b.slug, 'name', _b.name, 'icon', _b.icon, 'tier', _b.tier,
                                               'description', _b.description, 'points', _b.points_reward);
    end if;
  end loop;
  return _earned;
end $$;

-- ---------------------------------------------------------------------
-- Everything that happens after a quiz is scored
-- ---------------------------------------------------------------------
create or replace function private.process_completion(_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _a public.quiz_attempts;
  _r public.quiz_results;
  _cfg jsonb := private.setting('scoring');
  _goal jsonb := private.setting('weekly_goal');
  _uid uuid;
  _prev_best int;
  _pts int := 0;
  _got int;
  _level_before int; _level_after int;
  _streak int;
  _challenge public.daily_challenges;
  _challenge_bonus int := 0;
  _week date; _week_count int; _weekly_met boolean := false;
  _badges jsonb;
  _breakdown jsonb := '[]';
  _ms text; _ms_pts int;
begin
  select * into _a from public.quiz_attempts where id = _attempt_id;
  select * into _r from public.quiz_results where attempt_id = _attempt_id;
  _uid := _a.user_id;
  select private.level_for_points(total_points) into _level_before from public.profiles where id = _uid;

  select max(correct_count) into _prev_best from public.quiz_results
   where user_id = _uid and quiz_id = _a.quiz_id and attempt_id <> _attempt_id;

  -- Correct answers: only improvements over your previous best earn points
  _got := private.award_points(_uid, coalesce((_cfg ->> 'points_per_correct')::int, 10) * greatest(0, _r.correct_count - coalesce(_prev_best, 0)),
                               'quiz_correct', _attempt_id::text, 'Correct answers: ' || (_a.quiz_snapshot ->> 'title'));
  if _got > 0 then _pts := _pts + _got; _breakdown := _breakdown || jsonb_build_object('label', 'Correct answers', 'points', _got); end if;

  _got := private.award_points(_uid, coalesce((_cfg ->> 'completion_bonus')::int, 20), 'quiz_completion', _a.quiz_id::text,
                               'Completed: ' || (_a.quiz_snapshot ->> 'title'));
  if _got > 0 then _pts := _pts + _got; _breakdown := _breakdown || jsonb_build_object('label', 'First completion', 'points', _got); end if;

  if _r.passed then
    _got := private.award_points(_uid, coalesce((_cfg ->> 'pass_bonus')::int, 10), 'quiz_pass', _a.quiz_id::text,
                                 'Passed: ' || (_a.quiz_snapshot ->> 'title'));
    if _got > 0 then _pts := _pts + _got; _breakdown := _breakdown || jsonb_build_object('label', 'Passed', 'points', _got); end if;
  end if;
  if _r.percentage = 100 then
    _got := private.award_points(_uid, coalesce((_cfg ->> 'perfect_bonus')::int, 20), 'perfect_score', _a.quiz_id::text,
                                 'Perfect score: ' || (_a.quiz_snapshot ->> 'title'));
    if _got > 0 then _pts := _pts + _got; _breakdown := _breakdown || jsonb_build_object('label', 'Perfect score', 'points', _got); end if;
  end if;

  -- Daily challenge
  if _a.daily_challenge_id is not null then
    select * into _challenge from public.daily_challenges where id = _a.daily_challenge_id;
    if _challenge.challenge_date = private.user_today(_uid) then
      insert into public.challenge_attempts (challenge_id, user_id, attempt_id)
      values (_challenge.id, _uid, _attempt_id) on conflict do nothing;
      if found then
        _challenge_bonus := private.award_points(_uid, _challenge.bonus_points, 'daily_challenge', _challenge.id::text, 'Daily challenge');
        update public.challenge_attempts set points_awarded = _challenge_bonus where attempt_id = _attempt_id;
        if _challenge_bonus > 0 then
          _pts := _pts + _challenge_bonus;
          _breakdown := _breakdown || jsonb_build_object('label', 'Daily challenge', 'points', _challenge_bonus);
        end if;
      end if;
    end if;
  end if;

  -- Streak + milestones
  _streak := private.touch_streak(_uid);
  for _ms, _ms_pts in select key, value::int from jsonb_each_text(coalesce(_cfg -> 'streak_milestones', '{}')) loop
    if _streak = _ms::int then
      _got := private.award_points(_uid, _ms_pts, 'streak_milestone', 'streak-' || _ms || '-' || private.user_today(_uid), _ms || '-day learning streak');
      if _got > 0 then
        _pts := _pts + _got;
        _breakdown := _breakdown || jsonb_build_object('label', _ms || '-day streak', 'points', _got);
        perform private.notify(_uid, 'milestone', _ms || '-day learning streak!', 'MashaAllah, you kept learning ' || _ms || ' days in a row.', '/app', 'streak:' || _ms || ':' || private.user_today(_uid));
      end if;
    end if;
  end loop;

  -- Weekly goal
  _week := date_trunc('week', now() at time zone (select timezone from public.profiles where id = _uid))::date;
  select count(*) into _week_count from public.quiz_results
   where user_id = _uid and (created_at at time zone (select timezone from public.profiles where id = _uid))::date >= _week;
  if _week_count >= coalesce((_goal ->> 'quizzes')::int, 5) then
    _got := private.award_points(_uid, coalesce((_goal ->> 'bonus_points')::int, 50), 'weekly_goal', _week::text, 'Weekly goal reached');
    if _got > 0 then
      _weekly_met := true; _pts := _pts + _got;
      _breakdown := _breakdown || jsonb_build_object('label', 'Weekly goal', 'points', _got);
      perform private.notify(_uid, 'milestone', 'Weekly goal reached!', 'You completed your learning goal for this week.', '/app', 'weekly:' || _week);
    end if;
  end if;

  _badges := private.evaluate_badges(_uid);
  select coalesce(sum((x ->> 'points')::int), 0) into _got from jsonb_array_elements(_badges) x;
  if _got > 0 then
    _pts := _pts + _got;
    _breakdown := _breakdown || jsonb_build_object('label', 'New badges', 'points', _got);
  end if;

  select private.level_for_points(total_points) into _level_after from public.profiles where id = _uid;
  if _level_after > _level_before then
    perform private.notify(_uid, 'milestone', 'You reached level ' || _level_after || '!', 'Keep going — every step of learning counts.', '/app', 'level:' || _level_after);
  end if;

  return jsonb_build_object('points_earned', _pts, 'breakdown', _breakdown, 'new_badges', _badges,
                            'level_before', _level_before, 'level_after', _level_after, 'streak', _streak,
                            'weekly_goal_met', _weekly_met, 'challenge_bonus', _challenge_bonus);
end $$;

-- ---------------------------------------------------------------------
-- Daily challenge (get-or-create for the learner's age group)
-- ---------------------------------------------------------------------
create or replace function public.get_daily_challenge()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _uid uuid := (select auth.uid());
  _p public.profiles;
  _today date;
  _c public.daily_challenges;
  _quiz uuid;
  _bonus int := coalesce((private.setting('scoring') ->> 'daily_challenge_bonus')::int, 30);
  _done public.challenge_attempts;
begin
  if _uid is null then raise exception 'Please sign in' using errcode = '42501'; end if;
  select * into _p from public.profiles where id = _uid;
  _today := private.user_today(_uid);

  select * into _c from public.daily_challenges
   where challenge_date = _today and (age_group_id = _p.age_group_id or age_group_id is null)
   order by age_group_id nulls last limit 1;

  if _c.id is null then
    select q.id into _quiz from public.quizzes q
     where q.status = 'published'
       and (_p.age_group_id is null or exists (select 1 from public.quiz_age_groups ag where ag.quiz_id = q.id and ag.age_group_id = _p.age_group_id))
       and private.eligible_question_count(q.id) > 0
     order by md5(q.id::text || _today::text) limit 1;
    if _quiz is null then
      select q.id into _quiz from public.quizzes q where q.status = 'published' and private.eligible_question_count(q.id) > 0
       order by md5(q.id::text || _today::text) limit 1;
    end if;
    if _quiz is null then return null; end if;
    insert into public.daily_challenges (challenge_date, age_group_id, quiz_id, bonus_points)
    values (_today, _p.age_group_id, _quiz, _bonus)
    on conflict (challenge_date, age_group_id) do nothing;
    select * into _c from public.daily_challenges
     where challenge_date = _today and age_group_id is not distinct from _p.age_group_id;
  end if;

  select * into _done from public.challenge_attempts where challenge_id = _c.id and user_id = _uid;
  if _done.id is null then
    perform private.notify(_uid, 'daily_challenge', 'Today''s challenge is ready', 'Complete it to earn ' || _c.bonus_points || ' bonus points.', '/app', 'daily:' || _today);
  end if;

  return (select jsonb_build_object(
    'id', _c.id, 'date', _c.challenge_date, 'bonus_points', _c.bonus_points,
    'completed', _done.id is not null, 'attempt_id', _done.attempt_id,
    'quiz', jsonb_build_object('id', q.id, 'title', q.title, 'difficulty', q.difficulty,
                               'estimated_minutes', q.estimated_minutes, 'category_name', c.name, 'category_slug', c.slug, 'icon', c.icon))
    from public.quizzes q join public.categories c on c.id = q.category_id where q.id = _c.quiz_id);
end $$;

-- ---------------------------------------------------------------------
-- Categories overview (works for anonymous visitors too)
-- ---------------------------------------------------------------------
create or replace function public.get_categories_overview()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'slug', c.slug, 'name', c.name, 'description', c.description, 'icon', c.icon,
    'accent', c.accent, 'image_path', c.image_path,
    'quiz_count', (select count(*) from public.quizzes q where q.category_id = c.id and q.status = 'published'),
    'completed_count', (select count(distinct r.quiz_id) from public.quiz_results r
                         join public.quizzes q on q.id = r.quiz_id and q.status = 'published'
                        where r.category_id = c.id and r.user_id = (select auth.uid())),
    'difficulties', (select coalesce(jsonb_agg(distinct q.difficulty), '[]') from public.quizzes q where q.category_id = c.id and q.status = 'published'),
    'subcategories', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'slug', s.slug, 'name', s.name) order by s.sort_order), '[]')
                        from public.subcategories s where s.category_id = c.id and not s.is_archived)
  ) order by c.sort_order, c.name), '[]')
  from public.categories c where not c.is_archived;
$$;

-- Quizzes of one category with the caller's progress
create or replace function public.get_category_quizzes(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'category', (select to_jsonb(c) - 'created_at' - 'updated_at' from public.categories c where c.slug = p_slug and not c.is_archived),
    'subcategories', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'slug', s.slug, 'name', s.name, 'description', s.description) order by s.sort_order), '[]')
                        from public.subcategories s join public.categories c on c.id = s.category_id
                       where c.slug = p_slug and not s.is_archived),
    'quizzes', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', q.id, 'title', q.title, 'description', q.description, 'difficulty', q.difficulty, 'mode', q.mode,
        'subcategory_id', q.subcategory_id, 'estimated_minutes', q.estimated_minutes, 'time_limit_seconds', q.time_limit_seconds,
        'question_count', least(coalesce(q.question_count, 1000), private.eligible_question_count(q.id)),
        'age_group_ids', (select coalesce(jsonb_agg(ag.age_group_id), '[]') from public.quiz_age_groups ag where ag.quiz_id = q.id),
        'best_percentage', (select max(r.percentage) from public.quiz_results r where r.quiz_id = q.id and r.user_id = (select auth.uid())),
        'attempts', (select count(*) from public.quiz_results r where r.quiz_id = q.id and r.user_id = (select auth.uid())),
        'passed', exists (select 1 from public.quiz_results r where r.quiz_id = q.id and r.user_id = (select auth.uid()) and r.passed)
      ) order by q.difficulty, q.title), '[]')
      from public.quizzes q join public.categories c on c.id = q.category_id
      where c.slug = p_slug and q.status = 'published')
  );
$$;

-- Quiz details for the intro screen
create or replace function public.get_quiz_details(p_quiz_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare _q public.quizzes; _uid uuid := (select auth.uid()); _n int; _open uuid; _reason text;
begin
  select * into _q from public.quizzes where id = p_quiz_id and (status = 'published' or private.is_staff());
  if _q.id is null then return null; end if;
  select count(*) into _n from public.quiz_attempts where user_id = _uid and quiz_id = _q.id and status = 'submitted';
  select id into _open from public.quiz_attempts where user_id = _uid and quiz_id = _q.id and status = 'in_progress'
    and (expires_at is null or expires_at > now());
  if _q.status <> 'published' then _reason := 'This quiz is not published yet';
  elsif _n > 0 and not _q.allow_retry then _reason := 'Retries are not enabled for this quiz';
  elsif _q.max_attempts is not null and _n >= _q.max_attempts then _reason := 'You have used all attempts for this quiz';
  elsif private.eligible_question_count(_q.id) = 0 then _reason := 'This quiz has no questions yet';
  end if;
  return jsonb_build_object(
    'quiz', to_jsonb(_q) - 'created_by',
    'category', (select jsonb_build_object('id', c.id, 'slug', c.slug, 'name', c.name, 'icon', c.icon, 'accent', c.accent) from public.categories c where c.id = _q.category_id),
    'age_groups', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'level_label', a.level_label) order by a.sort_order), '[]')
                     from public.quiz_age_groups qa join public.age_groups a on a.id = qa.age_group_id where qa.quiz_id = _q.id),
    'question_count', least(coalesce(_q.question_count, 1000), private.eligible_question_count(_q.id)),
    'attempts_used', _n,
    'best_percentage', (select max(percentage) from public.quiz_results where user_id = _uid and quiz_id = _q.id),
    'last_attempt_id', (select attempt_id from public.quiz_results where user_id = _uid and quiz_id = _q.id order by created_at desc limit 1),
    'open_attempt_id', _open,
    'can_start', _reason is null or _open is not null,
    'blocked_reason', case when _open is null then _reason end);
end $$;

-- ---------------------------------------------------------------------
-- Student dashboard (single round-trip; all real data)
-- ---------------------------------------------------------------------
create or replace function public.get_student_dashboard()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  _uid uuid := (select auth.uid());
  _p public.profiles;
  _goal jsonb := private.setting('weekly_goal');
  _week date;
begin
  if _uid is null then raise exception 'Please sign in' using errcode = '42501'; end if;
  select * into _p from public.profiles where id = _uid;
  _week := date_trunc('week', now() at time zone _p.timezone)::date;

  return jsonb_build_object(
    'profile', jsonb_build_object('display_name', _p.display_name, 'nickname', _p.nickname, 'avatar', _p.avatar,
                                  'age_group_id', _p.age_group_id, 'status', _p.status, 'account_type', _p.account_type,
                                  'age_group', (select jsonb_build_object('name', name, 'level_label', level_label) from public.age_groups where id = _p.age_group_id)),
    'total_points', _p.total_points,
    'level', private.level_for_points(_p.total_points),
    'quizzes_completed', (select count(distinct quiz_id) from public.quiz_results where user_id = _uid),
    'attempts_total', (select count(*) from public.quiz_results where user_id = _uid),
    'average_score', (select round(avg(percentage), 1) from public.quiz_results where user_id = _uid),
    'streak', private.effective_streak(_uid),
    'longest_streak', (select coalesce(longest_streak, 0) from public.learning_streaks where user_id = _uid),
    'badges', (select coalesce(jsonb_agg(jsonb_build_object('slug', b.slug, 'name', b.name, 'icon', b.icon, 'tier', b.tier, 'awarded_at', sb.awarded_at)
                 order by sb.awarded_at desc), '[]')
                 from public.student_badges sb join public.badges b on b.id = sb.badge_id where sb.user_id = _uid),
    'badges_available', (select count(*) from public.badges where is_active),
    'weekly_goal', jsonb_build_object('target', coalesce((_goal ->> 'quizzes')::int, 5),
                     'bonus_points', coalesce((_goal ->> 'bonus_points')::int, 50),
                     'completed', (select count(*) from public.quiz_results where user_id = _uid
                                    and (created_at at time zone _p.timezone)::date >= _week)),
    'recent', (select coalesce(jsonb_agg(x order by x ->> 'created_at' desc), '[]') from (
                 select jsonb_build_object('attempt_id', r.attempt_id, 'quiz_id', r.quiz_id, 'title', q.title, 'category_name', c.name,
                                           'category_slug', c.slug, 'icon', c.icon, 'percentage', r.percentage, 'passed', r.passed,
                                           'points_earned', r.points_earned, 'created_at', r.created_at) x
                 from public.quiz_results r join public.quizzes q on q.id = r.quiz_id join public.categories c on c.id = r.category_id
                 where r.user_id = _uid order by r.created_at desc limit 5) t),
    'trend', (select coalesce(jsonb_agg(jsonb_build_object('date', d, 'average', avg_pct, 'count', n) order by d), '[]') from (
                 select (r.created_at at time zone _p.timezone)::date d, round(avg(r.percentage), 1) avg_pct, count(*) n
                 from public.quiz_results r where r.user_id = _uid and r.created_at > now() - interval '30 days'
                 group by 1) t),
    'category_progress', (select coalesce(jsonb_agg(jsonb_build_object(
                 'slug', c.slug, 'name', c.name, 'icon', c.icon, 'accent', c.accent,
                 'total', (select count(*) from public.quizzes q where q.category_id = c.id and q.status = 'published'),
                 'completed', (select count(distinct r.quiz_id) from public.quiz_results r join public.quizzes q on q.id = r.quiz_id and q.status = 'published'
                                where r.user_id = _uid and r.category_id = c.id),
                 'average', (select round(avg(r.percentage), 1) from public.quiz_results r where r.user_id = _uid and r.category_id = c.id)
               ) order by c.sort_order), '[]') from public.categories c where not c.is_archived),
    'recommended', (select coalesce(jsonb_agg(x), '[]') from (
                 select jsonb_build_object('id', q.id, 'title', q.title, 'difficulty', q.difficulty, 'estimated_minutes', q.estimated_minutes,
                                           'category_name', c.name, 'category_slug', c.slug, 'icon', c.icon, 'accent', c.accent) x
                 from public.quizzes q join public.categories c on c.id = q.category_id
                 where q.status = 'published' and not c.is_archived
                   and not exists (select 1 from public.quiz_results r where r.quiz_id = q.id and r.user_id = _uid and r.passed)
                   and (_p.age_group_id is null or exists (select 1 from public.quiz_age_groups ag where ag.quiz_id = q.id and ag.age_group_id = _p.age_group_id))
                 order by coalesce((select avg(r.percentage) from public.quiz_results r where r.user_id = _uid and r.category_id = c.id), 0),
                          q.difficulty, md5(q.id::text || current_date::text)
                 limit 4) t),
    'unread_notifications', (select count(*) from public.notifications where user_id = _uid and read_at is null)
  );
end $$;

-- ---------------------------------------------------------------------
-- Leaderboard (privacy-safe: nickname + avatar only, opt-in users only)
-- ---------------------------------------------------------------------
create or replace function public.get_leaderboard(p_period text default 'weekly', p_limit int default 20)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  _start date := case when p_period = 'all_time' then '1970-01-01'::date else date_trunc('week', now() at time zone 'UTC')::date end;
  _period text := case when p_period = 'all_time' then 'all_time' else 'weekly' end;
  _uid uuid := (select auth.uid());
begin
  if _uid is null then raise exception 'Please sign in' using errcode = '42501'; end if;
  return jsonb_build_object(
    'period', _period, 'period_start', _start,
    'visible', (select leaderboard_visible from public.profiles where id = _uid),
    'entries', (select coalesce(jsonb_agg(x order by (x ->> 'rank')::int), '[]') from (
        select jsonb_build_object('rank', rank() over (order by le.points desc), 'nickname', p.nickname, 'avatar', p.avatar,
                                  'points', le.points, 'level', private.level_for_points(p.total_points), 'is_me', p.id = _uid) x
        from public.leaderboard_entries le join public.profiles p on p.id = le.user_id
        where le.period = _period and le.period_start = _start and p.leaderboard_visible and p.status = 'active' and le.points > 0
        order by le.points desc limit least(greatest(p_limit, 1), 100)) t),
    'me', (select jsonb_build_object('points', le.points,
             'rank', case when p.leaderboard_visible then (select count(*) + 1 from public.leaderboard_entries o join public.profiles op on op.id = o.user_id
                          where o.period = _period and o.period_start = _start and op.leaderboard_visible and op.status = 'active' and o.points > le.points) end)
           from public.leaderboard_entries le join public.profiles p on p.id = le.user_id
           where le.user_id = _uid and le.period = _period and le.period_start = _start)
  );
end $$;

create or replace function public.mark_all_notifications_read()
returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = (select auth.uid()) and read_at is null;
$$;

-- Notify interested learners when a quiz is published for the first time
create or replace function private.notify_new_quiz()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') and (select auth.uid()) is not null then
    insert into public.notifications (user_id, type, title, body, link, dedupe_key)
    select p.id, 'new_quiz', 'New quiz: ' || new.title, 'A new quiz is ready for you to explore.', '/app/quiz/' || new.id, 'quiz:' || new.id
      from public.profiles p
     where p.account_type = 'student' and p.status = 'active'
       and coalesce((p.notification_prefs ->> 'new_quizzes')::boolean, true)
       and (p.age_group_id is null or not exists (select 1 from public.quiz_age_groups ag where ag.quiz_id = new.id)
            or exists (select 1 from public.quiz_age_groups ag where ag.quiz_id = new.id and ag.age_group_id = p.age_group_id))
    on conflict (user_id, dedupe_key) do nothing;
  end if;
  return new;
end $$;
create trigger quizzes_notify_new after insert or update of status on public.quizzes
  for each row execute function private.notify_new_quiz();

-- ---------------------------------------------------------------------
-- Account deletion (child privacy: right to erasure)
-- ---------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare _uid uuid := (select auth.uid());
begin
  if _uid is null then raise exception 'Please sign in' using errcode = '42501'; end if;
  if private.has_role('admin') and (select count(*) from public.user_roles where role = 'admin') = 1 then
    raise exception 'The last administrator cannot delete their account' using errcode = 'P0001';
  end if;
  delete from auth.users where id = _uid; -- cascades to all learner data
end $$;

grant execute on function public.get_daily_challenge(), public.get_student_dashboard(), public.get_leaderboard(text, int),
  public.mark_all_notifications_read(), public.delete_my_account(), public.get_quiz_details(uuid) to authenticated;
grant execute on function public.get_categories_overview(), public.get_category_quizzes(text) to anon, authenticated;
revoke execute on function public.get_daily_challenge(), public.get_student_dashboard(), public.get_leaderboard(text, int),
  public.mark_all_notifications_read(), public.delete_my_account(), public.get_quiz_details(uuid) from anon, public;
