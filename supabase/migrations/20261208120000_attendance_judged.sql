-- WHETHER SOMEBODY JUDGED IS NOT RECORDED, and the history page has been
-- reporting that as though it were.
--
-- The upload screen asks which judges were there, and the answer never left the
-- browser: ticking a judge set a flag that drew a tag in the list on screen and
-- was dropped on the way to the table. So a judge arrived in `attendance` as a
-- row with played = false, indistinguishable from a player who turned up and
-- did not enter, and attendance_by_day() reported `null::integer as judges` for
-- every live week -- the Judges column was fed only by the imported spreadsheet
-- era, where the sheet counted them by hand.
--
-- The fix is the one `played` already models: record it rather than derive it.
-- Deriving it from the staff roster would be wrong twice over -- a roster member
-- who came to play is not a judge that afternoon, and a judge who has left the
-- roster since would disappear from a Sunday they worked.

-- ---------------------------------------------------------------------------
-- 1. Did they judge
-- ---------------------------------------------------------------------------
alter table public.attendance
  add column judged boolean;

comment on column public.attendance.judged is
  'True for somebody recorded as judging that day. Null means nobody was asked -- the day predates this column, or it was recorded on a screen that does not ask -- and never means no. False is an answer: the question was put and this person did not judge.';

-- Same shape as attendance_played_idx, and for the same read: one count per day
-- across a window of weeks.
create index attendance_judged_idx on public.attendance (attended_on, judged);

-- UPDATE on attendance is granted per column, and this one is not in the list.
-- It needs to be, for the reason `played` does: somebody already recorded for
-- the day has a row, and ignoreDuplicates leaves that row saying nothing about
-- judging. A second upload promoting them is an update, not an insert.
grant update (judged) on public.attendance to authenticated;

-- ---------------------------------------------------------------------------
-- 2. attendance_by_day, with the live era able to answer
-- ---------------------------------------------------------------------------
-- Started from 20261023130000, which is the newest migration naming this
-- function, not from the one that created it. The returned column list is
-- unchanged -- `judges` has been in it since the import -- so this replaces in
-- place and keeps its grants.
--
-- NULL WHERE NOBODY WAS ASKED. A day where no row carries an answer reports
-- null, which is what every week before today looks like and what a day
-- recorded on a screen with no judges question looks like. Counting those as
-- zero would have the page claim nobody judged on a Sunday that certainly had
-- a judge, which is the same mistake `played` was built to avoid.
--
-- Judges stay inside attended_only rather than becoming a third slice of the
-- day. The imported era already works that way -- its judges ARE its
-- attended_only -- and Played plus Attended has to keep summing to Total. A
-- judge who also played is in Played and in Judges, which is the honest answer
-- to two different questions about one person.
create or replace function public.attendance_by_day(
  p_from date default null,
  p_to date default null
)
returns table (
  attended_on date,
  total integer,
  played integer,
  attended_only integer,
  split_unknown integer,
  junior integer,
  senior integer,
  master integer,
  division_unknown integer,
  other_attendees integer,
  judges integer,
  counted_by_hand boolean,
  note text
)
language sql
stable
security definer
set search_path = ''
as $function$
  with live as (
    select
      a.attended_on,
      (count(*))::integer as total,
      (count(*) filter (where a.played is true))::integer as played,
      (count(*) filter (where a.played is false))::integer as attended_only,
      (count(*) filter (where a.played is null))::integer as split_unknown,
      -- Division is worked out as at the day itself, not today. A player who
      -- turned 13 in October was a Junior in September, and the history has to
      -- keep saying so.
      (count(*) filter (where public.division(p.birth_year, a.attended_on) = 'junior'))::integer as junior,
      (count(*) filter (where public.division(p.birth_year, a.attended_on) = 'senior'))::integer as senior,
      (count(*) filter (where public.division(p.birth_year, a.attended_on) = 'master'))::integer as master,
      (count(*) filter (where public.division(p.birth_year, a.attended_on) is null))::integer as division_unknown,
      -- Not coalesced to zero. The whole point of keeping other_attendees
      -- undeletable is that "a professor counted and there were none" is a
      -- different statement from "nobody counted", and coalescing here would
      -- throw that away before the page ever saw it.
      o.headcount as other_attendees,
      case
        when count(*) filter (where a.judged is not null) = 0 then null
        else count(*) filter (where a.judged is true)
      end::integer as judges,
      false as counted_by_hand
    from public.attendance a
    join public.players p on p.player_id = a.player_id
    left join public.other_attendees o on o.attended_on = a.attended_on
    group by a.attended_on, o.headcount
  ),
  imported as (
    select
      h.attended_on,
      (h.players + h.judges)::integer as total,
      h.players::integer as played,
      h.judges::integer as attended_only,
      0::integer as split_unknown,
      0::integer as junior,
      0::integer as senior,
      0::integer as master,
      (h.players + h.judges)::integer as division_unknown,
      h.learn_to_play::integer as other_attendees,
      h.judges::integer as judges,
      true as counted_by_hand
    from public.attendance_history h
    -- The live records win. A Sunday with even one person recorded against it
    -- is reported from attendance, so re-importing cannot overwrite anything a
    -- professor entered.
    where not exists (
      select 1 from public.attendance a where a.attended_on = h.attended_on
    )
  ),
  -- Not named "both": that is a reserved word in Postgres, from
  -- trim(both ... from ...), and will not serve as a CTE name.
  either_era as (
    select * from live
    union all
    select * from imported
  )
  select
    b.attended_on, b.total, b.played, b.attended_only, b.split_unknown,
    b.junior, b.senior, b.master, b.division_unknown, b.other_attendees,
    b.judges, b.counted_by_hand, n.note
  from either_era b
  left join public.league_day_notes n on n.attended_on = b.attended_on
  where public.is_professor()
    and (p_from is null or b.attended_on >= p_from)
    and (p_to is null or b.attended_on <= p_to)
  order by b.attended_on desc;
