-- Islamic-accuracy rule: a question cannot leave draft without an explanation and
-- a genuine source reference, and matching answers must be unambiguous.
create or replace function private.question_problems(_qid uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  q public.questions%rowtype;
  n_opts int; n_correct int; n_bad_match int; n_distinct_match int; n_blank int;
  problems text[] := '{}';
begin
  select * into q from public.questions where id = _qid;
  if q.id is null then return array['Question not found']; end if;
  select count(*), count(*) filter (where is_correct),
         count(*) filter (where match_text is null or trim(match_text) = ''),
         count(distinct lower(trim(match_text))) filter (where match_text is not null and trim(match_text) <> ''),
         count(*) filter (where trim(text) = '')
    into n_opts, n_correct, n_bad_match, n_distinct_match, n_blank
    from public.answer_options where question_id = _qid;

  if char_length(trim(coalesce(q.reference, ''))) < 3 then
    problems := array_append(problems, 'Add a source reference (e.g. a Qur''an ayah or hadith collection and number)'::text);
  end if;
  if char_length(trim(coalesce(q.explanation, ''))) < 3 then
    problems := array_append(problems, 'Add an explanation learners will see after answering'::text);
  end if;
  if n_blank > 0 then problems := array_append(problems, 'Options cannot be empty'::text); end if;

  case q.type
    when 'single_choice', 'arabic_completion' then
      if n_opts < 2 then problems := array_append(problems, 'Needs at least 2 options'::text); end if;
      if n_correct <> 1 then problems := array_append(problems, 'Needs exactly 1 correct option'::text); end if;
    when 'true_false' then
      if n_opts <> 2 then problems := array_append(problems, 'True/false needs exactly 2 options'::text); end if;
      if n_correct <> 1 then problems := array_append(problems, 'Needs exactly 1 correct option'::text); end if;
    when 'multiple_choice' then
      if n_opts < 3 then problems := array_append(problems, 'Needs at least 3 options'::text); end if;
      if n_correct < 1 then problems := array_append(problems, 'Needs at least 1 correct option'::text); end if;
    when 'fill_blank' then
      if n_opts < 1 then problems := array_append(problems, 'Needs at least 1 accepted answer'::text); end if;
      if n_correct <> n_opts then problems := array_append(problems, 'All fill-in answers must be marked as accepted'::text); end if;
    when 'matching' then
      if n_opts < 2 then problems := array_append(problems, 'Needs at least 2 pairs'::text); end if;
      if n_bad_match > 0 then problems := array_append(problems, 'Every pair needs a matching value'::text); end if;
      if n_bad_match = 0 and n_distinct_match <> n_opts then problems := array_append(problems, 'Matching values must all be different'::text); end if;
  end case;
  return problems;
end $$;
revoke execute on function private.question_problems(uuid) from public, anon, authenticated;
