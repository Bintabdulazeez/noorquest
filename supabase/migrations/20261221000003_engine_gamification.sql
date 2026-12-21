-- =====================================================================
-- Noor Quest — Attempts, results, gamification, families, notifications
-- =====================================================================

create type public.attempt_status as enum ('in_progress', 'submitted');
create type public.points_reason as enum ('quiz_correct', 'quiz_completion', 'quiz_pass', 'perfect_score',
  'daily_challenge', 'weekly_goal', 'streak_milestone', 'badge', 'admin_adjustment');
create type public.badge_tier as enum ('bronze', 'silver', 'gold');

-- ---------------------------------------------------------------------
-- Families (needed by RLS predicates below)
-- ---------------------------------------------------------------------
create table public.parent_child_links (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid not null references public.profiles (id) on delete cascade,
  child_id   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (parent_id, child_id),
  check (parent_id <> child_id)
);
create index parent_child_links_child_idx on public.parent_child_links (child_id);

create table public.link_codes (
  code       text primary key check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  child_id   uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);
create index link_codes_child_idx on public.link_codes (child_id);

create table public.link_attempts (
  id           bigint generated always as identity primary key,
  parent_id    uuid not null references public.profiles (id) on delete cascade,
  success      boolean not null,
  attempted_at timestamptz not null default now()
);
create index link_attempts_parent_idx on public.link_attempts (parent_id, attempted_at desc);

create or replace function private.is_parent_of(_child uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.parent_child_links
                 where parent_id = (select auth.uid()) and child_id = _child);
$$;
revoke all on function private.is_parent_of(uuid) from public;
grant execute on function private.is_parent_of(uuid) to authenticated;

-- Linked parents may read their children's profiles
create policy "parents read linked child profiles" on public.profiles
  for select to authenticated using ((select private.is_parent_of(id)));

-- ---------------------------------------------------------------------
-- Daily challenges (needed by attempts FK)
-- ---------------------------------------------------------------------
create table public.daily_challenges (
  id             uuid primary key default gen_random_uuid(),
  challenge_date date not null,
  age_group_id   smallint references public.age_groups (id) on delete cascade,
  quiz_id        uuid not null references public.quizzes (id) on delete cascade,
  bonus_points   smallint not null default 30 check (bonus_points between 0 and 1000),
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  unique nulls not distinct (challenge_date, age_group_id)
);
create index daily_challenges_date_idx on public.daily_challenges (challenge_date desc);

-- ---------------------------------------------------------------------
-- Attempts. Questions are snapshotted so history stays accurate after edits.
-- ---------------------------------------------------------------------
create table public.quiz_attempts (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  quiz_id            uuid not null references public.quizzes (id) on delete cascade,
  status             public.attempt_status not null default 'in_progress',
  attempt_number     smallint not null default 1,
  daily_challenge_id uuid references public.daily_challenges (id) on delete set null,
  quiz_snapshot      jsonb not null,
  started_at         timestamptz not null default now(),
  expires_at         timestamptz,
  submitted_at       timestamptz,
  created_at         timestamptz not null default now()
);
create unique index quiz_attempts_one_open_idx on public.quiz_attempts (user_id, quiz_id) where status = 'in_progress';
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, created_at desc);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id, status);

create table public.attempt_questions (
  attempt_id   uuid not null references public.quiz_attempts (id) on delete cascade,
  position     smallint not null,
  question_id  uuid not null,
  snapshot     jsonb not null,
  option_order uuid[] not null default '{}',
  match_choices text[] not null default '{}',
  primary key (attempt_id, position),
  unique (attempt_id, question_id)
);
create index attempt_questions_question_idx on public.attempt_questions (question_id);

create table public.student_answers (
  id          uuid primary key default gen_random_uuid(),
  attempt_id  uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id uuid not null,
  answer      jsonb not null,
  is_correct  boolean,
  locked      boolean not null default false,
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);
create index student_answers_question_idx on public.student_answers (question_id, is_correct);

