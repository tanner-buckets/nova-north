# LoCo League

Database and website for the LoCo League, a trading card game
league that plays Sundays at 2:30 PM at Continental Cards Tournament Location,
21140 Ashburn Crossing Dr #110, Ashburn, VA 20147.

Read `CLAUDE.md` before changing anything — it is constraints, not suggestions.
`docs/SCHEMA.md` is the data design for every phase.

---

## Read this first: migrations deploy themselves

The Supabase GitHub integration is enabled. **A migration file merged to `main` is
applied to the production database immediately. There is no confirmation step.**

- Review migration SQL **before it is committed**, not before it is deployed.
- Never edit a migration that has already been pushed. Write a new one.
- Never commit a migration that is a work in progress.

### Validating a migration before you commit it

Paste the file into the Supabase SQL Editor wrapped in a transaction:

```sql
begin;

-- paste the whole migration here

rollback;
```

Postgres runs all of it, then throws it away. A syntax error, a bad constraint or
a policy that cannot be created surfaces with a line number, and nothing persists.

Do **not** swap `rollback` for `commit` to apply it by hand. Supabase records
applied migrations in `supabase_migrations.schema_migrations`, and a manual run
does not update that table — so the next push would try to create the same objects
again and fail. Let the integration apply it.

**A transaction proves it parses; it does not prove it is right.** The prize
pack migration was checked a second way: run it against a throwaway Postgres
outside the browser, insert a few weeks of fixture rows, and assert what the
read functions return. That is what caught the things a syntax check cannot —
whether the running total lands where it should, whether the rate skips the
weeks a series did not go out, whether a column that must not be writable from
a browser really is not. Any in-process Postgres does; PGlite needs no Docker.

Only four things have to be stubbed, because they come from Supabase rather
than from this schema: the `anon` and `authenticated` roles, `auth.users`,
`auth.uid()`, and `is_professor()`. **Nothing is added to this repository** —
the harness lives in a scratch directory outside it, and it is a check worth
running for any migration carrying a function somebody will read numbers off.

### Backing up the database

Take one before every merge to `main` that carries a migration. That is the
moment the schema changes with no confirmation step, and the only moment a
backup is worth more than it costs to take.

**The backup file is the most sensitive thing this project produces.** It holds
every player's full name and birth year in plain text, and most players are
children. It never goes in this repository — this repository is public, and
`.gitignore` deliberately does not blanket-ignore `*.sql` because migrations are
`.sql` and tracked. Keep it outside, in `C:\Users\Tanner\Backups\nova-north\`.

#### Once: get `pg_dump`

It has to be at least the server's version. Supabase is on **Postgres 17.6**
(`supabase/.temp/postgres-version` says which), so install 17 or newer.

Do **not** reach for `supabase db dump`: it runs `pg_dump` inside a container
and needs Docker Desktop, which is a lot of machinery for one command.

*Either* download the binaries with no installer at all, from
[EDB's binaries page](https://www.enterprisedb.com/download-postgresql-binaries) —
take the **Windows x86-64** link under version 17 and unzip it to
`C:\Tools\pgsql17`. Nothing is installed, no service runs, no admin rights are
needed, and deleting the folder undoes it.

*Or* `winget install PostgreSQL.PostgreSQL.17` and, at the wizard's **Select
Components** step, untick *PostgreSQL Server*, *pgAdmin 4* and *Stack Builder*,
leaving only **Command Line Tools**. Left ticked, the server installs as an
auto-starting Windows service you will never use.

#### Once: get the connection string

Supabase dashboard → **Connect** → **Session pooler**, port **5432**. Note the
host and the username; the username carries the project ref, like
`postgres.abcdefgh`.

**Not** the transaction pooler on 6543. `pg_dump` cannot run through a
transaction pooler, and the failure is obscure rather than obvious.

#### Each time

```powershell
$PG     = "C:\Tools\pgsql17\bin"
$OUT    = "C:\Users\Tanner\Backups\nova-north"
$HOSTNAME = "aws-0-<region>.pooler.supabase.com"   # from Connect
$USERNAME = "postgres.<project-ref>"               # from Connect

# Typed, never pasted into the command. An argument is visible in the process
# list and lands in PowerShell history; what Read-Host takes is in neither, and
# the variable dies with the window.
$env:PGPASSWORD = Read-Host "Database password"

$stamp = Get-Date -Format "yyyy-MM-dd-HHmm"
& "$PG\pg_dump.exe" `
  --host=$HOSTNAME --port=5432 --username=$USERNAME --dbname=postgres `
  --format=custom --schema=public --no-owner --no-privileges `
  --file="$OUT\$stamp.dump"

Remove-Item Env:\PGPASSWORD
```

`--format=custom` is compressed and lets `pg_restore` pull back one table
instead of all of them. `--no-owner --no-privileges` means it restores into a
project whose roles are not identical to this one's, which is the situation you
are in on the day you actually need it.

#### Check it, every time

A dump that failed halfway still leaves a file. Size alone proves nothing:

```powershell
& "$PG\pg_restore.exe" --list "$OUT\$stamp.dump" |
  Select-String "TABLE DATA" | Measure-Object -Line
```

That counts the tables carrying rows. It should be in the twenties and should
not drop between one backup and the next.

#### What this does not cover

- **The storage buckets.** `badge-art`, `gallery`, `prize-art` and `deck-lists`
  are object storage, not rows. A database backup holds the paths and not the
  files, so the gallery photographs and professor-uploaded badge art need a copy
  of their own.
- **`auth.users`**, the professor logins, which are outside `public`. They are
  recreatable by inviting people again; the league's data is not.
- **The schema**, which is not a gap: `supabase/migrations/` is the schema, in
  git, and that is the whole point of the migration rule above. What cannot be
  rebuilt from this repository is the rows.

#### Prove it once

A backup nobody has restored is a file, not a backup. Once, make a throwaway
Supabase project and `pg_restore` into it. The day you need this is not the day
to discover the flags were wrong.

#### Keep few

Each file is a list of children's names. Keep the last handful, delete the rest,
and do not sync the folder anywhere you would not put the database itself.

---

## Build phases

Schema comes before pages. Building UI against mocked data means rebuilding it
against real functions and policies later. All seven phases are built.

| Phase | Work | State |
|---|---|---|
| 1 | Reference tables: `earning_actions`, `prize_items`, `releases`, `loyalty_tiers` | done |
| 2 | People and consent: `players`, `professors`, `consent_log`, visibility helpers | done |
| 3 | Points and attendance: `attendance`, `point_ledger`, consent expiry | done |
| 4 | Events and registration | done |
| 5 | Public pages, built against the real tables | done |
| 6 | Professor screens, including TDF upload | done |
| 7 | Printable lists for the store and the desk | done |

Running alongside phase 1: a minimal static shell on GitHub Pages — one page and a
nav — to prove the deploy chain works while nothing is at stake. It does not grow
into the full site before phase 5.

Full detail, including the consent model, is in `CLAUDE.md`.

---

## Layout

```
CLAUDE.md             project rules
docs/SCHEMA.md        data design, all phases
supabase/migrations/  schema, one file per phase. Applied on push to main.
data/source/          spreadsheet exports. Mostly gitignored; see below.
```

---

## data/source/

Two files are committed, because they hold no personal data and are the provenance
for what phase 1 seeds into the database:

- `earning-actions.csv` — ways to earn prize points, with an `is_active` column
- `prize-items.csv` — the prize wall price list

**Everything else in that folder is gitignored, deliberately.** The player exports
identify real people, most of them children, and this repository is public. The
rule is deny-by-default: a new export dropped in there is ignored unless it is
explicitly allowed, so a file is never exposed by an oversight.

That applies even after names are stripped. A Player ID on its own still identifies
a person, and the consent model treats it as gated — hidden by default for minors,
revocable, and dependent on recent attendance. Git history is permanent and cannot
be revoked, so ID-only exports stay out as well.

Keep those files backed up somewhere private. They are the only record of how the
opening balances were earned.

---

## What is built

**Phase 1** — `supabase/migrations/20260820204116_reference_tables.sql`

Four tables, each with RLS enabled, a public `SELECT` policy, and
`INSERT`/`UPDATE`/`DELETE` restricted to professors. Seeded from the two committed
CSVs: 14 earning actions, 12 of them active, and 38 prize items. `releases` and
`loyalty_tiers` are created empty for a professor to fill.

Write policies call `public.is_professor()`, which reads a `professors` table that
phase 2 creates. The helper is `plpgsql` on purpose: its body is not resolved until
it runs, so this migration applies cleanly today, and the policies need no change
when that table arrives.

**Phase 2** — `supabase/migrations/20260911170252_people_and_consent.sql`

`players`, `professors` and `consent_log`, plus the visibility helpers and the
`public_players` view. Creating `professors` also completes phase 1 retroactively:
`is_professor()` starts returning real answers.

Two mechanisms carry the privacy model, and both are enforced by the database
rather than by discipline:

- **`anon` receives exactly one grant in the whole migration** — `select` on
  `public_players`. It has no access to `players`, `professors` or `consent_log`.
  The view works because `security_invoker` is off, so it runs as its owner and
  reads a table the caller cannot.
- **`INSERT` and `UPDATE` on `players` are both granted per column**, and the
  consent columns are in neither list. A professor cannot write
  `show_player_id` or `show_name` directly, nor set them when creating a row;
  the only route is `set_player_visibility()`, which always writes a
  `consent_log` row. RLS is row-level, so keeping a column out of reach needs a
  grant, not a policy.

`player_id` is updatable so a mis-entry can be corrected. Every foreign key
referencing it therefore uses `ON UPDATE CASCADE`, or the correction would be
refused — `professors`, `consent_log`, and all four phase 3 tables. Cascading
does not conflict with "never update a ledger row": it corrects a label that was
always wrong, and rewrites no transaction.

`consent_log` has no insert, update or delete policies at all. Rows arrive only
through that function and can never be altered.

**`public_players` returns zero rows until phase 3.** Visibility requires
attendance within three months, and `last_attendance_on()` is a stub returning
null, so the model fails closed. Phase 3 replaces that one function body; no
policy or view changes.

**Phase 3** — `supabase/migrations/20260912210720_points_and_attendance.sql`

`attendance`, `point_ledger`, `loyalty_carryover`, `loyalty_results`, the first
public RPC, and the consent expiry job.

This is the migration that switches the visibility model on. `last_attendance_on()`
stops returning null and reads `max(attended_on)` from `attendance`. Nothing else
changes — no policy, no view.

- **`point_ledger` is append only in fact**, not by convention. No `UPDATE` or
  `DELETE` policy and no `UPDATE` or `DELETE` grant exists for anyone. A mistake
  is corrected with a reversing row carrying `voids_id`.
