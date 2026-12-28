# CLAUDE.md — LoCo League site

Project rules. Read before making changes. These are constraints, not suggestions.

---

## What this is

A website for LoCo League, a local trading
card game league run in partnership with a game store. It tracks prize points,
loyalty progress toward store purchase tiers, and event registration. Professors
(volunteer organizers) manage the data. Players read it.

The league is **LoCo League**, everywhere. There is no separate long form: the
name is the same in the masthead, the footer, page titles and body copy.

Every page carries the strapline "A Play! Pokémon league at Continental Cards,
Ashburn" under the name, so a visitor landing on any page knows what and where
this is.

Check-in opens Sundays at 2:00 PM and play begins at 2:30 PM, at
Continental Cards Tournament Location, 21140 Ashburn Crossing Dr #110, Ashburn,
VA 20147. **2:00 is the time the site leads with**, everywhere a single time is
shown: it is the one a player needs to act on.

Many players are children. Privacy rules in this file are not negotiable.

---

## Hard constraints

- **No framework.** No React, Vue, Svelte, Next, Astro. Vanilla JavaScript only.
- **No build step.** No bundler, no transpiler, no `npm run build`. Files served
  as written.
- **No TypeScript.** Plain `.js` files.
- **Static hosting.** The site is served by GitHub Pages. Nothing runs on a server.
- **Mobile first.** Players read this on a phone at a game store. Design for a
  narrow viewport, then widen.
- **One CSS file.** No CSS framework, no Tailwind, no preprocessor.
- **No web fonts.** Georgia for display, the system sans for body. Both are
  already on the machine; a font file is a dependency and a request.
- **ES modules via CDN only.** `supabase-js` is imported from a CDN URL. Nothing
  else is added without asking.
- **One third-party embed exists**, the Google map in the home page's meeting
  details, asked about and approved. It loads outside content on a page children
  use, which is why it was a question rather than a decision. The Discord join is
  a plain link, not an embed, and loads nothing, and neither does anything on the
  Resources page. Do not add a second embed without asking.

If a task seems to need a framework or a build step, stop and ask. Do not add one.

---

## Intellectual property

- Branding and wording are original. The league name, the mark, the palette and
  every phrase on the site are ours.
- **Official Pokémon artwork and marks are used deliberately**, supplied by the
  league organiser, who holds the relationship with TPCi. The risk was raised
  before any of it was committed: the repository is public, the site is deployed,
  and git history is permanent. Do not remove any of it on the grounds of the
  earlier rule — it is here on purpose. What is here:
  - `images/badges/*.png` — character art for the original thirteen badges
  - the `badge-art` storage bucket — artwork uploaded by a professor since
  - `images/play-pokemon.png` — the Play! Pokémon mark, footer of every page
  - `images/league-challenge.png`, `images/league-cup.png` — the official marks
    for the two sanctioned events, supplied by the organiser. Quantised to a
    64-colour palette: they are flat logo art, and RGBA cost five times as much
    for a picture with no gradients in it.
  - `images/worlds.png` — the World Championships mark. It was the single mark
    for every premier event and is now the fallback for one that is neither a
    Cup nor a Challenge. Still here on purpose.
  - `images/snorlax.gif` and `images/snorlax-still.png` — a clip of official
    animation, supplied by the organiser for the noise meter on the tournament
    operations page, and asked for by name. It is 13 MB, which is most of this
    repository: it is 272 frames and all of them are needed, because the whole
    point of the control is how far into the clip it gets. The still is frame
    one, written out of the same decoder, so the page costs 36 KB until
    somebody asks for motion. **It carries a makeagif.com watermark**, which is
    left alone rather than cropped out.
  - `images/cc-logo.png` — the venue's own mark, behind every earned badge
  - `images/icon-32.png`, `images/icon-180.png`, `favicon.ico` — the same venue
    mark, on graphite, as the tab icon. Chosen by the organiser over an original
    league mark; the concern that it reads as the store's site rather than the
    league's was raised and answered.
- Do not add further official artwork without asking.
- Do not copy text from official sources.
- Describe the league; do not represent it as official.
- **Never put "Pokémon" or "Pokemon" in the domain name**, a social account
  handle, or the site title. TPCi's Media Usage Guidelines prohibit brand names in
  a domain name or publication name, and prohibit any use implying affiliation or
  endorsement.

---

## Privacy — the rules that matter most

### Never public, at any consent level

- Full last name
- Birth year, or any date of birth
- Age division (Junior / Senior / Master)
- Professor notes
- Pre-registration lists — who registered for an event is never public

**Contact used to be on that list and no longer is.** A player may now ask for
their Discord handle to be published, and a professor may grant it. This was a
deliberate change, made knowingly. What keeps it safe is the shape of it, so do
not loosen any of these:

- `show_contact` defaults **false** for everybody and never defaults true. The
  age-based default that `show_player_id` has does not exist here.
- It is set only through `set_player_visibility()`, so every change writes a
  `consent_log` row naming who recorded it and on whose say-so. A minor needs
  guardian consent, as for any other flag.
- Public means `show_contact` **and** `id_visible()`. A contact detail cannot
  outlive the consent that published it, and it lapses with the three-month
  attendance rule like everything else. `expire_stale_consent()` clears it —
  that is the part worth checking if either is ever rewritten.
- `get_player_summary()` is what decides. It returns `contact` as null to
  anybody who may not see it, so no page ever reasons about this itself.

These are visible only to a signed-in professor. Division and birth year are
stored and used for logic (registration caps, minor status) but never rendered.

### Player identity is consent-gated

The site shows **Player IDs only** by default, and names never by default.
Two independent switches, both professor-controlled:

| Switch | Adult default | Minor default |
|---|---|---|
| Player ID visible | Yes | **No** |
| Name visible (first name + last initial) | **No** | **No** |
| Contact visible (Discord handle) | **No** | **No** |

Rules:

- Only a **professor** may change a visibility flag, and only with the player's
  consent, or a parent's or guardian's consent for a minor.
- An adult may ask a professor to hide their Player ID. No public self-service
  toggle in v1.
- A name is never shown without the Player ID also being shown.
- Every change writes a `consent_log` row. Changing a flag outside
  `set_player_visibility()` is a bug.

### Consent expires after three months

Visibility lapses when a player has no attendance in the preceding three months.
Enforced **twice**: every public read tests attendance recency so it fails closed,
and a scheduled job clears the stale flags so the data does not persist.

A returning player is not restored automatically. A professor re-confirms consent.

### Two states for a non-consented player

- **Lookup and browse lists** — omit the player entirely.
- **Sets that must be complete** (event result ordering, counts) — render the
  literal label `PLAYER`, with no other identifying value.

Never invent a third form. Never render a partial name, an initial, or a
truncated ID as a substitute.

### Photographs

A photograph is the one thing on this site that shows a child's face, and the
consent model above cannot help with it: there is no flag on a picture and no
way to tell from the file who is in it. A person decides, every time.

- **Nothing is visible until a professor approves it**, and that is enforced in
  the database, not the page. The `gallery` bucket is **private** — unlike
  `badge-art` there is no public URL — so a file can only be fetched through a
  signed URL, and anon may only sign an object an approved row points at. A
  photograph waiting for review is unreadable even to somebody holding its exact
  path.
- **A published photograph carries no identity.** No name, no Player ID, no
  division, no date beyond the day it was sent. The submitter is recorded so a
  professor knows who to ask, and `approved_gallery()` does not return that
  column.
- **The caption is the leak.** It is the one place a submitter can type a child's
  name onto a public page, so a professor can rewrite or clear it before
  approving, and the form asks people not to put names in it.
- **Taking one down is the same action as turning one down.** A parent changing
  their mind is the likeliest request this will ever get, and it must not be a
  different button somewhere else. Both delete the files and keep the row.
- **Camera and location data never reach the server.** A phone photograph
  carries EXIF, very often including the GPS coordinates of the room. The page
  resizes and re-encodes to a canvas before uploading, which keeps the pixels
  and nothing else — the stripping is a consequence of resizing rather than a
  step that can be forgotten.

### Proving who you are

Four public forms let a player change something about themselves: the visibility
request (which also carries a TCG Live name), the gallery submission, the drop
request, and the loyalty product choice. All four ask for the same proof —
**Player ID, last name and birth year** — checked by
`player_identity_matches()`. The proof guards the **write**; nothing is read
back through it.

**It used to be Player ID and first name, and that was not a proof.**
`display_label()` publishes "Maya R." for every listed player, and the player
list prints it with the Player ID beside it: for anybody listed, both halves
were already on screen. A last name and a birth year are in the never-public
list at the top of this file, no page renders either, and `get_player_summary()`
does not return them. That is what makes them worth asking for.

- **One refusal covers every field.** Telling a wrong ID from a wrong name apart
  would make these forms a way to test which Player IDs exist and then guess
  details against the ones that do.
- **Birth year is asked for, never shown.** Nothing returns it, nothing writes
  it, and only the year is ever typed — the rule against storing a full date of
  birth is untouched. The registration form already asks a player for their own.
- **A player whose birth year is null falls back to the last name alone.** Some
  rows predate the registration form. The alternative is somebody who can never
  prove who they are and is told only that nothing matched, and a last name is
  still never public, so this is a weaker proof rather than none. It fixes
  itself the moment a professor records the year.
- **`player_identity_matches()` is not callable from a browser.** Execute is
  revoked from `anon` and `authenticated`: a boolean answering "is this the
  right birth year" is a guessing oracle with nothing rate-limiting it. The four
  callers are `SECURITY DEFINER` and run as the owner.
- **The drop request is the one matched against the registration row** rather
  than the player row, because it is proving who made a booking.

### Implementation rules

- **Row Level Security is row-level, not column-level.** Hiding a column requires
  a view or column grants, not a policy.
- The anon key gets **no direct SELECT** on `players`, `registrations`,
  `attendance`, `loyalty_results`, or `consent_log`.
- Every public-facing surface gets its display string from `display_label()`.
  Never assemble a name from columns in page code.
- **Never decide whether somebody is public by reading `show_player_id`.** The
  flag is three-valued and it is only half the rule: null means "use the
  age-based default", which for an adult is **yes**, and visibility also lapses
  without attendance in the last three months. `id_visible()` is the only thing
  that knows, and `public_players` is that function applied to everybody — a
  professor screen asking "is this player listed" should test membership of that
  view. The players page read the flag directly and got it wrong both ways: every
  consenting adult who had never been toggled by hand showed as "not public"
  while appearing correctly on the public list, and a recorded consent whose
  attendance had gone stale showed as public when it was no longer in force.

### Players can ask

`players.html` carries a form under a looked-up card: ask to be listed, ask to
be taken off again, or record a Pokémon TCG Live name. It writes a
`visibility_requests` row and **changes nothing**. A professor reads it at the
top of `admin/consent.html` and decides, and the decision goes through
`set_player_visibility()` like every other flag change.

- **Both directions, one place.** A form that only ever added visibility would
  put the easy half on the website and leave the half somebody might feel
  awkward about to a conversation at a desk.
- **Untouched means "leave it alone".** Each switch is three-state. A form that
  sent false for everything nobody ticked would read as a request to be hidden
  from somebody who only wanted to add a TCG Live name.
- **Player ID, last name and birth year**, the same proof every other player
  form asks for. See **Proving who you are** above.
- **One pending request per player.** A second submission updates the first, so
  correcting a typo does not leave a professor two rows to reconcile.
- **The review row says whether the player is under 18**, because guardian
  consent is the rule for a child and the screen should not make a professor go
  and look it up before deciding. The "who agreed" field starts on *guardian*
  for a minor.

**A TCG Live name is not a contact.** `ptcg_live` is a game handle and is public
wherever the player is already public — no flag of its own. It is not a way to
message somebody, which is the whole reason contact needs one and this does not.

When in doubt about whether something can be shown publicly: it cannot.

---

## Security

- Client code uses the **anon key only**. It is public by design.
- The **`service_role` key must never** appear in any file in this repo, in
  client code, or in an example. If a task seems to need it, stop and ask.
- `.env` and `.env.local` are gitignored. Never commit them.
- **Every table gets RLS enabled and at least one policy in the same migration
  that creates it.** A table without a policy is a bug.
- Public write access exists only for event registration, drop requests and
  gallery submissions. Everything else requires an authenticated professor.
- Professor identity is checked against the `professors` table by `auth.uid()`.

### Migrations deploy automatically

The Supabase GitHub integration is enabled. **A migration file pushed to `main`
is applied to the production database.** There is no confirmation step.

- Review of migration SQL happens **before commit**, not before deploy.
- Never edit a migration that has already been pushed. Write a new one.
- Do not commit a migration as work in progress. If it is in `main`, it is live.
- **Recreating a function whole means starting from its CURRENT definition**,
  not from the migration that first created it. A `returns table` column list is
  part of the signature, so changing one forces a drop and a create often enough
  that this comes up regularly — and the migration that created the function is
  the obvious one to copy the body from and is usually the wrong one.
  `20261116160000` added the two deck list columns to `rental_deck_shelf()` by
  starting from `20261022160000`, and silently undid `20261023120000` in the
  process: tags went back to bare labels and every coloured pill on the programs
  page fell back to grey. **Nothing failed**, which is why it shipped — a tag
  with no colour is a legitimate state, so `readableOn(null)` returned null and
  the page drew the quiet pill exactly as designed. `20261117120000` put it
  back. Where a function has been redefined more than once, the newest migration
  naming it is the only safe thing to start from; `grep` for the name first.

---

## Data model principles

- **Append only.** The point ledger is a log of transactions. Balance is a sum.
  Never store or update a running total column.
- **Void, never edit.** Correcting a mistake means writing a reversing entry that
  references the original. Never update or delete a ledger row.
- **Retire, never delete.** Earning actions and prize items get an `is_active`
  flag. Historical rows must keep pointing at valid records.
- **Whether somebody played is recorded, not derived.** `attendance.played` is
  the only place the day and the fact meet: the play award is a ledger row, and
  the ledger carries no attendance date. **Null means not recorded**, from before
  the column existed — never treat it as false, or a day of tournament players
  reads as a day of spectators.
- **And whether they judged, the same way.** `attendance.judged` follows every
  rule `played` does, and exists because the answer was being collected and then
  thrown away: the upload screen asked which judges were there, drew a tag on
  screen from the answer, and never wrote it down. A judge arrived as a row with
  `played = false`, indistinguishable from somebody who turned up and did not
  enter, and the history's Judges column was fed only by the imported
  spreadsheet era. **Null is not false here either**, and it means something
  slightly different: not that the column did not exist, but that *nobody was
  asked*. A screen with no judges question writes null rather than claiming
  nobody judged, and so does the upload screen when the roster will not load —
  `judgesAsked` is how a screen says the answer in front of it is a real one.
  Deriving this from the staff roster instead would be wrong twice over: a
  roster member who came to play is not a judge that afternoon, and a judge who
  has left the roster since would vanish from a Sunday they worked.
- **The manual attendance screen does not ask yet**, so a day recorded by hand
  reports its judges as not recorded rather than as none. That is honest and it
  is half a feature: a Sunday with no tournament file still has a judge. The
  card to copy is `judgesCard()` in `admin/upload.js`, and it would want
  lifting into `attendance-core.js` rather than copied, like everything else
  both recording screens share.
- **Derive, do not store.** Division comes from birth year. Loyalty week count
  comes from counting distinct attendance dates. Release membership comes from the
  date falling inside the release window. Consent in force comes from the flag
  plus attendance recency. The one exception is `loyalty_results`, a snapshot of a
  closed release.
- **Player ID is the key.** Names change spelling between imports; Player ID does
  not. Match on Player ID and update the name.
- **Defaults are overridable.** Point values are defaults a professor can change
  at entry time.

### Merging a duplicate player

The same human entered twice. It has happened twice — Zane D in
`20261022170000`, Abbie Coppage in `20261112120000` — and both are migrations
rather than a screen, because it is rare, irreversible and worth reading before
it runs.

- **Merge, never delete.** A Sunday's attendance or a prize point filed under
  the wrong id belongs to that person and should move. A plain delete either
  fails on a foreign key or quietly takes the history with it.
- **Both ids are named in the file**, never searched for. An id is exact, and a
  migration that went looking for "the other Abbie" would be guessing at a real
  child's records. A name check is the seatbelt: if the id turns out to be
  somebody else, stop before touching their records.
- **EVERY TABLE THAT REFERENCES `players` HAS TO MOVE**, or the final delete
  fails on the one that was forgotten. The Zane merge missed
  `loyalty_carryover`, `loyalty_results` and `elite_four_wins`, and survived
  only because that duplicate happened to have no rows in any of them. The
  current list is in `20261112120000`; when a new table takes a `player_id`, it
  belongs in the next merge.
