// Tournament operations: the two things that want a screen in the room.
//
// Round timers big enough to read from the far table, and the noise meter.
// Neither touches the database -- there is nothing here about a player, and
// nothing worth recording about how long a round had left at ten past three.
// The sign-in is the one the rest of admin/ uses, so a professor who is
// already signed in on the machine driving the television walks straight in.
//
// Everything below is wall-clock arithmetic and a canvas. A refresh starts
// over, which is said on the page so nobody discovers it at the wrong moment.
import { el } from '../supabase-client.js';
import { currentProfessor } from '../auth.js';
import { decodeGif } from './gif-frames.js';

const gate = document.querySelector('#gate');
const app = document.querySelector('#app');

// --- Timers --------------------------------------------------------------------

// Thirty minutes is a Swiss round, and it is a default a professor types over
// rather than a rule -- the same footing as the event type presets on the
// events screen. The side event running next to it is usually something else.
const DEFAULT_MINUTES = 30;

// A timer is a name, a duration, and either an instant it ends at or the time
// it has left. `endsAt` is the running state: a decrementing counter drifts,
// and a tab that gets throttled in the background would quietly lose minutes
// of a round. Subtracting from a target instant cannot drift, and a timer that
// was not repainted for two seconds is simply two seconds further on.
const timers = [];
let nextRound = 1;
let ticking = null;

const liveRemaining = (t) => (t.endsAt === null ? t.remaining : t.endsAt - Date.now());

// Counting down rounds up, so a thirty minute round reads 30:00 at the start
// and reaches 0:00 exactly as it ends. Counting OVER rounds down, or the
// moment it ran out would read +0:01 rather than 0:00.
function clockText(ms) {
  const over = ms < 0;
  const whole = Math.abs(ms) / 1000;
  const total = over ? Math.floor(whole) : Math.ceil(whole);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  const body = hours
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
  return over ? `+${body}` : body;
}

// Running past zero rather than stopping there. A round that has run out is
// the moment a judge most wants a number: end of time is a procedure, not an
// event, and "how long ago" is what decides whether to call it.
function timerState(t) {
  if (liveRemaining(t) < 0) return 'over';
  if (t.endsAt !== null) return 'running';
  if (t.remaining !== t.duration) return 'paused';
  return 'idle';
}

function paintTimer(t) {
  const ms = liveRemaining(t);
  const state = timerState(t);
  t.clock.textContent = clockText(ms);
  t.node.dataset.state = state;
  t.startButton.textContent = t.endsAt === null ? 'Start' : 'Pause';

  // The duration fields describe the round rather than the clock, so they are
  // only editable while the clock is not running -- typing 25 into a timer
  // with four minutes left is a question with no good answer.
  const locked = t.endsAt !== null;
  t.minutesInput.disabled = locked;
  t.secondsInput.disabled = locked;

  // Announced once, when it crosses, rather than from the clock itself: a
  // live region on a number that changes every second reads the whole round
  // out loud.
  if (state === 'over' && !t.announced) {
    t.announced = true;
    announce(`${t.name || 'A timer'}: time.`);
  }
  if (state !== 'over') t.announced = false;
}

function paintAll() {
  for (const t of timers) paintTimer(t);
  const anyRunning = timers.some((t) => t.endsAt !== null);
  if (anyRunning && ticking === null) {
    // Five times a second. The clock only shows seconds, so this is about the
    // second boundary landing on time rather than about smoothness.
    ticking = setInterval(paintAll, 200);
  } else if (!anyRunning && ticking !== null) {
    clearInterval(ticking);
    ticking = null;
  }
}

let liveRegion = null;
function announce(message) {
  if (liveRegion) liveRegion.textContent = message;
}

function durationFrom(t) {
  const minutes = Math.max(0, Math.min(600, Number(t.minutesInput.value) || 0));
  const seconds = Math.max(0, Math.min(59, Number(t.secondsInput.value) || 0));
  return (minutes * 60 + seconds) * 1000;
}