- **`attendance` can be deleted**, deliberately unlike the ledger. A check-in
  against the wrong player is a clerical error, and leaving it would grant a
  loyalty week nobody earned.
- **`anon` gains two things only**: `get_player_summary()` and `active_release()`.
  No table access.
- **`get_player_summary()` returns null for an unknown Player ID and for a player
  without visibility**, deliberately indistinguishable, so it cannot be used to
  discover which IDs exist.

`loyalty_carryover` is a one-time bridge. The previous tracking counted weeks
without recording dates, so those weeks cannot become attendance rows. From here
weeks derive from dated attendance and nobody types a count again — the table
should never gain another row.

**`point_ledger.reason` is publicly visible** for a player whose ID visibility is
in force, because it appears in their transaction history. It is for "Bring a
friend bonus", never for anything about a person.

**Phase 4** — `supabase/migrations/20260913001725_events_and_registration.sql`

`events`, `event_capacities`, `registrations`, the `public_event_counts` view,
and the three registration functions.

**The first phase with public write.** A stranger with the anon key can now create
a registration — but only by calling `register_for_event()`. `registrations` has
no anon grant and **no INSERT policy at all**, so even a professor registers
someone through the function. A direct insert would let a caller write their own
`status` and take a confirmed spot past a full division.

- **A Player ID is required for every registration**, prereleases included. This
  departs from the earlier design, which allowed a blank ID for prereleases.
  Requiring it makes duplicate detection work everywhere and gives every
  registrant a way to drop. Someone without one goes to a help page.
- **Division is derived from the event's date, not today's.** Seasons roll over
  on 1 September, so registering in August for a September event must use the
  season the event falls in.
- **One queue per event, promotion by division.** `waitlist_position` is global
  for the event; `confirm_drop()` then promotes the first person whose division
  has room and who is not already confirmed on another flight.
- **`request_drop()` returns the same result whether or not anything matched**,
  so it cannot be used to discover which Player IDs are registered.
- **`check_registration()` is how a player confirms a place**, from a "Check my
  registration" dropdown on the event card. Player ID and the first name on the
  registration, and the same answer for every kind of no-match. It reads the
  registration itself, so no player record is needed. It was written to take the
  same proof a drop takes; that proof has since moved to last name and birth
  year, and this is the one public form still on the old pair — see **Proving
  who you are**.
- **`public_event_counts` emits integers only** — capacity, confirmed, waitlist,
  per event and division. No names, no IDs, at any consent level.

### Registration abuse: detection, not prevention

Registration is deliberately open — no login, no captcha. Supabase's configurable
rate limits cover Auth endpoints only and do not apply to the Data API.

A per-address cap was written and then removed, for a concrete reason worth
remembering: **everyone on the store's wifi shares one public address.** Capping
registrations per address would turn a busy prerelease sign-up into a wall of
rejections for real players, which is a worse outcome than the abuse it prevents.

So the address is recorded and nothing is refused on the strength of it:

- `registrations.source_ip` is protected — no public grant, absent from
  `public_event_counts`, returned by no function. Safe to clear once an event has
  passed.
- **`registration_ip_activity`** shows professors any address with more than one
  registration for an event, with first and last seen. A shared address is
  normal; a professor decides whether twelve from one address is a family, a
  scout troop, or a script.
- **`event_registration_summary`** gives the counts a professor sees on logging
  in: confirmed, waitlisted, and drops awaiting confirmation, per event.

Both professor views use `security_invoker = true`, the opposite of
`public_event_counts`. RLS on `registrations` therefore applies, so a signed-in
non-professor sees zero rows. The public view has it off precisely so it can
count rows the caller cannot read; these two must not.

If abuse ever does appear, the better lever is a *rate* rather than a total — say
five submissions from one address within a minute, which a script trips instantly
and a room full of people never does.

**Phase 5, in progress** — the public pages.

Built so far:

| File | In the nav | Reads from |
|---|---|---|
| `index.html` | Home | nothing — static copy, plus two outside links |
| `schedule.html` | Schedule | `events`, `public_event_counts`, `register_for_event()`, `check_registration()`, `request_drop()` |
| `event.html` | no — reached by link | `events`, `public_event_counts`, `register_for_event()`, `check_registration()`, `request_drop()` |
| `league_programs.html` | League programs | `trainer_card_ranks`, `badges`, `earning_actions`, `releases`, `loyalty_tiers`, `active_badge_seasons()`, `rental_deck_shelf()`, `rental_deck_bounties`, the `deck-lists` bucket |
| `prize-items.html` | no | `prize_items`, the `prize-art` bucket |
| `players.html` | Players | `get_player_summary()`, `public_players` |
| `gallery.html` | Gallery | `approved_gallery()`, `submit_gallery_photo()`, the `gallery` bucket |
| `id_help.html` | no | nothing — static copy |

All the public pages are built.

### What is on next

A banner at the top of the home page, filled by `home-events.js`: the events on
the next day anything is happening, then anything further out that can still be
signed up for, each linking to its own event page.

It shows strictly less than the schedule — no description, no entry fee, no
places left — because a banner that repeats the schedule is a second schedule to
keep in step. The next day is the soonest day with events rather than the next
Sunday: a Saturday prerelease is still the next thing happening. The heading
prints the date instead of saying "this Sunday", which is ambiguous in a way a
date is not.

There is no type chip, although the schedule has one. Every event here is named
for its type — "TCG League Cup", "Delta Reign Prerelease" — so the chip repeated
the name and pushed the sign-up link to a second line on a phone. A link appears
only where registration is open; sending somebody to a page to read "just turn
up" is a tap that gives nothing back.

It fails quietly. A summary of a page that still works gets one line and a link
to the schedule, not a red box across the top of the home page.

### The home page's outside links

Two things on the home page reach outside the site, and both were asked about
first because they load third-party content on a page children use.

**A Google map** in the meeting details, beside the address, with a **Get
directions** button. The embed is the keyless form — no API key to keep, rotate
or leak from a public repo. The directions button is `maps/dir/?api=1`, Google's
documented URL, which opens the Maps app on a phone; nothing loads from Google
until it is tapped.

Both ask for **the street address alone, with no business name**. Searching
"Continental Cards" matches the shop's Google listing, which is a different place
from the tournament room, and it was sending people to the shop. Asking for
`21140 Ashburn Crossing Dr #110` means the map shows what the page prints.

The map's box has a **definite height rather than an aspect ratio**. The embed
measures its box once, on load, and draws to whatever it finds — with
`aspect-ratio` the height had not resolved by then, so it drew a thin strip of
map and left the rest grey.

**A Discord join button**, in its own section between the meeting details and the
first-visit steps. It is a plain button, not Discord's embeddable widget: that
widget needs the server owner to enable it, and the Continental Cards server has
it off (`widget.json` returns `403 Widget Disabled`). The button wears Discord's
blurple rather than the site's gold, because that server is the store's room and
a gold button would read as ours.

**The invite has to be one that never expires.** A Discord invite carries an
expiry and a use limit unless it is made without them, and either turns the
button into a dead end with nothing on the page saying so. The first invite
offered for this expired 30 days out; the one in the page was checked against
`discord.com/api/v10/invites/<code>?with_expiration=true` and returns
`expires_at: null`. Check a replacement the same way.

### The gallery

`gallery.html` shows approved photographs newest first, and carries the form
that sends one in. `admin/gallery-review.html` is where a professor approves
them. It is the third public write surface on the site, after registration and
drop requests, and the only one that publishes anything.

**Nothing is visible until a professor approves it, and the database is what
says so.** The `gallery` bucket is **private** -- unlike `badge-art` there is no
public URL for an object in it. A file is only ever fetched through a signed
URL, and signing one needs `select` on `storage.objects`, which anon holds only
for an object an approved row points at. A photograph waiting for review is not
merely unlisted; it is unreadable to anybody without a professor session, even
holding its exact path.

**A published photograph carries no identity.** No name, no Player ID, no
division. The submitter is recorded so a professor knows who to ask, and
`approved_gallery()` does not return that column. The caption is the one place a
submitter could put a name onto a public page, so a professor can rewrite or
clear it at approval and the form asks people not to.

**Turning one down and taking one down are the same action.** Both set the row
to rejected and delete the two files; the row stays, because "somebody sent this
and it was turned down" is worth keeping and the picture is not. A parent asking
for a photograph of their child to come off the page is the likeliest request
this screen will ever get, and it should not be a different button somewhere
else.

Two renditions are made in the browser, 1600px and 480px, both JPEG:

- **Re-encoding is what strips the EXIF.** A phone photograph carries the time,
  the camera and very often the GPS coordinates of the room. Drawing to a canvas
  keeps the pixels and nothing else, so the stripping is a consequence of
  resizing rather than a step somebody can forget.
- **The guard is on the decoded size, not the file size.** A 200KB JPEG can
  decode to 8000 by 8000 and ask for half a gigabyte before anything is drawn.
  The check is on `naturalWidth * naturalHeight`, after `decode()` and before
  any canvas exists.

**A submission is not anonymous**: Player ID, last name and birth year, the same
proof every other player form asks for, and **one refusal covers all three** --
telling a wrong ID from a wrong name apart would make the form a way to test
which Player IDs exist. There is a cap of twenty submissions per player per day.

**The files are uploaded before the row is written.** Either order strands
something when the other half fails, and this is the half that fails harmlessly:
two objects nothing points at, in a bucket nothing lists. The other way round
puts a photograph with no picture into a professor's queue, which costs a
person's time rather than a few kilobytes. The insert policy on the bucket
checks the path shape and nothing else, so somebody can upload without ever
creating a row -- the size limit and the single allowed mime type keep that to
disk, and every screen reads rows rather than the bucket.

Ordering is by **when it was sent**, not when it was approved: a professor
clearing a backlog in one sitting should not scramble a Sunday into whatever
order they happened to click. Paging is keyset on `(submitted_at, id)` rather
than an offset, so a photograph approved while somebody is part way down the
page cannot shift the rest and show one of them twice.

### Which game an event is for

`events.game` holds `tcg`, `vgc` or null, set on the events screen, and the
schedule and the event page draw a card symbol or a gamepad from it. **Display
only** — nothing keys on it, and null is a real answer for a day that is neither
or one running both. Such an event carries no symbol, because no symbol is
better than the wrong one.

A column rather than a match on the event name. The Chaos Cup link is matched on
its name and the note on that match already says what is wrong with it: a
cleverer match is not a flag, and a symbol claiming what somebody will be
playing should not appear or vanish because of how an event was typed into a
box. The migration backfilled the existing events from their names and
**declined where a name said both** — "Standard + VGC" is a day the column
cannot describe. That is why the card side matches the formats as well as the
letters "TCG": without "Standard" in the list, that name sees one match instead
of two and gets labelled a video game event. A prerelease was judged on
`event_type` rather than its name, because it is a trading card set launch by
definition and the names never say so. Only the Prerelease type preset fills the
field in; a Cup or a Challenge can be either game, so neither guesses.