- **AND EVERY COLUMN, NOT EVERY TABLE.** Every merge so far has walked one
  `player_id` per table, and `elite_four_wins` now references `players` twice:
  `player_id`, who won, and `defeated_player_id`, who they beat. A merge that
  moves only the first leaves rows pointing at the duplicate and the final
  delete fails on the foreign key — loud rather than silent, but a merge that
  stops half way is its own problem. The next one needs both:

  ```sql
  update public.elite_four_wins set player_id = v_keep where player_id = v_dupe;
  update public.elite_four_wins set defeated_player_id = v_keep
   where defeated_player_id = v_dupe;
  ```

  The second needs no collision check: the unique constraint is on
  `(player_id, season_year, battle_number)` and says nothing about who was
  beaten, so moving an opponent reference can never collide.
- **Where a move would collide, the duplicate's copy is dropped**, because the
  keeper already has that fact and the constraint says so: one attendance row
  per day, one badge once, Champion once a season, one Elite 4 battle per
  season, one loyalty result per release, one live registration per event, one
  pending visibility request.
- **`staff.player_id` is UNIQUE**, so a roster link cannot simply move. If both
  ids are on the roster the duplicate's row is unlinked and kept, loudly,
  because two roster rows for one person is a second duplicate only a person
  can settle.
- **Nulls are filled, nothing is overwritten.** A birth year or a contact
  recorded on only one of the two rows is still a fact about the person, and
  deleting the duplicate would throw it away. A professor who corrected a field
  outranks whichever row happened to survive.
- **The guards notice rather than raise**, so a bad id cannot fail a deploy that
  other migrations are riding on. The cost is that an unread notice makes a
  no-op look like a success, so **verify on the players screen afterwards**:
  one of them, with the attendance and points intact.

---

## Domain rules

- **One loyalty week per calendar day**, regardless of how many events a player
  attended that day. Enforced by a unique constraint on (player, date).
- Loyalty resets each **release**. A release has a date window and its own tiers.
  Tier names are Crystal, Gold, and Silver; the product each earns, the
  thresholds, and the number of tiers vary per release.
- **A tier earns the right to buy at MSRP, and the price is on the page.**
  `loyalty_tiers.msrp` is the product's list price, shown under the product on
  the programs page and beside it on the printed loyalty sheet. The page had
  always carried "at MSRP" in a column heading and never a figure, which does
  not answer the question somebody weighing eleven Sundays is asking, and sent
  whoever is on the till looking a price up with a player standing there.
  - **Null is not zero, anywhere.** No price recorded and a free product are
    different facts. A null prints nothing; a zero would print as free. Both
    surfaces test for it, which is the whole reason the column is nullable with
    no default rather than defaulting to 0.
  - **numeric, not a float.** 161.64 is 36 packs at 4.49 and binary floating
    point does not hold it.
  - **The admin form fills a new tier with the usual product and its price.**
    Crystal is a Booster Box at $161.64, Gold an Elite Trainer Box at $49.99,
    Silver a Booster Bundle at $26.94 — the standard Mega Evolution prices, and
    what every release has used so far. They are defaults a professor types
    over, like the event type presets, not rules. An existing tier always shows
    what was saved and never reaches for one.
  - **Only the Sundays decide whether a tier exists.** It used to take clearing
    the Sundays *and* the product, which stopped working the moment the product
    arrived prefilled: dropping a tier would have meant deleting a word nobody
    typed, and leaving it would have put the tier back.
  - **A price in the data is not a price announced by the publisher, and the
    defaults are last verified rather than current.** Delta Reign's prices are
    the ones confirmed against a distributor list. Flowing Fists does not
    release until 5 February 2027 and its prices are not published, so it
    carries Delta Reign's, by decision rather than assumption, and so do the
    defaults for every release after it. When a set is announced at a different
    price, correct the rows on the releases screen and move `TIER_DEFAULTS` on
    in the same breath. Never write a price into page code.
- **A player can say which PRODUCT they want, and it is a ceiling.** Reaching
  Crystal is the right to buy a Booster Box at $161.64, which is a lot of money
  to a family, and somebody who turned up eleven Sundays may want the Elite
  Trainer Box or the Bundle instead. `loyalty_tier_choices` is one row per
  (release, player), written only by `choose_loyalty_product()`, from the panel
  on `players.html`, behind the usual proof.
  - **A product, not a tier name.** Crystal, Gold and Silver are how the
    thresholds are written down; what somebody is deciding between is a Booster
    Box, an Elite Trainer Box and a Booster Bundle. The form leads with the
    product and its price and puts the tier and its Sundays in a quiet second
    line, there to answer "can I take that one yet". What is sent is the tier's
    **id**, because the row is what identifies a product — a product name is
    free text a professor can retype on the releases screen.
  - **It never grants anything.** Asking for a Booster Box on nine Sundays is
    still nine Sundays. That is why nothing checks the weeks when a choice is
    recorded: a choice made in week two has to still be right in week eleven.
  - **Per release, like the tiers themselves.** Products and prices change
    between sets, so a preference about a Booster Box says nothing about the
    next one. A new release starts everybody blank.
  - **It takes effect immediately**, unlike a visibility request. That one is a
    professor's decision because it publishes something about a child and needs
    consent recorded against it; this records a preference about a purchase, on
    a card that is already public, and a player at home should not need approval
    to answer a question about their own money.
  - **It is public, under the loyalty figure on their own card.** It was weighed
    the other way first, on the grounds that the commonest reason to take the
    smaller product is that it costs less. What settles it is that a card is
    only reachable through `get_player_summary()`, which returns nothing at all
    for a player whose ID visibility is not in force — so the cards this can
    appear on belong to people who asked to be listed, which in this league is
    the adults. A child's card is not public, so there is nothing on it to
    protect.
  - **There is no second read.** `get_player_summary()` is the only thing a
    player card reads, and it carries the choice the way it carries the tier.
    That is also why the form **opens on what is already recorded** rather than
    on nothing: the page knows, and an untouched Save is then a no-op rather
    than an ambiguous one.
  - **`reached` is decided in the database, not on the card.** The page would
    need the tier's threshold to work it out, and the threshold is not otherwise
    on the card.
  - **On the printed sheet the player MOVES into the product they chose**, with
    a line under their name saying which tier they actually earned. The sheet is
    grouped by the product being handed over, and a till works down a group and
    hands out the thing in the heading — a row sitting in the Crystal list that
    is secretly a Booster Bundle is the mistake this is built to prevent.
  - **Only where their Sundays reach that product's tier.** Otherwise they stay
    where they earned, unmarked, and the choice waits. The sheet is what the
    store hands out against, and a wish is not a place in a list.
  - **The earned tier rides under the name, not in a column of its own.** Most
    rows do not have one, and a column of empty cells on paper read at a till is
    a column somebody has to check and then ignore.
- Prize points **never reset**.
- Attendance can come from a TDF upload or manual professor entry. Both grant
  prize points and a loyalty week. Manual entry has a date field defaulting to
  today.
- Registration does **not** create attendance. Check-in is separate.
- Within a group of linked events, a player may hold **one confirmed registration
  and any number of waitlist spots**.
- When a drop is confirmed, promote the top waitlist entry **skipping anyone who
  already holds a confirmed spot in that linked group**. Show the professor an
  on-screen confirmation naming who was promoted.
- Drop requests require Player ID, last name **and** birth year, and do not take
  effect until a professor confirms. They are matched against the **registration
  row**, not the player row: a drop is about one booking, and the person asking
  is proving they are the one who made it.
- **A player checks a registration on the event card, not the player page.**
  "Check my registration" sits between Register and Cancel and calls
  `check_registration()` with Player ID and the first name on the registration,
  and every kind of no-match gets the same answer. Showing registrations on a public
  player card was considered and refused: who registered is never public, and
  the lookup only finds a player who is public, which a first-timer or a child is
  not. The check reads the registration row, so it needs no player record. It
  stays after registration closes, because the morning of the event is when
  "am I in?" is asked.
  - **It is the one public form still on the first-name proof, and that is
    unfinished work rather than a decision.** It was written to take "the same
    proof `request_drop()` takes", and that proof has since moved to last name
    and birth year — see **Proving who you are** under the privacy rules.
    Player ID and first name are both on screen for any listed player, so as it
    stands somebody can ask whether a named player is registered for an event,
    and a pre-registration list is never public. Moving it is a migration and a
    field on the form; nothing else depends on the pair.
- **The waiting list place a player is told is their place now**, counted from
  the live queue, not the stored `waitlist_position`, which keeps its gaps after
  promotions. It is a place in the queue and not a promise of the next spot:
  promotion skips anyone whose division is still full, and the wording says so.
- **Registration closes when the event starts.** Enforced in
  `register_for_event()`, not in page code: the anon key can call the function
  directly, so a check on the schedule is not a check.
- **A professor can close registration early** with `set_registration_closed()`,
  which records who and when and is reversible. This is **not** the
  `registration_open` flag: that one says whether the event takes registration at
  all, and turning it off also removes the event from the drop confirmation
  screen and the printable desk list. Closing must leave every existing place,
  the waiting list order and drop requests alone.
- **A drop request is never refused by a closing.** A player who cannot come must
  always be able to say so, and never more than once their place could go to
  somebody waiting.
- **An event carries its own links to the two screens it leads to.** The events
  screen puts a drops button and a printable-player-list button at the top of
  each expanded event, both passing `?event=<id>`, so neither screen has to be
  picked out of a list a second time. Only where the event takes registration:
  the drop screen and the printable list both load registration-taking events, so
  for anything else the links would land on a page the event is not on.
- **The loyalty box on the programs page carries a print link, for a signed-in
  professor.** It points at `admin/print.html?release=<id>` for the release the
  page is already describing, so the sheet is not the printable lists screen
  plus the same release picked out of a dropdown a second time. `print.js`
  accepts that parameter the way it already accepted `?event=`, and ignores an
  id that is not in its list. Same posture as every other professor-only thing
  on a public page: it decides what to **show**, and row level security is what
  refuses the data.
- **The same two links are on the public schedule, for a signed-in professor.**
  A professor arriving at league opens the schedule like everybody else, and
  that is the page with the event they want on it. The pair lives in
  `supabase-client.js` beside `playerLinks()` and takes a `prefix`, because the
  schedule sits at the root and the events screen inside `admin/`; two copies
  would drift. Like every other professor-only thing on a public page, this
  decides what to **show** and not what is allowed -- the admin pages are static
  files anyone can fetch, and row level security is what refuses the data. On
  the schedule the links are simply absent for an event that takes no
  registration; the explainer that says to turn registration on belongs on the
  screen where that is one checkbox away.
- **Picking a kind of event fills in what that kind always needs.** A League
  Cup or Challenge ticks premier and registration and fills the division caps
  with 56 / 16 / 16 / 32; a Prerelease ticks registration and **clears**
  capacity, because its limit is however many kits the store has and no default
  can guess it. Clearing rather than leaving it matters: a Prerelease quietly
  keeping a Cup's 56 would publish a limit nobody chose. League, casual and
  special have no preset and nothing is touched.
- **Only on the create form.** On an existing event this would silently turn
  registration on for something that already has places and a waiting list, and
  changing a kind is not the same as deciding to take registration. `TYPE_PRESETS`
  in `admin/events.js`, applied on the type dropdown's change event when `isNew`.
  Like the point values on the upload screen, they are defaults a professor
  edits, not rules.
- **An event can be copied from one that already exists.** Most weeks are last
  week again, and everything that makes an event -- the name, the kind, the fee,
  the capacity, whether it is premier -- is the same. The picker sits above the
  create form and reseeds it; `eventForm()` already keys on `!event.id`, so a
  prefilled object with no id is a create form and needed no second form.
- **The flight PIN is never copied.** This is the trap the rest of the feature
  is built around. A PIN is what puts events in one group, and a copy carrying
  it would quietly join the group it came from -- where a player already holding
  a confirmed place would then be refused a place on the new event, for a reason
  nothing on screen explains. A second flight is made by typing the PIN in,
  which is a decision rather than a leftover.
- **The date moves, the time of day does not.** A copy is dated to the next
  Sunday at the hour the original ran, so a 5pm prerelease stays at 5pm. The
  date is the first thing a professor will change and the field is right there,
  so a sensible guess beats an empty box.
- **A copied desk time counts as chosen only when it was not the default.** If
  `registration_opens_at` was half an hour before the start, it stays following
  the start time; if it was deliberately set to something else, it sticks when
  the date is moved. Carrying the value without this distinction would freeze
  every copied event's desk time, including the ones that never wanted one.
- **Capacity comes across**, because it is the tedious half of a Cup and the
  half most likely to be forgotten. Only where the source took registration: a
  cap on an event that refuses registration caps nothing.
- **An event carries two times, and they mean different things.** `starts_at` is
  when play starts and is what every rule keys on: the registration cutoff, the
  division calculation, the drop screen, the printable list.
  `registration_opens_at` is when the desk opens on the day, and it is
  **displayed and nothing else** — it does not gate `register_for_event()`.
  Every event in the table was once entered half an hour early because the desk
  time was the number a professor had in front of them, and the schedule printed
  it as the event time; `20261014120000_registration_opens.sql` moved every
  stored instant into the new column and put play half an hour later. The admin
  form asks for a time rather than a datetime and composes the date from the
  event, so the two cannot end up on different days, and the default start is
  2:30 rather than 2:00 — prefilling the desk time is how this happened in the
  first place.
- **The large figure on a card is when to arrive, not when play starts.** It
  shows `registration_opens_at`, falling back to `starts_at` for an event with
  no desk time. The card used to lead with the start time and put the desk time
  in small print underneath: accurate, and still read as "turn up at half past",
  because the big number is the one people take away. That is the failure this
  is built around — a player arriving at 2:30 has missed check-in.
- **The line underneath carries both times in one sentence**, "Check-in opens
  at 2:00 PM and the event begins at 2:30 PM." Neither time appears without the
  other, so neither can be read alone and acted on wrongly. The sentence is the
  same on the schedule, the event page and the home page.
- **The day-of word is check-in, and registration means pre-registration.**
  The line said "Registration opens at 11:00 AM" on a card whose register form
  was already open and had been since the event was created — two things called
  registration on one card, opening at different times, one of them a desk in a
  shop and the other a button an inch away. Check-in names the desk and leaves
  registration meaning one thing. It was briefly "sign-in" for the same reason
  and in only some places, which left three words for one fact; the admin
  field's label and the Trainer Card handout's footer now say check-in too.
  **Nothing about pre-registration is reworded**: the register and cancel
  forms, the closing rule and `register_for_event()` all still say registration,
  because that is what they are.
- **This is display only.** `starts_at` is still when play starts and still what
  every rule keys on, and the admin form still asks for the two times exactly as
  it did. Nothing about the data changed when the wording did.
- **An event that takes registration has a page of its own**, `event.html?e=<id>`,
  so a professor has a link to post that is one event rather than the whole
  schedule. It reads what the schedule reads and nothing more: places left and
  the number waiting, never who is registered. A flight code opens the group.
- **An event says which game it is for**, `events.game`: `tcg`, `vgc`, or null.
  The schedule and the event page draw a card symbol or a gamepad from it.
  - **A column and not a match on the name.** The Chaos Cup link is matched on
    the name and the note there already says what is wrong with that — a
    cleverer match is not a flag. A symbol is a claim about what somebody will
    be playing, and it should not appear or vanish because of how an event was
    typed into a box.
  - **Display only.** Nothing keys on it: not registration, not the division
    caps, not rank. Null is a real answer — a day that is neither, or one
    running both — and such an event simply carries no symbol. **No symbol is
    better than the wrong one.**
  - **Only the Prerelease preset fills it in**, because a prerelease is a
    trading card set launch by definition. A Cup or a Challenge can be either
    game, so neither guesses — the same reasoning that has a Prerelease *clear*
    capacity rather than inherit a Cup's 56.
  - **`20261127140000` backfilled it from the names**, and declined where a name
    said both: "Standard + VGC" is a day this column cannot describe. The card
    side matches the formats too, not only the letters "TCG", or that name sees
    one match instead of two and gets labelled a video game event. A prerelease
    was judged on `event_type`, which is a fact rather than a reading of a name.
- **Inside a day, an event still taking sign-ups is listed first.** Only inside
  a day: the schedule stays one chronological run under its date headings, so an
  event three weeks out is still three weeks down the page. It tests
  `registrationState(event) === 'open'` rather than the `registration_open`
  flag, because the flag only says the event takes registration at all — one
  already closed by a professor, or one that has started, is nothing to act on
  and must not be promoted over the event beside it.
- **Every registration requires a Player ID**, prereleases included. Someone
  without one is sent to a help page explaining how to look one up or create one,
  including for a child, with professor contact details as the fallback. A
  registration is never anonymous: the ID is what makes duplicate detection and
  self-service drops possible.

---

## TDF handling

- TDF files are XML. Parse them **in the browser** with `DOMParser`.
- **Never upload the file anywhere.** Never store it. Never put it in Supabase
  Storage.
- Extract Player ID, name, birth year, and what is needed to award points. TDF
  files are the main way new players enter the system, so the birth year in the
  file is what gives a new player a division.
- **Store the year only.** The file carries a full date of birth. Read the year
  as the file is parsed and drop the month and day there, so they never reach a
  variable that could be written. A full date of birth is never stored, from a
  file or from anywhere else.
- Birth year is set when a player is **created**. An import never overwrites the
  birth year of a player who already has a row: division drives registration
  caps, and a professor who corrected it by hand outranks a file.