function timerCard(t) {
  t.clock = el('p', { className: 'ops-clock' });

  t.startButton = el('button', { type: 'button', className: 'button', text: 'Start' });
  t.startButton.addEventListener('click', () => {
    if (t.endsAt === null) {
      // Starting a finished timer from zero would sit at 0:00 counting up, so
      // a start with nothing left starts the round again.
      if (t.remaining <= 0) t.remaining = t.duration;
      t.endsAt = Date.now() + t.remaining;
    } else {
      t.remaining = t.endsAt - Date.now();
      t.endsAt = null;
    }
    paintAll();
  });

  const resetButton = el('button', { type: 'button', className: 'button button-quiet', text: 'Reset' });
  resetButton.addEventListener('click', () => {
    t.endsAt = null;
    t.remaining = t.duration;
    paintAll();
  });

  const removeButton = el('button', { type: 'button', className: 'link-button', text: 'Remove' });
  removeButton.addEventListener('click', () => {
    const at = timers.indexOf(t);
    if (at !== -1) timers.splice(at, 1);
    drawTimers();
  });

  const nameInput = el('input', {
    className: 'ops-timer-name',
    type: 'text',
    value: t.name,
    maxlength: '40',
    'aria-label': 'What this timer is for'
  });
  nameInput.addEventListener('input', () => { t.name = nameInput.value; });

  t.minutesInput = el('input', { type: 'number', min: '0', max: '600', inputmode: 'numeric',
    value: String(Math.floor(t.duration / 60000)) });
  t.secondsInput = el('input', { type: 'number', min: '0', max: '59', inputmode: 'numeric',
    value: String(Math.floor(t.duration / 1000) % 60) });

  const retime = () => {
    t.duration = durationFrom(t);
    // Not running, so the clock is showing the duration and should follow it.
    if (t.endsAt === null) t.remaining = t.duration;
    paintAll();
  };
  t.minutesInput.addEventListener('input', retime);
  t.secondsInput.addEventListener('input', retime);

  t.node = el('li', { className: 'ops-timer' }, [
    nameInput,
    t.clock,
    el('div', { className: 'ops-timer-buttons' }, [t.startButton, resetButton]),
    el('div', { className: 'ops-timer-set' }, [
      el('label', {}, [el('span', { text: 'Minutes' }), t.minutesInput]),
      el('label', {}, [el('span', { text: 'Seconds' }), t.secondsInput]),
      removeButton
    ])
  ]);
  return t.node;
}

function addTimer() {
  const t = {
    name: `Round ${nextRound}`,
    duration: DEFAULT_MINUTES * 60000,
    remaining: DEFAULT_MINUTES * 60000,
    endsAt: null,
    announced: false
  };
  nextRound += 1;
  timers.push(t);
  drawTimers();
}

let timerList = null;
function drawTimers() {
  // Cards are built once and re-appended, never rebuilt: a redraw that
  // replaced them would throw away the focus of somebody part way through
  // typing an event name, and would reset the field under their cursor.
  const nodes = timers.map((t) => t.node || timerCard(t));
  timerList.replaceChildren(...(nodes.length
    ? nodes
    : [el('li', { className: 'ops-timer-none', text: 'No timers. Add one to start.' })]));

  // The digits are sized by how many are sharing the screen rather than by one
  // clamp for every case: four timers at the size one timer wants would run
  // off the side, and one timer at the size four want is a waste of a
  // television.
  timerList.dataset.count = String(Math.min(timers.length, 4));
  paintAll();
}

function timersPanel() {
  timerList = el('ul', { className: 'ops-timers' });

  const addButton = el('button', { type: 'button', className: 'button', text: 'Add a timer' });
  addButton.addEventListener('click', addTimer);

  const controls = el('p', { className: 'ops-actions' }, [addButton]);

  // Full screen is the honest answer to "readable across the room": this page
  // carries a masthead, a nav and a footer like every other professor screen,
  // and on a television those are a third of the picture. Offered only where
  // the browser has it -- a button that silently does nothing is worse than no
  // button, and a phone or an app view may refuse.
  const panel = el('section', { className: 'ops-panel ops-timers-panel' }, [
    el('h2', { text: 'Timers' }),
    el('p', { className: 'section-note',
      text: 'As many as you need at once. Each one keeps counting past zero and '
          + 'shows how long ago it ran out, because end of time is a procedure '
          + 'rather than a moment.' }),
    controls,
    timerList
  ]);

  if (document.documentElement.requestFullscreen) {
    const fullButton = el('button', { type: 'button', className: 'button button-quiet',
      text: 'Full screen' });
    fullButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await panel.requestFullscreen();
      } catch (err) {
        console.error(err);
      }
    });
    document.addEventListener('fullscreenchange', () => {
      fullButton.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
    });
    controls.append(fullButton);
  }

  liveRegion = el('p', { className: 'hidden-label', role: 'status', 'aria-live': 'polite' });
  panel.append(liveRegion);
  return panel;
}

// --- Don't Wake Snorlax! -------------------------------------------------------