The symbols are inline SVG from `gameMark()`, next to `premierMark()` and shared
for the same reason — both pages draw that badge row. They are drawn rather than
typed, because there are no web fonts here and the UI takes no emoji, and they
are generic shapes that are nobody's mark. They are **outlines**: at sixteen
pixels across, the first pair of solid overlapping cards was a smudge nobody
could name, so the back card is an outline and only the front one is solid. The
word sits in the chip beside the shape, and the shape is `aria-hidden` so it is
not read out twice.

Inside a day, an event still taking sign-ups is listed first, so a day carrying
both a prerelease and an ordinary league afternoon leads with the one that needs
acting on. Only inside a day — the schedule stays one chronological run under
its date headings. It tests `registrationState()`, not the `registration_open`
flag: an event already closed by a professor, or one that has started, is
nothing to act on and is not promoted.

### One event, on a page of its own

`event.html` is the link a professor posts. The schedule carries every event and
its registration form, but a link to the schedule is a link to everything:
somebody following it from a Discord post has to find the right card, and by the
following week the right card has moved.

The event is named in the query string by **its own id** — `event.html?e=<uuid>`
— so nothing was added to the database for this. `event.html?g=<code>` opens a
whole flight group by the four digit code flights already share.

- **It reads exactly what the schedule reads**: `events` and
  `public_event_counts`. Places left and the number waiting, never who is
  registered. Safe to post publicly because there is nothing on it that is not
  already on the schedule.
- **Following a link to one flight shows the others.** A full flight is a reason
  to take a different one, not a reason to give up. The flight that was linked to
  is the one the page is titled with.
- **A past event still resolves.** A link outlives the afternoon it was posted
  for, and a page saying the event has happened is better than a dead link.
- **A closed event still offers the cancel form.** Somebody who registered
  before it closed may still need to say they cannot come, and that is exactly
  when it matters most: their place is the one that could go to whoever is
  waiting.
- **The registration form is open**, not folded into a disclosure. On the
  schedule it is folded away, because a card there is one of many and the form
  would bury the next event. Here, registering is the only reason anybody
  followed the link.
- **Registering refreshes the numbers, not the page.** The message the form
  prints is the player's only confirmation — there is no email, and the message
  says so — so redrawing the card would take it away before they had read it.
  The schedule behaves the same way now, for the same reason.

`event-registration.js` holds the forms, the refusal messages and the places-left
line, and both pages import them. Two copies of a form that writes to the
database is two places for a message to go stale, and the one that goes stale is
the one nobody is looking at.

**A posted link previews as the site, not as the event.** Link previews come from
`<meta>` tags in the served HTML, and filling those in per event needs either a
server or a build step. Both are ruled out, so the page sets `document.title`
after it loads — which fixes the browser tab and a bookmark, and does nothing for
Discord. Write the event name in the post alongside the link.

`supabase-client.js` holds the client, league-time formatting and the DOM
helpers. Times are pinned to `America/New_York`: "2:00 PM" must mean the same
thing to every reader, wherever they are.

Nav entries for pages that do not exist yet render as `.nav-soon` spans rather
than links, so the live site never serves a 404 while the set is filled in. Swap
the span for an anchor as each page lands.

Pages are served from a project subpath, `tanner-buckets.github.io/nova-north/`,
so every internal link is relative. An absolute `/styles.css` would resolve to the
domain root and break.

The **masthead** carries the venue mark to the left of the name, sized to the
name and the strapline together. Those two are wrapped in `.masthead-top` so the
mark can be a sibling of both. Its height is a number per header variant rather
than a stretch: `align-self: stretch` does nothing to an image, because
`height: auto` on a replaced element resolves to its intrinsic size. `alt` is
empty — the strapline already names Continental Cards in text, and the mark sits
beside a link whose accessible name is "LoCo League".

The **tab icon** is the venue mark on a graphite tile: `images/icon-32.png`,
`images/icon-180.png` for iOS, and `favicon.ico` at the repo root for browsers
that ask for it with no tag at all. Graphite because the mark is pale gold on
transparent and would disappear against a light tab strip. Every page carries the
link tags — no build step means no shared head, so a new page needs them copied
in, with `../` from `admin/`. They are generated from `CC-Logo-No-Text.png`, not
drawn by hand, so changing the icon means regenerating from a different picture.

### The Trainer Card Program

`trainer_card_ranks`, `badges` and `player_badges`, set up so the badge list can
change without breaking anything:

- An award references `badges.id`, never a name or a position. Rewording a badge
  changes nothing about who earned it.
- Retiring a badge sets `is_active = false`. The row stays, so a player who
  earned it keeps it.
- The number of badges a rank needs is a column, not prose and not page code. If
  the list grows and Ace Trainer should need twelve, that is an `UPDATE`.
  `20261021130000_rank_thresholds.sql` is that `UPDATE`: Cooltrainer moved from
  4 badges to 3 and Ace Trainer from 8 to 6, and nothing else in the repository
  had to change — `player_rank()` reads the column, and the prize discount takes
  `max(badges_required)` from the same rows. **Rank is derived, so a change like
  that is retroactive**: everyone already holding six badges in a season became
  an Ace Trainer, with the discount, the moment it ran.

**No rank is stored.** It derives from badges earned and league visits, plus the
one fact that cannot be counted: `players.champion_awarded_on`, set when a
professor witnesses someone beat the Elite 4.

`player_badges` has no `UPDATE` grant. An award is either right, or it is deleted
and re-recorded — editing in place would let the player or the date drift
silently.

### Badges are seasonal

Each season has its own badge list. Names may repeat year to year.

- **The badge carries the season, not the award.** That is what makes the
  September–October overlap work: a 2026 badge earned in October 2026 still
  counts toward 2026.
- **A season ends when a professor retires it, not when a later one appears.**
  `badge_seasons` holds one row per retirement, and a season with no row is
  running. `active_badge_seasons()` is the list of seasons still being awarded;
  `current_badge_season()` is the newest of them. Adding a 2027 list while 2026
  is still running leaves both live, which is what a changeover needs.
- **Retirement is reversible and is never a delete.** The row is flipped, and
  `retired_at` stays as the record of what happened. There is no `DELETE` grant
  on the table.
- **Rank is the best any running season gives.** `best_player_rank()` asks
  `player_rank()` for each active season and keeps the highest, so a player who
  reached League Ace Trainer last season holds it until that season is retired.
  Judging on the newest season alone would demote everybody the moment a new
  badge list appeared. `best_rank_season()` says which season is carrying it.
- **Rank is never stored, for any season.** Badges persist and carry their
  season, so 2026's rank is still derivable in 2030. A badge corrected years
  later corrects the history with it.
- **Champion and Elite 4 belong to one season each**, and during an overlap the
  Trainer Card asks which. There is one ladder, not one per badge list, but which
  year a player is climbing it for is a question only a professor can answer.
- **Champion is a table**, one row per season won, which is what lets a two-time
  Champion show two stars.
- **`elite_four_wins` records wins only.** A lost attempt leaves no trace and can
  be retried; rows are season-scoped, so progress resets each year.

The thirteen seeded badges are the 2025–26 list, so they belong to season 2026.

The badge table on the programs page carries each badge's **picture at the end
of its row**, in the same tile the player card uses — the colour from the
artwork, the venue mark behind it, the art on top. The name and the task come
first because they are what somebody reads down the list for. The tile is drawn
with `withName: false`, since the name is already the first cell of the row and
repeating it would read twice to a screen reader. The column's heading is there
for a screen reader and hidden from sight: writing "Picture" above a column of
pictures tells a sighted reader nothing.

### A badge can be secret

`badges.is_secret` keeps a badge off the programs page and out of the count of
badges a player could earn, so nothing on a card hints that it exists. A
professor sees it and awards it like any other, and once a player has it, it is
on their card and in their total.

Secret is not the same as retired. A retired badge is finished with; a secret one
is live and unannounced.

### The Elite 4 says who was beaten

`elite_four_wins.defeated_player_id` names which of the four a battle was won
against. The list offered is every past Champion and every judge on the roster —
`elite_four_opponents()`, a function rather than three queries in page code, so
who counts is decided in one place.

Judges are `kind = 'staff'` with a player record, the upload screen's own
definition, **plus retired ones**, which that screen excludes. The reasons
differ: the upload screen is choosing who to pay for being here today, and this
is naming who somebody beat in the past — a judge who has since left the roster
still sat on the Elite 4 last season, and a record that cannot name them is a
gap nobody can fill. Volunteers are not offered. Somebody who is both a Champion
and a judge appears once, labelled as both.

**The screen requires it; the column is nullable.** Every win recorded before
the column existed has nobody named, and there is no honest value to invent, so
the table admits null while the screen refuses to add another one. Those old
rows read as *Nobody recorded* — a gap, not an error.

Correcting an opponent means clearing the battle and recording it again, which
dates the win today rather than when it happened. `elite_four_wins` grants
INSERT and DELETE and no UPDATE, and that posture is older than this column; the
screen says what the cost is rather than letting somebody find out afterwards.
The same opponent in two battles is a warning and not a refusal, the rule
`event_staffing` already follows.

**It also makes `elite_four_wins` reference `players` twice**, which every
duplicate-player merge so far would have missed — see the merge notes in
`CLAUDE.md`.

### A badge can be earned in steps

Some badges are a short list of things rather than one moment: Raid is a Level 1,
a Level 2 and a Level 3 raid, and 2026 Expert is two judge questions at one
attempt a week, so it cannot be finished in an afternoon. `badges.step_count` is
how many, set on the badge form, and `badge_progress` holds one row per step a
player has done. The Trainer Card screen draws that many checkboxes under the
badge's name, and a professor ticks them as they happen.

**It decides nothing.** The badge is still awarded by tapping the tile, with the
boxes empty or full, and a full set does not award it. Making it a precondition
would turn a notepad into paperwork — a professor who watched all three raids
would have to fill in history before the site would record what they saw. The
state it holds used to live on a piece of paper between Sundays, which is how
the prize pack spreadsheet stopped being kept.

Null means no step tracking, never zero. Two is the floor, because a one-step
badge is the badge and a single checkbox beside the award is the same fact
written twice; twelve is the ceiling, because they are drawn under a tile on a
phone. The steps carry no names: the task sentence already describes them, and a
second copy is a second thing to keep right.

`badge_progress` is professor-only with no public read at all, and grants INSERT
and DELETE and no UPDATE — a step is ticked or cleared, never amended, the same
posture `player_badges` takes. `step_number` is deliberately not checked against
`step_count`, because a check constraint cannot read another table and a trigger
would refuse the row the day somebody lowered the count; a step above the count
lies dormant instead, and the screen names it rather than letting it vanish
quietly.

