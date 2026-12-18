import { store, total, ranks, ordinal, medalSVG, MEDALS } from './store.js';

const board = document.getElementById('board');
const statusEl = document.getElementById('status');
const cards = new Map(); // team id -> { el, refs, last }

const hexToRgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};

function buildCard(team) {
  const el = document.createElement('section');
  el.className = 'team';
  el.style.setProperty('--c', team.color);
  el.style.setProperty('--rgb', hexToRgb(team.color));
  el.innerHTML = `
    <div class="rank"></div>
    <div class="ring"><div class="name-box"><div class="name"></div></div></div>
    <div class="medals">
      ${MEDALS.map((m) => `<div class="medal">${medalSVG(m)}<span class="count" data-m="${m}">0</span></div>`).join('')}
    </div>
    <div class="total"><span class="value">0</span><span class="label">Points</span></div>`;
  board.appendChild(el);
  const refs = {
    rank: el.querySelector('.rank'),
    nameBox: el.querySelector('.name-box'),
    name: el.querySelector('.name'),
    value: el.querySelector('.total .value'),
    counts: Object.fromEntries(MEDALS.map((m) => [m, el.querySelector(`.count[data-m="${m}"]`)])),
  };
  return { el, refs, last: null };
}

function bump(node) {
  node.classList.remove('bump');
  void node.offsetWidth; // restart the animation
  node.classList.add('bump');
}

// Shrink the team name until it fits inside the ring.
function fitName(card) {
  const { nameBox, name } = card.refs;
  const max = nameBox.clientHeight * 0.62;
  let size = max;
  name.style.fontSize = size + 'px';
  while (size > 10 && (name.scrollWidth > nameBox.clientWidth || name.scrollHeight > nameBox.clientHeight)) {
    size -= 2;
    name.style.fontSize = size + 'px';
  }
}

function render(teams) {
  teams = [...teams].sort((a, b) => a.sort - b.sort);
  const r = ranks(teams);
  for (const t of teams) {
    let card = cards.get(t.id);
    if (!card) cards.set(t.id, (card = buildCard(t)));
    const { refs, last } = card;
    const pts = total(t);

    if (!last || last.name !== t.name) {
      refs.name.textContent = t.name;
      fitName(card);
    }
    for (const m of MEDALS) {
      refs.counts[m].textContent = t[m];
      if (last && last[m] !== t[m]) bump(refs.counts[m]);
    }
    refs.value.textContent = pts;
    if (last && total(last) !== pts) bump(refs.value);

    refs.rank.textContent = r[t.id] ? ordinal(r[t.id]) : '';
    card.el.classList.toggle('leader', r[t.id] === 1);
    card.last = { ...t };
  }
}

function setStatus(state) {
  statusEl.dataset.state = state;
  statusEl.textContent = { live: 'Live', connecting: 'Reconnecting...' }[state] || state;
}

// A string of lights in the team colours.
function buildLights() {
  const colors = ['#4da3ff', '#ffd23f', '#3ddc84', '#ff4d5e'];
  const wrap = document.getElementById('lights');
  for (let i = 0; i < 28; i++) {
    const b = document.createElement('span');
    b.className = 'bulb';
    b.style.setProperty('--c', colors[i % 4]);
    b.style.animationDelay = `${(i * 0.37) % 2.4}s`;
    wrap.appendChild(b);
  }
}

// Gentle falling snow.
function startSnow() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.getElementById('snow');
  const ctx = canvas.getContext('2d');
  let w, h, flakes;
  const resize = () => {
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
    flakes = Array.from({ length: 70 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.8 + Math.random() * 2.4,
      s: 0.3 + Math.random() * 0.9,
      d: Math.random() * Math.PI * 2,
    }));
  };
  resize();
  addEventListener('resize', resize);
  const tick = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    for (const f of flakes) {
      f.y += f.s;
      f.d += 0.01;
      f.x += Math.sin(f.d) * 0.4;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      ctx.moveTo(f.x, f.y);
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    }
    ctx.fill();
    requestAnimationFrame(tick);
  };
  tick();
}

// Ask the television not to sleep. Recent Chromium browsers honour this; the
// rest is a setting on the set itself.
async function keepAwake() {
  try {
    if ('wakeLock' in navigator) await navigator.wakeLock.request('screen');
  } catch { /* not supported, or refused */ }
}
document.addEventListener('visibilitychange', () => !document.hidden && keepAwake());

buildLights();
startSnow();
keepAwake();
setStatus('connecting');

store.subscribe(render, setStatus);

const refit = () => cards.forEach(fitName);
addEventListener('resize', refit);
document.fonts?.ready.then(refit);