create table public.quiz_results (
  attempt_id         uuid primary key references public.quiz_attempts (id) on delete cascade,
  user_id            uuid not null references public.profiles (id) on delete cascade,
  quiz_id            uuid not null references public.quizzes (id) on delete cascade,
  category_id        uuid not null references public.categories (id) on delete cascade,
  total_questions    smallint not null,
  correct_count      smallint not null,
  incorrect_count    smallint not null,
  unanswered_count   smallint not null,
  percentage         numeric(5, 2) not null check (percentage between 0 and 100),
  passed             boolean not null,
  time_taken_seconds integer not null,
  points_earned      integer not null default 0,
  rewards            jsonb not null default '{}'::jsonb,
  created_at         timestamptz not null default now()
);
create index quiz_results_user_idx on public.quiz_results (user_id, created_at desc);
create index quiz_results_quiz_idx on public.quiz_results (quiz_id);
create index quiz_results_category_idx on public.quiz_results (category_id, user_id);
create index quiz_results_created_idx on public.quiz_results (created_at);

-- ---------------------------------------------------------------------
-- Gamification
-- ---------------------------------------------------------------------
create table public.points_transactions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  amount      integer not null check (amount between -100000 and 100000),
  reason      public.points_reason not null,
  ref_id      text not null,
  description text not null default '',
  created_at  timestamptz not null default now(),
  unique (user_id, reason, ref_id) -- prevents double awarding
);
create index points_transactions_user_idx on public.points_transactions (user_id, created_at desc);

create table public.badges (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name          text not null check (char_length(name) between 2 and 80),
  description   text not null default '' check (char_length(description) <= 500),
  icon          text not null default 'award' check (icon ~ '^[a-z0-9-]{2,40}$'),
  tier          public.badge_tier not null default 'bronze',
  criteria      jsonb not null,
  points_reward smallint not null default 0 check (points_reward between 0 and 1000),
  is_active     boolean not null default true,
  sort_order    smallint not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint badge_criteria_shape check (
    criteria ? 'type' and criteria ? 'threshold'
    and criteria ->> 'type' in ('quizzes_completed', 'category_quizzes', 'streak', 'perfect_scores', 'total_points', 'daily_challenges', 'quizzes_passed')
    and (criteria ->> 'threshold')::int between 1 and 100000
  )
);
create trigger badges_touch before update on public.badges
  for each row execute function private.touch_updated_at();
create trigger audit_badges after insert or update or delete on public.badges
  for each row execute function private.audit_row_change();

