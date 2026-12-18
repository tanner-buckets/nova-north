import { store, total, medalSVG, MEDALS, POINTS } from './store.js';

const $ = (id) => document.getElementById(id);
const CODE_KEY = 'olympics-passcode';
const LABELS = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };

let code = localStorage.getItem(CODE_KEY) || '';
let teams = [];
const cards = new Map();

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}

async function attempt(fn) {
  try {
    await fn();
  } catch (e) {
    if (/passcode/i.test(e.message)) return lock('The passcode has changed. Enter it again.');
    toast(e.message || 'Could not save. Check your connection.');
    render(teams); // roll the optimistic change back
  }
}

function buildCard(team) {
  const el = document.createElement('section');
  el.className = 'team';
  el.style.setProperty('--c', team.color);
  el.innerHTML = `
    <div class="team-head">
      <input maxlength="30" aria-label="Team name" enterkeyhint="done">
      <div class="team-total"><span>0</span><small>POINTS</small></div>
    </div>
    ${MEDALS.map((m) => `
      <div class="medal-row" data-m="${m}">
        ${medalSVG(m)}
        <span class="label">${LABELS[m]} <small>${POINTS[m]} pts</small></span>
        <button type="button" class="minus" aria-label="Remove ${LABELS[m]}">&minus;</button>
        <span class="n">0</span>
        <button type="button" class="plus" aria-label="Add ${LABELS[m]}">+</button>
      </div>`).join('')}`;
  $('teams').appendChild(el);

  const input = el.querySelector('input');
  const saveName = () => {
    const name = input.value.trim();
    const current = teams.find((t) => t.id === team.id);
    if (!name) return (input.value = current.name);
    if (name !== current.name) attempt(() => store.rename(code, team.id, name));
  };
  input.addEventListener('change', saveName);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && input.blur());

  for (const m of MEDALS) {
    const row = el.querySelector(`.medal-row[data-m="${m}"]`);
    row.querySelector('.plus').addEventListener('click', () => change(team.id, m, 1));
    row.querySelector('.minus').addEventListener('click', () => change(team.id, m, -1));
  }

  return {
    input,
    total: el.querySelector('.team-total span'),
    rows: Object.fromEntries(MEDALS.map((m) => {
      const row = el.querySelector(`.medal-row[data-m="${m}"]`);
      return [m, { n: row.querySelector('.n'), minus: row.querySelector('.minus') }];
    })),
  };
}

function change(teamId, medal, delta) {
  const t = teams.find((x) => x.id === teamId);
  if (delta < 0 && t[medal] === 0) return;
  t[medal] += delta; // optimistic; the live update confirms it
  render(teams);
  navigator.vibrate?.(15);
  attempt(() => store.adjust(code, teamId, medal, delta));
}

function render(next) {
  teams = [...next].sort((a, b) => a.sort - b.sort).map((t) => ({ ...t }));
  for (const t of teams) {
    let card = cards.get(t.id);
    if (!card) cards.set(t.id, (card = buildCard(t)));
    if (document.activeElement !== card.input) card.input.value = t.name;
    card.total.textContent = total(t);
    for (const m of MEDALS) {
      card.rows[m].n.textContent = t[m];
      card.rows[m].minus.disabled = t[m] === 0;
    }
  }
}

function setStatus(state) {
  $('status').dataset.state = state;
  $('status').textContent = { live: 'Live', connecting: 'Reconnecting...' }[state] || state;
}

function lock(message = '') {
  code = '';
  localStorage.removeItem(CODE_KEY);
  $('editor').hidden = true;
  $('gate').hidden = false;
  $('gate-error').textContent = message;
  $('code').value = '';
  $('code').focus();
}

let subscribed = false;
function unlock() {
  $('gate').hidden = true;
  $('editor').hidden = false;
  if (!subscribed) {
    subscribed = true;
    store.subscribe(render, setStatus);
  }
}

$('gate').addEventListener('submit', async (e) => {
  e.preventDefault();
  const entered = $('code').value;
  $('gate-error').textContent = '';
  try {
    if (await store.checkCode(entered)) {
      code = entered;
      localStorage.setItem(CODE_KEY, code);
      unlock();
    } else {
      $('gate-error').textContent = 'That passcode is not right.';
    }
  } catch {
    $('gate-error').textContent = 'Could not reach the scoreboard. Check your connection.';
  }
});

$('reset').addEventListener('click', () => {
  if (confirm('Reset every team to zero medals? This cannot be undone.')) {
    attempt(() => store.reset(code));
  }
});

$('lock').addEventListener('click', () => lock());

if (code) unlock();
else lock();