- A TDF import **never** sets a visibility flag. Appearing in a tournament file is
  not consent.
- After parsing, prompt the professor for the event type so point values can be
  applied, and **prompt** for other attendees present but not in the file. A
  collapsed disclosure is not a prompt: anyone who turned up without entering the
  tournament earns the same loyalty week, and the upload is the only moment they
  are still standing there to be remembered.
- **The repeat-upload check is keyed on the tournament's own id**, read from the
  file directly after the name, and stored on `point_ledger.source_ref`. Not on
  the name: a league that exports the same event name every Sunday would flag
  every returning player from the second week onward, and the default is not to
  pay them, so regulars would quietly stop earning the play point. Two
  tournaments on one day have two ids and do not collide.
- **No id, no check.** A file without one is not guessed at from its name; the
  screen says plainly that nothing was checked, because a professor assuming a
  check ran is worse than no check.
- **`source_ref` is not public.** `reason` is — `get_player_summary()` returns it
  and it shows on a player card — which is exactly why a filing reference does
  not go in there.
- **Only players the file lists earn the play award.** Someone added by hand
  earns the loyalty week and the attendance point and nothing more. The file is
  the claim that a tournament was played; a name typed at the desk is not.
- **Ask which judges were there**, as a list of checkboxes, not a fourth search.
  A judge is at every event by definition, and making a professor retype four
  names every week is asking them to enter what the site already knows. The list
  comes from `professors` joined to their own player record, never from IDs
  written into page code: who judges changes.
- **A judge earns what anybody added by hand earns** — the loyalty week and the
  attendance point, and no play award. Judging is not playing.
- **THE BOX MEANS ONE THING: did this person judge today.** It used to mean two,
  and that is what made the answer unrecordable. For somebody already in the
  file it was ticked and disabled, saying "already counted" rather than
  "judged" — so a roster member who came to play read as a judge, while a judge
  who also played could not be marked as one at all. Being in the file is said
  by the tag beside the name, which is what that state was actually reporting.
  Ticking somebody already on the list records what they did and does not add
  them twice; unticking takes off only the people this card put there, because
  somebody from the file played and somebody added at the desk turned up, and
  neither stops being true because they did not judge.
- **Ask how many other attendees there were** — parents, siblings, anyone in the
  room without a Player ID. They earn nothing and are never recorded by name.
  The count is per **day**, not per file: two files from one Sunday are one
  roomful, so a second entry replaces rather than adds, and the box says so and
  shows what is already recorded. The manual attendance screen asks the same
  question, or a day recorded by hand would read as nobody having come.
  It belongs on the **"Was anyone else here?"** card with the other question
  about who was in the room, not at the end of the point awards where it was the
  last field on a long form and went unanswered.
- **The points are two number boxes, not two dropdowns**, and they are folded
  away behind a disclosure because they are right nearly every week. Which
  earning action a ledger row points at is decided by the premier checkbox;
  the box decides how many points, not what they were for. Two lists of every
  earning action was a lot of screen for a choice nobody makes, and picking a
  different action to get a different number was the long way round to it.
- **The fields on the record card are built once per file, not once per render.**
  `redraw()` replaces the whole screen and runs every time somebody is added by
  hand or a judge is ticked. Rebuilding the fields with it silently reverted
  them: tick "this was a premier event", add one person, and premier was off
  again and everybody earned a point less, with nothing on screen saying so.
  **The manual attendance screen had the same fault and it was worse there**: it
  built the date box along with everything else, so adding a second person put
  the day back to today. Anything describing the day rather than the list is
  built once.

---

## Prize packs

Packs come from Pokémon a few hundred at a time and go out at the desk, roughly
one a player. `admin/prize-packs.html` is where the stock is read back and where
a delivery is added; the counting happens on the two attendance screens.

- **Counted where the day is already being recorded.** This was a spreadsheet
  with a block of columns per series, and it stopped being kept — which is what
  happens to a second place to write something down, because the packs go out at
  the desk and the sheet is somewhere else. The box is on the TDF upload **and**
  on record-attendance-by-hand: a Sunday with no tournament file still hands out
  packs, and leaving it off that screen would show those weeks as nothing going
  out while the shelf really emptied.
- **Several series are in play at once**, which is the thing the whole feature is
  shaped around. A new series arrives before the old one runs out and both go out
  on the same afternoon, so there is a box per series rather than one number.
- **The headcount is printed above the boxes, not filled into them.** With two
  series live there is no way to split one number between them that is not a
  guess. With exactly one live it prefills, and follows the list as judges are
  ticked and people are added — until somebody types over it, after which their
  number stands. A running total underneath reads the boxes against the room,
  which is what makes a mistyped figure visible.
- **One row per series per day, replaced rather than added to.** Two files from
  one Sunday are one afternoon of packs, and re-uploading a file to fix something
  must not double the count. The same rule `other_attendees` follows, and the box
  says what is already recorded for that day so a professor is correcting a
  number they can see rather than overwriting one they cannot.
- **An empty box means leave whatever is recorded; zero means none went out.**
  Same distinction as the other-attendee count, and the check constraint allows
  zero for it.
- **Remaining is never stored.** It is received minus handed out, worked out by
  `prize_pack_stock()` every time it is asked for — the rule the point ledger
  already follows. A running total in a column is one that can disagree with the
  rows under it.
- **The spreadsheet's history was not imported.** It is out of date, and a stock
  figure that is nearly right is worse than no figure, because somebody would
  order against it. `20261117130000` creates series 8 and 9 holding nothing, so
  the first thing recorded is a professor counting what is on the shelf. Series
  5, 6 and 7 are spent and are not created at all.
- **"About N more Sundays" counts only the days a series actually went out on.**
  A series that has been superseded hands out nothing for weeks, and counting
  those would have it reading as lasting forever on the day it runs out.
- **A series is a table, retired and never deleted**, for the reason the rental
  deck tags are: a new series arrives every few months and adding one should not
  be a migration. Retiring takes it off both attendance screens and keeps every
  week it was going out.
- **A delivery is voided, never deleted**, through `void_prize_pack_receipt()`
  rather than an UPDATE grant on the table — the same reason
  `void_trainer_card_batch()` is a function. A handout needs no void: it is
  replaced by day, so a correction is typing the right number.
- **Professor-only.** There is nothing about a player in a count of what is in
  the cupboard, but there is nothing for a player in it either, and a public
  figure would read as a promise about what is still available.
- **A failed pack write does not fail the recording, and unlike the
  other-attendee count it is reported.** The attendance and the points are the
  part that matters, so a pack count that will not save is not worth losing an
  upload over — but a stock figure quietly drifting away from the shelf is
  exactly what this exists to prevent, so the receipt says so and points at this
  screen.

---

## Staff scheduling

`admin/staff.html` is the two sheets the league was keeping by hand: who can
make each event, and who is doing what once they can. Professor-only, like the
printable lists and the attendance history.

- **`staff` is a roster, not an authorization table.** No policy consults it,
  and this is the line to hold. `professors` is what `is_professor()` checks,
  and its primary key is `user_id` -- a row there cannot exist without a login,
  which is why the roster had to be a separate table rather than a few columns
  added to that one. Half the people on the sheet have never had an account: a
  volunteer who floor-judges twice a year does not need one, and giving them one
  to get their name onto a rota would hand out read access to every child's full
  name and birth year to solve a scheduling problem. **Adding somebody to the
  roster grants them nothing**, and the screen says so where the button is.
- **`staff` or `volunteer`, and the difference is twofold.** Staff are asked
  for availability and are offered in the judges list when a TDF is uploaded; a
  volunteer is neither, and is put on an event by hand. Eight weeks of empty
  cells for somebody who helps when they happen to be free is eight weeks of
  nobody waiting on an answer, and it drags the present figure down for no
  reason. `loadJudges()` reads `staff` rather than `professors` for the same
  reason the grid does -- the two lists had always been assumed to be the same
  one and never were.
- **The Ace Trainer row does not say it can challenge the Elite 4.** That is
  said once, on its own line between Ace Trainer and Champion, because the
  condition is eight badges rather than the rank. Having it in the benefit cell
  as well put the same fact twice on one table, and the two did not agree -- the
  cell implied reaching Ace Trainer was enough.

- **Everybody on the roster is also a player**, and the screen has two doors to
  make sure of it: *they are already a player*, which is the ordinary player
  lookup and puts them straight on the roster, and *they are not a player yet*,
  which creates the player record and the roster row together. There is
  deliberately no third door marked "no player record" -- a judge earns a
  loyalty week and an attendance point like anybody else, and that award needs
  a Player ID to land on.
- **The only rows without a `player_id` come from the seed**, where a professor
  had no player record of their own. The roster marks those rather than hiding
  them, because somebody with no ID cannot be ticked as a judge and the reason
  should be visible where it can be fixed, not discovered as a missing name on
  the upload screen.
- **The player is written before the roster row.** The other way round leaves a
  roster row pointing at a player that does not exist. A Player ID that already
  belongs to somebody is refused as a typo rather than created, and `player_id`
  is unique on `staff`, so a second roster row for one person is refused by the
  table rather than by a check in page code.
- **Availability is keyed on a DATE, not an event.** The question is "can you
  make Sunday the 25th", and it is worth asking eight weeks out -- long before
  anybody has created the events those Sundays will hold. Keyed on an event the
  grid could only ever show the weeks somebody had already filled in, which is
  backwards: knowing who is free is how you decide what to put on. The sheet had
  this right, and its Event column was a description of the day rather than the
  key to it. `event_staffing` still keys on an event, because you cannot staff a
  day that has nothing on it.
- **The Sundays are generated, not stored.** The grid draws the next eight
  whether or not anything exists for them. Generating them means no list to keep
  topped up and no week that silently stops appearing because a backfill ran
  out. `availability_dates` holds only the exceptions -- a midweek prerelease, a
  holiday Saturday -- and those rows are marked on the grid, because the eye
  stops expecting anything but a Sunday in a column of them.
- **A Sunday with nothing on it says so** rather than being left out. The day is
  real; what is on it is not decided, and that is exactly the week somebody
  needs to see.
- **An added day can be removed only while removing it does something** --
  nobody has answered for it, and no event has appeared on it. A day with
  answers keeps its row because the answers are about that day; a day with an
  event keeps its row whatever that table says, so offering to remove it is an
  offer to do nothing.
- **Four states, not two.** `available`, `out`, `playing`, `unsure`. `playing`
  is the one worth keeping: somebody entered in the side event is in the room
  and is not a judge, and folding that into `out` would have a professor ringing
  round for a body who is standing ten feet away. It does not count toward the
  number present, which is what the sheet already did.
- **No row means nobody has been asked**, which is not `unsure`. One is a person
  who has not been asked; the other has been asked and does not know. Clearing a
  cell deletes the row rather than storing an empty status.
- **The present count leads the table**, before the names. A table with a column
  per person is wide by nature, and a summary at the far right is the first
  thing off the side of a phone -- the same mistake the attendance table made
  with Total.
- **The person columns are deliberately narrow.** The grid is as wide as the
  roster, so every extra millimetre is one fewer person on screen before it
  starts scrolling. "Not asked" is the longest thing a cell ever says and the
  column is sized for it; the day column keeps its room, because it carries two
  lines.
- **Upcoming is editable and past is read only.** A rota is a plan, and it stops
  being one once the day has happened; what is left is a record, and a record
  with a dropdown on it invites somebody to tidy history. It also keeps the grid
  down to the events anybody is deciding about rather than two years of selects.
- **Retired, never deleted.** A past event's staffing still points at the row,
  and a retired member keeps their name on it while leaving the availability
  grid. The active-name unique index is partial for this reason.
- **Either a roster member or a one-off name, never both.** `event_staffing`
  checks it. The guest is the point: the sheet has people in it who helped once,
  and adding them to the roster to write them down would make the roster a list
  of everybody who has ever held a pen. A guest chip is drawn dashed, because
  the difference matters when deciding who to ask next time.
- **Being down for two jobs at one event is a warning, not a refusal.** It is
  usually a mistake and occasionally a small league. The same person twice in
  the *same* job is a duplicate and the index refuses it.
- **"Also on elsewhere" is its own table, not a column on `events`.** It is a
  professor-only working note, and `events` is publicly readable -- a column
  there would be one `select *` away from being on the schedule.
- **Who last touched a row is stamped by a trigger**, and the grants are per
  column, so a browser cannot write `updated_by`. Same arrangement as
  `league_day_notes`.
- The history is only events created through the site. The two years in the
  spreadsheet were not imported: those events were never in `events`, and
  inventing them to hang a rota on would put fiction in the events table.

## Rentable resources

The section at the foot of `league_programs.html`, filled by `rentals.js`, and
`admin/rentals.html` behind it. Four tables, all of them public: there is no
personal data in a catalogue of what is on a shelf.

- **Each format, and the bounty list, folds away behind a disclosure.** A deck
  carries a status, its tags, a note and now its whole list, so three decks is
  most of a phone screen and six is more — and all of it sat between a reader
  and everything below it whether or not they had come to borrow a deck. The
  section lands as three closed bars.
  - **The count is part of the summary, not decoration on it.** Collapsing a
    section hides what is inside, so the line that stays visible has to answer
    the question somebody would have opened it to ask. Same rule as the tools
    menu, which puts a waiting count on the section and not only on the card
    within it. An empty format says *None yet* there rather than nothing.
  - **Both formats still draw a disclosure each, even empty**, for the reason
    they always both rendered: a missing Standard list and an empty one look
    identical on a page and mean different things. The bounty list is one list
    rather than a pair, so when it is empty it drops the disclosure and prints
    the sentence — a fold exists to put length away, and one sentence has none.
  - **The native marker is kept rather than drawn.** A summary is a list-item by
    default and laying it out any other way — a flex row, say, to put the name
    and the count at opposite ends — takes the triangle with it, so the heading
    goes inline beside the marker instead. The format name stays a real `h4`
    inside the summary, which the HTML spec allows and which keeps these
    reachable by heading navigation now that they are no longer headings on the
    page. A space is written between the name and the count: they are adjacent
    inline boxes, and the margin that draws the gap is not in the text, so
    without it this control's accessible name runs together as
    "Standard decks3 decks".
- **The Current chip is silver, not gold.** Once a professor could choose a
  tag's colour, gold stopped being available to the status: a gold Current beside
  a gold Regional winner is two pills that look the same and mean different
  kinds of thing. Silver also stays clear of the warm pale grey Needs updating
  wears, so the two statuses read apart at a glance.
- **A deck list is a link, the list itself, or a picture of it**, and the shelf
  reads the same for all three: *See the deck list*. A link goes out to the
  site holding it; the other two open in a disclosure on the page, because the
  list is already there and a second page to read it is a tap for nothing. The
  shelf only ever had the link, which works for a deck somebody put on
  Limitless and for no other kind: a deck built out of what was in the box has
  no URL, and its list is a sheet of paper in the deck box or a block of text
  in a message. Both of those are a deck list, and "no list recorded" was all
  the page could say about them.
  - **Exactly one way at a time**, the same rule as status and for the same
    reason: a row holding a link and a pasted copy holds two lists, and they
    disagree the first time one of them is corrected. A check constraint
    refuses the pair, and the professor screen picks the way and clears the
    other two — so the constraint is a backstop nobody meets.
  - **Pasted text is the better of the two new ways, and the screen says so.**
    Text can be read aloud, searched, and copied into the game; a picture can
    do none of those, and its `alt` can only say that it is a photograph of a
    list. A picture is for a list that exists only on paper.
  - **The copy button is the point of holding it as text.** The format the game
    exports is the format it imports, and selecting forty lines on a phone to
    get at it is what would send somebody back to a photograph. A browser can
    refuse the clipboard, so the button says so and points at selecting it by
    hand rather than appearing to do nothing.
  - **A picture is stored at 2000px, not the prize wall's 800.** Text is the
    one subject where downscaling destroys the content rather than softening
    it: 800px of booster box is still a booster box, and 800px of a sixty-card
    list is a grey smear. `DOCUMENT` in `image-file.js`, and the professor's
    preview is large enough to check the writing survived — if it cannot be
    read there, it cannot be read on the shelf.
  - **The `deck-lists` bucket is public**, like `prize-art` and unlike
    `gallery`: a deck list is a list of cards, there is nobody in it, and the
    page that shows it is open to everybody. Only a professor writes to it.
    The picture still goes through `image-file.js`, which is what strips the
    camera and GPS details — a list photographed at a kitchen table carries the
    coordinates of the kitchen.
  - **The picture is uploaded before the row is written**, and the old object
    is deleted only once the row has stopped pointing at it — the same bargain
    the prize wall makes, and it covers moving a deck from a picture to a link
    as well as replacing one.
  - **`admin/deck-list-image.js` is deliberately not `prize-art.js`.** The
    shared thing is the guard, and that is `image-file.js`. What differs is
    everything a copy would have had to fork anyway: the bucket, the rendition,
    and a preview sized for reading rather than for recognising.