$function$;

comment on function public.attendance_by_day(date, date) is
  'Professor only. Every league day from both eras: per-player records where they exist, counted-by-hand figures where they do not. judges is null where nobody was asked, and is a count of people also counted in played or attended_only rather than a slice of its own.';

-- ---------------------------------------------------------------------------
-- 3. attendance_on, so one day says who judged it
-- ---------------------------------------------------------------------------
-- A column is being added to the returned row, and a `returns table` column
-- list is part of the signature, so this is a drop and a create. A drop takes
-- the grants with it; they are written again below.
drop function if exists public.attendance_on(date);

create function public.attendance_on(p_day date)
returns table (
  player_id text,
  first_name text,
  last_name text,
  division text,
  played boolean,
  judged boolean,
  source text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select a.player_id, p.first_name, p.last_name,
         public.division(p.birth_year, a.attended_on),
         a.played, a.judged, a.source
  from public.attendance a
  join public.players p on p.player_id = a.player_id
  where public.is_professor() and a.attended_on = p_day
  order by p.first_name, p.last_name;
$function$;

comment on function public.attendance_on(date) is
  'Everybody recorded as present on one day, with their division as at that day. Professor only: full names and division are never public.';

-- FROM PUBLIC, not from anon. Postgres grants EXECUTE to PUBLIC by default on
-- every new function, and revoking it from anon alone leaves that default in
-- place -- anon may still call it through PUBLIC, which is what
-- has_function_privilege() says when you ask. Both of these have been
-- callable by anon since the day they were written. Neither leaks anything,
-- because both bodies test is_professor() and return nothing otherwise, but
-- the grant should say what is true. Same posture as badge_board() and
-- elite_four_opponents().
revoke execute on function public.attendance_on(date) from public;
revoke execute on function public.attendance_on(date) from anon;
grant execute on function public.attendance_on(date) to authenticated;

revoke execute on function public.attendance_by_day(date, date) from public;
revoke execute on function public.attendance_by_day(date, date) from anon;
grant execute on function public.attendance_by_day(date, date) to authenticated;
