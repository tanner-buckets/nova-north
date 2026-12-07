// The Trainer Card: badges, Elite 4 battles and Champion.
//
// Everything here is seasonal. Badges belong to a season, and Elite 4 and
// Champion reset with it -- which is why nothing is edited in place. Each of
// these tables grants INSERT and DELETE and no UPDATE, so an award is either
// recorded or removed, never amended. A badge awarded to the wrong player is
// taken off them and given to the right one.
//
// More than one season can be running at once, because a season ends when a
// professor retires it rather than when a later one appears. Every badge in
// every running season is awardable here.
//
// Elite 4 and Champion belong to one season each, so during an overlap the
// screen has to ask which. It defaults to the newest running season, which is
// right nearly always, and offers the others: a player finishing last season's
// ladder during the changeover is a real thing, and without the choice the
// award silently lands on the wrong year.
//
// Rank is not stored and not computed here. best_player_rank() decides it from
// the badges, the ranks table and any Champion award, taking the best any
// running season gives, and this screen asks it rather than keeping a second
// opinion that could disagree.
import { supabase, el, problem, playerLinks, badgeTile } from '../supabase-client.js';
import { currentProfessor } from '../auth.js';
import { status, playerPicker } from './attendance-core.js';

const gate = document.querySelector('#gate');
const app = document.querySelector('#app');

let professor = null;
let season = null;         // newest running season, the default
let workingSeason = null;  // the season Elite 4 and Champion are being recorded against
let badges = [];        // every active season's badges, newest first
let activeSeasons = [];
let ranks = [];
// Everybody who may be named as an Elite 4 member: every past Champion and
// every judge on the roster. Loaded once with the badges and the ranks, because
// it changes when somebody becomes Champion or joins the roster and not while
// one player's card is open.
let opponents = [];
let player = null;

// Set by the local demo so the panels can render without a session.
export function _setCard(s, b, r, p, o) {
  season = s; workingSeason = s; badges = b; ranks = r; player = p;
  opponents = o || [];
}

const BATTLES = [1, 2, 3, 4];

const DAY = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York'
});

function day(value) {
  return value ? DAY.format(new Date(`${String(value).slice(0, 10)}T12:00:00Z`)) : '';
}

// --- Loading -----------------------------------------------------------------

async function loadState(playerId) {
  const [held, steps, elite, champion, rank, rankSeason] = await Promise.all([
    supabase.from('player_badges')
      .select('id, badge_id, awarded_on').eq('player_id', playerId),
    supabase.from('badge_progress')
      .select('id, badge_id, step_number, marked_on').eq('player_id', playerId),
    supabase.from('elite_four_wins')
      .select('id, battle_number, won_on, defeated_player_id')
      .eq('player_id', playerId).eq('season_year', workingSeason),
    supabase.from('champion_awards')
      .select('id, season_year, awarded_on').eq('player_id', playerId),
    supabase.rpc('best_player_rank', { p_player_id: playerId }),
    supabase.rpc('best_rank_season', { p_player_id: playerId })
  ]);

  const byBadge = new Map((held.data || []).map((r) => [r.badge_id, r]));

  // Badge id -> step number -> the row. Read for every badge rather than only
  // the ones that currently have steps, so a count lowered and raised again
  // finds its ticks where it left them.
  const progress = new Map();
  for (const row of steps.data || []) {
    if (!progress.has(row.badge_id)) progress.set(row.badge_id, new Map());
    progress.get(row.badge_id).set(row.step_number, row);
  }

  return {
    // Every badge in a running season is a toggle. Retired seasons are history
    // and are listed separately.
    held: byBadge,
    progress,
    elite: new Map((elite.data || []).map((r) => [r.battle_number, r])),
    champion: (champion.data || []).find((r) => r.season_year === workingSeason) || null,
    championSeasons: (champion.data || []).map((r) => r.season_year).sort((a, b) => b - a),
    rank: rank.data || null,
    rankSeason: rankSeason.data || null
  };
}

// --- Which season -------------------------------------------------------------