- **Status is not a tag.** `rental_decks.status` is a column with a check,
  because exactly one of *current* and *needs updating* is true at a time and a
  deck wearing both would tell a player two different things. Everything else is
  a tag, because a deck can be several of those at once.
- **The tag vocabulary is a table, not an enum.** The point is that a professor
  adds one without a migration. Tags retire rather than delete, so a deck that
  wore one keeps its history.
- **A tag carries its own colour**, and null is the quiet grey most tags should
  stay. The colours were first a map in page code keyed on the label, which only
  works for tags somebody already thought of: rename one and it went grey,
  invent one and it could not have a colour at all.
- **The text colour is computed, never stored.** `readableOn()` picks white or
  ink by WCAG contrast against the chosen background, so any valid hex renders
  readably — including one set straight through the API, past the swatches. The
  database checks the shape of the value and nothing else, because a database
  cannot judge contrast.
- **The screen offers swatches, not a colour wheel.** Each was checked against
  both white and ink and clears 4.5:1 with whichever the page picks. A wheel
  would let somebody land on a washed-out pill, and a short list is faster to
  choose from anyway.
- **Both formats always render**, even empty. A missing Standard list and an
  empty one look identical on a page and mean different things.
- **`claimed_note` is the duplicate guard**, and it is public for that reason:
  somebody about to spend money on cards needs to see that a bounty is spoken
  for *before* they do, not in a professor's notes.
- **Decks and bounties retire, never delete**, like every other reference row
  here.
- **Donating a deck has earning actions** — 10 points, or 20 from the bounty
  list. They are rows in `earning_actions` rather than a number written into
  copy, so the points screen can actually award what the page promises and a
  professor can override the amount like any other.
- The shelf comes from `rental_deck_shelf()` so tags arrive on the deck rather
  than as rows to regroup; a list of decks should not cost one request per deck.

## Chaos Cup

`chaos-cup.html` explains what a Chaos Cup is and shows six example rules.
Static HTML with no module and no database call, like the Resources page.

- **The caveat is the loudest thing on the page**, directly under the lede and
  before anything else. Somebody reading it is deciding what to bring, and the
  honest answer to "what are the rules" is "not these ones" — every Chaos Cup
  has its own set written for that day. A footnote at the bottom would be read
  by nobody who needed it.
- **The tone is part of the format.** The page says a Chaos Cup is meant to be
  silly, and that the answer to a confusing rule is to work it out with your
  opponent and play it the way both of you find most fun. It deliberately does
  not say "ask a judge if you are confused" — that is the right instruction for
  a League Cup and the wrong one here.
- **An event named Chaos Cup links to this page**, from the schedule and from
  its own event page. Matched on the name rather than a column: there is no
  event type for it, the events are already named that, and a new type would
  only light up on events typed again from scratch. A Chaos Cup called something
  else entirely wants a real flag on the event, not a cleverer match.
- **Six examples, not the rulebook.** There are dozens, they change every event,
  and a page that tried to list them all would be a page that goes out of date
  and gets believed anyway.
- **A Standard legal deck is the whole requirement**, and the page says so
  twice: in the lede and in the first point of how a day runs. It is the one
  question somebody has before coming.
- **No two Chaos Cups work the same way**, and the page says that rather than
  describing one of them as though it were the format. Rules may be swapped out
  between rounds or built up across them; they may be drawn at random, put to a
  vote, or chosen by the professors; a set may be themed to a holiday. The page
  used to assert that rules never carry over, which was true of the one document
  it was written from and not of the format.
- **The rule text is the organiser's own**, from their Chaos Cup documents. It
  is not lifted from anywhere else: the rule against copying from official
  sources applies here as everywhere.
- It is reached from League programs rather than the top nav. A Chaos Cup is an
  event format rather than an ongoing programme, and the nav order was settled
  separately.

## The league charter

`charter.html` carries the whole of the finalised charter: the mission, the
seven values, what each one asks of us, and the sources behind them.

- **It is published**, and it is an ordinary public page. It was professor-only
  for as long as it was unannounced: `charter.js` rendered the charter for a
  signed-in professor and a short note for everybody else, the nav item wore
  `nav-prof` so it only appeared once `mountProfessorBar()` put `has-prof-bar`
  on the body, and `charter.html` carried a `noindex`. All of that is gone.
  `mountProfessorBar()` still runs, as it does on every other public page.
  - **A gate is not the only thing that has to come down.** The page also
    carried a closing line saying the charter was here for the professors to
    read before it went up for the league, which was true until the moment it
    stopped being true and which nothing would have failed over. Copy written
    for the people behind a gate is the part to go looking for.
  - **`.nav-prof` went with it**, because the charter item was its only user and
    a rule nothing selects is a rule that rots. A page that wants to be
    professor-only in the nav brings it back; the two lines are in the history.
- **Three layers, each pointing at the next.** A value says what we care about,
  a responsibility says what that asks of somebody on a Sunday, and a source
  says where the expectation comes from in the Play! Pokémon rules. Every link
  on the page runs down that chain — value card to its responsibilities,
  footnote marker to its source, source to the document at the foot of the
  page — so a professor asked "says who?" gets from the words to the paragraph
  without leaving the page until the last step.
- **The sources hold no URLs.** `DOCUMENTS` lists each cited document once at
  the foot of the page, and a document named inside a source is a link **down
  to that entry**, never out to pokemon.com. Official documents move; this way
  a link that moves moves in one place. It is also why a source is written as a
  run of pieces rather than one string: "the Penalty Guidelines" and "Play!
  Pokémon Penalty Guidelines" are the same document and should not have to be
  spelled the same way to link.
- **Footnote numbers are the charter's own**, written on each responsibility
  and never worked out from position. The appendix is written against those
  numbers, so nothing may be reordered without the markers moving with it.
- **The numbers go both ways.** A marker links down to its source and the
  source's number links back to the marker, because an appendix of twenty-one
  lines is no use if reading one costs you your place.
- **The value cards are flex, not grid, and that is the whole reason.** Seven
  divides into no sensible number of columns, and `flex: 0 1 <share>` with
  `justify-content: center` puts the odd card left over at the end of a row in
  the middle of it. An auto-fit grid cannot: its tracks are `1fr`, so the last
  card widens to fill the row alone.
- **The link is the word, not the card.** An anchor wrapped round the card
  would make the four-line definition part of the link's name, which is no use
  to anybody reading with their ears. The word is a block, so the tap target is
  still the full width of the card.
- **Every class on this page is `charter-`**, because `.note-text` was already
  the week note on the attendance history table and redefining it there would
  have silently restyled that. The names collided once; do not reuse them.
- **Quoting an official document in a source is not copying from one**, and
  that now has to stand without the help it used to have. The rule under
  **Intellectual property** is about passing official wording off as the
  league's own, and these are short attributed quotations, each carrying the
  document and the section it came from, in an appendix whose entire job is to
  name where a rule comes from. The reasoning also leaned on the page not being
  public, and that leg is gone. If the quotations ever have to come out, what
  the appendix is for survives without them: the document name and the section
  number are a citation rather than a copy. The charter's own text — the
  mission, the values, the responsibilities — is ours.
- **The league is LoCo League in the mission statement**, as everywhere else.
  The charter calls it by the venue's name, which is the room rather than the
  league.
- **One citation has no entry at the foot**: source 16 names "Pokémon TCG Rules
  & Formats (tempo guidelines)", which the charter's own referenced-documents
  list does not carry. It stays plain text rather than being pointed at a
  document somebody guessed at.

## Tournament operations

`admin/tournament-ops.html` is the two things that want a screen in the room on
a league day: round timers big enough to read from the far table, and the noise
meter. It is the only professor screen that reads and writes nothing — there is
no player on it, and nothing worth recording about how long a round had left at
ten past three. A refresh starts over, and the page says so.

- **It is behind the sign-in anyway.** There is nothing on it to protect, which
  is the argument `admin/resources.html` wins with, and the answer here went the
  other way on purpose: the machine driving the television is a machine a
  professor is already signed in on, the session persists, so the cost is one
  sign-in per device rather than one per round.
- **A timer is a target instant, not a number being decremented.** `endsAt` is
  the running state and the display is `endsAt - Date.now()`. A counter ticking
  down drifts, and a background tab that gets throttled would quietly lose
  minutes of a round. It is also what makes the two-second pause while the
  animation decodes cost nothing: the clock is not repainted, and no time is
  lost.
- **It runs past zero rather than stopping there**, counting up behind a `+` in
  red. End of time is a procedure rather than a moment, and "how long ago" is
  the number a judge actually wants.
- **Counting down rounds the seconds UP and counting over rounds them DOWN.**
  Otherwise a thirty minute round starts at 29:59, or the instant it runs out
  reads +0:01.
- **The cards are built once and re-appended, never rebuilt.** The name is a
  field somebody types into, and a redraw that replaced the card would throw
  away their cursor — the fault the upload screen had with its premier
  checkbox, and the Trainer Card with its step boxes.
- **The name field looks like a field.** An input dressed as a heading is a
  control nobody finds until they happen to click it, and the name is the first
  thing changed on a card.
- **The digits are sized in `cqw` against the card**, not in `vw` against the
  window, so one timer is as big as the room it has been given and four shrink
  to fit without a rule per count. A `clamp()` in `vw` sits underneath for a
  browser without container queries.
- **The timers break out of the 46rem text column**, centred on the viewport so
  they cannot push the page sideways. 46rem is a comfortable line of prose and
  three clocks inside it are three clocks an inch tall. The trainer card sheet
  escapes the same cap when it prints, for the same reason.
- **`max-width: none` on every block here that is a `p` is load bearing.**
  `styles.css` caps a paragraph at 36rem, which is right for prose and wrong
  for a clock: the box stays 36rem inside a wider card and centres its contents
  on the wrong point. It appeared only once a single timer was wider than
  36rem, which is the first case where the cap bites.
- **Full screen is offered only where the browser has it.** This page carries
  the masthead, the nav and the footer like every other professor screen, and
  on a television those are a third of the picture; the presentation view drops
  everything that is not a name and a number. A button that silently does
  nothing is worse than no button.

### Don't Wake Snorlax!

A noise meter for the room, which is a joke with a job: a judge slides it up and
the tables can see on the screen that they have got loud, which is a quieter
thing to do than crossing the room to say so.

- **THE SLIDER DECIDES HOW MUCH OF ONE ANIMATION PLAYS.** That is the whole
  mechanism, and every band is the same sentence with different numbers: play
  frames nought to N, on a loop, at some speed. Nought to three is the first
  frame and nothing else; four and five flip through the first three; six and
  seven play the first half at half speed; eight and nine play the first half;
  ten plays all 272 frames. So the escalation is the film getting further along
  rather than five different pictures.
- **Half a second a frame for the slow flip is chosen, not read from the file.**
  At the file's own fifteen frames a second those three frames are a flicker;
  at half a second they read as breathing.
- **The frames come out of the GIF here, because an `<img>` plays one and does
  nothing else.** It cannot be paused, started from a chosen frame, stopped part
  way through, or played at any speed but the one in the file, and this needs
  all four. `admin/gif-frames.js` is a GIF89a reader written for it, with no
  library, for the reason `zip-store.js` has none: a format finished in 1990,
  a few hundred lines of it, and a build step is not on the table.
- **What the reader returns is the file's own frames, not finished pictures.** A
  GIF frame is a patch — a rectangle somewhere on the canvas, in its own
  palette, usually with holes in it — and compositing is the page's job. That is
  what keeps it affordable: 272 patches of palette indices are about 35MB, where
  272 finished 480x270 pictures would be 141MB of RGBA, which is more than a
  television stick should be asked to hold.
- **A loop restarts from a cleared canvas**, not by painting frame nought over
  the last frame of the run. 270 of these 272 frames carry a transparent colour,
  and over a stale canvas the end of the film shows through the start of it.
- **The still is a separate 36 KB picture and the animation is fetched only when
  somebody asks for motion.** `images/snorlax-still.png` is frame nought exactly,
  written from the same decoder, so the quiet end of the meter is instant and a
  page opened to start a round timer never fetches 13 MB. The slider going above
  three is what starts the download.
- **Nothing moves until somebody moves the slider**, which is also the honest
  answer to reduced motion: the page animates because a person asked it to, at
  the moment they asked.
- **There is no sound.** A browser will not play any until somebody has clicked
  something, and a tournament room does not need a tool that might make a noise.
- **Every class on this page is `ops-`.** It has a clock, a meter and a set of
  cards, and `timer`, `meter` and `card` were all taken.

## What is on next

The banner at the top of the home page, filled by `home-events.js`. Two
questions a visitor lands with — is there league this Sunday, and is there
anything to sign up for — and the schedule answers both at the cost of a tap
that somebody checking on a Saturday night should not have to take.

- **It shows strictly less than the schedule.** No description, no entry fee, no
  places left. A banner that repeats the schedule is a second schedule to keep
  in step with the first.
- **The next day is the soonest day with anything on it**, not the next Sunday.
  A Saturday prerelease is still the next thing happening, and a banner that
  skipped it would be wrong on the weekend it mattered most. The heading prints
  the date rather than saying "this Sunday", which is ambiguous in a way a date
  is not.
- **The second list is what can still be signed up for, further out.** Events on
  the next day are left out of it because they are already above with their own
  link.
- **No type chip.** Every event this league runs is named for its type — "TCG
  League Cup", "Delta Reign Prerelease" — so the chip repeated the name back and
  pushed the sign-up link onto a second line on a phone.
- **A link only where there is something to do.** An event that takes no
  registration has a page, but sending somebody to it to read "just turn up" is
  a tap that gives nothing back.
- **It fails quietly.** A summary of a page that still works does not get a red
  box across the top of the home page; it gets one line and a link to the
  schedule. Every state keeps the heading, because the section is labelled by
  its id and dropping it would leave `aria-labelledby` pointing at nothing.
- **An event stays listed until play starts**, not until the desk opens, so
  somebody reading at ten past can still see that they can walk in.

## The home page's outside links

- **The map is the keyless embed**, `maps.google.com/maps?q=...&output=embed`.
  No API key, so there is none to keep, rotate or leak from a public repository.
- **The query is the street address alone, with no business name.** Searching
  "Continental Cards" matches the shop's own Google listing, which is a different
  place from the tournament room: it sent people to the shop. Both the map and
  the directions link ask for `21140 Ashburn Crossing Dr #110` and nothing else,
  so what the map shows is what the page prints.
- **Its box has a definite height, not an aspect ratio.** The embed measures its
  box once, on load, and draws the map to whatever it finds. With `aspect-ratio`
  the height was not resolved at that moment, so it drew a thin strip of map and
  left the rest grey.
- **Get directions is a link, not the embed.** `google.com/maps/dir/?api=1` is
  Google's documented URL and opens the Maps app on a phone. Nothing loads from
  Google until somebody taps it.
- **The Discord join is a plain button, not a widget.** Discord's embeddable
  widget needs the server owner to turn it on in Server Settings, and the
  Continental Cards server has it off — `widget.json` answers
  `403 Widget Disabled`. If that ever changes, a widget becomes possible.
- **The invite must never expire.** A Discord invite carries an expiry and a use
  limit unless it is created without them, and either one turns the button into a
  dead end with nothing on the page changing to say so. Check a replacement
  against `discord.com/api/v10/invites/<code>?with_expiration=true` before
  swapping it in: `expires_at` has to be null.
- **The join button wears Discord's blurple**, `#5865f2`, which is the one colour
  on the site outside the palette. A gold button would read as ours, and that
  server is the store's room rather than ours. White on it clears 4.5:1.
- **What the Discord is actually for**: a Pokémon channel carrying product and
  tournament announcements, and somewhere to ask a question between Sundays.
  Pairings are **not** posted there, so do not write that they are. The page says
  nothing about pairings either way: raising them only to rule them out sends a
  reader looking for something the page cannot help with.

---

## The gallery

`gallery.html` shows approved photographs newest first and carries the form that
sends one in. `admin/gallery-review.html` is where they are approved. The
privacy rules are above, under **Photographs**; these are the mechanics.

- **Two renditions per photograph**, 1600px and 480px, both JPEG, both made in
  the browser by `image-file.js`. A grid of thumbnails on store wifi must not be
  twenty full-size pictures, and a 480px thumbnail is not enough for a professor
  to see who is in a picture, so the review screen can open the full one.
- **The decoded size is what is guarded, not the file size.** A JPEG is
  compressed, so bytes say almost nothing about what it costs to open: a 200KB
  file can decode to 8000 by 8000 and ask for half a gigabyte. The check is on
  `naturalWidth * naturalHeight`, after `decode()` and before any canvas exists.
  It lives in `image-file.js` and there is **one copy of it**, which is why that
  module is shared with the prize wall rather than copied for it.
- **That limit guards against a crafted file, not against a camera**, so it has
  to sit above every phone anybody will arrive with. It was first set at 24MP,
  which refused a current iPhone's default 5712 by 4284 on the first test: the
  guard caught the most ordinary photograph there is and nothing else. 60MP
  clears a 50MP phone at full resolution and still refuses an 8000 by 8000
  square. Test a change to it against a real phone photograph, not against
  arithmetic.
