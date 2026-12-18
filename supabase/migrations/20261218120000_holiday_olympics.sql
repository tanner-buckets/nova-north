-- The holiday party scoreboard: four teams, three medals, one passcode.
--
-- This is not the league. It is a family party scoreboard that borrows this
-- project's database and its anon key, reached from the comma in the address
-- at the top of the home page and from nowhere else. Every object here is
-- named olympics_ and nothing in it touches a league table.
--
-- THE PASSCODE IS NOT IN THIS FILE, and the editor stays locked until it is
-- set. This repository is public and a migration pushed to main is applied to
-- production, so a hash committed here is a hash published here -- and a short
-- word is no work at all to recover from one. Set it once, by hand, in the
-- Supabase SQL editor:
--
--   insert into public.olympics_secret (id, passcode_hash)
--   values (1, extensions.crypt('the passcode', extensions.gen_salt('bf')))
--   on conflict (id) do update set passcode_hash = excluded.passcode_hash;
--
-- With no row there, olympics_check() answers false to everything, which is
-- the right way for this to fail.

create extension if not exists pgcrypto with schema extensions;

-- One row per team. Medal counts only: the points, the ordering and the
-- tie-breaks are worked out in the browser, so changing how a gold is worth
-- three is a page edit rather than a migration.
create table if not exists public.olympics_teams (
  id         text primary key,                 -- blue / yellow / green / red
  name       text not null,
  color      text not null,
  sort       int  not null,
  gold       int  not null default 0 check (gold   >= 0),
  silver     int  not null default 0 check (silver >= 0),
  bronze     int  not null default 0 check (bronze >= 0),
  updated_at timestamptz not null default now()
);

insert into public.olympics_teams (id, name, color, sort) values
  ('blue',   'Blue',   '#4da3ff', 1),
  ('yellow', 'Yellow', '#ffd23f', 2),
  ('green',  'Green',  '#3ddc84', 3),
  ('red',    'Red',    '#ff4d5e', 4)
on conflict (id) do nothing;

-- Anybody may read the scores: three televisions and a phone, none of them
-- signed in to anything. Nobody writes directly -- every change goes through a
-- function that asks for the passcode first.
alter table public.olympics_teams enable row level security;
drop policy if exists "olympics teams are readable" on public.olympics_teams;
create policy "olympics teams are readable" on public.olympics_teams
  for select to anon, authenticated using (true);
grant select on public.olympics_teams to anon, authenticated;
revoke insert, update, delete on public.olympics_teams from anon, authenticated;

-- The passcode, hashed. This is the one table in the project with row level
-- security on and DELIBERATELY NO POLICY: a table with no policy answers
-- nothing to anybody, which is exactly what is wanted of a password table, and
-- the only thing that ever reads it is a security definer function. The house
-- rule that every table gets a policy exists so a table cannot be readable by
-- accident; this is the other end of the same rule, not an exception to it.
create table if not exists public.olympics_secret (
  id            int primary key default 1 check (id = 1),
  passcode_hash text not null
);
alter table public.olympics_secret enable row level security;
revoke all on public.olympics_secret from anon, authenticated;

-- The four functions the phone calls. Each one asks for the passcode first.
create or replace function public.olympics_check(p_code text)
returns boolean language sql stable security definer
set search_path = public, extensions as $$
  select exists (select 1 from olympics_secret where passcode_hash = crypt(p_code, passcode_hash));
$$;

create or replace function public.olympics_adjust(p_code text, p_team text, p_medal text, p_delta int)
returns void language plpgsql security definer
set search_path = public, extensions as $$
begin
  if not olympics_check(p_code) then raise exception 'bad passcode'; end if;
  if p_delta not in (-1, 1) then raise exception 'delta must be 1 or -1'; end if;
  if p_medal = 'gold' then
    update olympics_teams set gold   = greatest(gold   + p_delta, 0), updated_at = now() where id = p_team;
  elsif p_medal = 'silver' then
    update olympics_teams set silver = greatest(silver + p_delta, 0), updated_at = now() where id = p_team;
  elsif p_medal = 'bronze' then
    update olympics_teams set bronze = greatest(bronze + p_delta, 0), updated_at = now() where id = p_team;
  else
    raise exception 'unknown medal %', p_medal;
  end if;
end $$;

create or replace function public.olympics_rename(p_code text, p_team text, p_name text)
returns void language plpgsql security definer
set search_path = public, extensions as $$
begin
  if not olympics_check(p_code) then raise exception 'bad passcode'; end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 30 then
    raise exception 'name must be 1-30 characters';
  end if;
  update olympics_teams set name = trim(p_name), updated_at = now() where id = p_team;
end $$;

create or replace function public.olympics_reset(p_code text)
returns void language plpgsql security definer
set search_path = public, extensions as $$
begin
  if not olympics_check(p_code) then raise exception 'bad passcode'; end if;
  update olympics_teams set gold = 0, silver = 0, bronze = 0, updated_at = now() where true;
end $$;

-- Revoking from public is the half that matters. Postgres grants execute to
-- PUBLIC by default, so granting to anon decides nothing on its own -- the same
-- mistake the two attendance functions carried until 20261208120000. Here anon
-- really is meant to call all four, but through a grant rather than a default.
revoke execute on function public.olympics_check(text)                   from public;
revoke execute on function public.olympics_adjust(text, text, text, int) from public;
revoke execute on function public.olympics_rename(text, text, text)      from public;
revoke execute on function public.olympics_reset(text)                   from public;

grant execute on function public.olympics_check(text)                    to anon, authenticated;
grant execute on function public.olympics_adjust(text, text, text, int)  to anon, authenticated;
grant execute on function public.olympics_rename(text, text, text)       to anon, authenticated;
grant execute on function public.olympics_reset(text)                    to anon, authenticated;

-- Live updates, so a medal awarded on the phone lands on three televisions
-- without anybody refreshing anything.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'olympics_teams'
  ) then
    alter publication supabase_realtime add table public.olympics_teams;
  end if;
end $$;

do $$
begin
  if not exists (select 1 from public.olympics_secret) then
    raise notice 'olympics: no passcode is set, so the editor is locked. Set one in the SQL editor -- see the top of this file.';
  end if;
end $$;