// Only when there is a choice. A picker with one option is furniture.
//
// It governs Elite 4 and Champion, not badges: a badge carries its own season on
// its row, so the badge panel shows every running season at once and needs no
// telling.
function seasonCard() {
  if (activeSeasons.length < 2) return null;

  const select = el('select', { id: 'working-season' },
    activeSeasons.map((y) => el('option', { value: y, text: `Season ${y}` })));
  select.value = String(workingSeason);

  select.addEventListener('change', async () => {
    workingSeason = Number(select.value);
    await show(player.player_id);
  });

  return el('section', { className: 'card' }, [
    el('h3', { text: 'Which season' }),
    el('p', { className: 'field' }, [
      el('label', { for: select.id, text: 'Recording against' }), select
    ]),
    el('p', { className: 'field-help',
      text: 'Elite 4 and Champion below are read from and written to this '
          + 'season. Badges are not affected: a badge carries its own season, so '
          + 'every running season is shown together above.' }),
    workingSeason !== season
      ? el('p', { className: 'field-help is-warning',
          text: `This is not the newest running season. Anything recorded below `
              + `lands on ${workingSeason}, not ${season}.` })
      : null
  ]);
}

// --- Badges ------------------------------------------------------------------

// Some badges are a short list of things rather than one moment: Raid is a
// Level 1, a Level 2 and a Level 3 raid, and Expert is two judge questions a
// week apart, so it cannot be finished in an afternoon. These are the boxes
// that remember where a player got to between Sundays.
//
// THEY DECIDE NOTHING. Awarding the badge is the tile above them and is not
// gated on any of this: a professor who watched all three raids taps the badge
// whether or not the boxes were ever ticked. Making it a precondition would
// mean filling in history before the site would record what somebody saw.
//
// It writes in place rather than calling show(). A tick is a one-row change
// that nothing else on the screen reads -- not the rank, not the count, not
// Champion -- and redrawing the page around a checkbox would throw away the
// focus of the professor who is part way along a row of them.
function stepRow(badge, state, note) {
  const total = badge.step_count;
  let done = state.progress.get(badge.id);
  if (!done) { done = new Map(); state.progress.set(badge.id, done); }

  const group = el('span', {
    className: 'badge-steps',
    role: 'group',
    'aria-label': `${badge.name} progress`
  });

  const boxes = [];
  const sync = () => {
    group.setAttribute('aria-label',
      `${badge.name} progress, ${done.size} of ${total} steps`);
    boxes.forEach((box, i) => {
      const row = done.get(i + 1);
      box.title = row
        ? `Step ${i + 1} of ${total}, marked ${day(row.marked_on)}`
        : `Step ${i + 1} of ${total}, not yet`;
    });
  };

  for (let n = 1; n <= total; n++) {
    const box = el('input', {
      type: 'checkbox',
      className: 'badge-step',
      'aria-label': `Step ${n} of ${total}`
    });
    box.checked = done.has(n);

    box.addEventListener('change', async () => {
      const wanted = box.checked;
      box.disabled = true;
      try {
        if (wanted) {
          const { data, error } = await supabase.from('badge_progress')
            .insert({
              player_id: player.player_id,
              badge_id: badge.id,
              step_number: n,
              marked_by: professor.userId
            })
            .select('id, badge_id, step_number, marked_on')
            .single();
          if (error) throw error;
          done.set(n, data);
        } else {
          const row = done.get(n);
          if (row) {
            const { error } = await supabase.from('badge_progress')
              .delete().eq('id', row.id);
            if (error) throw error;
          }
          done.delete(n);
        }
        box.disabled = false;
        sync();
        status(note, '');
      } catch (err) {
        console.error(err);
        // Put the box back where the database still says it is. A checkbox
        // that stays ticked after a failed write is a professor believing
        // something was recorded that was not.
        box.checked = !wanted;
        box.disabled = false;
        status(note, `${badge.name} step ${n} did not save: `
          + `${err.message || 'unknown error'}.`, 'error');
      }
    });

    boxes.push(box);
    group.append(box);
  }

  sync();
  return group;
}

// Steps recorded against a badge that now asks for fewer of them. Lowering a
// count hides those rather than deleting them -- a check constraint cannot read
// another table and a trigger would refuse the row outright, so the database
// keeps them and the screen has to be the thing that says so. Silence here
// would be a professor's work disappearing with nothing on screen about it.
function dormant(state) {
  return badges.flatMap((badge) => {
    const done = state.progress.get(badge.id);
    if (!done) return [];
    const over = [...done.keys()].filter((n) => n > (badge.step_count || 0)).sort((a, b) => a - b);
    return over.length ? [`${badge.name} (step ${over.join(', ')})`] : [];
  });
}