- **A submission is not anonymous.** Player ID, last name and birth year, the
  same proof every other player form asks for — see **Proving who you are**
  under the privacy rules.
- **The files are uploaded before the row is written.** Either order strands
  something when the other half fails, and this is the half that fails
  harmlessly: two objects nothing points at, in a bucket nothing lists. The
  other way round puts a photograph with no picture into a professor's queue,
  which costs a person's time rather than a few kilobytes.
- **Anybody can put a file in the bucket.** The insert policy checks the path
  shape and nothing else, so somebody could upload and never create a row. The
  size limit and the one-item mime list keep that to disk rather than to the
  page, and an orphan is invisible because every screen reads rows. This is the
  same trade registration made: detection beats prevention when prevention means
  refusing real people.
- **Ordering is by when it was sent, not when it was approved.** A professor
  clearing a backlog in one sitting should not scramble a Sunday into whatever
  order they happened to click.
- **Paging is keyset on `(submitted_at, id)`**, not an offset, so a photograph
  approved while somebody is part way down the page cannot shift the rest and
  show one of them twice.

## Resources

`admin/resources.html` is the outside links professors reach for most, grouped
by when they are reached for: the rules, running a league day, and the professor
programme. It is static HTML with no module and no database call, because it is
a list of links to other people's websites.

- **It does not gate on sign-in.** There is nothing to sign in for. The other
  tools gate because they read data, not because of the folder they live in, and
  a gate here would be theatre.
- **Every card says where it goes**, as the bare host under the description. The
  whole page is somebody else's website, and a professor about to tap one should
  be able to see which one without a status bar, which a phone does not have.
  The one that is a file says `PDF` as well.
- **The page says which links are official and which are not.** The pokemon.com
  ones are; a timer, a raffle wheel and a community forum are not. Listing them
  together without saying so would imply an endorsement nobody gave, which is
  the same rule as everywhere else here.
- **Descriptions are written here, not copied.** Nothing on this page is lifted
  from an official source.
- Official documents move. The page says so, and points at the rules hub as the
  way to find where one went, rather than leaving a dead link looking like a
  mistake in this site.

## Printing

Printable outputs are **print stylesheets**, not generated files. Use
`@media print`. Do not add jsPDF, pdfmake, or any PDF library.

Two printable views are needed: loyalty tier lists for the store, and
pre-registration lists for the professor desk. **Neither is public, and both are
professor-only pages.** Printed lists may show full names because they are handed
to the store or used at the desk — this is a disclosure to the venue, not
publication. Nothing printed is ever rendered on a public page.

#### Nearly there

The loyalty sheet lists who reached a tier and leaves everybody else off, because
it is what the store hands out against and a name on it that earns nothing is a
name somebody has to check and then ignore. **Nearly there is the opt-in
exception**: a checkbox that adds everybody within three Sundays of the bottom
tier.

- **Off by default**, and a question asked every time the sheet is built. The
  default protects the sheet's job; the checkbox exists because a word at the
  desk is what turns three Sundays into four, and nothing else on the site could
  answer who to have that word with.
- **Three Sundays is about a month of league.** Near enough that it can still be
  made up inside the release, far enough back that the list is not two names.
- **Closest first, with how many they are short.** It is read from the top rather
  than looked up by name, which is the opposite of the tier tables above it.
- **No tick column.** Nothing on that list is earned, and a box to tick is an
  invitation to hand something over.
- **Somebody on no Sundays at all is not nearly there** — they have not started.
  A carryover row of zero weeks is how one of those reaches the filter, so the
  rule tests weeks above zero rather than trusting the fetch.
- **Asked for and empty still prints**, saying nobody is that close, like a tier
  nobody reached. Leaving the section out would read on paper as the checkbox
  not having worked.
- **`placeRows()` is one walk down the sheet**, deciding the tiers and the
  nearly-there list together, because nearly there is defined as what is left
  immediately below the bottom tier. It is pure so the panel can say what it is
  about to print: the count under the button used to be `loyaltyRows()`, which is
  everybody with attendance in the window, so it said forty where the sheet
  listed nine.

### Printable resources

`admin/printables.html` is handouts for players, built from what is in the
database rather than kept as a document somebody edits. Two so far: the Trainer
Card Program information sheet and the Chaos Cup rules sheet.

- **A shell and one module per handout.** `printables.js` only decides which is
  on screen; each sheet module exports `NAME` and `mount(app, sheet)` and owns
  its own loading, controls and paper. Two sheets in one file was already the
  wrong shape at two, because only one can print at a time and the other has to
  be out of the way rather than merely further down.

- **It exists because the Word version went stale.** That document still said
  four badges for Cooltrainer and eight for Ace Trainer months after the ladder
  was shortened to three and six. A handout that repeats the rules is a second
  copy of them, and the second copy is the one nobody updates. This reads
  `trainer_card_ranks` and `badges` every time it draws.
- **Nothing on the sheet is a number typed into page code.** The rank table is
  the rows as stored; the count of badges is how many there are; the threshold
  in "you only need N" is `max(badges_required)` across the ranks, which is the
  top rung reachable on badges alone and therefore what qualifies a Champion
  attempt. Writing six here would be the fourth copy of a figure that has
  already changed once.
- **Secret badges are excluded.** One kept off the programs page so nothing
  hints it exists would be announced by a handout listing it, which is the whole
  of what secret means.
- **The season is picked, and only the badges follow it.** Badges carry a
  `season_year`; the ranks do not, and are the same on every sheet. A retired
  season can still be printed, because last year's sheet is a real thing
  somebody may want.
- **The card in the corner is a specimen, not a player.** No badges, an invented
  name and Player ID, and a birth year that belongs to nobody -- a real child's
  details do not go on a sheet that gets left on a table. It is drawn by the
  same `card()` the Creator prints, which is why that function moved to
  `admin/trainer-card-art.js`: a specimen that drifts from the real card is
  worse than none, because it teaches somebody what the card does not look like.
  `trainer-cards.js` calls `start()` on load, so importing from it would have
  mounted the Creator.
- **The card is scaled with a transform, not rebuilt smaller.** The measurements
  are one set taken off the template; a second set for a thumbnail would be a
  second thing to keep right. `transform` does not affect layout, so the wrapper
  carries the scaled height by hand.
- **Every class on this page is `info-`, not `sheet-`.** `print.js` already owns
  `sheet-table`, `sheet-head`, `sheet-section` and `sheet-foot` for the loyalty
  and registration lists, and redefining them here silently restyled those two
  as well. The names collided once; do not reuse them.
- **The responsive rule is `@media screen and (...)`.** Without that word it
  also matches when printing -- the print viewport is not the paper -- and the
  specimen card drops out of the corner and under the title on the page that
  actually gets handed out.
- **`@page info-sheet` is named**, like the Trainer Card page box, so a bare
  `@page` here cannot strip the margins off every other printable in the site.
- **In print the page's own padding IS the margin, and it is the number that
  decides whether the sheet survives a strange machine.** `@page` asks for no
  margin, but a browser may ignore that and a professor may leave Margins on
  Default in the dialog -- and then the browser's own half inch top and bottom
  is *added* to this padding. The sheet had about seventy points of slack, and
  a default margin costs seventy-two: that is why it fitted on one page here
  and not everywhere. Print padding is 0.35in where the screen keeps 0.6in,
  which leaves about 116pt of slack -- enough to absorb a full default margin
  and still have an inch to spare.
- **THE BADGE TABLE'S WIDTHS LIVE ON `col` ELEMENTS, NOT ON THE CELLS.**
  `table-layout: fixed` takes its column widths from the FIRST ROW, and the
  first row here is the head -- two `colspan="2"` cells per pair carrying no
  width. So every width set on a body cell was silently ignored and all six
  columns rendered equal at 86pt. Narrowing them appeared to do nothing for the
  same reason it actually did nothing. A `colgroup` is what fixed layout reads.
- **The art column is as narrow as the picture it holds and no narrower.**
  30pt: a 26pt badge and its padding. Shrinking the picture to shrink the
  column makes the artwork worse to buy width that the name column has to
  spare, and the name column is where the slack is.
- **The task column takes whatever the other four do not**, and that is the
  point of narrowing them: it went from 86pt to 176pt, which is the difference
  between a task wrapping to four lines and fitting on one. One-page headroom
  went from 71pt to 216pt once the widths actually applied.
- **Measure before concluding that a change bought height.** Halving the badge
  picture appeared to buy four points, which should have been the clue that the
  widths were not applying at all.
- **Headroom is measured through the real print pipeline**, by adding a spacer
  of known height and binary-searching the point where the sheet breaks to a
  second page. A spacer of 120pt reliably produces two pages, which is what
  makes a one-page result mean anything: a page count that cannot go up is not
  a measurement.

#### The Chaos Cup rules sheet

Follows the shape of the sheets the organiser has been writing by hand: a title,
a paragraph of conditions for the day, then a numbered rule per round with
lettered additional rules under it.

- **The catalogue is the thing that is saved; the sheet is not.** A Chaos Cup
  sheet is written on the day and handed out, and what is worth keeping between
  events is the pool of rules rather than last week's running order. Keeping the
  composition would mean deciding what a half-built sheet is, who owns it and
  when it expires, which is a bigger question than this screen had to answer
  first.
- **`chaos_cup_rules` is professor-only**, unlike badges and prize items. The
  whole point of a Chaos Cup is that nobody knows the rules until the day, and a
  public catalogue would be every future event posted in advance.
- **Seeded from the organiser's two documents**: the list of rules that have
  been played, and a workbook proposing six chains that build across rounds.
  **The workbook's "Complicated" sheet is deliberately not seeded** -- it is a
  scratchpad with placeholders like "big change" and "small buff" where the rule
  should be, and a catalogue a professor picks from on a Sunday must not contain
  notes to self, because the sheet gets printed and handed out.
- **A rule is a rule and a category, and nothing else.** The chains, the codes
  (`1.a.i`) and the round a rule was written for are all gone: the workbook was
  a direction being explored rather than how these are picked, and carrying its
  structure made the catalogue look like it had an order somebody had to obey.
  What is left is what a person composing a sheet is actually choosing between.
- **Grouped by what kind of rule it is**: drawing and your hand, prize cards,
  status conditions, energy and attacks, Trainer cards, the bench and the board,
  damage and knockouts. The categories were assigned by reading all seventy-six,
  not by keyword -- "draw four extra cards and take a damage counter for each"
  is a drawing rule with a cost, and "play a Trainer card and take a damage
  counter" is a Trainer rule with the same cost.
- **`category` is free text, not an enum.** A professor adding a rule under a
  heading nobody thought of should not need a migration, and the list of
  categories is simply the distinct values in use -- so one whose last rule is
  retired stops appearing. Same arrangement as rental deck tags.
- **Sixteen seeded rows were removed, not retired.** The chain structure
  repeated the same rule under different parents: "Pokemon may have 2 Tool cards
  attached to them" was three rows. Identical text, seeded hours earlier, never
  referenced by anything -- that is deduplicating an import rather than
  discarding history, which is the one case where removing beats retiring.
- **The dedupe normalises case and the accent on Pokémon.** One pair differed
  only in that, because one came from the spreadsheet and one from the rules
  document, and an exact-text match would have left both. The accented spelling
  is the one kept.
- **A rule can be edited after it is written.** The catalogue is a list a
  professor typed, so without editing a typo in it is permanent -- and the first
  thing wanted after adding a rule is to fix the rule just added. Retiring is
  the other half: it takes a rule out of the pickers without removing it,
  because a rule that was played is part of what happened.
- **Line breaks in a rule are kept**, on screen and on paper. One rule is a die
  roll with an outcome per face, and flattening it to a sentence makes it
  unreadable.
- **No mark in the corner.** The Trainer Card sheet earns its specimen because
  the card is the thing being explained; here the rules are, and a logo would be
  decoration taking room from them.
- **The printed sheet still numbers its rounds**, with lettered rules beneath
  them. That numbering is the organiser's own format and has nothing to do with
  the codes that were dropped from the catalogue: one is how a sheet reads on
  the day, the other was a filing scheme for a structure that was abandoned.
- **The conditions paragraph is prefilled and fully editable.** The default is
  the organiser's own wording, which is right most weeks; the field exists
  because the conditions change. Cleared, it does not print at all.
- **The letters are spans, not list markers.** A flex list item draws no marker,
  and those rows are flex so the remove button can sit at the end -- so the
  letter the sheet refers to ("rules a through d") is written out rather than
  left to the list.

### How to print this

`admin/print-guidelines.js` is the settings that keep a sheet the right size,
shared by the Trainer Card Creator and the printable resources page.

- **One copy, for the same reason `image-file.js` and `trainer-card-art.js` are
  shared.** It is a list of settings that will change as browsers change, and
  two copies would mean one of them quietly going wrong.
- **Everything in it is downstream of the page.** The sheets are laid out at
  real measurements on a Letter page with no margin, and nothing in a browser
  reports back what the printer did -- so when a print comes out wrong the
  thing to change is almost never the site. The list says that plainly rather
  than inviting somebody to go and edit the CSS.
- **Two halves, because the second one is the hard one.** The dialog settings
  are findable; the printer driver's own "shrink oversized pages", a PDF reader
  defaulting to "Fit", a different browser and a stray zoom level are all
  outside the browser, which is exactly why they are what is left when the
  dialog looks right.
- **It takes an `exact` flag.** The Trainer Card Creator says a card at the
  wrong size is a card that does not fit its sleeve and points at the test
  sheet; a handout only has to stay on one page, so that page is not told to go
  and measure anything.
- **A definition list, not bullets.** Every line is a setting and the value it
  wants, which is a term and its definition.
- **It never prints.** Advice about printing is not part of what is being
  printed.

### The test sheet

`admin/trainer-cards.html` carries a **Print a test sheet** button: eight empty
card boxes at exactly the positions real cards print at, each with a rounded
rectangle the size of a credit card centred inside it.

- **It exists because "the cards print at the wrong size" is not a thing a page
  can see.** Nothing reports back what the printer did, and a card at 94% still
  looks like a trainer card. The only way to know is to put a ruler on it, and
  the only way to know what to blame is a sheet with nothing on it but the
  measurements.
- **ID-1 is the card standard**: 85.60 by 53.98 mm, which at 72pt to the inch is
  242.65 by 153.01. It sits *inside* the 251.97 by 158.70 card box with a little
  air around it rather than filling it, because the two are different things --
  the box is where the artwork goes, the rectangle is what a bank card measures.
- **The measurements are printed inside the shape being measured**, in millimetres
  and in inches, so whatever the professor measures with, the target is on the
  paper next to it.
- **It has its own container**, so building one never disturbs a list of real
  cards already composed, and only one sheet prints at a time -- otherwise a
  test costs a sheet of card stock and leaves somebody wondering which to
  measure.
- **One button, and it prints.** Building the sheet and then asking for it to
  be printed were two presses for one intention, and the first of them put a
  page on screen whose only purpose was to be printed. The preview stays up
  afterwards, so a cancelled dialog can be printed again from the browser's own
  menu, and "Put it away" clears it.
- **Layout is forced synchronously before the dialog opens**, by reading
  `offsetHeight`. Printing into a page the browser has not laid out yet is how
  a sheet comes out blank. A `requestAnimationFrame` does the same job right up
  until the tab is not painting, at which point the callback never runs and the
  dialog never opens -- which is exactly what happened the first time this was
  tested.
- **Nothing is recorded by printing it.** No card is used up and no print run is
  logged, unlike Create the cards.

#### The printer correction

Some printers shrink every page whatever the dialog says. An Epson XP-330
printing straight from Chrome, with every guideline followed, put the rectangle
at about 83.2 mm -- 97%, shrunk toward the centre of the page -- and Chrome's
Scale set to 103 printed an identical sheet. Other professors' printers did
the same. The dialog cannot undo it, so the page does: a professor enters what
the rectangle measured and every sheet is drawn that much bigger.

- **Kept in the browser, not the database.** It belongs to a printer, not to a
  professor: one person at home and at the store is two printers. Browser
  storage can refuse, so it is guarded and the page prints at 100% without it.
- **A `transform: scale()` on `.card-page`, about the centre, print only.** The
  measured sheet was smaller *and* further in from every edge, so the printer
  shrinks toward the centre and the correction grows from it. A transform does
  not touch layout, so a page is still one sheet.
- **The sheet container clips its overflow when printing, and the correction
  does not work without it.** Scaled up, the blank edge of the page box sticks
  out past the paper, and Chrome reads anything wider than the page as content
  that will not fit and shrinks the whole sheet to make room: a 103% correction
  came out at 101.5%. Verified in the PDF's own matrices -- with the clip, 1.03
  and 1.10 come out as exactly that.
- **A new measurement compounds the old one**, because it was taken from a
  sheet already printed with a correction. So the test sheet prints which
  correction it was made with, inside the rectangle: a sheet on a desk does not
  otherwise say.
- **90% to 111%, and nothing outside it.** Past 111% the outermost card would
  run off the paper before the printer shrank it back, and anything that far
  out is a mismeasured side or a wrong unit rather than a printer.
