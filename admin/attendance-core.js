// Recording attendance, shared by the tournament file upload and manual entry.
//
// Both routes grant the same things -- a loyalty week and prize points -- so the
// write lives here once. Duplicating it would let the two drift, and the one
// that drifted would be the rarely used one, discovered only when somebody's
// points were wrong.
import { supabase, el } from '../supabase-client.js';

// Expected labels in earning_actions, used only to preselect a dropdown. A
// professor can change either choice at entry, and a renamed action means
// nothing is preselected rather than a silently wrong award.
export const ATTEND_LABEL = 'Attend Sunday League';
export const CASUAL_LABEL = 'Play in casual league tournament';
export const PREMIER_LABEL = 'Play in a league Championship Event';

export async function loadActions() {
  const { data, error } = await supabase
    .from('earning_actions').select('*').eq('is_active', true).order('sort_order');
  if (error || !data) throw error || new Error('No earning actions');
  return data;
}

export function pointsFor(actions, actionId) {
  const a = actions.find((x) => x.id === actionId);
  return a ? a.default_points : 0;
}

// --- Shared form pieces ------------------------------------------------------

export function actionField(actions, id, label, preselectLabel) {
  const select = el('select', { id },
    actions.map((a) => el('option', {
      value: a.id, text: `${a.label} (${a.default_points})`
    })));
  const match = actions.find((a) => a.label === preselectLabel);
  if (match) select.value = match.id;

  return el('p', { className: 'field' }, [
    el('label', { for: id, text: label }),
    select
  ]);
}

export function status(node, message, kind) {
  node.className = 'form-status' + (kind ? ` is-${kind}` : '');
  node.textContent = message;
}