export function badgePanel(state) {
  // This is exported, and the local demo builds its own state rather than
  // calling loadState(), so it can arrive without one. An empty map reads as
  // "nothing ticked", which is the right answer for a demo and for a player
  // whose steps failed to load.
  if (!state.progress) state.progress = new Map();

  const note = el('p', { className: 'form-status', role: 'status' });
  const earned = badges.filter((b) => state.held.has(b.id)).length;
  const hidden = dormant(state);

  const chips = badges.map((badge) => {
    const row = state.held.get(badge.id);

    // The same tile the player card shows, so a professor awarding a badge is
    // looking at what the player will see. Being a button is the only
    // difference.
    const button = el('button', {
      type: 'button',
      className: 'badge-button',
      'aria-pressed': row ? 'true' : 'false',
      title: badge.task
    }, [
      badgeTile(badge, { earned: !!row, prefix: '../' }),
      badge.is_secret ? el('span', { className: 'tag tag-secret', text: 'secret' }) : null,
      row ? el('span', { className: 'badge-toggle-date', text: day(row.awarded_on) }) : null
    ]);

    button.addEventListener('click', async () => {
      button.disabled = true;
      status(note, row ? `Taking ${badge.name} back.` : `Awarding ${badge.name}.`);
      try {
        const { error } = row
          ? await supabase.from('player_badges').delete().eq('id', row.id)
          : await supabase.from('player_badges').insert({
              player_id: player.player_id,
              badge_id: badge.id,
              awarded_by: professor.userId
            });
        if (error) throw error;
        await show(player.player_id);
      } catch (err) {
        console.error(err);
        button.disabled = false;
        status(note, `That did not go through: ${err.message || 'unknown error'}.`, 'error');
      }
    });

    // A badge with steps gets the boxes under its tile. They are siblings of
    // the button and not inside it: a checkbox inside a button is invalid, and
    // the browser would hand every tick to the button's own click handler --
    // ticking a step would award the badge.
    return badge.step_count
      ? el('div', { className: 'badge-track' }, [button, stepRow(badge, state, note)])
      : button;
  });

  // Grouped by season while more than one is being awarded, so a professor can
  // see which list they are giving a badge from.
  const years = [...new Set(badges.map((b) => b.season_year))].sort((a, b) => b - a);
  const byYear = new Map(badges.map((b, i) => [b, chips[i]]));

  const groups = years.length > 1
    ? years.flatMap((year) => {
        const mine = badges.filter((b) => b.season_year === year);
        const got = mine.filter((b) => state.held.has(b.id)).length;
        return [
          el('h4', { className: 'season-heading' }, [
            el('span', { text: `Season ${year}` }),
            el('span', { className: 'count', text: `${got} of ${mine.length}` })
          ]),
          el('div', { className: 'badge-grid badge-grid-toggle' },
            mine.map((b) => byYear.get(b)))
        ];
      })
    : [el('div', { className: 'badge-grid badge-grid-toggle' }, chips)];

  return el('section', { className: 'card' }, [
    el('h3', { text: `Badges (${earned} of ${badges.length})` }),
    el('p', { className: 'field-help',
      text: (years.length > 1
        ? `Seasons ${years.join(' and ')} are both being awarded. `
        : `Season ${season}. `)
          + 'Tap a badge to award it, tap it again to take it back. A badge is '
          + 'earned once, so there is nothing to edit.' }),
    badges.some((b) => b.is_secret) ? el('p', { className: 'field-help',
      text: 'A badge marked secret is not listed for players and is not counted '
          + 'on their card until they earn it. You award it like any other.' }) : null,
    badges.some((b) => b.step_count) ? el('p', { className: 'field-help',
      text: 'The boxes under a badge are the steps it takes — a raid at each '
          + 'level, a judge question each week. Tick them as they happen so the '
          + 'next professor can see where this player got to. They are a note '
          + 'and nothing more: the badge is still awarded by tapping it, with '
          + 'or without them, and a full set of boxes does not award it.' }) : null,
    hidden.length ? el('p', { className: 'field-help is-warning',
      text: 'Steps are recorded above what the badge now asks for: '
          + `${hidden.join('; ')}. They are not shown and not lost. Raise the `
          + 'step count on the reference screen to see them again.' }) : null,
    badges.length
      ? el('div', {}, groups)
      : el('p', { className: 'muted-note',
          text: 'No badges have been set for this season yet.' }),
    note
  ]);
}

// --- Elite 4 -----------------------------------------------------------------