- Millimetres or inches, including a ruler reading like `3 5/16`. Millimetres
  are the more precise and the form says so: a sixteenth of an inch is nearly
  2% of the card.

### The Trainer Card Creator

`admin/trainer-cards.html` prints membership cards, eight to a Letter page. The
same rule applies: a print stylesheet, and the browser's own Save as PDF is what
makes the file.

- **The measurements come from the supplied template, not from taste.** A page
  is 612 by 792pt, a card is 251.97 by 158.70pt, the columns start at 35.74pt
  and 319.43pt and the rows repeat every 181.3pt. The three field positions are
  measured off the artwork itself — every box is 10.03% tall and starts 27.54%
  across. Changing the artwork means re-measuring it, not nudging numbers until
  it looks right.
- **Two seasons, and they are deliberately different.** The rank and the badges
  come from the season that has been *played*; the print record is filed under
  the season the card is *issued for*. They are the two constants at the top of
  `trainer-cards.js`, and every database function takes both as parameters so
  the pairing stays visible rather than buried.
- **A card is the one place a full name and a birth year appear together.** It
  is the player's own card, handed to the player. The roster that chooses who
  gets one deliberately carries **no** birth years — only `trainer_card_batch()`
  does, and only for the handful already chosen.
- **Badges are the artwork used as a mask, filled with the stored
  `tile_color`.** Nothing is sampled at print time; the colour was extracted at
  upload. A third of a field box was the first size tried and it made every
  badge vanish — the art is mostly thin limbs, and at 5.3pt a silhouette is four
  stray pixels. 8pt is the floor at which one still reads as a shape.
- **Nothing is printed inside a 9.52pt edge**, which is 6% of the card height
  and the same inset the heading block uses, so the badge run starts level with
  the two text lines. Cards are cut by hand from a sheet of eight, so the last
  millimetre of any one of them is the least reliable part of it — the first
  badge used to sit 6pt down, inside a guillotine's margin of error.
- **The two lines read "League" and then the rank**, which is the stored name
  split across them: ranks are stored as "League Ace Trainer". The card used to
  say "LoCo League" above the stripped rank, which repeated the word.
- **They ride the inside edge of the white circle, top to bottom.** The circle
  is measured off the artwork rather than eyeballed: fitting its left edge gives
  centre (730.0, 321.5) and radius 348.5 on the template, sub-pixel wherever
  the edge is steep enough to measure at all. `arcPlacement()` spreads them at
  a comfortable pitch until they would reach the name box, then compresses and
  shrinks just enough that thirteen still fit without touching. The run stops
  above the name box because everything inside the circle below that line is
  also inside the box.
- **That circle has moved once, and the badges followed it silently.** It was
  centre (815.8, 225.6) radius 350.5 under the previous artwork. Nothing fails
  when the old numbers are left behind: the arc is still an arc and every badge
  is still drawn. They are drawn on the gold band, where a gold-ish silhouette
  on gold is a card with no badges on it — twenty-six of the positions across
  the ordinary badge counts landed there when this was checked. The check that
  catches it is sampling the template under each badge's own square, not
  looking at a render.
- **Several stored colours are nearly white** — Friendship is `#fefec5`,
  Community `#ffcbde` — and they now sit on a white circle. A hairline halo on
  the list keeps those readable. It belongs on the list rather than the item, or
  it outlines the square the mask was cut from instead of the silhouette.
- **The sheet escapes `main` when printing.** `main` is capped at 46rem, which
  is 552pt — narrower than the 612pt page it contains, so the browser quietly
  shrank every card to about 94% to make it fit, which still looked plausible.
  `.card-print main` drops the cap and the padding. Scoped to that class so the
  loyalty and registration sheets keep theirs.
- **The page box is a NAMED page**, `@page trainer-cards`. A bare `@page` with
  no margin would strip the margins off every other printable page too.
- **The artwork has been replaced twice, and the two were nothing alike.** The
  first was a recolour: gold `#b99d2c` to a brighter `#d1a213`, the grey behind
  it a shade darker, every shape pixel for pixel where it had been. The second
  (`trainer_card_v2.2a`) moved the pokéball — bigger, and a long way down and
  left — put the gold back to `#b99d2c`, made the three field boxes a
  translucent grey instead of solid white, and drew the `Name:` / `Player ID:`
  / `Birth year:` labels **white** where they had been gold. Four things on the
  card are sampled from the artwork and move with it: the circle the badges
  ride, the Champion star's position and its gold, the "League" and rank lines'
  colour, and the fallback badge fill. **Re-measure all four on a replacement.
  Do not nudge, and do not trust a recolour to stay a recolour.**
- **The two heading lines take their colour from the labels, whatever that
  colour is.** They are white now because `Name:` is white now. This is not
  taste: the card's own gold on the grey building is 1.29:1, which on paper is
  a smudge, and white on it is 3.41:1 before the shadow counts. The shadow is
  measured too — a hard offset down and to the right, about 3.5 template pixels
  which is 0.85pt, no blur and no outline, and the darkest pixel under a label
  is `#232323` over `#898989`, which is black at 0.74.
- **They are also CONDENSED, and that is the only reason they can be read.**
  The pokéball cuts in from the right and cuts in further the lower you go, so
  `Cooltrainer` — the widest rank the ladder holds — is boxed in. At 15.84pt
  it already had under 5pt of air before the white circle, and **the ceiling on
  size alone is 16.03pt**: one per cent, which is no answer to type somebody
  says is hard to read. A `scaleX(0.85)` on `.tcard-head` buys 18.5pt with the
  same clearance. It is also what the artwork does — `Birth year:` is a heavy
  condensed sans, which is how it reads at a 6.72pt cap height.
  - **A transform, not a condensed font family.** A family is a gamble: if the
    narrow face is missing on the machine doing the printing, the text sets
    wide and runs onto the ball with nothing on screen to say so, and the no
    web fonts rule means none can be guaranteed. A scale is the same
    everywhere.
  - **It scales the text-shadow's x offset too**, which is why that offset is
    written 0.95pt to land on 0.81.
  - **Check `Cooltrainer`, not the rank in front of you.** `Ace Trainer` is a
    hair narrower and `Champion` and `Trainer` are nowhere near. Every one of
    them is measured, against the circle and against the badge run, which the
    rank line can also reach.
- **A Champion gets a gold star**, on the white below the gold band and in from
  the right edge, about a fifth taller than a field box and dropped by its own
  height so it sits clear of the band. It is drawn as an SVG polygon rather than typed
  as a star glyph: there are no web fonts here, so a glyph would be whatever
  shape the reading font happens to carry. The gold is `#b99d2c`, sampled from
  the band itself. Its shadow is a `drop-shadow`, which follows the polygon,
  rather than a `box-shadow`, which would outline the square the star is drawn
  in. Sampling the artwork's own label shadow gives an average of (86, 83, 72);
  0.65 black over white renders (89, 89, 89), which is that, measured rather
  than guessed — and it is read off white, which is why it is not the same
  number as the heading lines, which are composited over the grey.
- **The band under the star moved from 30.6% of the card height to 45.61%**,
  which took the star from 43.953% to 58.963% — the same rule applied to the
  new measurement, not a new rule. The old note here reassured itself that the
  star finished above the name box; that is no longer true and does not need to
  be, because the name box ends at 82.92% and the star starts at 88.51%, so
  the two never share a column.
- **Champion is found from `requires_elite_four`, not from the word.** The flag
  is a column on `trainer_card_ranks`; matching the name would break the star
  the day somebody rewords the ladder.
- **A url() inside a CSS custom property resolves against the stylesheet, not
  the page.** `styles.css` is at the root, so a badge path written `../images/`
  for an admin page resolved above the site and 404ed silently, leaving every
  silhouette blank with nothing in the console. The path is made absolute in
  page code before it is handed to CSS.
- **A card counts as printed when the dialog opens**, because nothing tells a
  page whether the print went ahead. Assuming the opposite is worse: it hands
  out duplicates. The screen says so plainly.
- **The undo is the other half of that bargain.** "The cards did not print"
  voids the run that was just made, and everybody on it goes back on the list.
  It appears only once cards exist and withdraws the moment the list changes —
  an undo offer that outlives the run it belongs to is a trap.
- **A print run has an id.** `trainer_card_prints.batch_id` is one uuid per
  press of Create the cards, and the undo names it. Voiding by player and season
  instead would catch whatever is newest for those players, which is usually the
  right row and occasionally is not: two professors on one league day, or a
  reprint for somebody who was missed.
- **Voiding is a function, not a grant.** `void_trainer_card_batch()` is
  `SECURITY DEFINER` and touches three columns of one run. An `UPDATE` grant on
  the table would let any signed-in professor write any column of any row from a
  browser.
- **Rows are voided, never removed**, here as everywhere else. The press of the
  button did happen; it just did not produce a card.
- **The counts on the two source buttons are live.** They were drawn once at
  startup, which left them stale from the first print onward — the figure on
  "no card yet" is the whole reason that button exists.
- **How much attendance counts as active is a dropdown, one to four Sundays.**
  `trainer_card_roster` used to return `attended_recently`, a boolean: did this
  player turn up at all in the last three months. That is the right question for
  consent, which is where the window came from, and a blunt one for deciding who
  gets a printed card — somebody who came once in August sat on the same footing
  as somebody who has not missed a week. It now returns `recent_days`, the count
  behind that boolean, and the screen picks the threshold. **One is what the
  boolean meant**, so the default changes nothing.
- **Distinct days, not attendance rows.** A player entered in two events on one
  Sunday has two rows, and the league's own rule is one loyalty week per calendar
  day however many events were played. `count(*)` would quietly promote anybody
  who plays the side event.
- **The window does not move, and it is not offered.** Three months is what
  consent uses, and active has to mean one thing across this site. What is
  configurable is how much attendance counts as active, not how far back anybody
  looks. Four is the ceiling because the window is roughly thirteen Sundays:
  past that the button starts refusing regulars who missed a fortnight.
- **Both buttons follow the threshold; the picker ignores it.** "No card yet" is
  a subset of active and would be incoherent on a different rule. Adding
  somebody by name is a decision rather than a filter, and a filter that
  overrode it would make the search box lie.
- **The dropdown redraws the counts as it moves**, which is how it explains
  itself. A professor raising it from one to three and watching forty become
  nine has been told what it does without pressing anything.
- **Changing that function meant dropping it, not replacing it.** A
  `returns table` column list is part of the signature and Postgres refuses to
  change one in place — and **a drop takes the grants with it**, so the
  migration reissues `grant execute ... to authenticated` or every professor
  gets "permission denied for function".
- **An Ace Trainer holding eight badges can be printed as a Champion**, from a
  checkbox on the list. The Elite 4 is run on a league day and the cards are
  printed the same afternoon, so the professor at the printer already knows who
  came through it — and setting forty dropdowns one at a time is the long way
  round to saying so.
- **It changes the cards and nothing else.** No rank is written anywhere:
  `player_rank()` still reads the badge ladder, the player's own page still says
  Ace Trainer, and the print log records who holds a card rather than what it
  said. Promotion in the system is beating the Elite 4, which is not a checkbox.
- **Eight is read from `elite_four_badges`, never typed.** It is not a rank
  threshold — `badges_required` is that, and it is six — which is why it has a
  column of its own, and `20261023160000` exists because deriving it from the
  ladder got the wrong number. Both rank names are found the same way: Champion
  is `requires_elite_four`, and the rank it promotes from is the last in sort
  order that is not. Even the article in front of them is worked out rather
  than written, or a reworded ladder leaves "an Champion" on the screen.
- **A rank set by hand beats the box**, the same way adding somebody by name
  ignores the attendance threshold: one is a decision about a person, the other
  a rule about a list. It is also the only way to leave one player out of a
  promotion that is right for everybody else on the sheet.
- **`cardRank()` is both what the dropdown shows and what the sheet prints**,
  one function for the two, so the list cannot promise a rank the paper does not
  carry. It writes nothing onto the chosen row, so unticking puts everybody back
  and the star follows the resolved name with no second rule of its own.
- **Ticking it does not forget the last print run.** The list has not changed,
  only what would be printed on it, so the redraw goes through `renderChosen()`
  rather than `drawChosen()` — an undo that vanished there would be an undo lost
  for a run still on screen.
- **Off at load, every time.** It is a decision about one afternoon, like Nearly
  there on the loyalty sheet, and nothing about it is stored.

#### Starting a season over

**Start a season: reset who has a card** is a disclosure at the top of the
screen: it voids every print so the whole league appears on the "no card yet"
button again.

- **It was a migration twice** — `20261022120000` when the programme started
  over, `20261031120000` when the artwork was redrawn — and both times the
  instruction was the same. A deploy is the wrong tool for a decision a
  professor should be able to make at the desk.
- **`void_all_trainer_card_prints()` is `SECURITY DEFINER`**, like
  `void_trainer_card_batch()` and for the same reason: an `UPDATE` grant on the
  table would let any signed-in professor write any column of any row from a
  browser. Rows are voided, never removed.
- **`voided_by` is set here**, unlike in the two migrations. There it stayed
  null because a deploy was doing it and naming somebody would claim a decision
  they did not make; here a professor pressed a button.
- **It asks for the word, not a click.** This is the one action on the screen
  with no undo — `void_trainer_card_batch` names a run and this has no run to
  name, so putting a card back means printing it again. A confirm dialog is
  dismissed by the same reflex that opened it; typing is the pause.
- **It says what it would cost before it is pressed**, as a live count of who
  holds a card. That line is filled in `resetPanel()` as well as from
  `refreshCounts()`, because the roster is read before the screen is drawn and
  the first refresh happens while the element does not exist yet.
- **Folded away.** It belongs at the top, where somebody starting a season
  looks for it, but it is used twice a year and a destructive button should not
  be the first thing on a screen opened weekly to print four cards.
- **It withdraws the undo.** Every run is voided afterwards, the one the undo
  names included, so that offer would do nothing and would have to explain why.

#### Two ways to start the list again

The same link sits beside the buttons that fill the list and beside the button
that prints it. A professor who has just pressed "Everyone active" and seen
forty names wants to start over from where they are standing, not from the
bottom of the next panel. One handler, two buttons, because an element cannot
be in two places.

#### The cards as pictures

**Make the images** sits beside Create the cards and gives the same cards as
PNGs: one to copy, one to save, or the lot as a zip. It is for handing a card
over without a printer in the room.

- **THE CARD IS NOT REDRAWN.** `trainer-card-image.js` serialises the DOM
  `card()` already builds into an SVG `foreignObject` and rasterises that, so
  the artwork, the measurements, the badge arc and the fields are the same ones
  the sheet prints. A canvas renderer was the obvious way and the wrong one:
  the measurements live in one place precisely so a second copy cannot drift,
  and a picture is the copy that ends up in a Discord post and outlives the
  mistake.
- **A foreignObject fetches nothing.** An SVG loaded through an `<img>` has no
  network of its own, so the background artwork and every badge silhouette are
  inlined as data URIs first. A url() in a rule is resolved against **its own
  stylesheet's href**, not the page, which is why each rule is inlined against
  the sheet it came from.
- **Its content is XHTML, so anything in another namespace must say so.** The
  Champion star is an inline `<svg>`; with no `xmlns` of its own it inherited
  the XHTML namespace, became an unknown HTML element and drew nothing. One
  attribute in `championStar()`, free in an HTML page, and the difference
  between a star and a blank corner. It cost a silent, Champions-only defect to
  find, which is the kind this arrangement can still produce.
- **CSS masks do survive**, which is what makes the whole approach work: the
  badges are artwork used as a mask filled with the stored colour, and a
  rasteriser that dropped them would quietly make cards with no badges on them.
  Verify that again before changing how a badge is drawn.
- **The stylesheet is read from `document.styleSheets`, not copied.** A second
  copy of the card's CSS would go stale exactly like a second copy of its
  measurements. Only rules whose selector mentions `tcard`, plus `:root` for the
  font token; `@media` blocks are skipped, because screen-only dress is not part
  of a card.
- **300dpi, and the physical size is written into the file.** A PNG with no
  `pHYs` chunk has no size, only a pixel count, so a word processor assumes
  96dpi and an 1050-pixel card arrives eleven inches wide. The chunk is what
  makes "the same dimensions as the printed card" true rather than a promise
  about how it was rendered.
- **The zip is written by hand, stored, with no library.** `zip-store.js`, about
  a hundred lines of a format finished in 1989. Every entry is a PNG and already
  deflated, so compressing again would save a fraction of a percent in exchange
  for a second implementation to get wrong. It refuses rather than writing
  something zip64 should have written. `crc32.js` is its own file because a PNG
  chunk and a zip entry want the identical checksum.
- **Making images counts as issuing the cards**, logging a run and offering the
  same undo, for the reason the print dialog does: nothing tells the page what
  happened next, and the costly mistake is a player who has a card still sitting
  on the list.
- **Changing the list, or what a card says, clears the gallery.** A picture is
  of a particular card, and a stale one is worse than none because every one of
  them is a file somebody might save under the name printed beneath it. The
  undo is deliberately *not* cleared by the Champion box, but the pictures are.