// A noise meter for the room, which is a joke with a job: a judge slides it up
// and the tables can see on the screen that they have got loud, which is a
// quieter thing to do than crossing the room to say so.
//
// The picture is one animation and the slider decides HOW MUCH OF IT PLAYS.
// That is the whole mechanism: every band below is the same thing -- play
// frames nought to N, on a loop, at some speed -- so the escalation is the
// film getting further along rather than four different pictures.
const BANDS = [
  { upTo: 3,  word: 'Fast asleep',         frames: 1,      speed: 1 },
  // A slow flip through the first three frames. Half a second a frame is not
  // in the file anywhere; it is chosen to read as breathing rather than as
  // playback, which at the file's own 15 frames a second it would not.
  { upTo: 5,  word: 'Stirring',            frames: 3,      hold: 500 },
  { upTo: 7,  word: 'Waking up',           frames: 'half', speed: 0.5 },
  { upTo: 9,  word: 'Awake',               frames: 'half', speed: 1 },
  { upTo: 10, word: 'Pulverizing Pancake', frames: 'all',  speed: 1 }
];

const bandFor = (level) => BANDS.find((b) => level <= b.upTo) || BANDS[BANDS.length - 1];

const snorlax = {
  canvas: null,
  context: null,
  image: null,       // the ImageData the frames are composited into
  gif: null,
  level: 0,
  loading: false,
  failed: false,
  frame: 0,
  raf: null,
  status: null,
  meter: null,
  slider: null,
  word: null
};

function limitFor(band) {
  if (!snorlax.gif) return 1;
  const total = snorlax.gif.frames.length;
  if (band.frames === 'all') return total;
  if (band.frames === 'half') return Math.ceil(total / 2);
  return Math.min(band.frames, total);
}

// Clear to opaque black, which is where a loop restarts from. A GIF frame is a
// patch over whatever came before it, so starting the loop again means
// starting from nothing rather than painting frame nought over the last frame
// of the run -- 270 of these 272 frames have a transparent colour in them, and
// over a stale canvas that leaves the end of the film showing through the
// start of it.
function clearCanvas() {
  const data = snorlax.image.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 0; data[i + 1] = 0; data[i + 2] = 0; data[i + 3] = 255;
  }
}

function drawFrame(index) {
  const { width } = snorlax.gif;
  const frame = snorlax.gif.frames[index];
  const { palette, transparent, pixels } = frame;
  const data = snorlax.image.data;

  for (let row = 0; row < frame.height; row += 1) {
    const y = frame.y + row;
    if (y < 0 || y >= snorlax.gif.height) continue;
    let from = row * frame.width;
    let to = (y * width + frame.x) * 4;
    for (let col = 0; col < frame.width; col += 1, from += 1, to += 4) {
      const x = frame.x + col;
      if (x < 0 || x >= width) continue;
      const colour = pixels[from];
      if (colour === transparent) continue;      // a hole: leave what is under it
      const rgb = colour * 3;
      data[to] = palette[rgb];
      data[to + 1] = palette[rgb + 1];
      data[to + 2] = palette[rgb + 2];
      data[to + 3] = 255;
    }
  }
  snorlax.context.putImageData(snorlax.image, 0, 0);
}

function stopPlayback() {
  if (snorlax.raf !== null) cancelAnimationFrame(snorlax.raf);
  snorlax.raf = null;
}

function play(band) {
  stopPlayback();
  const limit = limitFor(band);
  clearCanvas();
  snorlax.frame = 0;
  drawFrame(0);

  if (limit <= 1) return;                        // frozen on the first frame

  const delayFor = (i) => band.hold || snorlax.gif.frames[i].delay / band.speed;
  let dueAt = performance.now() + delayFor(0);

  const tick = (now) => {
    snorlax.raf = requestAnimationFrame(tick);
    if (now < dueAt) return;
    const next = snorlax.frame + 1;
    if (next >= limit) {
      clearCanvas();
      snorlax.frame = 0;
    } else {
      snorlax.frame = next;
    }
    drawFrame(snorlax.frame);
    // From now rather than from the last due time. A tab that was hidden for a
    // minute should carry on, not replay the minute it missed as fast as the
    // screen will take it.
    dueAt = now + delayFor(snorlax.frame);
  };
  snorlax.raf = requestAnimationFrame(tick);
}