create table public.student_badges (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  badge_id   uuid not null references public.badges (id) on delete cascade,
  awarded_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create table public.learning_streaks (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  current_streak     integer not null default 0,
  longest_streak     integer not null default 0,
  last_activity_date date,
  updated_at         timestamptz not null default now()
);

create table public.challenge_attempts (
  id             uuid primary key default gen_random_uuid(),
  challenge_id   uuid not null references public.daily_challenges (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  attempt_id     uuid not null unique references public.quiz_attempts (id) on delete cascade,
  completed_at   timestamptz not null default now(),
  points_awarded integer not null default 0,
  unique (challenge_id, user_id)
);
create index challenge_attempts_user_idx on public.challenge_attempts (user_id, completed_at desc);

create table public.leaderboard_entries (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  period       text not null check (period in ('weekly', 'all_time')),
  period_start date not null,
  points       integer not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (user_id, period, period_start)
);
create index leaderboard_rank_idx on public.leaderboard_entries (period, period_start, points desc);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null check (type in ('daily_challenge', 'achievement', 'milestone', 'parent_summary', 'new_quiz', 'system')),
  title      text not null check (char_length(title) <= 140),
  body       text not null default '' check (char_length(body) <= 1000),
  link       text check (link is null or link ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  dedupe_key text,
  read_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- ---------------------------------------------------------------------
-- RLS. Writes to attempts/results/points happen only via RPCs.
-- ---------------------------------------------------------------------
alter table public.parent_child_links enable row level security;
alter table public.link_codes enable row level security;
alter table public.link_attempts enable row level security;
alter table public.daily_challenges enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.attempt_questions enable row level security;
alter table public.student_answers enable row level security;
alter table public.quiz_results enable row level security;
alter table public.points_transactions enable row level security;
alter table public.badges enable row level security;
alter table public.student_badges enable row level security;
alter table public.learning_streaks enable row level security;
alter table public.challenge_attempts enable row level security;
alter table public.leaderboard_entries enable row level security;
alter table public.notifications enable row level security;

create policy "family members see their links" on public.parent_child_links
  for select to authenticated using (parent_id = (select auth.uid()) or child_id = (select auth.uid()) or (select private.is_admin()));
create policy "children see own codes" on public.link_codes
  for select to authenticated using (child_id = (select auth.uid()));
-- link_attempts: no policies (internal)

create policy "challenges readable" on public.daily_challenges
  for select to authenticated using (true);
create policy "admins manage challenges" on public.daily_challenges
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "own, child or admin attempts" on public.quiz_attempts
  for select to authenticated using (
    user_id = (select auth.uid()) or (select private.is_parent_of(user_id)) or (select private.is_admin()));
-- attempt_questions holds answer keys: admin-only direct read.
create policy "admins read attempt questions" on public.attempt_questions
  for select to authenticated using ((select private.is_admin()));
create policy "own answers" on public.student_answers
  for select to authenticated using (
    exists (select 1 from public.quiz_attempts a where a.id = attempt_id
            and (a.user_id = (select auth.uid()) or (select private.is_admin()))));
create policy "own, child or admin results" on public.quiz_results
  for select to authenticated using (
    user_id = (select auth.uid()) or (select private.is_parent_of(user_id)) or (select private.is_admin()));
create policy "own, child or admin points" on public.points_transactions
  for select to authenticated using (
    user_id = (select auth.uid()) or (select private.is_parent_of(user_id)) or (select private.is_admin()));

create policy "active badges readable" on public.badges
  for select to authenticated using (is_active or (select private.is_admin()));
create policy "admins manage badges" on public.badges
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "own, child or admin student badges" on public.student_badges
  for select to authenticated using (
    user_id = (select auth.uid()) or (select private.is_parent_of(user_id)) or (select private.is_admin()));
create policy "own, child or admin streaks" on public.learning_streaks
  for select to authenticated using (
    user_id = (select auth.uid()) or (select private.is_parent_of(user_id)) or (select private.is_admin()));
create policy "own challenge attempts" on public.challenge_attempts
  for select to authenticated using (
    user_id = (select auth.uid()) or (select private.is_parent_of(user_id)) or (select private.is_admin()));
-- Leaderboard rows are only exposed (anonymised) through get_leaderboard().
create policy "own leaderboard rows" on public.leaderboard_entries
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));

create policy "own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own notifications read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Remove direct write privileges for API roles on engine/gamification tables.
revoke insert, update, delete on public.parent_child_links, public.link_codes, public.link_attempts,
  public.quiz_attempts, public.attempt_questions, public.student_answers, public.quiz_results,
  public.points_transactions, public.student_badges, public.learning_streaks, public.challenge_attempts,
  public.leaderboard_entries, public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke all on public.parent_child_links, public.link_codes, public.link_attempts, public.daily_challenges,
  public.quiz_attempts, public.attempt_questions, public.student_answers, public.quiz_results,
  public.points_transactions, public.badges, public.student_badges, public.learning_streaks,
  public.challenge_attempts, public.leaderboard_entries, public.notifications from anon;

-- Under-13s can only become visible on leaderboards once a parent has verified the account.
create or replace function private.guard_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare _max smallint;
begin
  if (select auth.uid()) = new.id and new.leaderboard_visible and not old.leaderboard_visible then
    select coalesce(max_age, 99) into _max from public.age_groups where id = new.age_group_id;
    if new.account_type = 'student' and coalesce(_max, 99) < 13 and old.parental_consent <> 'parent_verified' then
      raise exception 'A linked parent must enable leaderboards for learners under 13';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function private.guard_profile_update();