- **Copy can simply be refused**, quietly, by a browser that will not write an
  image to the clipboard. The button says so and points at Save and at the
  picture's own right-click menu rather than appearing to do nothing.
- **None of it prints.** The gallery lives inside the page's `no-print` wrapper:
  a picture of a card is for sending, and printing both would waste a sheet of
  card stock on something nobody asked for.

---

## File layout

```
index.html          league overview, meeting time, how to join
schedule.html       upcoming events
event.html          one event, by ?e=<id>, for a link that can be posted
prizes.html         prize wall catalog
players.html        player lookup by Player ID
gallery.html        approved photographs, and the form that sends one in
charter.html        the mission, the values, and the sources behind them
chaos-cup.html      what a Chaos Cup is, and example rules
rentals.js          the rental shelf and bounty list on the programs page
admin/deck-list-image.js  a photographed deck list: picking, resizing, storing
home-events.js      the what-is-on-next banner at the top of the home page
admin/              professor-only pages
admin/staff.html    the staffing roster, availability and event staffing
admin/prize-packs.html  prize pack stock per series, week by week, and deliveries
admin/badge-progress.html  every player against one season's badges, read only
admin/attendance-core.js  the shared write, and the boxes both recording screens carry
admin/tournament-ops.html  round timers and the noise meter, for the day itself
admin/gif-frames.js  a GIF read into its frames, so a slider can decide how much of one plays
admin/printables.html  handouts for players, built from the database
admin/sheet-trainer-card.js  the Trainer Card Program information sheet
admin/sheet-chaos-cup.js     the Chaos Cup rules sheet and its catalogue
admin/trainer-card-art.js  drawing one Trainer Card, shared by the Creator and the sheet
admin/trainer-card-image.js  one card as a PNG, by rasterising the card above rather than redrawing it
admin/zip-store.js  a zip of stored entries, so a batch of cards is one download
admin/crc32.js      the one checksum a PNG chunk and a zip entry both want
admin/print-guidelines.js  how to print, shared by the Creator and the handouts
data/source/*.csv   spreadsheet exports used to seed reference tables
event-registration.js  the register and cancel forms, shared by both pages
image-file.js       resizing, re-encoding and the decoded-size guard
gallery-store.js    the gallery bucket and its signed URLs
supabase-client.js  the client, league time, and the DOM helpers
styles.css          all styles
supabase/migrations/  schema, one file per change
```

---

## Build phases — do not skip ahead

Schema comes before pages. Building UI against mocked data means rebuilding it
against real functions and policies later.

Current phase: **all seven are built**. New work extends them rather
than skipping ahead.

1. **Reference tables.** `earning_actions`, `prize_items`, `releases`,
   `loyalty_tiers`. Seeded from the spreadsheet exports. No personal data — this
   is where RLS policies are written and tested for the first time.
2. **People and consent.** `players`, `professors`, `consent_log`, the visibility
   helpers, and `public_players`. Import the player list with no visibility.
3. **Points and attendance.** `attendance`, `point_ledger`,
   `get_player_summary()`, `expire_stale_consent()`. Opening balances arrive as
   ledger entries labelled as carried forward.
4. **Events and registration.** `events`, `event_capacities`, `registrations`,
   `public_event_counts`, `register_for_event()`, `request_drop()`,
   `confirm_drop()`.
5. **Public pages.** Built against the real tables and functions.
6. **Professor screens.** Login-gated admin pages. TDF upload comes first,
   because that is how attendance is recorded and nothing downstream is real
   without it. Then visibility consent, drop confirmation, manual points, the
   Trainer Card, players, events and reference data.
7. **Printable lists.** Loyalty tiers for the store, pre-registration for the
   desk. Print stylesheets, professor-only.

The tools menu is **four collapsed sections**, not a list. Sixteen tools in one
column had stopped being a menu and become something to read; grouped by what a
professor came here to do, the page is four choices and everything else is one
click away.

**A queue that is waiting for a person carries a count**, on the tool card and
on the section holding it. The second one is the point: collapsing a section
hides what is inside it, and something waiting for attention has to survive
that. The counts are head requests rather than rows — the number is the whole
of what the page wants and the rows can be hundreds. A queue that fails to load
gets **no badge rather than a zero**, because "nothing waiting" and "could not
tell" are different and the second must not look like the first.

The menu draws twice: once immediately with no badges, once when the counts
land. The menu is the point and the badges are a bonus on top of it.

`admin/attendance-history.html` reads all of it back: how many came each week,
split by played, attended and age division, and who was there on any given day.
**Total** — players plus everybody without a Player ID — leads the table, because
Players at the left with Others at the far right got read as the total, which it
is not. A day nobody counted shows `11+`, a floor rather than a number. The
division headings are `JR`, `SR` and `MA`: spelled out they are the three widest
columns on a table that already scrolls on a phone.
Both figures come from `attendance_by_day()` and
`attendance_on()` rather than from queries in page code, because the division
split needs birth years and a birth year is a protected field — a professor may
read one, but shipping several hundred to a browser to bucket them is handing out
protected data to do arithmetic SQL can do. Full names and divisions put it
behind the sign-in with the printable lists.

**Key statistics leads the page**: the last four weeks, this year, and the best
day there has ever been. All three count the room — everybody present, not only
the people holding a Player ID — and the card says so, because a day where
nobody counted the others is a floor and an average spanning one is a little low
rather than exact.

### Two eras of attendance, one shape

`attendance` holds one row per person per day and wants a Player ID on every
one. The two years before the site existed are counts with no names behind them,
so they live in **`attendance_history`** and `attendance_by_day()` reads both.
Inventing a hundred people to make them fit `attendance` would have been worse
than keeping them apart.

- **Where the two have the same Sunday, the live records win.** A day with even
  one row in `attendance` is reported from `attendance` and the imported row is
  ignored for it, so nothing a professor entered can be contradicted by a
  spreadsheet and re-importing is safe.
- The sheet's columns map on as **players played, judges attended, learn-to-play
  visitors are others**. Judging is not playing, which is already the rule for a
  judge added by hand at the upload screen.
- **The Judges column counts the same people again; it is not a third slice of
  the day.** A judge who played is in Played and in Judges, a judge who did not
  is in Attended and in Judges, and Played plus Attended still accounts for
  every player. The imported era already worked this way — its judges *are* its
  attended figure — and the live era now matches it instead of printing a dash.
  A dash there means nobody was asked, which is every Sunday before
  `20261208120000` and every day recorded on a screen that does not ask.
- **An imported week has no birth years behind it**, so it reports its age split
  as unknown and the table prints `not recorded` across the three division
  columns. Three zeroes would claim no children came. This is the same rule the
  Played column already followed, arrived at from a different direction.
- **The chart gives those weeks a slate band of their own**, `#5b7a8c`,
  deliberately outside the gold ramp. They are not a fourth division; they are a
  different kind of knowledge about the room, and a fourth step on an ordinal
  ramp would have read as one more age band.
- **The chart is not capped at the width of its card.** A hundred-odd Sundays
  fitted to a card is a hairline comb nobody can read or aim at, so it keeps its
  own pitch and the wrapper scrolls — the bargain `.table-wrap` already makes.
  It lands scrolled to the newest week, which is the one somebody opened the
  page for.
- A real zero is kept. 3 November 2024 is the Sportsball watch party and nobody
  came; dropping it would quietly lift every average that spans it.

### The note on a week is the one thing this page writes

"Baltimore" is why twenty-five people came that Sunday, and without it the week
reads as a problem. `league_day_notes` is separate from the import because a
note is wanted for every Sunday and not only the imported ones, and the imported
ones are seeded into it so there is a single place to read them from.

- **Who wrote one is stamped by a trigger, not sent by the page.** An upsert
  carrying its own author is an upsert that could name somebody else, and the
  second write of a note would otherwise keep the first writer's name.
- **The grants are per column** — `insert (attended_on, note)`,
  `update (attended_on, note)` — so a browser cannot write `updated_by` even
  with a valid session. Row Level Security is row-level; this is the column half.
- **Emptying a note deletes the row.** The table holds notes that exist, and a
  week with nothing to say should not hold an empty string.
- A re-import does **not** overwrite an edited note: the seeding insert is
  `on conflict do nothing`, so a professor correcting a spelling keeps the
  correction.

Running alongside phase 1: deploy a minimal static shell to GitHub Pages — one
page and a nav, confirmed live. This proves the deploy chain works while nothing
is at stake. Do not expand it into the full site before phase 5.

Do not build features from a later phase because they seem convenient.

---

## Visual identity

Gold and graphite. Tokens live at the top of `styles.css`.

- `--gold` is the action colour: links, primary buttons, the big figures. It is
  dark enough to sit on white (5.37:1).
- `--amber` is a **background only**. White on it fails at 2.28, so it never
  carries text.
- `--danger` is red, and is reserved for destructive or wrong. Before this it was
  amber, which made a destructive button look like every other accent.
- `--gold-metal` is one gradient, reused, so gold reads as a metal rather than as
  mustard. Flat gold looks cheap.
- `--teal` and `--teal-lift` still exist, pointing at the gold. Thirty-odd call
  sites use them and renaming those would be churn: what changed is the colour,
  not what the token means.

The masthead is one dark band carrying the name, the strapline and the menu. The
site used to have a bar and a separate nav strip, which was two pieces of
furniture doing one job. An inner page drops the meeting details and keeps the
rest, so a header does not eat a phone screen on the way somewhere else.

The name itself is gold, using `--gold-metal` clipped to the text, with a solid
fallback for browsers that cannot clip a background to text.

The Play! Pokémon mark sits bottom right of every footer, on a white chip. It is
black and red on transparent and would vanish into the dark footer; inverting it
turned the red cyan, and a brand mark in the wrong colours is worse than one that
needed a background.

The venue mark sits to the left of the name in the masthead, matching the
height of the name and the strapline together. That is why those two are wrapped
in `.masthead-top` and `.masthead-titles`: the mark has to be a sibling of both,
not of the name alone.

It carries no plate, unlike the tab icon. The band behind it is already graphite,
which is the contrast the pale gold needed.

**Its height is a number per header variant**, not `align-self: stretch`.
Stretch does nothing to an image — `height: auto` on a replaced element resolves
to its intrinsic size, so the mark would be 197px tall and the band would grow to
fit it. Letting it grow with the column would run away on a narrow screen anyway:
a taller mark is a wider mark, a wider mark leaves the strapline less room, the
strapline wraps, and the column gets taller again. Four numbers, one per
combination of full or compact and narrow or wide.

`alt` is empty. The strapline underneath already says Continental Cards in text,
and the mark sits next to a link whose name is "LoCo League" — alt text there
would change what that link is called.

### The tab icon

The venue mark on a graphite tile, at `images/icon-32.png`, `images/icon-180.png`
and `favicon.ico`. Graphite because the mark is pale gold on transparent and
would vanish against a light tab strip; the tile is `--ink`, the masthead band,
so the tab matches the top of the page.

- **Every page carries the link tags.** There is no build step and so no shared
  head, which means a new page needs them copied in or its tab falls back to the
  browser's blank icon.
- **The paths are relative**, like every other link here. Pages serves the site
  from the `/nova-north/` subpath, so a leading slash resolves to the domain root
  and 404s. An admin page needs `../`.
- **That `../` has been lost once already.** A script that rewrote every nav
  decided the prefix with `path.startswith('admin/')`, and Windows glob returns
  `adminile.html` with a backslash, so the test was false for every admin page
  and all of them shipped without it. From inside `admin/` that meant four nav
  links 404ing and two silently landing on a different page — Home on the tools
  page, Players on the admin Players tool. **Derive the prefix from the file's
  depth** (`os.path.normpath(path).split(os.sep)`), never from a string test on
  a path, and check afterwards that every nav href resolves to a file on disk.
- `favicon.ico` sits at the repo root because browsers request it with no tag at
  all. It holds 16, 32 and 48 pixel versions.
- Generated from `CC-Logo-No-Text.png` by fitting the mark to the tile height at
  10% padding and reducing from 8× with Lanczos. Regenerating from a different
  picture is the way to change it; the sizes are not hand-drawn.

A premier event carries a mark in its top right corner. `is_premier` decides
**whether** there is one; `event_type` decides **which** — a League Challenge
and a League Cup are different sanctioned events with their own official marks,
so the card carries the right one rather than a stand-in for both.
`premierMark()` in `supabase-client.js` holds that mapping, because the schedule
and the event page both draw it and two copies would drift.

It is **4.2rem wide, twice what the old mark was**. These are official marks and
half of what they say is the words along the bottom; at 2.1rem LEAGUE CHALLENGE
was a smudge. They are also taller than wide, unlike the near-square mark they
replace, so the card reserves width and lets the height run. Below 26rem it
steps back to 3.2rem, where an event name still has somewhere to go.

`worlds.png` is the fallback. `is_premier` is set on exactly Cups and Challenges
today, but it is a column somebody can tick, and a premier event that is neither
should still read as one rather than quietly losing its mark.

### The game symbols

A card or a gamepad in the badges row, from `gameMark()` in
`supabase-client.js` — beside `premierMark()` and there for the same reason: the
schedule and the event page both draw that row, and two copies would drift.

- **Drawn as inline SVG, never typed.** There are no web fonts here, so a card
  or gamepad character is whatever shape the reading font happens to carry, and
  the UI takes no emoji — which is what a 🃏 would be.
- **Generic shapes on purpose.** Neither is anybody's mark, which keeps a symbol
  meaning "this is the card game" clear of the rule about official Pokémon
  artwork. That artwork is supplied by the organiser and asked about first; this
  needs none of it.
- **Outlines, and that is not a style choice.** They draw about sixteen pixels
  across. The first pair of solid overlapping cards came out as a smudge nobody
  could name, so the back card is an outline and only the front one is solid —
  which is what makes two cards read as two. The gamepad is an outline for the
  same reason: filled, it is a pill.
- **The word is in the chip beside the shape.** A symbol alone is a guess for
  anybody who has not been told what it means. The shape is `aria-hidden`,
  because the word says the same thing and twice is worse than once.
- `fill: currentColor` on the `svg`, so the shape and the word are one object
  and a chip recoloured later takes the symbol with it.

### Charts

Two charts exist: the stacked column on the attendance history page, and the
line per series on the prize packs page. Both are inline SVG built in page code
— there is no charting library, because there is no build step and no dependency
budget, and neither of these is more than a handful of shapes. The rules below
are the attendance chart's unless they say otherwise; everything about colour,
gridlines, legends, labelling and the scrolling wrapper applies to both.

- **The form follows the question.** Attendance is part-to-whole on a given
  week, so it stacks. Prize packs are a level over time — how much is left,
  falling as packs go out and stepping up when a delivery arrives — so they are
  lines. A column chart of what remains would say the weeks are the thing being
  compared, and they are not.
- **A pack line starts at its series' first delivery**, not at the left edge. A
  series that was not on the shelf yet is absent rather than drawn along zero,
  which would read as having run out. Where a week passes with none of a series
  going out, its count is carried forward: the level has not changed.
- **The pack series take distinguishable hues rather than an ordinal ramp.**
  Series numbers do run in order, but the lines cross and overlap, so telling
  them apart is what matters — the newest takes the site's gold and the one
  before it the slate from the imported attendance weeks. Each line is labelled
  at its own endpoint, and two that end nearly level have their labels pushed
  apart just enough to be read; the lines themselves are untouched.
- **Stacked, because the question is part-to-whole.** The height of a column is
  everybody who was there; inside it the divisions stack darkest first with
  Others on top.
- **One hue in four ordinal steps, not four categorical hues.** Divisions are age
  bands, and an age band is ordinal: the order means something, so it belongs in
  the colour. Master `#5c430b`, Senior `#8a6410`, Junior `#b08420`, Others
  `#d9a32c` — three of them existing tokens. Validated together as a ramp:
  monotone lightness, a visible step between each pair, and the light end still
  readable on the card. Gold against graphite was tried first and fails — a grey
  light enough to sit in the band is too close to gold to tell apart.
- **The total is a line, not a segment**, in `--ink-soft` graphite so it does not
  read as a fifth band. It **breaks where nobody counted the others**: on those
  days the total is a floor, and joining across would draw a dip that came from
  nobody counting rather than from anybody staying home. A hollow dot marks
  those days; a filled one marks a known total.
- **A 2px gap in the surface colour separates the segments.** Never a stroke
  around a mark: a border is ink that is not data.
- Marks cap at 24px wide; the data end is rounded 4px and the baseline is square.
  Gridlines are hairline, solid and recessive. Text wears text tokens, never the
  series colour.
- **A legend is always present** once there are two series, and one direct label
  rides the endpoint. A number on every column would go unread.
- **Hover and keyboard focus show the same tooltip**, and it is clamped so the
  last columns do not push it off the edge. It never gates anything: every figure
  is in the table underneath.
- On a narrow screen the wrapper scrolls rather than the chart shrinking into
  illegibility, the same as `.table-wrap`.

### Badges

A badge carries its own art and its own colours on its row: `image_path`,
`tile_color`, `tile_edge`.

