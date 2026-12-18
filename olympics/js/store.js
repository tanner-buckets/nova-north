// Data layer shared by the television display and the phone editor.
//
// The client is the league's own: one project, one anon key, one place to
// change it if it is ever rotated. Nothing else from that module is used here
// and nothing of the league appears on these two pages.
import { supabase } from '../../supabase-client.js';

export const POINTS = { gold: 3, silver: 2, bronze: 1 };
export const MEDALS = ['gold', 'silver', 'bronze'];

export const total = (t) => t.gold * POINTS.gold + t.silver * POINTS.silver + t.bronze * POINTS.bronze;

// Order: points, then total medals, then golds, then silvers.
// Returns > 0 when team a places ahead of team b, 0 when fully tied.
export function compare(a, b) {
  const medals = (t) => t.gold + t.silver + t.bronze;
  return (total(a) - total(b)) || (medals(a) - medals(b)) || (a.gold - b.gold) || (a.silver - b.silver);
}

// Place = 1 + number of teams strictly ahead. Only identical medal counts share
// a place. A team on no points has no place yet.
export function ranks(teams) {
  const out = {};
  for (const t of teams) {
    out[t.id] = total(t) > 0 ? 1 + teams.filter((o) => compare(o, t) > 0).length : null;
  }
  return out;
}

export const ordinal = (n) => n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n] || 'th');

const rpc = async (fn, args) => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
};

export const store = {
  async load() {
    const { data, error } = await supabase.from('olympics_teams').select('*').order('sort');
    if (error) throw new Error(error.message);
    return data;
  },

  // Calls onTeams with fresh rows on every change, and onStatus with 'live' or
  // 'connecting'. The change event is only a nudge: the page re-reads rather
  // than trusting a payload, so a missed event costs nothing.
  subscribe(onTeams, onStatus) {
    const refresh = () => this.load().then(onTeams).catch(() => onStatus('connecting'));
    supabase.channel('olympics-teams')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'olympics_teams' }, refresh)
      .subscribe((status) => {
        onStatus(status === 'SUBSCRIBED' ? 'live' : 'connecting');
        if (status === 'SUBSCRIBED') refresh();
      });
    // Safety nets: televisions drop wifi, and browsers pause a background tab.
    setInterval(refresh, 20000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', () => !document.hidden && refresh());
    refresh();
  },

  checkCode: (code) => rpc('olympics_check', { p_code: code }),
  adjust: (code, team, medal, delta) =>
    rpc('olympics_adjust', { p_code: code, p_team: team, p_medal: medal, p_delta: delta }),
  rename: (code, team, name) => rpc('olympics_rename', { p_code: code, p_team: team, p_name: name }),
  reset: (code) => rpc('olympics_reset', { p_code: code }),
};

// The medal, drawn rather than typed: there are no web symbols to rely on and
// the number on the face is the points it is worth.
export function medalSVG(kind) {
  const fills = {
    gold: ['#fff3b0', '#f5c518', '#b8860b'],
    silver: ['#ffffff', '#c9d1d9', '#7d8590'],
    bronze: ['#ffd1a6', '#cd7f32', '#7a4513'],
  }[kind];
  return `<svg viewBox="0 0 40 52" class="medal-icon" aria-hidden="true">
    <defs><radialGradient id="m-${kind}" cx="35%" cy="35%" r="70%">
      <stop offset="0" stop-color="${fills[0]}"/><stop offset=".55" stop-color="${fills[1]}"/><stop offset="1" stop-color="${fills[2]}"/>
    </radialGradient></defs>
    <path d="M8 0h9l6 16h-9z" fill="#c8102e"/><path d="M32 0h-9l-6 16h9z" fill="#1d4ed8"/>
    <circle cx="20" cy="33" r="16" fill="url(#m-${kind})" stroke="${fills[2]}" stroke-width="1.5"/>
    <circle cx="20" cy="33" r="11" fill="none" stroke="${fills[2]}" stroke-opacity=".55" stroke-width="1.2"/>
    <text x="20" y="38.5" text-anchor="middle" font-size="14" font-weight="700" font-family="Bebas Neue, sans-serif" fill="${fills[2]}">${POINTS[kind]}</text>
  </svg>`;
}