### The badge board

`admin/badge-progress.html` is every player against one season's badges, read
through `badge_board()`. The other professor screens ask about one player; this
asks about one badge, or one threshold, across everybody — who has earned Raid,
who is sitting on exactly two, who is one short of the next rank.

Ticking badges chooses which **columns** appear. A separate control chooses who
gets a **row**: everyone, who has any of the ticked badges, who has them all, or
who is missing any. Tick one badge and ask for "who has any" and that is "who
earned this badge". On top of that, filter by rank, by days attended in the last
three months and by a badge-count range, and sort by badges, by rank, by name or
by who has been here most recently.

**Rank is that season's rank**, `player_rank(player, season)`, not
`best_player_rank()`. The board is one season at a time, and the best rank any
running season gives is a different number: a player part way into a new badge
list keeps last season's rank on their card until this one overtakes it. Showing
that beside this season's badge columns would be the wrong number next to the
right ones, so the page shows the per-season one and says so. It comes from the
function rather than from the count, because a Champion award outranks any
number of badges — somebody on zero badges can be Champion, and the board shows
it. The rank sort follows the ladder's `sort_order`: alphabetically Ace Trainer
would come above Champion.

**It is read only.** Every name links to that player's Trainer Card, which is
where a badge is given or taken back. A grid of three hundred rows where every
cell is a button is a grid where a mis-tap awards a badge to the wrong child.

The count beside each name is the whole season however few badges are ticked, so
narrowing the view never changes what the number means — and it counts the way
`player_rank()` counts, **retired badges included**. The docs say retiring a
badge stops it counting towards rank; the function joins on `season_year` alone
and does not do that. Counting differently here would put a number on this
screen that disagrees with the rank on the player's own card, so the board
matches the function and marks retired badges instead. Changing `player_rank()`
would move people's ranks and is a decision rather than a tidy-up.

One fetch, then every filter and sort runs in the page: a professor moving a
threshold is re-asking the same question of the same rows. `badge_board()` is
`security definer`, raises for anybody who is not a professor, has EXECUTE
revoked from `public` before it is granted to `authenticated` — Postgres grants
EXECUTE to PUBLIC by default, so the grant alone would not have kept anon out —
and carries no birth year and no division.

A badge with every step ticked and no award is drawn in gold and reads as "all 3
steps done, badge not awarded": somebody did the work and nobody recorded it.

### Professor screens

Sign in at `admin/index.html` with the Supabase Auth account tied to a
`professors` row. `auth.js` decides what to *show*; it is not a security
boundary. The admin HTML is a static file anyone can fetch, so hiding a button
protects nothing — row level security refuses every professor query without a
real session, and that is what actually holds.

**The way in is a "Professor sign in" link in the footer of every public page.**
Without it the site was a closed loop: the bar below only appears once you are
signed in, and nothing pointed at the sign-in page, so the only route was knowing
the URL by heart. It is quiet, because a player has no use for it — quiet is the
whole of the intent. It is not hidden and not a secret: the admin pages are
static files anyone can fetch, an unlinked page is no safer than a linked one,
and what protects the data is row level security.

Once signed in, that link is replaced by a bar at the foot of the public pages.
Its links are contextual: the way back to the tools is everywhere, and the upload
shortcut only on the home page, where a professor lands after an event.

Building the bar is separate from deciding to show it, so it can be rendered and
looked at without a session. A thing only visible after signing in is a thing
nobody checks.

### Attendance history

`admin/attendance-history.html` is the only screen that reads attendance back:
week by week, split by played, attended and age division, with the other-attendee
headcount alongside; and a date picker, or a click on any day in the table, for
who was there. **It writes nothing** — no confirmations, no buttons that change
anything.

**Total leads the table.** Players plus Others is how many people were actually
there; Played, Attended and the three divisions are two
ways of splitting Players and do not include Others. Players used to sit at the
left with Others at the far right, which read as a total and a footnote — and on
a narrow screen the room figure was the first thing to scroll out of sight. A day
nobody counted shows `11+`: a floor, not a number.

Above the table is a **stacked column chart with a total line**, one column per
league day, broken down by division with Others on top. Inline SVG in page code —
no charting library, because there is no build step and a stacked column is a
handful of rectangles.

The divisions take **one hue in four ordinal steps** rather than four categorical
hues: an age band is ordinal, so the order belongs in the colour. Master, Senior,
Junior, Others, darkest to lightest, three of them existing tokens, validated
together as a ramp for monotone lightness, step size and contrast against the
card. Gold against graphite was the first attempt and failed — a grey light
enough to sit in the readable band measures too close to gold to tell apart.

The total rides over the columns as a graphite line so it does not read as a
fifth band, and it **breaks where nobody counted the others**: on those days the
total is a floor, and joining across would draw a dip that came from nobody
counting rather than from anybody staying home. Hollow dots mark those days.

Hover and keyboard focus give the same tooltip, and clicking a column loads that
day below. The division headings in the table are `JR`, `SR` and `MA` — spelled
out they are the three widest columns on a table that already scrolls on a
phone.

Two gaps had to be filled before it could be honest.

**Whether somebody played was not recorded.** `attendance` says who was there on
what day. The play award is a `point_ledger` row, and the ledger carries no
attendance date — only `created_at`, which is when a professor pressed the
button, so a file uploaded on Monday for Sunday would put the play award on
Monday. `attendance.played` records it at the point the day and the fact meet.
It is **nullable on purpose**: null means recorded before the column existed, and
the page prints "not recorded" rather than a zero. A zero would look exactly like
a day nobody played.

**People without player records were not counted at all.** Parents and siblings
fill the room and earn nothing, correctly — no Player ID, no points — but the
room was fuller than the table said. `other_attendees` holds **one headcount per
day**, replaced rather than added to, because it counts a room and not an event:
two files from one Sunday are one roomful. Both recording screens ask, and the
box shows what is already recorded for that date so a professor is correcting a
number they can see.

Both figures come from `attendance_by_day()` and `attendance_on()`, security
definer, professor-gated. Not from queries in page code: the division split needs
birth years, and a birth year is protected. A professor may read one, but
shipping several hundred to a browser to bucket them into three groups is handing
out protected data to do arithmetic the database can do itself. Divisions are
worked out **as at the attendance date**, so a player who has had a birthday
since is still counted in the division they actually played in.

A player who turns up in the morning and plays in the afternoon already has a row
saying they did not play, and `ignoreDuplicates` leaves it alone. `played` is
promoted to true afterwards, one direction only — a day's play is not undone by a
later upload that happens not to list them. That promotion is why the migration
grants `UPDATE (played)`: `UPDATE` on `attendance` is granted per column and
`played` was not in the list.

### Prize packs

Packs arrive from Pokémon a few hundred at a time and go out at the desk,
roughly one a player. This was a spreadsheet with a block of columns per series
— how many went out each week, how many were left, and a figure typed in beside
the week a box arrived — and it stopped being kept up, which is what happens to
a second place to write something down.

So the counting happens where the day is already being recorded. **Both
attendance screens carry a box**, beside the other-attendee count and for the
same reason: a Sunday with no tournament file still hands out packs.

**Several series are in play at once**, which is the thing the feature is shaped
around. A new series arrives before the old one runs out and both go out on the
same afternoon, so there is one box per series rather than one number. The day's
headcount is printed above them rather than filled into any of them — with two
live there is no way to split one number between them that is not a guess — and
a running total underneath reads the boxes against the room, which is what makes
a mistyped figure visible. With exactly one series live the box prefills with
the headcount and follows the list as judges are ticked, until somebody types
over it.

**One row per series per calendar day, replaced rather than added to**, the same
bargain `other_attendees` makes: two files from one Sunday are one afternoon of
packs, and re-uploading a file to fix something must not double the count. The
box says what is already recorded for that day, so a professor is correcting a
number they can see. An empty box leaves it alone; a typed zero is a professor
saying none of that series went out.

`admin/prize-packs.html` reads it back: what is left of each series and how many
more Sundays that lasts at the rate it has lately been going out, a **line per
series** of the level over time — the view the spreadsheet's own chart kept,
where the slope is how fast a series goes out and a step up is a delivery
arriving — and the week by week table underneath, where a number can be
corrected in place. Deliveries are added there too, for an existing series or a
new one. **Remaining is never stored**: it is received minus handed out, worked
out by `prize_pack_stock()` every time it is asked for.

The rate behind "about seven more Sundays" counts only the days a series
actually went out on. A series that has been superseded hands out nothing for
weeks, and counting those would have it reading as lasting forever on the day it
runs out.

The spreadsheet's history was deliberately **not** imported. It is out of date,
and a stock figure that is nearly right is worse than no figure, because
somebody would order against it. The migration creates series 8 and 9 holding
nothing, so the first thing recorded is a professor counting the shelf; series
5, 6 and 7 are spent and are not created at all. A series retires rather than
being deleted, and a delivery typed wrongly is voided through
`void_prize_pack_receipt()` rather than an `UPDATE` grant on the table — the
same reason `void_trainer_card_batch()` is a function.

All three tables are professor-only. There is nothing about a player in a count
of what is in the cupboard, but there is nothing for a player in it either, and
a public figure would read as a promise about what is still available.

### TDF upload

`admin/upload.html` is how attendance is normally recorded, and the main way new
players enter the system. The file is parsed with `DOMParser` in the browser and
thrown away — never uploaded, never stored.

The birth year is read from the file, because it is what gives a new player a
division, and division drives registration caps and minor status. **Only the
year.** The month and day are discarded inside the parser, at the only point in
the program where they exist, so a full date of birth never reaches a variable
that could be written. An import sets a birth year only on a player it is
creating; a professor who corrected one by hand outranks a file.

Each attendee gets two things: an `attendance` row, and point ledger entries for
attending and for playing. The screen asks one question, "was this a premier
event?", which decides which play action the ledger row points at.

**The point values are two number boxes behind a disclosure**, not two dropdowns
of every earning action. Point values are defaults a professor may override, and
overriding them means changing the number — picking a different earning action to
get a different number was the long way round. The action still goes on the
ledger row so history keeps a label; the box decides how many. A note beside each
box says what the number normally is, and follows the premier checkbox.

**The fields on that card are built once per file, not once per render.**
`redraw()` replaces the whole screen and runs every time somebody is added by hand
or a judge is ticked. Rebuilding the fields along with it silently reverted them:
tick "this was a premier event", add one person, and premier was off again and
everybody earned a point less, with nothing saying so. The same went for "add them
as players" and for a number typed into the other-attendee box.

Between the roster and the button it asks two questions, both open rather than
folded away, because a collapsed disclosure is the same as not asking.