async function loadSnorlax() {
  if (snorlax.loading || snorlax.failed || snorlax.gif) return;
  snorlax.loading = true;
  snorlax.status.textContent = 'Fetching the animation, about 13 MB. Once, then it is in the page.';

  try {
    const response = await fetch('../images/snorlax.gif');
    if (!response.ok) throw new Error(`The server answered ${response.status}.`);
    const buffer = await response.arrayBuffer();

    snorlax.status.textContent = 'Reading the frames.';
    // Two frames of breathing room so that line actually reaches the screen:
    // the decode below is one synchronous pass of about two seconds, and a
    // status set immediately before it would be painted after it finished.
    //
    // The timers do not suffer for that pause. They are read from a target
    // instant rather than counted down, so a couple of seconds without a
    // repaint costs a couple of seconds of repaints and no time at all.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const gif = decodeGif(buffer);
    snorlax.gif = gif;
    snorlax.canvas.width = gif.width;
    snorlax.canvas.height = gif.height;
    snorlax.image = snorlax.context.createImageData(gif.width, gif.height);
    snorlax.status.textContent = '';
    snorlax.loading = false;
    setLevel(snorlax.level);
  } catch (err) {
    console.error(err);
    snorlax.loading = false;
    snorlax.failed = true;
    snorlax.status.textContent = 'The animation could not be loaded, so Snorlax stays asleep. '
      + 'The meter still works. Reload the page to try again.';
  }
}

function paintMeter(level) {
  for (const [i, segment] of snorlax.meter.entries()) {
    segment.dataset.lit = i < level ? 'yes' : 'no';
  }
}

function setLevel(level) {
  snorlax.level = level;
  const band = bandFor(level);
  paintMeter(level);
  snorlax.slider.setAttribute('aria-valuetext', `${level} out of 10, ${band.word.toLowerCase()}`);
  snorlax.word.textContent = band.word;

  // Nothing above the first frame is needed until somebody asks for it, which
  // is what keeps a 13 MB file off a page opened to start a round timer. The
  // still is 36 KB and is the first frame exactly, so the quiet end of the
  // meter is not waiting on anything.
  if (!snorlax.gif) {
    if (band.frames !== 1) loadSnorlax();
    return;
  }
  play(band);
}

function snorlaxPanel() {
  snorlax.canvas = el('canvas', {
    className: 'ops-snorlax-canvas',
    width: '480',
    height: '270',
    role: 'img',
    'aria-label': 'Snorlax, asleep until the noise meter goes up'
  });
  snorlax.context = snorlax.canvas.getContext('2d', { willReadFrequently: false });

  // The first frame as a still, drawn straight away, so the picture is there
  // before anything is fetched and the frozen band costs nothing.
  const still = new Image();
  still.addEventListener('load', () => {
    if (!snorlax.gif) snorlax.context.drawImage(still, 0, 0, 480, 270);
  });
  still.src = '../images/snorlax-still.png';

  snorlax.meter = Array.from({ length: 10 }, (_, i) => el('span', {
    className: 'ops-meter-segment',
    'data-lit': 'no',
    'data-zone': i < 4 ? 'quiet' : (i < 7 ? 'loud' : 'danger')
  }));

  snorlax.slider = el('input', {
    type: 'range',
    id: 'noise-meter',
    className: 'ops-noise-slider',
    min: '0',
    max: '10',
    step: '1',
    value: '0'
  });
  snorlax.slider.addEventListener('input', () => {
    setLevel(Number(snorlax.slider.value));
  });

  snorlax.word = el('p', { className: 'ops-snorlax-word', text: BANDS[0].word });
  snorlax.status = el('p', { className: 'ops-snorlax-status', role: 'status' });

  return el('section', { className: 'ops-panel ops-snorlax-panel' }, [
    el('h2', { text: 'Don’t Wake Snorlax!' }),
    el('p', { className: 'section-note',
      text: 'Slide it up as the room gets loud. Nothing moves at the quiet end, '
          + 'and the whole thing only plays at ten.' }),
    el('div', { className: 'ops-snorlax' }, [
      snorlax.canvas,
      snorlax.word,
      el('div', { className: 'ops-meter', 'aria-hidden': 'true' }, snorlax.meter),
      el('p', { className: 'ops-noise-field' }, [
        el('label', { for: 'noise-meter', text: 'Noise Meter' }),
        snorlax.slider
      ]),
      snorlax.status
    ])
  ]);
}

// --- The page ------------------------------------------------------------------

async function render() {
  const professor = await currentProfessor();
  if (!professor) {
    gate.replaceChildren(el('p', { className: 'notice notice-problem' }, [
      el('span', { text: 'Sign in first. ' }),
      el('a', { href: 'index.html', text: 'Professor tools' })
    ]));
    return;
  }

  gate.replaceChildren();
  app.replaceChildren(timersPanel(), snorlaxPanel());
  addTimer();
  setLevel(0);
}

render();
