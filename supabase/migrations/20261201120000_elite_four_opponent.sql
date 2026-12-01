-- Who the Elite 4 battle was won against.
--
-- A battle is against a person, and until now the record said only that one of
-- the four had been beaten. Which one is the half somebody asks about
-- afterwards -- "has anybody got past Avery this season" is not a question the
-- table could answer.
--
-- The opponent is a PLAYER, not a free-text name. Everybody who can be an
-- Elite 4 member already has a player record: a past Champion has one by
-- definition, and a judge is put on the roster through a screen that either
-- finds their player row or creates it. The handful of roster rows with no
-- player link come from the original seed, where a professor had no player
-- record of their own, and those are a gap the staff screen already nudges
-- somebody to fill rather than a shape this column should bend around.

-- ---------------------------------------------------------------------------
-- The column
-- ---------------------------------------------------------------------------
alter table public.elite_four_wins
  add column defeated_player_id text
    references public.players (player_id) on update cascade;

-- NULLABLE, and the screen is what requires it.
--
-- Every win recorded before today has no opponent and there is no honest value
-- to invent for them, so the column has to admit null. A not-null constraint
-- would mean either refusing to add the column or writing a guess into years of
-- history. The requirement lives on the Trainer Card screen, which will not
-- record a new win without one -- the same split the loyalty product choice
-- makes between what the database permits and what a screen insists on.
comment on column public.elite_four_wins.defeated_player_id is
  'Which Elite 4 member this battle was won against. Null on wins recorded before the column existed; the Trainer Card screen requires one for anything new.';

-- "Has anybody beaten Avery this season" reads this way round, and it is the
-- question the column was added for. Partial, because the old rows are null and
-- nothing ever looks for them.
create index elite_four_wins_defeated_idx
  on public.elite_four_wins (defeated_player_id)
  where defeated_player_id is not null;

-- ---------------------------------------------------------------------------
-- A WARNING FOR THE NEXT DUPLICATE PLAYER MERGE
-- ---------------------------------------------------------------------------
-- elite_four_wins now references players TWICE: player_id, the person who won,
-- and defeated_player_id, the person they beat. Every merge migration so far
-- has walked one `player_id` column per table, and that pattern MISSES this
-- one.
--
-- The failure is at least loud rather than silent -- the merge ends by deleting
-- the duplicate player, and a row still pointing at them through
-- defeated_player_id makes that delete fail on the foreign key. But a merge
-- that fails half way is its own problem, and the Zane merge already showed
-- what forgetting a table costs.
--
-- The next merge needs BOTH:
--   update public.elite_four_wins set player_id = v_keep where player_id = v_dupe;
--   update public.elite_four_wins set defeated_player_id = v_keep
--    where defeated_player_id = v_dupe;
--
-- The second one needs no collision check. The unique constraint is on
-- (player_id, season_year, battle_number) and says nothing about who was
-- beaten, so moving an opponent reference can never collide.

-- ---------------------------------------------------------------------------
-- Who may be named
-- ---------------------------------------------------------------------------
-- A function rather than three queries in page code, so "who counts as an
-- Elite 4 member" is written once. The screen asking the question should not
-- also be the thing that decides the answer -- that is the same reason the
-- division split on the attendance history is a function and not a fetch.
--
-- Two pools, unioned:
--
--   Champions, ever. Anybody with a champion_awards row, from any season. The
--   Elite 4 is drawn from people who have been through it, so last year's
--   Champion is this year's wall.
--
--   Judges. staff rows of kind 'staff' -- the same definition the upload
--   screen's judge list uses -- with a player record.
--
-- RETIRED JUDGES ARE INCLUDED, and that is deliberate. is_active is not
-- filtered: somebody who sat on the Elite 4 last season may have left the
-- roster since, and a record that cannot name them would have a gap nobody can
-- fill. The upload screen excludes them for a different reason -- it is
-- choosing who to pay for being here today -- and that reason does not apply to
-- naming who somebody beat in the past.
--
-- Volunteers are not included. A volunteer is explicitly somebody who helps
-- when they happen to be free rather than a fixture, and the Elite 4 is a
-- fixture.
create function public.elite_four_opponents()
returns table (
  player_id text,
  first_name text,
  last_name text,
  is_champion boolean,
  is_judge boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not public.is_professor() then
    raise exception 'Only a professor may read the Elite 4 opponent list';
  end if;

  return query
  with champions as (
    select distinct c.player_id from public.champion_awards c
  ),
  judges as (
    select distinct s.player_id
      from public.staff s
     where s.kind = 'staff'
       and s.player_id is not null
  )
  select
    p.player_id,
    p.first_name,
    p.last_name,
    exists (select 1 from champions ch where ch.player_id = p.player_id),
    exists (select 1 from judges j where j.player_id = p.player_id)
  from public.players p
  where exists (select 1 from champions ch where ch.player_id = p.player_id)
     or exists (select 1 from judges j where j.player_id = p.player_id)
  order by p.first_name, p.last_name;
end;
$function$;

comment on function public.elite_four_opponents() is
  'Professor only. Everybody who may be named as an Elite 4 member: every past Champion, and every staff roster member with a player record, retired ones included. Carries no birth year and no division.';

-- Postgres grants EXECUTE to PUBLIC by default, so the grant below is not what
-- decides who may call this -- without the revoke, anon can. The is_professor()
-- guard inside would refuse them anyway, but a function that reads player names
-- should not be reachable by a role with no business asking.
revoke execute on function public.elite_four_opponents() from public;
grant execute on function public.elite_four_opponents() to authenticated;