**"Which judges were here?"** — a checkbox each, not a fourth search. A judge is
at every event by definition, and making a professor retype four names every
week is asking them to enter what the site already knows. The list is built from
`professors` joined to their own player record, never from IDs in page code:
who judges changes, and a hardcoded list would be wrong the first time somebody
joined or left. A judge who also played is in the file already, so their box is
ticked and locked instead of offering to add them twice. Failing to load the
list does not block the upload — it says so and points at the search below.

**"Was anyone else here?"** — a free search, for anyone who turned up without
entering the tournament, and the **other-attendee count**. That box used to sit
at the end of the point awards, which is the wrong card and the wrong place on
it: last field on a long form, and it went unanswered. It is a question about
who was in the room, so it belongs with the other one.

Both routes produce the same thing: the loyalty week and the attendance point,
and **no play award**. The file is the claim that a tournament was played; a
name typed at the desk is not, and judging is not playing.

Two consequences of the domain rules show up in the result message rather than as
errors:

- **A second event on the same day adds no attendance row.** The unique
  constraint on (player, date) is the one-loyalty-week-per-day rule working.
  Those players still receive the play points, because two events are two things
  played.
- **The same tournament is never paid twice.** The check is keyed on the
  tournament's own id, read from the file directly after the name and stored on
  `point_ledger.source_ref`. It used to key on the event *name*, which is wrong
  in both directions: a league exporting the same name every Sunday flags every
  returning player from week two onward (and the default is not to pay them, so
  regulars quietly stop earning the play point), while two different tournaments
  exported under one name look identical. Two tournaments on one day have two
  ids. A file with no id gets no check at all and the screen says so, rather than
  falling back to a guess. `source_ref` is deliberately a column and not part of
  `reason`: `reason` is returned by `get_player_summary()` and shows on a public
  player card, and a filing reference does not belong in a sentence somebody
  reads.

  **Detection, not refusal.** Playing in two tournaments earns two lots of points
  — only the day itself is counted once — so the professor can tick "pay them
  anyway" and override it. The check goes on the reason text, which names the
  tournament, because nothing links a ledger row to a TDF and there is no
  tournament identifier stored anywhere. Two flights exported under one name look
  identical to it, which is exactly the case the override exists for. If the
  check itself fails, nothing is recorded: recording without it could pay
  somebody twice.
- **A player in the file who is not in `players` yet is created on the spot**,
  with the birth year from the file. One whose date of birth is missing or
  unreadable gets a null year and counts as a minor until a professor records
  one. Either way they stay hidden — appearing in a tournament file is not
  consent, and nothing in this path touches a visibility flag.

Anyone who turned up but is missing from the file is added by hand, by Player ID
or by searching for the ID by name. **They earn the day and the attendance point,
not the play point.** A tournament file is the claim that somebody played; being
remembered at the desk is not, and that step exists for people who came along
without entering. Somebody who did play but is missing from the file is the rare
case, and the points screen is where that one point goes.

Attendance and points are two statements, not one transaction. A failure between
them leaves attendance written and points not, which the error message says
plainly so the ledger can be checked before a retry. Moving both into one
`SECURITY DEFINER` function is the fix when it is worth the migration.

### Manual attendance

`admin/attendance.html`, for a day the file will not export and for a player who
comes along before they ever enter a tournament. The write is shared with the
upload in `admin/attendance-core.js`; duplicating it would let the two drift, and
the one that drifted would be the rarely used one, discovered only when
somebody's points were wrong.

**It records turning up and nothing else: one point and one loyalty week.** No
play award, because nothing here claims a tournament was played — a tournament
file *is* that claim, which is why the upload adds the play point and this screen
does not. The award is stated rather than offered as a dropdown, so the screen
cannot be talked into paying for something else. Everything else a player earns
or spends goes through the points screen, where it can be described and reversed.

It does create players. Somebody often turns up for a few Sundays before their
first event, and those Sundays count. Nothing is written when they are typed in:
the new player joins the pending list and is created when the attendance is
recorded, so an abandoned form leaves nothing behind. A typed ID that already
belongs to somebody is refused as a typo rather than accepted as a new person.

The date defaults to today in league time, not the browser's, so a professor
entering Sunday's attendance from a laptop set to another zone still gets Sunday.

### Points

`admin/points.html`. Everything a player earns beyond turning up, and everything
they spend at the prize wall.

Append only, and not by convention: professors hold `INSERT` on `point_ledger`
and no `UPDATE` or `DELETE` at all, with no policy for either, so a row cannot be
altered or removed through the API. A mistake is corrected by writing a reversing
entry that points at the original with `voids_id`. Both stay visible, which is
the point — a balance nobody can quietly rewrite is worth more than a tidy one.
An entry that has already been reversed cannot be reversed again, or the
correction would cancel the correction and the balance would drift back.

Balance is the sum of the deltas. There is no total column and there must never
be one.

Spending is a negative delta carrying `prize_item_id`, so it is a transaction
like any other. A spend that would take somebody below zero is **warned about,
not blocked** — a professor may knowingly hand something over on credit, and
refusing would make the screen lie about who decides. The resulting balance is
stated before the button is pressed, and a negative balance is coloured so
somebody notices it.

Point values are defaults. Each is prefilled from the action or item and stays
editable, and an action worth zero plus a note is how a one-off award is
recorded.

### The rank discount

A League Ace Trainer or a League Champion takes **10% off** anything on the prize
wall, rounded **up** in the player's favour: a 25 point pack is 3 off, not 2.

Qualification is worked out in one place so the reminder and the price cannot
disagree. The badge threshold is read from `trainer_card_ranks` rather than
written into the page, the same way the Trainer Card screen reads it, so moving
the ladder moves the discount with it. **Champions qualify for ever** — the rank
resets each season, having been Champion does not.

Badges are counted **per season and the best one wins**, matching how rank is
worked out while more than one season is being awarded. Adding the seasons
together would let three badges in each of two years buy a discount that neither
year earns.

The points screen says so next to the balance, and the price is already
discounted everywhere it appears: the dropdown reads "Booster pack (22, was 25)"
and the cost field is prefilled with 22. A professor reading one number off the
screen and another off the shelf is how a discount gets forgotten.

The cost stays editable, like every other point value. When a discounted price is
recorded, the ledger entry says "10% rank discount", so a smaller number in the
history is explicable a season later without anyone having to remember the rule.

### Retiring an item on redemption

Handing something over does **not** by itself take it off the prize wall — most
items are restocked. Retiring one is a separate checkbox on the redemption, and
because it changes what every professor and player sees rather than just this
player's balance, it asks for confirmation naming the item. The ledger is written
first and the retire second: the points are the part that has to be right, so if
the retire then fails the redemption stands and the message says exactly what is
left to do.

Every action and item is loaded, active or retired, because history has to keep
naming what a past entry was for. Only the active subset is offered in the
dropdowns.

### Prize wall and earning

`admin/prizes.html` holds both sides of the prize point ledger: what points buy,
and what earns them. `prize_items` and `earning_actions` are the same shape — a
label, a number, a note, a sort order and an `is_active` flag — so one component
drives both rather than two that would drift.

Nothing is ever deleted. A row is retired, which takes it out of every dropdown
and off the public pages while leaving it intact, because ledger entries hold
foreign keys to both tables and history has to keep naming what somebody earned
or took. Deleting would either orphan those rows or be refused outright. Putting
something back is immediate; taking it away asks first, because that direction
changes what everyone sees.

The earning list is also what attendance depends on: the upload and the manual
screen both look for the attendance award **by name**, and fall back to a
dropdown rather than a wrong value if it has been renamed.

**A prize item can carry a picture**, and a way to earn cannot — an action is not
a thing, and there is nothing to photograph. One component still drives both
lists, so that is a flag on the config.

The picture is chosen on the item's own form: a file input, a preview bigger than
the cell it is bound for (the question is "is this the right box", and a 56px
square does not answer it), and a **Remove the picture** link. It is resized to
an 800px JPEG in the browser by `image-file.js` — the same module the gallery
uses, so the guard on the decoded size exists once rather than twice.

The upload happens **before** the row is updated, and the old object is deleted
only once the row has stopped pointing at it. If the update fails, the picture
just uploaded is deleted too: nothing points at it, so it is litter rather than
history.

`prize_items.image_path` is the same arrangement as badge art — null means no
picture, a path names an object in the public `prize-art` bucket, and the page
builds the URL with `prizeArtUrl()`. The bucket is **public**, like `badge-art`
and unlike `gallery`: a photograph of a box on a shelf has nobody in it and
nothing to approve, so signing a URL per item would be work bought for no
privacy. Only a professor can write to it — a picture on the prize wall is the
league saying what is on the wall.

On `prize-items.html` the picture sits at the **end of the row**, after the name
and the cost, the same placement the programs page gives a badge and for the same
reason. `alt` is empty: the name is the first cell of that row and a screen
reader has already read it. The column only appears once something has a picture,
because a column of empty cells on a wall nobody has photographed yet is a column
of nothing.

### Reference data

`admin/reference.html` covers badges, Trainer Card ranks, and releases with their
loyalty tiers. These are the tables that decide what the rest of the site means,
and all of them are read live rather than copied anywhere, so a change re-decides
what everybody has already earned.

**Adding a badge for a later season no longer rolls the league over.** A season
runs until somebody retires it, so a 2027 list added while 2026 is running leaves
both being awarded and a player keeps the better of the two ranks. The add form
says so when the year typed is later than the season running now.

**Retiring a season is the control that ends one.** It sits under that season's
badge list, behind a confirmation, and says what it costs: those badges stop
counting towards rank and stop being listed for players, and a player whose rank
came from that season drops to what the seasons still running give them. Players
keep every award. The screen refuses to retire the only season still running,
because that would leave no badges being awarded at all.

Every badge form carries a **Keep this badge secret** box. A secret badge is not
listed for players and is not counted in the badges they could earn.

Ranks can be edited but not added or removed. Four ranks is the program, and a
fifth would need the public pages thought through first — `player_rank()` reads
the thresholds from this table rather than having them written into it, so moving
one changes every player's rank at once.

Releases have no active flag: the one running is whichever window contains today,
which is why two overlapping windows would fight. Adding an overlapping release
is **not refused** — the database does not refuse it, and a professor correcting
one window at a time would be blocked halfway — but it is named in the result.

### Events

`admin/events.html` creates and edits events, sets what they cost, and decides
which take pre-registration. Everything on it reaches the public schedule.

Capacity is per division plus an optional event total. **Everyone is a ceiling on
the whole event**, applied on top of any division limit: a place needs room in
the division *and* room in the event. Set either, both, or neither; neither is
uncapped. Clearing a division on screen deletes its row rather than leaving an
old number quietly capping an event a professor believes is now open.