// Who an Elite 4 member is, in one line, so a professor picking from a list of
// names knows which hat each one is wearing. Somebody can be both -- a past
// Champion who now judges -- and the list says so rather than picking a side.
function opponentLabel(person) {
  const name = `${person.first_name} ${person.last_name}`.trim() || person.player_id;
  const hats = [
    person.is_champion ? 'Champion' : null,
    person.is_judge ? 'judge' : null
  ].filter(Boolean);
  return hats.length ? `${name} (${hats.join(' and ')})` : name;
}

// A win recorded against somebody who has since stopped being offered -- a
// judge moved to volunteer, say -- still has to read as something. The Player
// ID is the thing that does not change spelling, so it is what is left when
// the name cannot be looked up.
function opponentName(id) {
  if (!id) return null;
  const found = opponents.find((o) => o.player_id === id);
  return found ? `${found.first_name} ${found.last_name}`.trim() || id : id;
}

export function elitePanel(state) {
  const note = el('p', { className: 'form-status', role: 'status' });
  const won = state.elite.size;

  // Four battles against four people is how an Elite 4 works, so the same name
  // twice is almost always a mistake. A WARNING AND NOT A REFUSAL, the rule
  // event_staffing already follows for somebody down for two jobs at one
  // event: it is usually an error and occasionally a small league.
  const named = [...state.elite.values()]
    .map((r) => r.defeated_player_id).filter(Boolean);
  const twice = [...new Set(named.filter((id, i) => named.indexOf(id) !== i))];

  const rows = BATTLES.map((n) => {
    const row = state.elite.get(n);
    const label = el('span', { className: 'battle-number', text: n });

    if (row) {
      const beat = opponentName(row.defeated_player_id);
      const clear = el('button', {
        type: 'button', className: 'link-button', text: 'Clear this battle'
      });

      clear.addEventListener('click', async () => {
        clear.disabled = true;
        status(note, `Clearing battle ${n}.`);
        try {
          const { error } = await supabase.from('elite_four_wins')
            .delete().eq('id', row.id);
          if (error) throw error;
          await show(player.player_id);
        } catch (err) {
          console.error(err);
          clear.disabled = false;
          status(note, `That did not go through: ${err.message || 'unknown error'}.`, 'error');
        }
      });

      return el('div', { className: 'battle-row is-won' }, [
        label,
        el('span', { className: 'battle-line' }, [
          beat
            ? el('span', { className: 'battle-opponent', text: `Beat ${beat}` })
            : el('span', { className: 'battle-opponent is-unsaid',
                text: 'Nobody recorded' }),
          el('span', { className: 'battle-state', text: day(row.won_on) })
        ]),
        clear
      ]);
    }

    const pick = el('select', { id: `e4-${n}`,
      'aria-label': `Who they beat in battle ${n}` }, [
      el('option', { value: '', text: 'Who did they beat?' }),
      ...opponents.map((o) =>
        el('option', { value: o.player_id, text: opponentLabel(o) }))
    ]);

    const record = el('button', {
      type: 'button', className: 'button button-quiet', text: 'Record the win'
    });

    record.addEventListener('click', async () => {
      // Required here and nullable in the database, deliberately. Every win
      // recorded before this column existed has nobody named and there is no
      // honest value to invent for them, so the table has to admit null while
      // the screen refuses to add another one.
      if (!pick.value) {
        status(note, `Pick who they beat in battle ${n} before recording it. `
          + 'The list is every past Champion and every judge.', 'error');
        pick.focus();
        return;
      }
      record.disabled = true;
      status(note, `Recording battle ${n}.`);
      try {
        const { error } = await supabase.from('elite_four_wins').insert({
          player_id: player.player_id,
          season_year: workingSeason,
          battle_number: n,
          defeated_player_id: pick.value,
          recorded_by: professor.userId
        });
        if (error) throw error;
        await show(player.player_id);
      } catch (err) {
        console.error(err);
        record.disabled = false;
        status(note, `That did not go through: ${err.message || 'unknown error'}.`, 'error');
      }
    });

    return el('div', { className: 'battle-row' }, [
      label,
      el('span', { className: 'battle-pick' }, [pick]),
      record
    ]);
  });

  return el('section', { className: 'card' }, [
    el('h3', { text: activeSeasons.length > 1
      ? `Elite 4, season ${workingSeason} (${won} of 4)`
      : `Elite 4 (${won} of 4)` }),
    el('p', { className: 'field-help',
      text: 'Only wins are recorded. A lost battle is nothing, and a player may '
          + 'try again as many times as they like, so there is no attempt to '
          + 'record. All four are needed before a Champion attempt, and all four '
          + 'reset next season.' }),
    el('p', { className: 'field-help',
      text: 'Say who they beat. The list is every past Champion and every judge '
          + 'on the roster, retired ones included. Correcting it means clearing '
          + 'the battle and recording it again, which dates it today rather than '
          + 'when it happened — so it is worth getting right first time.' }),
    opponents.length
      ? null
      : el('p', { className: 'field-help is-warning',
          text: 'Nobody can be named yet: no player has been recorded as '
              + 'Champion, and no judge on the roster has a player record. '
              + 'A win cannot be recorded until one of those is true.' }),
    twice.length
      ? el('p', { className: 'field-help is-warning',
          text: `${twice.map(opponentName).join(' and ')} is down for more than `
              + 'one battle this season. Four battles are usually four different '
              + 'people, so check it — nothing is stopping you if it is right.' })
      : null,
    el('div', { className: 'battle-rows' }, rows),
    note
  ]);
}

