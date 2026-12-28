-- The holiday scoreboard is taken down.
--
-- It was a family party on one afternoon in December, behind the comma in the
-- home page address, and the party is over. The pages are gone from the
-- repository in the same change as this file, so these four functions and two
-- tables answer nothing to nobody and are only a passcode hash and four rows
-- of medal counts sitting in a production database.
--
-- THIS DROPS RATHER THAN RETIRES, AND THAT IS NOT THE RULE BEING BROKEN. Void
-- never edit, retire never delete, is a rule about league records: a prize
-- point, a badge, a Sunday somebody turned up. Nobody's history is in here.
-- These tables were never part of the league, nothing references them, and
-- `olympics_secret` holds a bcrypt hash of a word a family typed into a phone
-- -- which is a thing to remove when it stops being used, not a thing to keep
-- for the record.
--
-- Putting the board back next December is re-running 20261218120000 and
-- setting the passcode again by hand, which is what that file already says to
-- do and takes about a minute.

-- Realtime first. Dropping a table takes it out of a publication anyway, but
-- doing it here says plainly that the subscription is going, and the guard
-- means this does not fail on a database where the publication never got it.
do $$
begin
  if exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'olympics_teams'
  ) then
    alter publication supabase_realtime drop table public.olympics_teams;
  end if;
end
$$;

-- The functions before the tables they read, so nothing is left pointing at a
-- table that has gone.
drop function if exists public.olympics_check(text);
drop function if exists public.olympics_adjust(text, text, text, int);
drop function if exists public.olympics_rename(text, text, text);
drop function if exists public.olympics_reset(text);

drop table if exists public.olympics_teams;
drop table if exists public.olympics_secret;

-- pgcrypto STAYS, and the fact that no migration of ours uses it any more is
-- not a reason to drop it. It lives in the `extensions` schema, which is
-- Supabase's and not this project's, and the platform's own auth hashes
-- passwords with it. 20261218120000 created it `if not exists`, which means it
-- may well have been there first; dropping it to tidy up after the one feature
-- we know about is how sign-in stops working for every professor.