// Find a player. One box, because a professor at a desk does not know in
// advance whether they are about to be handed a Player ID or a name, and two
// fields a few centimetres apart asking almost the same question is the thing
// that makes somebody hesitate.
//
// Digits match an ID, letters match a first or last name, and one query does
// both: there is no mode to pick and no wrong box to type in.
export function playerPicker({
  onPick, allowCreate = false,
  label = 'Player ID or name'
}) {
  const fieldId = `pick-${Math.random().toString(36).slice(2, 8)}`;
  const input = el('input', {
    id: fieldId, type: 'search', autocomplete: 'off',
    placeholder: 'e.g. 1234567 or Maya'
  });
  const found = el('div', { className: 'search-results' });
  const note = el('p', { className: 'form-status', role: 'status' });

  let timer = null;
  // Answers can come back out of order when somebody types quickly. Without
  // this, a slow reply for "Ma" can land after the reply for "Maya" and put the
  // wrong list on screen.
  let latest = 0;
  let results = [];

  function render(rows) {
    results = rows;
    found.replaceChildren(...rows.map((p) => {
      const button = el('button', { type: 'button', className: 'player-button' }, [
        el('span', { className: 'player-label', text: `${p.first_name} ${p.last_name}`.trim() }),
        el('span', { className: 'player-id count', text: p.player_id })
      ]);
      button.addEventListener('click', () => {
        input.value = '';
        found.replaceChildren();
        results = [];
        onPick(p, note);
      });
      return button;
    }));
  }

  async function search(q) {
    const mine = ++latest;
    const { data, error } = await supabase.from('players')
      .select('player_id, first_name, last_name')
      .or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,player_id.ilike.%${q}%`)
      .order('first_name').limit(8);
    if (mine !== latest) return;

    if (error) {
      status(note, `That search failed: ${error.message}. Try again.`, 'error');
      return;
    }
    if (!data || !data.length) {
      found.replaceChildren();
      results = [];
      status(note, allowCreate
        ? 'Nobody matches that. Check the spelling, or add them as someone new below.'
        : 'Nobody matches that. Check the spelling, or add them on the players screen.');
      return;
    }
    status(note, '');
    render(data);
  }

  input.addEventListener('input', () => {
    const q = input.value.trim();
    clearTimeout(timer);
    if (q.length < 2) {
      found.replaceChildren();
      results = [];
      status(note, '');
      return;
    }
    // A short wait, so typing a seven digit ID is one query rather than six.
    timer = setTimeout(() => search(q), 200);
  });

  // Enter picks the only match. Typing a whole Player ID and pressing return is
  // the fastest way through, and it should not need a click at the end.
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (results.length === 1) {
      const only = results[0];
      input.value = '';
      found.replaceChildren();
      results = [];
      onPick(only, note);
    }
  });

  return el('div', { className: 'picker' }, [
    el('p', { className: 'field' }, [el('label', { for: fieldId, text: label }), input]),
    found,
    note,
    allowCreate ? newPlayerForm(onPick) : null
  ]);
}

// Someone who has turned up but never played in a tournament, and so has never
// appeared in a file. They come a few times before their first event, and those
// visits count.
//
// Nothing is written here. The new player joins the pending list and is created
// when the attendance is recorded, so a form that gets abandoned leaves no
// half-made player behind.
function newPlayerForm(onPick) {
  const suffix = Math.random().toString(36).slice(2, 8);
  const id = el('input', { id: `new-id-${suffix}`, inputmode: 'numeric', placeholder: '1234567' });
  const first = el('input', { id: `new-first-${suffix}` });
  const last = el('input', { id: `new-last-${suffix}` });
  const year = el('input', {
    id: `new-year-${suffix}`, type: 'number', min: '1900', max: '2100', placeholder: '2014'
  });
  const note = el('p', { className: 'form-status', role: 'status' });
  const go = el('button', { type: 'button', className: 'button button-quiet', text: 'Add as someone new' });

  go.addEventListener('click', async () => {
    const playerId = id.value.trim();
    if (!playerId || !first.value.trim() || !last.value.trim()) {
      status(note, 'Player ID, first name and last name are all needed.', 'error');
      return;
    }

    go.disabled = true;
    // Checked against the table rather than against the list on screen: an ID
    // that already belongs to somebody is a typo, not a new person, and adding
    // them would attach this attendance to the wrong player.
    const { data, error } = await supabase.from('players')
      .select('player_id, first_name, last_name').eq('player_id', playerId).maybeSingle();
    go.disabled = false;

    if (error) {
      status(note, `That check failed: ${error.message}. Try again.`, 'error');
      return;
    }
    if (data) {
      status(note, `${playerId} already belongs to ${data.first_name} `
        + `${data.last_name}. Add them with the search above instead.`, 'error');
      return;
    }

    onPick({
      player_id: playerId,
      first_name: first.value.trim(),
      last_name: last.value.trim(),
      birth_year: year.value ? Number(year.value) : null,
      isNew: true
    }, note);

    id.value = '';
    first.value = '';
    last.value = '';
    year.value = '';
  });

  return el('details', { className: 'disclosure' }, [
    el('summary', { text: 'Not on the list yet? Add someone new' }),
    el('div', { className: 'disclosure-body' }, [
      el('p', { className: 'field-help',
        text: 'For a player who has come along before ever entering a tournament. '
            + 'They are created when you record the attendance, not now.' }),
      el('p', { className: 'field' }, [el('label', { for: id.id, text: 'Player ID' }), id]),
      el('p', { className: 'field' }, [el('label', { for: first.id, text: 'First name' }), first]),
      el('p', { className: 'field' }, [el('label', { for: last.id, text: 'Last name' }), last]),
      el('p', { className: 'field' }, [el('label', { for: year.id, text: 'Birth year' }), year]),
      el('p', { className: 'field-help',
        text: 'Sets their division. Leave it blank if you do not know: they count '
            + 'as a minor until it is filled in, which is the safe way round.' }),
      el('p', {}, [go]),
      note
    ])
  ]);
}

// --- The write ---------------------------------------------------------------

// attendees: [{ player_id, first_name, last_name, birth_year? }]
// known:     Set of player_ids that already exist
//
// Returns what actually happened, rather than what was asked for, because the
// two differ in the ordinary case and the screen has to report the difference.
export async function recordAttendance({
  attendees, known, attendedOn, attendActionId, playActionId,
  createMissing, professor, actions, source, reason, skipPlayFor,
  otherAttendees, attendPoints, playPoints, sourceRef, prizePacks,
  judgesAsked
}) {
  // A screen may hand over the number of points itself rather than let the
  // earning action decide. Point values are defaults a professor can change at
  // entry time, and the upload screen now asks for the number directly instead
  // of making them pick a different action to change it. A screen that passes
  // nothing keeps the action's own value.
  const attendDelta = Number.isFinite(attendPoints)
    ? attendPoints : pointsFor(actions, attendActionId);
  const playDelta = Number.isFinite(playPoints)
    ? playPoints : pointsFor(actions, playActionId);
  const missing = attendees.filter((p) => !known.has(p.player_id));
  let created = [];

  if (missing.length && createMissing) {
    // DO NOTHING on conflict rather than a plain insert. Whether somebody
    // already exists was decided when the screen loaded, and it can stop being
    // true before the button is pressed: another professor adds them, or the
    // screen simply had them wrong. A player who turns out to exist is not an
    // error worth losing the whole upload over -- they are already a player,
    // which is all this step wanted.
    //
    // It also refuses to overwrite. An existing name and birth year stay as they
    // are: a professor who corrected one by hand outranks a file.
    const { data: inserted, error } = await supabase.from('players')
      .upsert(missing.map((p) => ({
        player_id: p.player_id,
        first_name: p.first_name || 'Unknown',
        last_name: p.last_name || 'Unknown',
        birth_year: p.birth_year ?? null
        // Every consent column is deliberately omitted, and the grant would
        // refuse them anyway.
      })), { onConflict: 'player_id', ignoreDuplicates: true })
      .select('player_id');
    if (error) { error.stage = 'players'; throw error; }

    // Only the rows actually created, so the "ask them for consent" list does
    // not name players who were already on the books.
    const newIds = new Set((inserted || []).map((r) => r.player_id));
    created = missing.filter((p) => newIds.has(p.player_id));
    missing.forEach((p) => known.add(p.player_id));
  }

  const eligible = attendees.filter((p) => known.has(p.player_id));
  if (!eligible.length) {
    throw new Error('Nobody on this list is a player yet, so there is nothing to record.');
  }

  // One loyalty week per calendar day. A second event on the same Sunday adds no
  // attendance row, and the unique constraint saying so is the rule working
  // rather than an error to report.
  const { data: inserted, error: attErr } = await supabase
    .from('attendance')
    .upsert(eligible.map((p) => ({
      player_id: p.player_id,
      attended_on: attendedOn,
      source,
      // Recorded here rather than worked out later. The play award is a ledger
      // row, and the ledger carries no attendance date, so this is the only
      // place the day and the fact meet.
      played: !!p.played,
      // NULL UNLESS THE SCREEN PUT THE QUESTION. A screen with no judges list
      // has not learned that nobody judged; it has not asked, and writing
      // false would have the history report a Sunday with a judge on it as a
      // Sunday with none. judgesAsked is how a screen says the answer in front
      // of it is a real one -- the upload screen passes false when the roster
      // would not load, for the same reason.
      judged: judgesAsked ? !!p.judged : null,
      created_by: professor.userId
    })), { onConflict: 'player_id,attended_on', ignoreDuplicates: true })
    .select('player_id');
  if (attErr) { attErr.stage = 'attendance'; throw attErr; }

  // Attendance points go only to those whose attendance row is new. Play points
  // go to everyone who played, because two events in a day are two things played
  // even though they are one loyalty week.
  const newlyPresent = new Set((inserted || []).map((r) => r.player_id));

  // Somebody who turned up in the morning and played in the afternoon already
  // has a row, and ignoreDuplicates left it saying they did not play. One row a
  // day means that row has to carry the truth for the whole day.
  //
  // Only ever false or null to true. A day's play is not undone by a later
  // upload that happens not to list them.
  const playedAgain = eligible
    .filter((p) => p.played && !newlyPresent.has(p.player_id))
    .map((p) => p.player_id);

  if (playedAgain.length) {
    const { error: promoteErr } = await supabase.from('attendance')
      .update({ played: true })
      .eq('attended_on', attendedOn)
      .in('player_id', playedAgain)
      .not('played', 'is', true);
    if (promoteErr) { promoteErr.stage = 'attendance'; throw promoteErr; }
  }

  // Judging is promoted the same way and for the same reason: somebody already
  // recorded for the day has a row, ignoreDuplicates left it alone, and that
  // row says nothing about judging. A morning file and an afternoon one are one
  // Sunday, and whoever judged it judged it.
  //
  // Only ever null or false to true, never back. A second upload that does not
  // happen to tick somebody is not a statement that they did not judge.
  const judgedAgain = judgesAsked
    ? eligible.filter((p) => p.judged && !newlyPresent.has(p.player_id))
        .map((p) => p.player_id)
    : [];

  if (judgedAgain.length) {
    const { error: judgeErr } = await supabase.from('attendance')
      .update({ judged: true })
      .eq('attended_on', attendedOn)
      .in('player_id', judgedAgain)
      .not('judged', 'is', true);
    if (judgeErr) { judgeErr.stage = 'attendance'; throw judgeErr; }
  }

  const ledger = [];
  for (const p of eligible) {
    if (newlyPresent.has(p.player_id)) {
      ledger.push({
        player_id: p.player_id, delta: attendDelta,
        earning_action_id: attendActionId, created_by: professor.userId
      });
    }

    // The play award goes only to players the file lists. A tournament file is
    // the claim that somebody played; being remembered at the desk is not, and
    // the "was anyone else here?" step exists for people who turned up without
    // entering. They earn the day -- a loyalty week and the attendance point --
    // and nothing for a tournament they were not in.
    //
    // Manual entry passes no play award at all, so this is also what keeps the
    // two routes agreeing.
    if (playActionId && p.played && !(skipPlayFor && skipPlayFor.has(p.player_id))) {
      ledger.push({
        player_id: p.player_id, delta: playDelta,
        earning_action_id: playActionId, created_by: professor.userId,
        // Public through get_player_summary(). Never write anything private here.
        reason: reason || null,
        // Not public, and the only thing the repeat-upload check reads.
        source_ref: sourceRef || null
      });
    }
  }

  // Every attendee already had the day recorded, and there is no play award to
  // pay twice. Nothing to write, and saying so beats an empty insert.
  if (!ledger.length) {
    await writeOtherAttendees(attendedOn, otherAttendees, professor);
    return {
      created, eligibleCount: eligible.length, newCount: newlyPresent.size,
      repeatCount: eligible.length - newlyPresent.size, ledgerCount: 0,
      playAwarded: false,
      packsProblem: await writePrizePacks(attendedOn, prizePacks),
      packCount: (prizePacks || []).reduce((sum, row) => sum + row.quantity, 0)
    };
  }

  const { error: ledErr } = await supabase.from('point_ledger').insert(ledger);
  if (ledErr) { ledErr.stage = 'points'; throw ledErr; }

  await writeOtherAttendees(attendedOn, otherAttendees, professor);
  const packsProblem = await writePrizePacks(attendedOn, prizePacks);

  return {
    created,
    packsProblem,
    packCount: (prizePacks || []).reduce((sum, row) => sum + row.quantity, 0),
    eligibleCount: eligible.length,
    newCount: newlyPresent.size,
    repeatCount: eligible.length - newlyPresent.size,
    ledgerCount: ledger.length,
    playAwarded: !!playActionId,
    playedCount: playActionId
      ? eligible.filter((p) => p.played && !(skipPlayFor && skipPlayFor.has(p.player_id))).length
      : 0,
    attendOnlyCount: playActionId ? eligible.filter((p) => !p.played).length : eligible.length,
    skippedPlayCount: playActionId && skipPlayFor
      ? eligible.filter((p) => p.played && skipPlayFor.has(p.player_id)).length
      : 0
  };
}

// Who has already been paid for this tournament.
//
// The attendance row and the attendance point are both protected by the unique
// constraint on (player, day). The play point is not, and must not be: two
// tournaments on one Sunday are two things played, so a second award on the same
// day is usually correct. What is never correct is being paid twice for the same
// tournament, which is exactly what uploading a file again would do.
//
// Matched on the reason already written, which names the tournament. It is the
// only record of which tournament a point came from, since nothing links a
// ledger row to a TDF.
// The headcount of everybody without a player record: parents, siblings, anyone
// watching. One row per day, replaced rather than added to, because it counts a
// room rather than an event -- two files from one Sunday are one roomful.
//
// A failure here does not fail the recording. The attendance and the points are
// the part that matters, and a missing headcount is a number somebody can type
// again, not a player left unpaid.
async function writeOtherAttendees(attendedOn, headcount, professor) {
  if (headcount === null || headcount === undefined) return;

  const { error } = await supabase.from('other_attendees')
    .upsert({
      attended_on: attendedOn,
      headcount,
      recorded_by: professor.userId,
      recorded_at: new Date().toISOString()
    }, { onConflict: 'attended_on' });

  if (error) console.warn('The other-attendee count did not save:', error.message);
}

// What is already recorded for a day, so the box can show it rather than invite
// a professor to overwrite a number they cannot see.
export async function otherAttendeesOn(attendedOn) {
  const { data, error } = await supabase.from('other_attendees')
    .select('headcount').eq('attended_on', attendedOn).maybeSingle();
  if (error) return null;
  return data ? data.headcount : null;
}

// The box both recording screens carry, so the wording and the behaviour cannot
// drift apart. It looks up what is already recorded for the day on screen, so a
// professor is correcting a number they can see rather than overwriting one they
// cannot.
export function otherAttendeesField(initialDate) {
  const input = el('input', {
    type: 'number', id: 'other-attendees', min: '0', step: '1',
    inputmode: 'numeric', placeholder: '0'
  });
  const note = el('p', { className: 'form-status', role: 'status' });

  let existing = null;

  async function look(day) {
    if (!day) { status(note, ''); return; }
    existing = await otherAttendeesOn(day);
    if (existing === null) {
      status(note, '');
      return;
    }
    status(note, `${existing} already recorded for this day. Leave the box empty `
      + 'to keep that number, or type a new one to replace it.');
  }

  look(initialDate);

  return {
    nodes: [
      el('p', { className: 'field' }, [
        el('label', { for: input.id, text: 'Other attendees' }), input
      ]),
      el('p', { className: 'field-help',
        text: 'How many people were here without a Player ID: parents, siblings, '
            + 'anyone watching. They earn nothing, and this is only so the '
            + 'history knows how full the room was.' }),
      el('p', { className: 'field-help',
        text: 'Once per day, not once per file. If a number is already recorded '
            + 'for this day, anything you type here replaces it rather than '
            + 'adding to it.' }),
      note
    ],
    // Re-read when the date field changes, or the note would describe a
    // different day from the one about to be written.
    setDate: look,
    // Empty means "leave whatever is there", which is not the same as zero.
    // Zero is a professor saying nobody else came.
    value: () => (input.value.trim() === '' ? null : Math.max(0, Number(input.value) || 0))
  };
}

// --- Prize packs --------------------------------------------------------------
//
// Packs come from Pokémon a few hundred at a time and go out at the desk, and
// how many are left decides when the next lot is ordered. The count was being
// kept on a spreadsheet somewhere else, which is why it stopped being kept: the
// moment the number is known is the moment the day is being recorded, so this
// is where it is asked for.
//
// On both recording screens, for the reason the other-attendee box is on both.
// A Sunday with no tournament file still hands out packs, and leaving this off
// manual entry would show those weeks as nothing going out while the shelf
// really emptied.
//
// One box per series still in play, because several series are live at once --
// a new one arrives before the old one runs out, and both go out on the same
// afternoon. The day's headcount is printed above them as the usual figure
// rather than filled into any of them: with two series live there is no way to
// split one number between them that is not a guess.

export async function activePackSeries() {
  const { data, error } = await supabase.rpc('prize_pack_stock');
  if (error) throw error;
  return (data || []).filter((s) => s.is_active);
}

export async function packsHandedOutOn(day) {
  if (!day) return new Map();
  const { data, error } = await supabase.from('prize_pack_handouts')
    .select('series_id, quantity').eq('handed_out_on', day);
  if (error) throw error;
  return new Map((data || []).map((r) => [r.series_id, r.quantity]));
}

export function prizePackField(initialDate, initialCount) {
  const list = el('div', { className: 'pack-rows' });
  const tally = el('p', { className: 'field-help pack-tally' });
  const note = el('p', { className: 'form-status', role: 'status' });

  let boxes = [];
  let day = initialDate;
  let count = Number.isFinite(initialCount) ? initialCount : null;
  // A failed load must not look like a shelf with nothing on it. Nothing is
  // written in that state, and the recording carries on regardless: a missing
  // pack count is a number somebody can type again, and refusing the whole
  // upload over it would be the wrong trade.
  let broken = false;

  const typed = (box) => {
    const raw = box.input.value.trim();
    if (raw === '') return null;
    const n = Math.trunc(Number(raw));
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  // The headcount follows the boxes only while nobody has taken them over. A
  // professor who typed a number keeps it, however many judges are ticked
  // afterwards -- the same rule the point boxes on the upload screen follow.
  function prefill() {
    // Nobody on the list yet is not a figure worth offering: the manual screen
    // opens with an empty list, and a prefilled 0 there is a number somebody
    // has to clear rather than one that helps.
    if (boxes.length !== 1 || !count) return;
    const only = boxes[0];
    if (only.dirty || only.recorded !== null) return;
    only.input.value = String(count);
  }

  function retally() {
    if (broken || !boxes.length) { tally.textContent = ''; return; }

    const given = boxes.map(typed).filter((n) => n !== null);
    if (!given.length) { tally.textContent = ''; return; }

    const total = given.reduce((a, b) => a + b, 0);
    const word = `${total} pack${total === 1 ? '' : 's'} going out`;

    // Nobody on the list to read it against: the total alone, rather than
    // "26 more than the 0 here today", which is arithmetic rather than help.
    if (!count) { tally.textContent = `${word}.`; return; }

    const gap = total - count;
    tally.textContent = gap === 0
      ? `${word}, one for everybody here today.`
      : gap > 0
        ? `${word}, ${gap} more than the ${count} here today.`
        : `${word}, ${-gap} fewer than the ${count} here today.`;
  }

  function drawRows() {
    list.replaceChildren(...boxes.map((box) => el('div', { className: 'pack-row' }, [
      el('p', { className: 'field' }, [
        el('label', { for: box.input.id, text: `Series ${box.series.series_number}` }),
        box.input
      ]),
      el('p', { className: 'field-help pack-left' }, [
        el('span', { className: 'count', text: box.series.remaining }),
        el('span', { text: ' left on the shelf before today.' })
      ]),
      box.recorded === null ? null : el('p', { className: 'field-help',
        text: `${box.recorded} already recorded for this day. Leave the box empty `
            + 'to keep that number, or type a new one to replace it.' })
    ])));
  }

  async function look(nextDay) {
    day = nextDay;
    if (broken || !boxes.length) return;
    try {
      const recorded = await packsHandedOutOn(day);
      for (const box of boxes) {
        box.recorded = recorded.has(box.series.series_id)
          ? recorded.get(box.series.series_id) : null;
        // A day that already has a number is a correction, not a fresh entry,
        // so the headcount stops being offered for it.
        if (!box.dirty && box.recorded !== null) box.input.value = '';
      }
      drawRows();
      prefill();
      retally();
    } catch (err) {
      console.error(err);
      status(note, 'What is already recorded for this day could not be checked. '
        + 'Anything you type here will replace it.', 'error');
    }
  }

  (async () => {
    try {
      const series = await activePackSeries();
      if (!series.length) {
        list.replaceChildren(el('p', { className: 'muted-note' }, [
          el('span', { text: 'No pack series is in play. Add one on ' }),
          el('a', { href: 'prize-packs.html', text: 'prize packs' }),
          el('span', { text: ' and it will appear here.' })
        ]));
        return;
      }

      boxes = series.map((s) => {
        const input = el('input', {
          type: 'number', id: `packs-${s.series_number}`, min: '0', step: '1',
          inputmode: 'numeric', placeholder: '0'
        });
        const box = { series: s, input, recorded: null, dirty: false };
        input.addEventListener('input', () => { box.dirty = true; retally(); });
        return box;
      });

      drawRows();
      await look(day);
    } catch (err) {
      console.error(err);
      broken = true;
      boxes = [];
      list.replaceChildren();
      status(note, 'The prize pack series could not be loaded, so packs cannot be '
        + 'recorded with this. Everything else still records; add the packs on '
        + 'the prize packs screen afterwards.', 'error');
    }
  })();

  return {
    nodes: [
      el('p', { className: 'field-help',
        text: 'How many packs went out today, per series. Usually one each, so '
            + 'the number tends to match how many were here — but it is the '
            + 'count at the desk that is right, not the headcount.' }),
      list,
      tally,
      note
    ],
    setDate: look,
    // The headcount changes as judges are ticked and people are added by hand,
    // so the line underneath follows rather than being written once.
    setCount: (n) => {
      count = Number.isFinite(n) ? n : null;
      prefill();
      retally();
    },
    // An empty box means "leave whatever is recorded", which is not zero. Zero
    // is a professor saying none of that series went out.
    value: () => {
      if (broken || !boxes.length) return null;
      const out = boxes
        .map((box) => ({ series_id: box.series.series_id, quantity: typed(box) }))
        .filter((row) => row.quantity !== null);
      return out.length ? out : null;
    }
  };
}

// One row per series per day, replaced rather than added to. Two tournament
// files from one Sunday are one afternoon of packs going out, and a professor
// re-uploading a file to fix something must not double the count.
//
// Like the other-attendee count, this does not fail the recording: the
// attendance and the points are the part that matters. Unlike it, the failure
// is reported, because a pack count nobody notices is missing is a stock figure
// quietly drifting away from the shelf.
async function writePrizePacks(day, packs) {
  if (!packs || !packs.length) return null;

  const { error } = await supabase.from('prize_pack_handouts')
    .upsert(packs.map((row) => ({
      series_id: row.series_id,
      handed_out_on: day,
      quantity: row.quantity
      // recorded_by and recorded_at are stamped by a trigger, and the grants
      // leave them out, so a browser cannot name somebody else.
    })), { onConflict: 'series_id,handed_out_on' });

  if (error) {
    console.warn('The prize pack counts did not save:', error.message);
    return error.message || 'unknown error';
  }
  return null;
}

// Which of these players already hold a play award for this exact tournament.
//
// Keyed on the tournament's own id, not on its name. A league that exports the
// same event name every week would otherwise flag every returning player from
// the second week onward, and the default is to skip paying them -- so regulars
// would quietly stop earning the play point.
//
// No id, no check. A file that does not carry one cannot be told apart from
// another file, and guessing from the name is what this replaced.
export async function alreadyPaidFor(sourceRef, playerIds) {
  if (!sourceRef || !playerIds.length) return new Set();

  const { data, error } = await supabase
    .from('point_ledger').select('player_id')
    .eq('source_ref', sourceRef).in('player_id', playerIds);

  // A failed check must not silently become "nobody has been paid". Better to
  // let the caller decide than to quietly pay everyone twice.
  if (error) throw Object.assign(error, { stage: 'duplicate-check' });

  return new Set((data || []).map((r) => r.player_id));
}

// What a failure actually left behind.
//
// The three writes happen in order, so where it stopped decides what exists. The
// old message sent a professor to check the ledger whatever went wrong, which
// was wrong advice in every case but the last one and alarming in all of them.
export function describeFailure(err) {
  const why = err && err.message ? err.message : 'unknown error';

  switch (err && err.stage) {
    case 'players':
      return `That did not go through: ${why}. This failed while adding players, `
           + 'before anything else ran, so no attendance and no points were '
           + 'recorded. Nothing needs undoing.';
    case 'attendance':
      return `That did not go through: ${why}. No attendance and no points were `
           + 'recorded. Any player who was new has been created, which is '
           + 'harmless and will be reused when you try again.';
    case 'duplicate-check':
      return `That did not go through: ${why}. Nothing was recorded. This failed `
           + 'while checking whether anyone had already been paid for this '
           + 'tournament, and recording without that check could pay somebody '
           + 'twice.';
    case 'points':
      return `Attendance was recorded, but the points were not: ${why}. Do not `
           + 'run the whole thing again, or the day will be counted twice. Award '
           + 'the missing points on the points screen, or reverse the attendance '
           + 'and start over.';
    default:
      return `That did not go through: ${why}. Nothing is certain to have been `
           + 'recorded, so check the player before trying again.';
  }
}

// The same summary wording for both routes, so a professor reads one thing
// whichever way the attendance was entered.
//
// FILTERED BEFORE IT IS RETURNED. Most of these lines withhold themselves --
// nobody was skipped, nothing was repeated -- and both callers spread this
// straight into replaceChildren, which stringifies a null into the literal
// word "null" on the page. An ordinary upload with nobody skipped and nobody
// repeated was printing "nullnull" into the receipt. el() drops a falsy child
// for exactly this reason; replaceChildren is not el().
export function outcomeNodes(outcome, attendedOn, { fileNote = false } = {}) {
  return [
    el('p', { text: `Recorded. ${outcome.newCount} attendance row`
      + `${outcome.newCount === 1 ? '' : 's'} for ${attendedOn}, and `
      + `${outcome.ledgerCount} point entries across ${outcome.eligibleCount} players.` }),

    (outcome.playAwarded && outcome.attendOnlyCount) ? el('p', { className: 'muted-note',
      text: `${outcome.playedCount} were in the file and earned the day plus the `
          + `point for playing. ${outcome.attendOnlyCount} added by hand earned `
          + 'the day only: the file is what says somebody played.' }) : null,

    outcome.skippedPlayCount ? el('p', { className: 'muted-note',
      text: `${outcome.skippedPlayCount} had already been paid for this tournament `
          + 'and were not paid again. Their attendance still stands.' }) : null,

    outcome.repeatCount ? el('p', { className: 'muted-note',
      text: `${outcome.repeatCount} already had attendance for that day, so that `
          + 'day was not counted twice'
          + (outcome.playAwarded
              ? '. They still received points for playing.'
              : ' and they earned nothing further.') }) : null,

    outcome.packCount ? el('p', { className: 'muted-note' }, [
      el('span', { text: `${outcome.packCount} prize pack`
        + `${outcome.packCount === 1 ? '' : 's'} recorded as handed out. ` }),
      el('a', { href: 'prize-packs.html', text: 'Prize packs' })
    ]) : null,

    // Said out loud rather than logged, because a pack count that quietly fails
    // to save is a stock figure drifting away from the shelf with nothing on
    // screen to say so. The attendance and the points went in regardless.
    outcome.packsProblem ? el('div', { className: 'warn-block' }, [
      el('p', { text: `The prize pack counts did not save: ${outcome.packsProblem}. `
        + 'The attendance and the points did. Record the packs on the prize '
        + 'packs screen, which takes a date.' }),
      el('p', { className: 'field-help' }, [
        el('a', { href: 'prize-packs.html', text: 'Prize packs' })
      ])
    ]) : null,

    fileNote ? el('p', { className: 'muted-note',
      text: 'The file itself was read in your browser and has not been stored anywhere.' }) : null,

    // New players are hidden until someone asks them, and the moment to ask is
    // while they are still standing at the desk.
    outcome.created.length ? el('div', { className: 'warn-block' }, [
      el('p', { text: `${outcome.created.length} new player`
        + `${outcome.created.length === 1 ? ' is' : 's are'} not listed publicly and `
        + 'will stay that way until consent is recorded. Ask them before they leave:' }),
      el('ul', { className: 'player-list' }, outcome.created.map((p) =>
        el('li', {}, [
          el('a', {
            className: 'player-button',
            href: `consent.html?id=${encodeURIComponent(p.player_id)}`
          }, [
            el('span', { className: 'player-label', text: `${p.first_name} ${p.last_name}`.trim() }),
            el('span', { className: 'player-id count', text: p.player_id })
          ])
        ])))
    ]) : null
  ].filter(Boolean);
}