// --- Champion ----------------------------------------------------------------

export function championPanel(state) {
  const note = el('p', { className: 'form-status', role: 'status' });
  // This season's badges only. Champion is recorded against one season, so two
  // half-finished lists must not add up to one.
  const earnedBadges = badges
    .filter((b) => b.season_year === workingSeason && state.held.has(b.id)).length;
  const eliteWon = state.elite.size;

  // Read from the ranks table rather than written in here, so the threshold
  // moving is a data change rather than a code change.
  const top = ranks.find((r) => r.requires_elite_four);
  const needBadges = ranks
    .filter((r) => r.badges_required != null)
    .reduce((max, r) => Math.max(max, r.badges_required), 0);

  const ready = earnedBadges >= needBadges && eliteWon === 4;

  const yes = el('button', { type: 'button', className: 'button button-danger',
    text: 'Yes, record it anyway' });
  const no = el('button', { type: 'button', className: 'link-button', text: 'Not yet' });
  const confirmRow = el('span', { className: 'confirm-row', hidden: 'hidden' }, [yes, no]);

  const go = el('button', {
    type: 'button',
    className: state.champion ? 'link-button' : 'button',
    text: state.champion ? 'Take the Champion award back' : 'Record them as Champion'
  });

  no.addEventListener('click', () => {
    confirmRow.hidden = true;
    go.hidden = false;
    status(note, '');
  });

  async function record() {
    go.disabled = true;
    yes.disabled = true;
    status(note, 'Recording.');
    try {
      const { error } = state.champion
        ? await supabase.from('champion_awards').delete().eq('id', state.champion.id)
        : await supabase.from('champion_awards').insert({
            player_id: player.player_id,
            season_year: workingSeason,
            awarded_by: professor.userId
          });
      if (error) throw error;
      await show(player.player_id);
    } catch (err) {
      console.error(err);
      go.disabled = false;
      yes.disabled = false;
      status(note, `That did not go through: ${err.message || 'unknown error'}.`, 'error');
    }
  }

  go.addEventListener('click', () => {
    if (state.champion || ready) { record(); return; }
    // Not blocked. The rank function does not check eligibility either, and a
    // professor who watched the battles outranks a count. It says what is
    // missing and asks.
    go.hidden = true;
    confirmRow.hidden = false;
    status(note, `They have ${earnedBadges} of the ${needBadges} season ${workingSeason} `
      + `badges needed and ${eliteWon} of 4 Elite 4 battles. Record it only if `
      + 'you saw them earn it.');
  });

  yes.addEventListener('click', record);

  return el('section', { className: 'card' }, [
    el('h3', { text: `Champion, season ${workingSeason}` }),
    state.champion
      ? el('p', { className: 'live-state is-on',
          text: `League Champion for ${workingSeason}, recorded ${day(state.champion.awarded_on)}. `
              + 'That is one star on their card.' })
      : el('p', { className: 'field-help',
          text: `${top ? top.name : 'The top rank'} needs all four Elite 4 battles `
              + `and ${needBadges} badges from season ${workingSeason}. They have `
              + `${earnedBadges} of those and ${eliteWon} battles.` }),

    state.championSeasons.length
      ? el('p', { className: 'muted-note',
          text: `Champion in ${state.championSeasons.join(', ')}. `
              + `${state.championSeasons.length} star`
              + `${state.championSeasons.length === 1 ? '' : 's'} on their card.` })
      : null,

    el('p', {}, [go, confirmRow]),
    note
  ]);
}

