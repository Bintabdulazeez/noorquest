-- =====================================================================
-- Noor Quest — Educational content
-- =====================================================================

create type public.difficulty_level as enum ('beginner', 'easy', 'intermediate', 'advanced', 'expert');
create type public.quiz_status as enum ('draft', 'published', 'archived');
create type public.quiz_mode as enum ('test', 'practice');
create type public.feedback_mode as enum ('end_of_quiz', 'immediate');
create type public.question_type as enum ('single_choice', 'multiple_choice', 'true_false', 'fill_blank', 'matching', 'arabic_completion');
create type public.content_status as enum ('draft', 'under_review', 'approved', 'published', 'archived');

-- ---------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name        text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  icon        text not null default 'book-open' check (icon ~ '^[a-z0-9-]{2,40}$'),
  accent      text not null default 'purple' check (accent in ('purple', 'gold', 'pink', 'plum')),
  image_path  text check (image_path is null or char_length(image_path) <= 300),
  sort_order  smallint not null default 0,
  is_archived boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger categories_touch before update on public.categories
  for each row execute function private.touch_updated_at();

create table public.subcategories (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  slug        text not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  name        text not null check (char_length(name) between 2 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  sort_order  smallint not null default 0,
  is_archived boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (category_id, slug)
);
create index subcategories_category_idx on public.subcategories (category_id, sort_order);
create trigger subcategories_touch before update on public.subcategories
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------
create table public.quizzes (
  id                  uuid primary key default gen_random_uuid(),
  category_id         uuid not null references public.categories (id) on delete restrict,
  subcategory_id      uuid references public.subcategories (id) on delete set null,
  title               text not null check (char_length(title) between 3 and 140),
  description         text not null default '' check (char_length(description) <= 2000),
  difficulty          public.difficulty_level not null default 'beginner',
  status              public.quiz_status not null default 'draft',
  mode                public.quiz_mode not null default 'test',
  feedback_mode       public.feedback_mode not null default 'end_of_quiz',
  question_count      smallint check (question_count is null or question_count between 1 and 100),
  time_limit_seconds  integer check (time_limit_seconds is null or time_limit_seconds between 30 and 7200),
  passing_score       smallint not null default 60 check (passing_score between 0 and 100),
  shuffle_questions   boolean not null default true,
  shuffle_options     boolean not null default true,
  show_explanations   boolean not null default true,
  allow_retry         boolean not null default true,
  max_attempts        smallint check (max_attempts is null or max_attempts between 1 and 100),
  scholarly_approach  text check (scholarly_approach is null or char_length(scholarly_approach) <= 300),
  estimated_minutes   smallint not null default 5 check (estimated_minutes between 1 and 180),
  cover_image_path    text check (cover_image_path is null or char_length(cover_image_path) <= 300),
  created_by          uuid references public.profiles (id) on delete set null,
  published_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- Correct answers may only be revealed mid-quiz in practice mode.
  constraint immediate_feedback_only_in_practice check (feedback_mode = 'end_of_quiz' or mode = 'practice')
);
create index quizzes_category_idx on public.quizzes (category_id, status, difficulty);
create index quizzes_published_idx on public.quizzes (status, published_at desc);
create trigger quizzes_touch before update on public.quizzes
  for each row execute function private.touch_updated_at();

create table public.quiz_age_groups (
  quiz_id      uuid not null references public.quizzes (id) on delete cascade,
  age_group_id smallint not null references public.age_groups (id) on delete cascade,
  primary key (quiz_id, age_group_id)
);
create index quiz_age_groups_age_idx on public.quiz_age_groups (age_group_id);

-- ---------------------------------------------------------------------
create table public.questions (
  id               uuid primary key default gen_random_uuid(),
  category_id      uuid not null references public.categories (id) on delete restrict,
  subcategory_id   uuid references public.subcategories (id) on delete set null,
  type             public.question_type not null,
  prompt           text not null check (char_length(prompt) between 3 and 1000),
  prompt_arabic    text check (prompt_arabic is null or char_length(prompt_arabic) <= 1000),
  explanation      text not null default '' check (char_length(explanation) <= 2000),
  reference        text check (reference is null or char_length(reference) <= 500),
  difficulty       public.difficulty_level not null default 'beginner',
  status           public.content_status not null default 'draft',
  image_path       text check (image_path is null or char_length(image_path) <= 300),
  audio_path       text check (audio_path is null or char_length(audio_path) <= 300),
  review_notes     text check (review_notes is null or char_length(review_notes) <= 1000),
  created_by       uuid references public.profiles (id) on delete set null,
  reviewed_by      uuid references public.profiles (id) on delete set null,
  reviewed_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index questions_category_idx on public.questions (category_id, status);
create index questions_status_idx on public.questions (status, updated_at desc);
create trigger questions_touch before update on public.questions
  for each row execute function private.touch_updated_at();

create table public.answer_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 300),
  is_arabic   boolean not null default false,
  is_correct  boolean not null default false,
  match_text  text check (match_text is null or char_length(match_text) between 1 and 300),
  position    smallint not null default 0
);
create index answer_options_question_idx on public.answer_options (question_id, position);