Flights of one event share a **four digit PIN**, chosen by a professor. It is
typed at a desk, which a UUID is not. The form lists the PINs already in use so
"pick one not in use" is answerable, and the check constraint refuses anything
that is not exactly four digits — a typo that quietly makes a group of one is
worse than a refusal. The PIN appears on the professor event list and never on
the public schedule: it groups flights for the desk and means nothing to a
player.

New events prefill to the next Sunday at 2:30, which is when league plays.

**An event carries two times.** `starts_at` is when play starts;
`registration_opens_at` is when the desk opens on the day. Until October 2026
there was only the first, and every event had been entered with the desk time
in it, because that is the number a professor had in front of them. The
schedule then printed it as the event time, so a player reading "2:00 PM"
turned up at 2:00 and waited half an hour.
`20261014120000_registration_opens.sql` moved every stored instant into the new
column, past events included, and put play half an hour later.

The new column is **displayed and nothing else**. It does not gate
`register_for_event()`: pre-registration on the site is open from the moment
the event exists and closes when play starts, which is the rule below and is
unchanged. A check constraint keeps it before `starts_at` — immutable, so it
can be a check rather than a trigger, which `at time zone` would have forced.

**The large figure is when to arrive, not when play starts.** A card shows
`registration_opens_at`, falling back to `starts_at` where there is no desk
time, and the line underneath reads "Check-in opens at 2:00 PM and the event
begins at 2:30 PM."

The day-of word is **check-in**, and registration means pre-registration. The
line used to say "Registration opens at 11:00 AM" on a card whose register form
had been open since the event was created: two things called registration on one
card, opening at different times, one of them a desk in a shop and the other a
button an inch away. Nothing about pre-registration is reworded — the register
and cancel forms, the closing rule and `register_for_event()` all still say
registration, because that is what they are.

Leading with the start time was accurate and still wrong in practice: the big
number is the one people take away, so a card headed 2:30 sent players to a
desk that had closed. Carrying both times in one sentence is what fixes it —
neither time appears without the other, so neither can be read alone and acted
on. The same sentence is on the schedule, the event page and the home page, and
the home page leads with 2:00 for the same reason.

None of this touched the data. `starts_at` is still when play starts and still
what every rule keys on; the admin form still asks for both times exactly as
before.

The form asks for a **time and not a datetime**, and composes the date from the
start time every time it saves, so the two can never end up on different days.
It fills in half an hour earlier and follows the start time until a professor
changes it; after that it is left alone, because an event deliberately opening
an hour early should not have that undone by a later edit. Blank is allowed and
means the card says nothing about it. The default start moved from 2:00 to 2:30
for the same reason the migration exists: prefilling the desk time is how every
event came to be half an hour early.

**An expanded event carries a link to each of the two screens it leads to** --
drops and the printable player list -- both passing `?event=<id>`, so neither
has to be picked out of a list a second time.

**The same pair is on the public schedule, for a signed-in professor.** A
professor arriving at league opens the schedule like everybody else, and that is
the page with the event on it; the two screens they want next were otherwise
three clicks away through the tools menu and a second event picker. They sit at
the foot of the card under a `PROFESSOR` eyebrow and a rule, set apart rather
than blended in, so a professor showing the schedule to a player can see at a
glance which part of the card is theirs.

The links live in `supabase-client.js` beside `playerLinks()` and take a
`prefix`, because the schedule is at the root and the events screen is inside
`admin/`. Like everything else `auth.js` gates, this decides what to *show* and
not what is allowed: the admin pages are static files anyone can fetch, and row
level security is what refuses the data. On the schedule the block is simply
absent for an event that takes no registration -- the note explaining how to fix
that belongs on the screen where it is one checkbox away.

### Two ways registration closes

**It closes on its own when the event starts.** `register_for_event()` refuses
anything at or after `starts_at`, with the code `event_started`. Before this it
checked only `registration_open`, so an event from last month would still take a
registration today, for ever — the schedule hid a past event and the event page
said it had happened, but both of those are page code, and the anon key can call
the function directly.

**A professor can close it early**, with `set_registration_closed()`. That writes
`registration_closed_at` and `registration_closed_by`, and reopening clears both.
A timestamp rather than a boolean, because "when did we stop taking people" is
the question asked afterwards.

**Closing is not the same as the Take registration checkbox**, and this is the
reason there are two flags rather than one. `registration_open` means the event
takes registration *at all*; turning it off drops the event from the drop
confirmation screen and out of the printable desk list. Closing a full prerelease
the night before would have deleted the list somebody needed at the desk in the
morning. Closing stops new registrations arriving and leaves everything else
standing: every existing place, the waiting list order, and drop requests.

`registrationState(event)` in `event-registration.js` reproduces the function's
order — `none`, `started`, `closed`, `open` — so a page never offers a form the
database is about to refuse, and never gives a different reason than it would. A
form that looks open and then refuses is a player who thinks they have a place
and has not.

Reopening an event that has already started reports back that it changed nothing
visible, rather than reporting success: the clock refuses it either way.

Opening an event also shows the two screens it leads to: **Drops and waiting
list** and **Player list to print**, both passing `?event=<id>` so neither has to
be picked out of a list again. `admin/drops.html` opens straight onto that event
and "All events" still goes back to the list; `admin/print.html` preselects it in
the dropdown but does not build the sheet, because building opens the print
dialog and a dialog nobody asked for gets dismissed without reading what was
behind it. Both links appear only where the event takes registration — neither
page lists an event that does not, and each says so rather than sending somebody
to a page their event is missing from.

Opening an event on this screen shows a **Link to post** — the absolute URL of
that event's own page, with a copy button. The field is readable and selectable
as well as copyable, because clipboard access can be refused and a professor
still has to be able to get the link off the screen. It says when registration is
off, since the page will then say so rather than offer the form, and it says when
the event is part of a flight group, since the link opens all of them.

Times are league time, not the browser's. A `datetime-local` input carries no
zone, so the value is composed and parsed against `America/New_York` explicitly,
reading the offset from the date itself rather than assuming one — otherwise an
event in November would be written an hour out by a rule that was correct in
July. The conversion round-trips exactly on both clock-change Sundays, including
the repeated hour and the hour that does not exist.

### Trainer Card

`admin/trainer-card.html` records badges, Elite 4 battles and Champion.

**Rank is not recorded and not computed here.** `best_player_rank()` decides it
from the badges of every season still being awarded, the ranks table and any
Champion award, and the screen asks it rather than keeping a second opinion that
could disagree. The Champion threshold is read from `trainer_card_ranks` too, so
moving it is a data change rather than a code change.

**Every badge in every running season is awardable here**, grouped by season when
more than one is live, which is the whole point of retiring a season by hand.
Secret badges are here too, marked as such: they are hidden from players, not
from the people who award them.

Nothing is edited. All three tables grant `INSERT` and `DELETE` and no `UPDATE`,
so every control is a toggle: award it, or take it back. A badge given to the
wrong player is taken off them and given to the right one. A badge carries its
own colours, taken from its artwork when the picture is uploaded, so a badge a
professor adds is coloured like every other.

Only Elite 4 **wins** are recorded. A lost battle is nothing and a player may
retry as often as they like, so there is no attempt to store. Past seasons stay
on the player's record.

**Which season Elite 4 and Champion are recorded against is a choice**, shown
only while more than one season is running. It defaults to the newest, which is
right nearly always. Without it the award lands silently on the newest year, and
a player finishing last season's ladder during a changeover gets the wrong one —
which is exactly what happened the first Sunday after the 2027 list went up.

The picker governs Elite 4, Champion, and the badge count the Champion threshold
is measured against, so two half-finished lists cannot add up to one Champion. It
does **not** govern badges: a badge carries its own season on its row, so the
badge panel shows every running season together and needs no telling.

Correcting a Champion recorded against the wrong year needs no migration. Pick
the wrong year, take the award back, pick the right one, record it. Nothing is
edited in place, which is why that works.

Recording a Champion who does not yet meet the threshold is **warned about, not
blocked** — `player_rank()` does not check eligibility either, and a professor
who watched the battles outranks a count. It says what is missing and asks.

### Players

`admin/players.html` adds someone who did not arrive through a tournament file,
and corrects a record that is wrong. It writes names, birth year, contact and
notes.

It cannot write a visibility flag — not because it declines to, but because
professors hold no `UPDATE` grant on those columns, so the attempt would be
refused. The screen states the current visibility and links to the consent screen
rather than offering a control.

There is no delete. A player record is never removed: attendance, ledger entries,
badges and registrations all point at it, and history has to keep resolving.
Correcting a Player ID is supported instead, and every foreign key referencing
players cascades so the correction carries rather than orphaning rows.

### Drop confirmation

`admin/drops.html`. A player asking to drop does not drop them: `request_drop()`
only marks the registration, and nothing moves until a professor confirms. That
is the point of the two steps — confirming is what promotes somebody off the
waiting list, and a promotion should not happen on an anonymous click.

The promotion rule lives in `confirm_drop()`, not in the page. It walks the
waitlist in order, skips anyone already holding a confirmed spot on another
flight of the same linked group, and skips anyone whose division is still full.
The screen's own job is to **name who was promoted**, because otherwise nobody
knows who to tell.

Two kinds of drop, deliberately weighted differently:

- **Someone who asked** has already confirmed it. The request is the
  confirmation, so one click finishes it.
- **Someone who did not ask** is a different act: it takes their place away and
  may promote somebody else, neither of which can be clicked back. That one asks
  first, naming the player.

The list is narrowed to events that **take registration**. A casual event nobody
signs up for has nobody to drop and no waiting list to promote from, so listing
it is noise at the desk. The one exception is any event with a request already
waiting, which is listed whatever its state — registration closes, and a request
made before it closed still has to be confirmable, or the player who asked is
stranded.

These lists are never public. Full names are shown for the same reason they
appear on a printed desk list.

### Gallery review

`admin/gallery-review.html` is the whole of the privacy control on the gallery:
three tabs -- waiting, on the page, turned down -- and on each card the
thumbnail, a link that signs and opens the full picture, who sent it, the pixel
size, an editable caption and a note.

A 480px thumbnail is not enough to see who is in a photograph, which is why the
full one is a click away. Approving saves whatever the caption box says, so
rewriting it is part of approving rather than a separate save. Turning one down
asks for confirmation, deletes both objects, and stamps `files_removed_at`;
after that the row can never be approved, because there is nothing left to show.

The screen deletes the files itself, because storage is an HTTP API rather than
something SQL can reach. If the decision saves and the delete then fails, it
says so plainly: the photograph is off the page either way -- the storage policy
stops signing it the moment the status changes -- but a file nobody meant to
keep is still sitting there and somebody should know.

### Players can ask to be listed

Under a looked-up card on `players.html` there is a form: ask to be listed, ask
to be taken off the site again, or record a Pokémon TCG Live name and a Discord
handle. It writes a `visibility_requests` row and **changes nothing by itself**.
A professor reads it at the top of the consent screen and decides, and every
flag still moves through `set_player_visibility()` with consent logged.