// --- Render ------------------------------------------------------------------

const detail = el('div', { id: 'detail' });

async function show(playerId) {
  detail.replaceChildren(el('p', { className: 'notice', text: 'Loading.' }));
  try {
    const { data, error } = await supabase.from('players')
      .select('player_id, first_name, last_name').eq('player_id', playerId).maybeSingle();
    if (error) throw error;
    if (!data) {
      detail.replaceChildren(el('p', { className: 'notice notice-problem',
        text: 'No player has that ID.' }));
      return;
    }
    player = data;

    const state = await loadState(playerId);

    detail.replaceChildren(
      el('section', { className: 'card' }, [
        el('h2', { text: `${data.first_name} ${data.last_name}`.trim() }),
        el('p', { className: 'player-id count', text: data.player_id }),
        playerLinks(data.player_id, { current: 'trainer-card' }),
        el('p', { className: 'rank-line' }, [
          el('span', { className: 'rank-name', text: state.rank || 'No rank' }),
          el('span', { className: 'muted-note',
            text: state.rankSeason ? ` — from season ${state.rankSeason}` : '' })
        ]),
        el('p', { className: 'muted-note',
          text: activeSeasons.length > 1
            ? 'Rank is the best any season still being awarded gives, so a new '
              + 'season starting does not demote anybody. It is not stored, so '
              + 'it follows whatever is recorded below.'
            : 'Rank is worked out from this season’s badges and Champion '
              + 'award. It is not stored, so it follows whatever is recorded '
              + 'below.' })
      ]),
      badgePanel(state),
      seasonCard(),
      elitePanel(state),
      championPanel(state)
    );
    detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    console.error(err);
    detail.replaceChildren(problem('That player'));
  }
}

(async () => {
  professor = await currentProfessor();
  if (!professor) {
    gate.replaceChildren(el('p', { className: 'notice notice-problem' }, [
      el('span', { text: 'Sign in first. ' }),
      el('a', { href: 'index.html', text: 'Professor tools' })
    ]));
    return;
  }

  try {
    const { data: s } = await supabase.rpc('current_badge_season');
    season = s;
    // The default, and the only value unless a professor changes it below.
    workingSeason = s;

    // Every season still being awarded, not just the newest. During a
    // changeover a professor has to be able to give out last season's badges,
    // which is the whole point of retiring a season by hand.
    const [seasonList, r, o] = await Promise.all([
      supabase.rpc('active_badge_seasons'),
      supabase.from('trainer_card_ranks').select('*').order('sort_order'),
      // Who may be named as an Elite 4 member. A function rather than three
      // queries here, so "who counts" is decided in one place rather than by
      // whichever screen is asking.
      supabase.rpc('elite_four_opponents')
    ]);
    if (seasonList.error || r.error || o.error) {
      throw seasonList.error || r.error || o.error;
    }

    activeSeasons = (seasonList.data || []).map(Number);
    ranks = r.data || [];
    opponents = o.data || [];

    const b = await supabase.from('badges').select('*')
      .in('season_year', activeSeasons.length ? activeSeasons : [-1])
      .eq('is_active', true)
      .order('season_year', { ascending: false }).order('sort_order');
    if (b.error) throw b.error;

    // Secret badges are here. They are hidden from players, not from the people
    // who award them.
    badges = b.data || [];
  } catch (err) {
    console.error(err);
    gate.replaceChildren(el('p', { className: 'notice notice-problem',
      text: 'The badges and ranks could not be loaded, so nothing can be recorded '
          + 'safely. Reload the page and try again.' }));
    return;
  }

  if (!season) {
    gate.replaceChildren(el('p', { className: 'notice notice-problem',
      text: 'No badge season is set up. Add this season’s badges before '
          + 'recording Trainer Card progress.' }));
    return;
  }

  app.replaceChildren(
    el('section', { className: 'card' }, [
      el('h2', { text: 'Find a player' }),
      playerPicker({ onPick: (p) => show(p.player_id) })
    ]),
    detail
  );

  const fromUrl = new URLSearchParams(location.search).get('id');
  if (fromUrl) show(fromUrl);
})();