create table public.quiz_questions (
  quiz_id     uuid not null references public.quizzes (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  position    smallint not null default 0,
  primary key (quiz_id, question_id)
);
create index quiz_questions_question_idx on public.quiz_questions (question_id);
create index quiz_questions_order_idx on public.quiz_questions (quiz_id, position);

-- ---------------------------------------------------------------------
-- Question validation (shape rules per type)
-- ---------------------------------------------------------------------
create or replace function private.question_problems(_qid uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  q public.questions%rowtype;
  n_opts int; n_correct int; n_bad_match int;
  problems text[] := '{}';
begin
  select * into q from public.questions where id = _qid;
  if q.id is null then return array['Question not found']; end if;
  select count(*), count(*) filter (where is_correct),
         count(*) filter (where match_text is null or trim(match_text) = '')
    into n_opts, n_correct, n_bad_match
    from public.answer_options where question_id = _qid;

  case q.type
    when 'single_choice', 'arabic_completion' then
      if n_opts < 2 then problems := problems || 'Needs at least 2 options'; end if;
      if n_correct <> 1 then problems := problems || 'Needs exactly 1 correct option'; end if;
    when 'true_false' then
      if n_opts <> 2 then problems := problems || 'True/false needs exactly 2 options'; end if;
      if n_correct <> 1 then problems := problems || 'Needs exactly 1 correct option'; end if;
    when 'multiple_choice' then
      if n_opts < 3 then problems := problems || 'Needs at least 3 options'; end if;
      if n_correct < 1 then problems := problems || 'Needs at least 1 correct option'; end if;
    when 'fill_blank' then
      if n_opts < 1 then problems := problems || 'Needs at least 1 accepted answer'; end if;
      if n_correct <> n_opts then problems := problems || 'All fill-in answers must be marked as accepted'; end if;
    when 'matching' then
      if n_opts < 2 then problems := problems || 'Needs at least 2 pairs'; end if;
      if n_bad_match > 0 then problems := problems || 'Every pair needs a matching value'; end if;
  end case;
  return problems;
end $$;

-- Enforce validity when a question leaves draft, and set reviewer metadata.
create or replace function private.guard_question_status()
returns trigger language plpgsql security definer set search_path = '' as $$
declare probs text[];
begin
  if new.status in ('under_review', 'approved', 'published')
     and (tg_op = 'INSERT' or new.status is distinct from old.status) then
    probs := private.question_problems(new.id);
    -- On INSERT options don't exist yet; only validate updates.
    if tg_op = 'UPDATE' and array_length(probs, 1) > 0 then
      raise exception 'Question is not valid: %', array_to_string(probs, '; ');
    end if;
  end if;
  if tg_op = 'UPDATE' and new.status in ('approved', 'published') and old.status not in ('approved', 'published') then
    new.reviewed_by := coalesce((select auth.uid()), new.reviewed_by);
    new.reviewed_at := now();
  end if;
  return new;
end $$;
create trigger questions_status_guard before insert or update on public.questions
  for each row execute function private.guard_question_status();

-- A quiz can only be published with at least one approved question.
create or replace function private.guard_quiz_publish()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if not exists (
      select 1 from public.quiz_questions qq join public.questions q on q.id = qq.question_id
      where qq.quiz_id = new.id and q.status in ('approved', 'published')
    ) then
      raise exception 'A quiz needs at least one approved question before it can be published';
    end if;
    new.published_at := coalesce(new.published_at, now());
    update public.questions q set status = 'published'
      from public.quiz_questions qq
      where qq.quiz_id = new.id and qq.question_id = q.id and q.status = 'approved';
  end if;
  return new;
end $$;
create trigger quizzes_publish_guard before insert or update on public.quizzes
  for each row execute function private.guard_quiz_publish();

-- Audit triggers
create trigger audit_categories after insert or update or delete on public.categories
  for each row execute function private.audit_row_change();
create trigger audit_subcategories after insert or update or delete on public.subcategories
  for each row execute function private.audit_row_change();
create trigger audit_quizzes after insert or update or delete on public.quizzes
  for each row execute function private.audit_row_change();
create trigger audit_questions after insert or update or delete on public.questions
  for each row execute function private.audit_row_change();

-- ---------------------------------------------------------------------
-- RLS
-- Students never read questions/answer_options directly: quiz content is
-- served through SECURITY DEFINER RPCs that strip answers & explanations.
-- ---------------------------------------------------------------------
alter table public.categories enable row level security;
alter table public.subcategories enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_age_groups enable row level security;
alter table public.questions enable row level security;
alter table public.answer_options enable row level security;
alter table public.quiz_questions enable row level security;

create policy "categories are public" on public.categories
  for select to anon, authenticated using (not is_archived or (select private.is_staff()));
create policy "admins manage categories" on public.categories
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "subcategories are public" on public.subcategories
  for select to anon, authenticated using (not is_archived or (select private.is_staff()));
create policy "admins manage subcategories" on public.subcategories
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "published quizzes are public" on public.quizzes
  for select to anon, authenticated using (status = 'published' or (select private.is_staff()));
create policy "admins manage quizzes" on public.quizzes
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "quiz age groups readable" on public.quiz_age_groups
  for select to anon, authenticated using (
    (select private.is_staff()) or exists (select 1 from public.quizzes q where q.id = quiz_id and q.status = 'published'));
create policy "admins manage quiz age groups" on public.quiz_age_groups
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "staff read questions" on public.questions
  for select to authenticated using ((select private.is_staff()));
create policy "admins manage questions" on public.questions
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "staff read options" on public.answer_options
  for select to authenticated using ((select private.is_staff()));
create policy "admins manage options" on public.answer_options
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "staff read quiz questions" on public.quiz_questions
  for select to authenticated using ((select private.is_staff()));
create policy "admins manage quiz questions" on public.quiz_questions
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

revoke all on public.questions, public.answer_options, public.quiz_questions from anon;
revoke insert, update, delete on public.categories, public.subcategories, public.quizzes, public.quiz_age_groups from anon;

-- ---------------------------------------------------------------------
-- Storage: content media (admin upload, public read). No SVG (XSS risk).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('content-media', 'content-media', true, 5242880,
        array['image/png', 'image/jpeg', 'image/webp', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav'])
on conflict (id) do nothing;

create policy "content media public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'content-media');
create policy "admins upload content media" on storage.objects
  for insert to authenticated with check (bucket_id = 'content-media' and (select private.is_admin()));
create policy "admins update content media" on storage.objects
  for update to authenticated using (bucket_id = 'content-media' and (select private.is_admin()));
create policy "admins delete content media" on storage.objects
  for delete to authenticated using (bucket_id = 'content-media' and (select private.is_admin()));
