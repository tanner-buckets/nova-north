-- The Tuesday that was never a league day.
--
-- A line for 8 December 2026 sits in the attendance history and should not be
-- there: it was entered by hand in error. The league meets on Sundays and 8
-- December 2026 is a Tuesday -- it is the manual attendance screen's own date
-- box, which until recently put the day back to today every time somebody was
-- added. The numbers come OUT. They do not move to another date: a Sunday that
-- is given them would then claim more people than were in the room.
--
-- Deleting attendance rows is allowed and always has been --
-- `grant delete on public.attendance` is in 20260912210720 -- because a day
-- recorded against the wrong date has to be removable.
--
-- THE POINT LEDGER IS NOT DELETED FROM. It is append only, so every point
-- awarded that afternoon is reversed by a new row carrying `voids_id`, the
-- same correction made anywhere else here.
--
-- THE LEDGER CANNOT BE JOINED TO A DATE, which is the whole difficulty. The
-- attendance screens write the points with no event_id and no date on them:
-- `attendance.played` is the only place the day and the fact meet. So the rows
-- are found by the one link that does exist -- they were written in the same
-- operation as the attendance rows, seconds apart -- and the match is
-- deliberately narrow: only those players, only inside the window those
-- attendance rows were created in, only an earning action and never a prize
-- redemption, and nothing already voided. Every row reversed is named in a
-- notice, so the deploy log says what happened rather than a count.
--
-- Two things are deliberately LEFT ALONE and reported instead, because both
-- are claims about the physical world that this file cannot check:
-- prize packs that went out, and an event somebody has registered for.
--
-- Safe to run twice. The second pass finds no attendance for the day and stops
-- before writing anything.

do $$
declare
  v_day      constant date     := date '2026-12-08';
  v_zone     constant text     := 'America/New_York';
  v_margin   constant interval := interval '30 minutes';
  v_first    timestamptz;
  v_last     timestamptz;
  v_att      integer;
  v_reversed integer := 0;
  v_points   integer := 0;
  v_other    integer;
  v_notes    integer;
  r          record;
begin
  select count(*), min(created_at), max(created_at)
    into v_att, v_first, v_last
    from public.attendance
   where attended_on = v_day;

  if v_att = 0 then
    raise notice '% has no attendance rows. Already undone, or never recorded. Nothing changed.', v_day;
    return;
  end if;

  raise notice '% attendance row(s) on %, written between % and %.', v_att, v_day, v_first, v_last;

  -- -------------------------------------------------------------------------
  -- 1. Reverse the points, never delete them
  -- -------------------------------------------------------------------------
  for r in
    select l.id, l.player_id, l.delta, l.earning_action_id
      from public.point_ledger l
     where l.player_id in (
             select a.player_id from public.attendance a where a.attended_on = v_day
           )
       and l.created_at between v_first - v_margin and v_last + v_margin
       and l.earning_action_id is not null   -- an award, not an opening balance
       and l.prize_item_id is null           -- never a prize redemption
       and l.voids_id is null                -- not itself a correction
       and not exists (
             select 1 from public.point_ledger v where v.voids_id = l.id
           )
     order by l.player_id, l.created_at
  loop
    -- reason is PUBLIC through get_player_summary(). This says what happened
    -- and names nobody, which is the whole of what belongs in it.
    -- created_by stays null: a migration is doing this, and naming a professor
    -- would claim a decision they did not make.
    insert into public.point_ledger (player_id, delta, earning_action_id, voids_id, reason)
    values (r.player_id, -r.delta, r.earning_action_id, r.id,
            'Reversed: 8 December was entered in error and was not a league day.');

    raise notice '  reversed % point(s) for % (ledger row %)', r.delta, r.player_id, r.id;
    v_reversed := v_reversed + 1;
    v_points   := v_points + r.delta;
  end loop;

  raise notice 'Reversed % ledger row(s), % point(s) in all.', v_reversed, v_points;

  -- -------------------------------------------------------------------------
  -- 2. The attendance rows, which are what draw the line
  -- -------------------------------------------------------------------------
  -- attendance_by_day() builds its live era straight off this table, so the
  -- day leaves the history page here and not before.
  delete from public.attendance where attended_on = v_day;
  raise notice 'Deleted % attendance row(s) for %.', v_att, v_day;

  -- -------------------------------------------------------------------------
  -- 3. The headcount of everybody without a Player ID
  -- -------------------------------------------------------------------------
  -- other_attendees carries no delete grant on purpose: a count corrected to
  -- zero is a professor saying nobody else came, which is a different
  -- statement from nobody having counted, and the history shows them
  -- differently. That distinction is about a day that happened. This one did
  -- not, so the row goes with the rest of it.
  delete from public.other_attendees where attended_on = v_day;
  get diagnostics v_other = row_count;
  if v_other > 0 then
    raise notice 'Deleted the other-attendee count for %.', v_day;
  end if;

  delete from public.league_day_notes where attended_on = v_day;
  get diagnostics v_notes = row_count;
  if v_notes > 0 then
    raise notice 'Deleted the league day note for %.', v_day;
  end if;

  -- -------------------------------------------------------------------------
  -- 4. Prize packs: REPORTED, NOT DELETED
  -- -------------------------------------------------------------------------
  -- Remaining stock is received minus handed out, worked out every time it is
  -- asked for. If packs really did leave the shelf and were filed under the
  -- wrong date, deleting the row would tell whoever orders more that there are
  -- packs in the cupboard that are not there. That is a question about a
  -- physical shelf and this file cannot answer it.
  for r in
    select h.id, h.quantity, s.name
      from public.prize_pack_handouts h
      join public.prize_pack_series s on s.id = h.series_id
     where h.handed_out_on = v_day
  loop
    raise notice 'LEFT ALONE: % pack(s) of "%" recorded as handed out on %. If none went out, delete prize_pack_handouts row %.',
      r.quantity, r.name, v_day, r.id;
  end loop;

  -- -------------------------------------------------------------------------
  -- 5. The imported era, which should have nothing here
  -- -------------------------------------------------------------------------
  if exists (select 1 from public.attendance_history where attended_on = v_day) then
    raise notice 'LEFT ALONE: attendance_history also holds %. That is the spreadsheet era and was not expected here -- look at it by hand.', v_day;
  end if;

  -- -------------------------------------------------------------------------
  -- 6. The event row, if one was created
  -- -------------------------------------------------------------------------
  -- Everything pointing at an event cascades: capacities, registrations,
  -- staffing and the elsewhere note. That is exactly why an event somebody has
  -- registered for is not deleted here -- a cascade would take a real player's
  -- booking with it, and a booking is a person's plan rather than a number.
  for r in
    select e.id, e.name, e.starts_at,
           (select count(*) from public.registrations g where g.event_id = e.id) as regs
      from public.events e
     where (e.starts_at at time zone v_zone)::date = v_day
  loop
    if r.regs > 0 then
      raise notice 'LEFT ALONE: event "%" on % holds % registration(s). Look at it before removing it.',
        r.name, r.starts_at, r.regs;
    else
      delete from public.events where id = r.id;
      raise notice 'Deleted event "%" (%), which had no registrations.', r.name, r.id;
    end if;
  end loop;

  raise notice 'Done. % is gone from the attendance history.', v_day;
end
$$;