- `image_path` null means the committed file at `images/badges/<code>.png`,
  which is where the original thirteen still live. Set, it names an object in
  the `badge-art` storage bucket. One code path, two sources, and no re-upload
  of artwork that already works.
- The colours are extracted from the picture **in the browser, at upload**, by
  `admin/badge-art.js`. They used to be extracted offline and pasted into
  `styles.css` by hand, which is why a badge a professor created had none: a
  broken image on a plain gold tile.
- The edge is the fill darkened until white on it clears 4.5:1. It rounds to
  whole channels at **every** step, not only at the end, because that is what
  the offline script did and the thirteen stored values must stay re-derivable.
  Keeping floats is a shade more accurate and puts a new badge on a different
  footing from an old one.

Colour is never a stylesheet entry any more. A badge added by a professor could
never have had one.

Each earned tile has three layers: the colour from the artwork, the venue mark
filling the tile behind it, and the badge art on top at 90%. The backdrop is a
CSS background rather than an `<img>` — it is decoration, and a screen reader has
no use for it. Because it is set in `styles.css`, which lives at the root, the
`url()` resolves the same from an admin page as from a public one.

**The player page shows only earned badges.** The count still says how many exist
("5 of 13"), so the set is not a mystery, but a card mostly made of empty slots
was not worth the space.

**The Trainer Card screen keeps the empty slots.** They are the buttons a
professor clicks to award a badge, so removing them would remove awarding.

**The programs page carries the picture at the end of each row**, after the name
and the task, because those are what somebody reads down the list for. The tile
has no label there: the name is already the first cell, and repeating it would
read twice to a screen reader. `badgeTile(badge, { withName: false })`.

### A prize wall item can carry a picture

The wall is a price list, and that is the right shape for reading down and the
wrong shape for "which booster box is that". `prize_items.image_path` is the
same arrangement as badge art: null means no picture, a path names an object in
a public bucket, and the page builds the URL with `prizeArtUrl()`.

- **The `prize-art` bucket is public**, like `badge-art` and unlike `gallery`. A
  prize picture is a photograph of a box on a shelf: nobody is in it, there is
  nothing to approve, and the page it appears on is open to everybody. Signing a
  URL per item would be work and latency bought for no privacy at all.
- **Only a professor puts one there.** A picture on the prize wall is the league
  saying what is on the wall, so unlike the gallery there is no public write.
- **The picture is at the end of the row**, the same placement the programs page
  gives a badge and for the same reason: the name and the cost are what somebody
  reads down the list for. `alt` is empty, because the name is the first cell of
  the same row and a screen reader has already read it.
- **The column only exists once something has a picture.** A column of empty
  cells on a wall nobody has photographed yet is a column of nothing.
- **The upload happens before the row is updated**, and the old object is
  deleted only once the row has stopped pointing at it. If the update fails, the
  picture that was just uploaded is deleted: nothing points at it, so it is
  litter rather than history.
- **The preview on the professor screen is bigger than the cell it is bound
  for.** The question being answered there is "is this the right box", and a
  56px square does not answer it.
- The field is on prize items and not on ways to earn. One component drives both
  lists, so that is a flag on the config rather than two components; an action is
  not a thing, and there is nothing to photograph.

### Seasons end by decision, not by succession

A season used to end the moment a later one had a badge, because
`current_badge_season()` was `max(season_year)`. A changeover cannot afford that:
last season's badges have to stay earnable while the new list goes up.

- `badge_seasons` holds one row per **retirement**. A season with no row is
  running, so adding next year's list needs no bookkeeping and cannot
  half-happen.
- Retiring is **reversible and never a delete**. The row is flipped and
  `retired_at` stays. There is no `DELETE` grant on the table.
- `active_badge_seasons()` is what is being awarded. `current_badge_season()` is
  the newest of those.
- **Rank is the best any running season gives** — `best_player_rank()`, with
  `best_rank_season()` naming which one. Judging on the newest alone would demote
  everybody the moment a new badge list appeared.
- **Elite 4 and Champion belong to one season each**, and during an overlap the
  Trainer Card asks which. The picker defaults to the newest running season and
  is only shown when there is a choice. Without it the award lands silently on
  the wrong year, which is how a set of 2026 Champions became 2027 ones.
- **The Champion badge threshold counts the chosen season's badges alone.** Two
  half-finished lists must not add up to one Champion.
- The picker does **not** govern badges. A badge carries its own season on its
  row, so every running season is shown together and needs no telling.
- The prize discount counts badges **per season and takes the best**, for the
  same reason.
- A professor cannot retire the only season still running. That would leave no
  badges being awarded at all.

### A badge can be secret

`is_secret` keeps a badge off the programs page and out of `badges_available`, so
nothing on a card hints that it exists. A professor sees it, marked, and awards
it like any other. Once earned it is on the card and in the total.

Secret is not retired. A retired badge is finished with; a secret one is live and
unannounced.

### A badge can be earned in steps

Some badges are a short list of things rather than one moment. Raid is a Level 1,
a Level 2 and a Level 3 raid; 2026 Expert is two judge questions at one attempt a
week, so it cannot be finished in an afternoon by definition. `badges.step_count`
says how many, and `badge_progress` holds one row per step a player has done.
The Trainer Card screen draws that many checkboxes under the badge's name.

- **IT DECIDES NOTHING.** The badge is still awarded by tapping the tile, with
  the boxes empty or full, and a full set does not award it. The moment this
  gated the award it would stop being a notepad: a professor who watched all
  three raids would have to go back and fill in boxes before the site would let
  them record what they saw. It exists because that half-done state used to live
  on a piece of paper between Sundays, which is the same way the prize pack
  spreadsheet stopped being kept.
- **Null, not zero**, the rule `loyalty_tiers.msrp` already follows. "Not earned
  in steps" and "earned in no steps" are not two facts. Two is the floor because
  a one-step badge *is* the badge — one checkbox beside the award is the same
  fact twice, and a tick without an award is a disagreement with no right
  answer. Twelve is the ceiling: they are drawn under a tile on a phone, and a
  professor who types 60 has mistyped something.
- **The count is the whole of it; the steps have no names.** The task sentence
  already describes them — "Win a Level 1 Raid, a Level 2 Raid, and a Level 3
  Raid" — and a second copy is a second thing to keep in step with the first.
- **One field on the badge form, not a tick-box and a number.** Two controls for
  one fact can disagree, and then "tracked, but zero steps" is a state somebody
  has to decide the meaning of. Empty means no tracking. Same reasoning as
  **Only the Sundays decide whether a tier exists**.
- **The step boxes are SIBLINGS of the award button, never inside it.** A
  checkbox inside a button is invalid, and the browser hands its clicks to the
  button — ticking a step would award the badge. `.badge-track` is the wrapper
  that keeps them apart.
- **`badge_progress` grants INSERT and DELETE and no UPDATE**, the arrangement
  `player_badges` has: a step is ticked or cleared, never amended. It is
  professor-only with no public access at all, because a half-finished badge is
  a working note and not something about a player anybody else reads.
- **`step_number` is deliberately NOT checked against `step_count`.** A check
  constraint cannot read another table, and a trigger would refuse a row the day
  somebody lowered the count. A step above the current count lies dormant and
  comes back if the count is raised — and **the Trainer Card screen says so**,
  naming the badge and the step, because work disappearing with nothing on
  screen about it is worse than the row being hidden.
- **The step box carries no `min` or `max` attribute.** They make the browser
  refuse the submit in its own wording before the screen's own check runs, so
  the sentence explaining what a step count is for would never be read. Nothing
  else on that form is `required` either, for the same reason.
- **Ticking is written in place rather than through a redraw.** A tick is a
  one-row change nothing else on the screen reads — not the rank, not the count,
  not Champion — and rebuilding the page around a checkbox throws away the focus
  of a professor part way along a row of them. A refused write puts the box back
  where the database still says it is.
- **Pre-existing and not fixed here**: an empty badge tile takes its size from
  the length of its own name, because `.badge-tile` is `width: 100%` inside a
  `justify-items: center` grid, which sizes the column to the name instead. So
  "Raid" draws a 24px tile and "Network" a 44px one. `.badge-grid-toggle` is
  `align-items: start` so at least the names in a row sit level; the tile
  sizing itself wants `.badge-button` to stop centring, and that changes every
  badge grid on the site rather than only the awarding screen.

### The Elite 4 says who was beaten

A battle is against a person, and `elite_four_wins.defeated_player_id` is which
one. "Has anybody got past Avery this season" was not a question the table could
answer before it.

- **The opponent is required by the SCREEN and nullable in the DATABASE**, and
  the two are not in disagreement. Every win recorded before the column existed
  has nobody named and there is no honest value to invent for them, so the table
  has to admit null; the Trainer Card screen will not record a *new* win without
  one. Same split the loyalty product choice makes. An old row reads as
  *Nobody recorded* in quiet italics — a gap in the record, not an error, and
  the battle did happen.
- **The list is every past Champion and every judge**, from
  `elite_four_opponents()`. A function rather than three queries in page code,
  so "who counts as an Elite 4 member" is decided once rather than by whichever
  screen is asking.
  - **Champions from any season**, because the Elite 4 is drawn from people who
    have been through it: last year's Champion is this year's wall.
  - **Judges are `kind = 'staff'` with a player record**, the upload screen's
    definition — and **retired ones are included**, which that screen's list
    excludes. The reasons differ: the upload screen is choosing who to pay for
    being here today, and this is naming who somebody beat in the past.
    Somebody who sat on the Elite 4 last season may have left the roster since,
    and a record that cannot name them is a gap nobody can fill.
  - **Volunteers are not.** A volunteer helps when they happen to be free; the
    Elite 4 is a fixture.
  - **A player reference and not a roster one.** Everybody who can be an Elite 4
    member already has a player record. The handful of roster rows without one
    come from the original seed and are a gap the staff screen already nudges
    somebody to fill, not a shape this column should bend around.
  - Somebody who is both appears **once**, labelled "Champion and judge".
- **Correcting it means clearing the battle and recording it again**, which
  dates the win today rather than when it happened. There is no narrow update
  function and no `UPDATE` grant: the table grants INSERT and DELETE only, and
  that posture is older than this column. The screen says so plainly, so a
  professor is choosing to lose the date rather than discovering it afterwards.
- **The same opponent in two battles is a warning, not a refusal**, the rule
  `event_staffing` follows for somebody down for two jobs at one event. Four
  battles are usually four people and the panel says so, but nothing is blocked.
- **The panel is four rows, not four tiles.** A select does not fit in a 4.2rem
  tile, and rows stack properly on a phone instead of squeezing four columns
  onto one.

### The badge board

`admin/badge-progress.html`, filled by `badge-progress.js` on top of
`badge_board()`. Every player against one season's badges: who has earned what,
who is part way through one that takes steps, who is closest to the next rank.
The other professor screens ask about one player; this asks about one badge, or
one threshold, across everybody, and before it the only way to find that out was
to open the Trainer Card forty times.

- **READ ONLY, and that is the design.** Every name links to that player's own
  Trainer Card, which is where a badge is given or taken back. A grid of three
  hundred rows where every cell is a button is a grid where a mis-tap awards a
  badge to the wrong child, and the undo for that is a conversation.
- **Columns and rows are separate questions.** Ticking badges chooses which
  **columns** appear; the *Rows to list* select chooses who gets a **row** —
  everyone, who has any of the ticked badges, who has them all, who is missing
  any. Tick one badge and ask "who has any" and you have "who earned Raid",
  which is the question the page was asked for first.
- **The count is the whole season however few badges are ticked.** It stays the
  number rank is judged on, so narrowing the view never changes what a number
  means. A count that followed the filter would read "2 of 3" and quietly stop
  being comparable to the Trainer Card.
- **Rank is a column and a filter, and it is `player_rank()` per season**, not
  `best_player_rank()`. The board is one season at a time, and the best rank any
  running season gives is a different number — a player part way into a new list
  keeps last season's rank on their card until this one overtakes it, so showing
  that beside the 2027 badge columns would be the wrong number beside the right
  ones. The screen says so in the help text, because the two disagreeing is
  surprising until you know why.
- **Rank is read from the function, never recomputed from the count.** A
  Champion award outranks any number of badges, which is the half a count cannot
  work out — somebody on zero badges can be Champion, and the board shows it.
- **The rank sort follows `sort_order`, not the name.** Alphabetically Ace
  Trainer comes above Champion, and sorting by badge count instead would put a
  Champion on zero badges last.
- **The rank column strips "League " with `shortRank()`, imported from
  `admin/trainer-card-art.js`** rather than written again. The Trainer Card
  already takes the prefix off and two copies of that rule would drift the day a
  rank is reworded. That module runs nothing on import, unlike
  `trainer-cards.js`, which mounts the Creator. The full stored name is the
  cell's `title`.
- **It counts badges the way `player_rank()` does, retired ones included.**
  CLAUDE.md said retiring a badge stops it counting towards rank and the
  function does not do that — it joins on `season_year` alone. Counting
  differently here would put a number on this screen that disagrees with the
  rank on the player's own card, which is worse than the inconsistency it would
  be fixing. Retired badges are shown as columns and marked, so the disagreement
  is visible rather than baked into a total. **Fixing `player_rank()` would
  change people's ranks and is a decision, not a tidy-up.**
- **One fetch, then every filter and sort runs in the page.** A professor moving
  a threshold is re-asking the same question of the same rows; a round trip per
  keystroke would make it feel broken. The payload is names and Player IDs,
  which this screen already shows, and `badge_board()` carries **no birth year
  and no division** — the same line `trainer_card_roster` holds.
- **`badge_board()` is `security definer` and raises for anybody who is not a
  professor**, and EXECUTE is revoked from `public` first. Postgres grants
  EXECUTE to PUBLIC by default, so the grant to `authenticated` is not what
  decides who may call it — without the revoke, anon can. **Revoking from
  `anon` alone does not do it**, which is the mistake the two attendance
  functions carried from the day they were written until `20261208120000`:
  `revoke ... from anon` leaves the PUBLIC default in place and
  `has_function_privilege('anon', ...)` still answers true. Neither leaked
  anything, because both bodies test `is_professor()` and return nothing
  otherwise, but that is the body defending what the grant should have.
  `grep` for `from anon` before adding another.
- **All the steps ticked and the badge not given is drawn differently**, in
  gold, and says "all 3 steps done, badge not awarded" to a screen reader.
  Somebody did the work and nobody recorded it, which is the most actionable
  cell on the page. It is not an error: the steps are a note, and a professor
  may simply not have handed it over yet.
- **An untouched stepped badge shows a dash, not "0 of 3".** The column heading
  already says how many steps the badge takes, and a fraction in every
  untouched cell is noise.
- **The mark for an earned badge is drawn in CSS, not typed.** There are no web
  fonts here, so a tick character is whatever shape the reading font happens to
  carry, and the UI takes no emoji. Its accessible name is a word, because a
  column of silent cells tells a screen reader nothing.
- **The count column comes before the badge columns.** A table with a column per
  badge is wide by nature, and a summary at the far right is the first thing off
  the side of a phone — the mistake the attendance table made with Total.
- **The spaces in a column heading are written into the markup.** The badge
  name, the step count and the tags are adjacent boxes and the gap between them
  is margin, which is not in the text — so without them the heading's accessible
  name runs together as "Raid3 steps". The rental shelf hit this as
  "Standard decks3 decks".
- **Every class on this page is `bp-`.** It has a table, a count and a set of
  pickers, and all three of those words were already taken in `styles.css`.
- `badge_seasons_all()` is every season that has badges, which is **not**
  `active_badge_seasons()` — last year's board is a real thing somebody may want
  to look at.

## Conventions

- Two-space indentation.
- Plain, direct copy. Write for a parent reading on a phone in a game store.
- Error messages say what happened and what to do about it.
- No emoji in the UI.
- Semantic HTML. Keyboard focus visible. Alt text on images.
- Comment the non-obvious. Do not comment the obvious.
- **`replaceChildren` prints a null as the word "null"; `el()` drops it.** A
  list of nodes where some withhold themselves has to be filtered before it is
  spread into `replaceChildren`. This has bitten three times — the tools menu's
  waiting line, the attendance history cards, and the upload receipt, which was
  printing "nullnull" on an ordinary upload where nobody had been skipped and
  nobody repeated. `outcomeNodes()` now filters before returning, which is the
  right place: at the source, not at each call site.
- **A `hidden` property does nothing to an element whose class sets `display`.**
  `.field` is `display: flex`, which beats the browser's own `[hidden]` rule, so
  a field toggled with `.hidden = true` stays on screen. `.field[hidden]` in
  `styles.css` is what makes it work.
- **An underline through a dash reads as an equals sign.** A `link-button`
  whose whole text is "—" needs its underline held back until hover and focus;
  `.pack-add` is the one that does it.

---

## When to stop and ask

- Anything that would add a dependency, a framework, or a build step
- Anything that would display a protected field
- Anything that would show a name, or a Player ID, without checking the
  visibility helpers
- Anything that sets a visibility flag outside `set_player_visibility()`
- Anything that needs the `service_role` key
- Anything that stores a full date of birth
- Anything that deletes rather than retires or voids
- Anything from a build phase later than the current one