Both directions live in the same form. One that only ever added visibility would
put the easy half on the website and leave the half somebody might feel awkward
about to a conversation at a desk.

Each switch is three-state, and untouched means leave it alone. A form sending
false for everything nobody ticked would read as a request to be hidden from
somebody who only wanted to add a TCG Live name.

Player ID, last name and birth year together are the proof, with **one refusal
covering all three** — telling a wrong ID from a wrong name apart would make the
form a way to test which Player IDs exist. There is one pending request per
player: a second submission updates the first rather than queueing behind it.

It was Player ID and **first name** until this release, which was not a proof at
all: "Maya R." is published for every listed player and the player list prints
it beside the Player ID, so both halves were already on screen. A last name and
a birth year are never public at any consent level. They are asked for and never
shown — nothing returns a birth year, and only the year is ever typed.

**Contact can now be public, by request.** That reverses a rule, and the shape
is what keeps it safe: `show_contact` defaults false for everybody and never
defaults true, it is set only through `set_player_visibility()` so every change
is logged, public means the flag **and** `id_visible()`, and
`expire_stale_consent()` clears it with the rest — a handle cannot outlive the
consent that published it. A **TCG Live name is not a contact**: it is a game
handle, public wherever the player already is, with no flag of its own.

### Choosing which product you want

The second panel under a looked-up card. Reaching Crystal is the right to **buy**
a Booster Box at $161.64, which is a lot of money to a family, and somebody who
turned up eleven Sundays may want the Elite Trainer Box or the Bundle instead.
Until now the sheet the store works from said one thing per tier, so that
conversation happened at the till with a queue behind it, or did not happen.

`loyalty_tier_choices` holds one row per release per player, written by
`choose_loyalty_product()` behind the same proof as every other player form.

- **A product, not a tier name.** Crystal, Gold and Silver are how the thresholds
  are written down; what somebody is choosing between is a Booster Box, an Elite
  Trainer Box and a Booster Bundle. Each option leads with the product and its
  price, with the tier and its Sundays as the quiet line underneath — there to
  answer "can I take that one yet". What is sent is the tier's **id**, because
  the row is what identifies a product and `product` is free text a professor
  retypes on the releases screen.
- **A ceiling, never a claim.** It grants nothing: what a player may buy is still
  the tier their Sundays earned. So nothing checks the weeks when a choice is
  recorded, and a choice made in week two still reads correctly in week eleven.
- **Per release**, like the tiers themselves. Products and prices change between
  sets, so a new release starts everybody blank.
- **It takes effect immediately**, unlike a visibility request. That one is a
  professor's decision because it publishes something about a child and needs
  consent recorded against it. This records a preference about a purchase, on a
  card that is already public, and a player at home should not need approval to
  answer a question about their own money.
- **It is public**, on the player's own card under the loyalty figure: *Taking
  the Booster Bundle ($26.94)*, or *Asked for the Booster Box ($161.64) — 11
  Sundays needed* where their Sundays have not reached it yet. It was weighed the
  other way first, on the grounds that the commonest reason to take the smaller
  product is that it costs less. What settles it is that a card is only reachable
  through `get_player_summary()`, which returns nothing at all for a player whose
  ID visibility is not in force — so the cards this appears on belong to people
  who asked to be listed, which in this league is the adults. A child's card is
  not public.
- **No second read.** `get_player_summary()` is the only thing a player card
  reads and it carries the choice with everything else. That is also why the
  form **opens on what is already recorded** rather than on nothing: the page
  knows, so an untouched Save is a no-op instead of an ambiguous one, and
  saving redraws the card in place rather than reloading the lookup.
- `reached` is worked out in the database, not on the card: the page would need
  the tier's threshold and the threshold is not otherwise on the card.
- The options come from `loyalty_tiers`, which is public and is the same list the
  programs page prints, through the shared `openRelease()` — so the two pages
  cannot disagree about which release is open or what it offers.

### Visibility consent

`admin/consent.html` is the only screen that can make a player public, and it
cannot write the consent columns directly: professors hold no `UPDATE` grant on
them, so `set_player_visibility()` is not the preferred route but the only one
the API allows. Each switch is a separate call, so `consent_log` keeps one row
per decision rather than one row covering two.

The card reports what is **in force**, not what the flags say. Those differ more
often than they agree:

- `show_player_id` is a tri-state. Null means the age default is still in charge
  and moves with the player as they get older; true or false is a recorded
  decision that outlives their next birthday. The screen says which, because "no"
  and "nobody asked" are not the same fact.
- **The checkbox reads the permission, not the column.** An adult with nothing
  recorded is listed by the age default, so the box is ticked even though
  `show_player_id` is null. Reading the raw column showed an adult who *is*
  listed as unticked — confusing on its own, and it left no obvious way to take
  somebody off at their request, because the box they needed unticked already
  looked unticked. Unticking now records an explicit `false`, which outlasts the
  default.
- It is compared against that same permission on submit, so leaving an adult's
  box alone records **nothing**. Comparing against the raw column would have
  written an explicit "yes" every time a professor opened an adult's record and
  saved — consent invented by a page rather than given by a person.
- `show_name` is not null and defaults to false, so false carries no information
  about whether anyone was ever asked. It is worded differently for that reason.
- Consent needs attendance inside three months behind it. A player can have both
  switches on and still be invisible.

**Lapsed players are the case the screen exists for.** Their switches already say
yes, so an ordinary "save what changed" form would record nothing on exactly the
visit that matters. When consent has lapsed the form re-writes both switches and
a fresh consent date, and the button says re-confirm.

Lapsed is derived from `id_visible()` rather than recomputed in the browser: if
the switches permit, attendance exists, and the database still says no, the only
remaining reason is recency. That cannot drift from the three months actually
enforced.

Two rules the database does not hold, which the interface therefore does:

- **A minor's consent comes from a parent or guardian.** The function accepts
  either source for anybody. For a minor the control is removed rather than
  defaulted, so it cannot be set to "the player" by a slip. A player with no
  birth year counts as a minor and is treated the same way.
- **A name is never shown without the Player ID.** The database holds this one —
  `name_visible()` is false whenever `id_visible()` is — but recording a switch
  that silently does nothing misleads the professor, so the form says so.

### Passwords

`admin/password.html`. Supabase Auth could always do this; nothing on the site
used it, so a professor who forgot a password had no route back in and the
sign-in screen told them to ask somebody who had no way to help.

One page, three states, because they are the same conversation from different
starting points:

- arriving from a reset link, with a token to exchange
- already signed in, changing a password that is known
- neither, asking for a link

A reset link is answered **identically whether or not the address has an
account**. Otherwise the form becomes a way to find out who the professors are.

Eight characters minimum, which is more than Supabase's own floor: these
accounts can read every player's full name and birth year.

#### Supabase configuration this depends on

The reset email's link goes wherever **Authentication → URL Configuration** says,
not wherever the page asks. `redirectTo` is only a request, and an address that
is not allow-listed is ignored — which is why an earlier reset attempt landed on
`localhost:3000`. Both of these have to be set:

- **Site URL** — `https://tanner-buckets.github.io/nova-north/`
- **Redirect URLs** — add `https://tanner-buckets.github.io/nova-north/admin/password.html`,
  and `http://localhost:8000/admin/password.html` to test locally

The built-in email sender is rate limited and meant for development. For four
professors resetting a password once in a while it is enough; if links start
failing to arrive, the fix is SMTP under **Authentication → Emails**, not a
change here.

### The player page, signed in

`players.html` is public, and shows a professor everything.

The browse list is consent-gated for the public: a player without consent is
absent rather than anonymised, because this is a browse list rather than a set
that has to be complete. For a signed-in professor it is every player, with a
name and ID search, and the ones the public cannot see are marked.

`get_player_summary()` used to return null for anyone whose visibility was not in
force, which is right for the public and wrong for the people running the league.
A professor already reads every name on the admin screens; having the player
lookup answer "no such player" for a child is not a privacy measure, it is a
professor being lied to about their own league. **Consent decides what the public
sees. It was never meant to decide what a professor can look up.**

For an anonymous caller nothing changed: the gate still applies, the label still
comes from `display_label()`, and `public_players` is untouched. A professor sees
the real full name and a `visible_publicly` flag, so the card can say plainly
that this player is not on the public site.

The card also carries links for a signed-in professor — **prize points, Trainer
Card, visibility and consent, player record** — each already pointing at that
player.

Those four screens are all about a single player, and a professor rarely wants
just one of them: consent, points and the Trainer Card come up in the same
conversation at the desk. So every one of the four carries the same row, minus
itself, and `playerLinks()` in `supabase-client.js` is the single definition of
it. Having to search for the same person three times was the tax that made the
tools feel slow.

**One search field everywhere.** `playerPicker()` in
`admin/attendance-core.js` is the single implementation, used by the upload,
manual attendance, points, Trainer Card and consent screens. It used to be two
fields — one for an ID, one for a name — and the consent screen carried its own
second copy of the same idea, so the lookup behaved differently depending on
which screen you were on. Digits match an ID, letters match a name, and one
query does both: there is no mode to choose and no wrong box to type in. Typing
is debounced, out-of-order replies are discarded, and Enter picks the only match.

**The public page searches too.** It filters `public_players` on
`display_label`, which is exactly what consent already decided: a player whose
name is public reads as "Maya R." and can be found by name; one who consented
only to their ID reads as the ID and can be found only by that. Nothing can match
on a value the public may not see, because no such value is in the list being
matched against.

**One search field, not two.** The page already asks for a Player ID, so a second
box doing the same job a few centimetres away is the kind of thing that makes
somebody hesitate at the desk. Signed in, that field becomes "Player ID or name":
typing filters the list live, digits still look up an ID, a name matching one
player opens them, and a name matching several leaves the list filtered to pick
from. It is read by the single existing submit handler rather than by a second
listener — two listeners on one form fire in registration order at the target, so
a later one cannot pre-empt an earlier one.

One consequence worth knowing: the visibility gate used to double as an existence
check, since an unknown ID is never visible. A professor passes that gate, so an
unknown ID is now refused on its own.

### Resources

`admin/resources.html` is a page of outside links, grouped by when a professor
reaches for them: **Rules** (the Play! Pokémon rules and resources hub, and the
clipboard penalty sheet), **Running a league day** (Play! Tools, a full-screen
round timer, a raffle wheel), and **Professors, and keeping up** (the Professor
Program, Professor University, PokéGym).

Static HTML, no module, no database call — it is a list of links to other
people's websites. It does not gate on sign-in either: there is nothing to sign
in for, the other tools gate because they read data rather than because of the
folder they live in, and a gate here would be theatre.

Each card carries the bare host under its description, and `PDF` where the link
is a file. The whole page is somebody else's website and a professor about to tap
one should be able to see which one — a phone has no status bar to tell them.

**The page says which links are official and which are not.** The pokemon.com
ones are; a timer, a raffle wheel and a community forum are not. Listing them
together without saying so would imply an endorsement nobody gave. Every
description is written here rather than copied from an official source, and the
page notes that official documents get moved, pointing at the rules hub as the
way to find where one went rather than leaving a dead link looking like a fault
in this site.

### Trainer Card Creator

`admin/trainer-cards.html` prints membership cards, eight to a Letter page.
Build a list, check the ranks, print. A print stylesheet, not a generated file —
the browser's own Save as PDF makes the PDF, and Margins must be set to None or
the cards shift off the template.

Three ways to build the list: **everyone active**, meaning attendance in the
last three months — the same window consent uses everywhere else; **everyone
without a card yet**; or search somebody up by Player ID or name. Each row
carries a rank dropdown prefilled with what the season says, because a professor
sometimes knows something the record does not.

**The two seasons are deliberately different.** The rank and badges come from
the season that has been played, while the print record is filed under the
season the card is issued for — a card handed out at the start of 2027 shows
what was earned in 2026. Both are constants at the top of `trainer-cards.js`,
and `trainer_card_roster()`, `trainer_card_batch()` and
`record_trainer_card_prints()` all take the season as a parameter so the pairing
is visible in one place rather than baked into SQL.

**A card is the only place a full name and a birth year appear together.** It is
the player's own card, handed to the player. The roster that chooses who gets
one carries no birth years at all; only the batch call does, and only for the
players already chosen. That split is the point, not an accident of design.

Measurements come from the supplied template PDF rather than from taste: a card
is 251.97 by 158.70pt, columns start at 35.74pt and 319.43pt, rows repeat every
181.3pt, and the three field boxes were measured off the artwork — each 10.03%
tall, starting 27.54% across.

Nothing is printed inside a **9.52pt edge** — 6% of the card height, the same
inset the heading block uses, so the badge run starts level with the two text
lines. Cards are cut by hand from a sheet of eight, so the last millimetre of
any one of them is the least reliable part of it. The two lines themselves read
"League" and then the rank, which is the stored name ("League Ace Trainer")
split across them.

Badges print as silhouettes riding the inside edge of the white circle, top to
bottom: the artwork used as a CSS mask, filled with the `tile_color` already
stored on the badge row. The circle is measured off the template rather than
eyeballed — fitting its left edge gives centre (730.0, 321.5) and radius 348.5,
sub-pixel wherever the edge is steep enough to measure. `arcPlacement()` spreads
them at a comfortable pitch until they would reach the name box, then compresses
and shrinks just enough that all thirteen fit without touching.

**That circle has moved, and when it does the badges follow it in silence.**
The replacement template put it at (730.0, 321.5) from (815.8, 225.6); nothing
failed, because the arc was still an arc and every badge was still drawn — onto
the gold band, where a gold-ish silhouette on gold is a card with no badges on
it. Twenty-six positions across the ordinary badge counts landed there. What
catches it is sampling the template under each badge's own square and counting
gold pixels, not looking at a rendered card.

Several of the stored colours are nearly white — Friendship is `#fefec5`,
Community `#ffcbde` — and they sit on a white circle, so each silhouette carries
a hairline halo. It goes on the list rather than the item, or it outlines the
square the mask was cut from instead of the shape.

Three things were learned the hard way here. A third of a field box, the size
first asked for, made every badge disappear — the art is mostly thin limbs and
5.3pt leaves four stray pixels, so 8pt is the floor. A `url()` inside a CSS
custom property resolves against the **stylesheet**, not the page, so a path
written `../images/` for an admin page resolved above the site and 404ed in
silence; the path is made absolute in page code first. And the sheet has to
escape `main`, which is capped at 46rem — 552pt, narrower than the 612pt page it
contains — or the browser shrinks every card to about 94% to make it fit, which
still looks plausible on screen. `.card-print main` drops the cap in print, and
the page box is a **named** `@page trainer-cards` so the other printable pages
keep their margins.

**A Champion carries a gold star**, on the white below the gold band and in from
the right edge, about a fifth taller than a field box and dropped by its own
height so it clears the band. The band's lowest point across the star's own
columns is the measurement that places it: 45.61% of the card height on the
current template, which puts the star at 58.963%. It was 30.6% and 43.953%
before, and against the new artwork a sixth of the star's box would have been
gold on gold. Its shadow is a `drop-shadow`, so it follows the polygon rather
than the square. The artwork's own label shadow averages (86, 83, 72); 0.65
black over white renders (89, 89, 89). It is an SVG polygon
rather than a star glyph, because there are no web fonts here and a glyph is
whatever shape the reading font happens to carry; the gold is `#b99d2c`, sampled
off the band. Which rank earns it comes from `requires_elite_four` on
`trainer_card_ranks` rather than from matching the word "Champion".

**The "League" and rank lines take their colour from the labels drawn on the
artwork**, so they read as part of the card rather than as something typed over
it. That is white on the current template, because `Name:` is white on it; it
was gold on both of the earlier ones. The card's gold on the grey building is
1.29:1, which on paper is a smudge, so this is legibility rather than taste.
Four things are sampled from the artwork and move with it — the circle, the
star's position and gold, these two lines, and the fallback badge fill — and a
replacement means re-measuring all four.

**The two lines are condensed, by a `scaleX(0.85)` on the block.** The pokéball
cuts in from the right and further in the lower you go, so `Cooltrainer`, the
widest rank the ladder holds, is boxed in: the ceiling on plain size is
**16.03pt**, one per cent above where it sat, which is no answer to type that
is hard to read. Squeezing buys 18.5pt at the same clearance, and it is what
the artwork itself does — `Birth year:` is a heavy condensed sans, which is how
it reads at a 6.72pt cap height. A transform rather than a narrow font family,
because a missing family sets wide and runs onto the ball silently, and there
are no web fonts here to guarantee one.

**A card counts as printed the moment the dialog opens.** Nothing tells a page
whether the print went ahead, and assuming it did not is worse — that hands out
duplicates. The screen says so plainly, and **"The cards did not print"** is the
way back: it voids the run just made and puts everyone on it back on the list.
The button appears only once cards exist and withdraws as soon as the list
changes, so it never refers to a run the professor has moved on from.

A run has an id — `trainer_card_prints.batch_id`, one uuid per press of Create
the cards — and the undo names it. Voiding by player and season instead would
catch whatever is newest for those players, which is usually right and
occasionally not: two professors on one league day, or a reprint for somebody
who was missed. The rows are voided rather than removed, and voiding is a
`SECURITY DEFINER` function rather than an `UPDATE` grant, which would let any
signed-in professor write any column of any row from a browser.

### Printable lists

`admin/print.html`. Loyalty tiers to hand to the store, and pre-registration to
work from at the desk. Both are `@media print` stylesheets on a professor-only
page — there is no PDF library and no generated file.

Both sheets carry full names and Player IDs. That is a **disclosure to the venue
and to whoever runs the desk, not publication**: nothing on them is ever rendered
on a public page. Most of these players are children, so each sheet is footed
with what it contains and the instruction to hand it to a person rather than
leave it out.

The loyalty sheet asks `loyalty_weeks()` once per player rather than counting
attendance in the browser. The rule — distinct days inside the window plus the
carryover bridge — lives in the database, and a second copy here would be a
second answer that could disagree with the player's own card. It is a handful of
calls for a sheet printed once a release, and only for players with attendance in
the window at all. If the league outgrows that, the fix is a view, not a copy of
the rule.

**The sheet is grouped by the product being handed over**, so a player who asked
for a different one is listed under *that* product rather than under the tier
they earned. A till works down a group and hands out the thing in the heading; a
row sitting in the Crystal list that is secretly a Booster Bundle is the mistake
this is built to prevent. They carry a line under their name in italics —
"Earned Crystal, asked for this instead" — because a Crystal player standing in
the Silver list needs one. It is a line in the name cell rather than a column of
its own, since most rows do not have one and a column of empty cells on paper
read at a till is a column somebody checks and then ignores.

**Only where their Sundays reach that product's tier.** A choice is a ceiling,
not a claim: somebody on nine Sundays who asked for a Booster Box stays in the
tier they earned, unmarked, and the choice waits until they get there. The
status line under the build button says how many are listed under something
other than what they earned, because that is the number the store needs a
different box ready for.

Players below every threshold are listed under "Not yet at a tier" rather than
dropped, so the store is told who is close and not only who has arrived. The
waiting list prints in **queue order, not alphabetically** — the order is the
only information a waiting list carries, and sorting it by name would destroy it.

### Known gaps, carried forward

- **16 Player IDs appear in the league spreadsheets but in neither official
  export.** They hold 18 opening balances worth 77 points and 5 carryover rows
  worth 5 weeks, all skipped rather than guessed at. Adding them later is a clean
  insert: the sets do not overlap, so there is no duplication risk.
- **`finalize_release()` is not written.** Deferred until Delta Reign closes on
  1 November 2026. `loyalty_results` exists and is waiting for it.
- **Nobody is visible yet.** Visibility needs a consent flag *and* attendance
  within three months, and `attendance` starts empty by design — the imported
  weeks had no dates, which is why `loyalty_carryover` exists. The first TDF
  upload is what brings the system to life, and the consent screen is what makes
  anyone appear on the public site afterwards.

### Scheduling the consent expiry job

Scheduled and running daily at 07:00 UTC. Deliberately not in the migration:
creating an extension behaves differently per environment, and a failure there
would block the whole deploy. It was enabled at Dashboard → Integrations and
scheduled with:

```sql
select cron.schedule('expire-stale-consent', '0 7 * * *',
                     'select public.expire_stale_consent()');
```

The read-time check in `id_visible()` fails closed regardless, so nothing is at
risk if this is late. The job only stops stale flags sitting in the database.

### Importing players

Not as a migration. Migration files are committed to this public repository, so
seeding players there would publish their names permanently. The import runs out
of band — Supabase Studio's CSV import, or a local script using `service_role`
that never enters git.

The same applies to professors. Each signs up through Supabase Auth, then their
`user_id`, display name and Player ID are inserted by hand in the dashboard.

### Verifying a deployed migration

```sql
-- tables exist with RLS on
select relname, relrowsecurity from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('earning_actions', 'prize_items', 'releases', 'loyalty_tiers');

-- policies
select tablename, policyname, cmd, roles from pg_policies
where schemaname = 'public' order by tablename, cmd;
```

Then check the boundary from outside the database, with the anon key: a `SELECT`
on `prize_items` should return rows, and a `POST` to it should be refused. The
second one is the property that actually matters.
