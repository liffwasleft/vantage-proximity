import './site.js';

const form = document.querySelector('#sim-controls');
const fields = form.elements;
const road = document.querySelector('#road');
const traffic = document.querySelector('#traffic');
const sound = document.querySelector('#sound');
const pause = document.querySelector('#pause');
const list = document.querySelector('#events');

const tiers = [
  { label: 'Clear', brightness: 0, hz: 0 },
  { label: 'Caution', brightness: 30, hz: 2 },
  { label: 'Warning', brightness: 60, hz: 3 },
  { label: 'Urgent', brightness: 90, hz: 5 },
];
const presets = {
  clear: [30, 160, 0, 'right', 'car', 'combined', 'stationary', 'day'],
  left: [25, 50, 0, 'left', 'car', 'blind', 'stationary', 'day'],
  overtaking: [30, 150, 0, 'right', 'motorcycle', 'blind', 'overtaking', 'day'],
  rear: [22, 25, 0, 'rear', 'truck', 'combined', 'stationary', 'day'],
  turn: [15, 25, -20, 'rear_left', 'car', 'combined', 'stationary', 'night'],
  pedestrian: [12, 170, 0, 'right', 'car', 'pedestrian', 'stationary', 'day'],
};
const positions = {
  left: [16, 35], right: [84, 35], rear: [50, 67],
  rear_left: [25, 63], rear_right: [75, 63],
};

let audio;
let lastSignal = '';
let lastNoteAt = 0;

function evaluate() {
  const distance = Number(fields.distance.value);
  const speed = Number(fields.speed.value);
  const steering = Number(fields.steering.value);
  const direction = fields.direction.value;
  const tier = fields.mode.value === 'pedestrian' || distance > 100 ? 0
    : distance > 60 ? 1 : distance > 30 ? 2 : 3;
  const pedestrianEnabled = fields.mode.value !== 'blind';
  const pedestrian = pedestrianEnabled && speed >= 5 && speed <= 20;
  const left = direction === 'rear' || direction.includes('left');
  const right = direction === 'rear' || direction.includes('right');
  const conflict = tier && ((direction.includes('left') && steering <= -8) || (direction.includes('right') && steering >= 8));
  return { distance, speed, steering, direction, tier, pedestrian, pedestrianEnabled, left, right, conflict };
}

function addEvent(message) {
  const entry = document.createElement('li');
  entry.textContent = message;
  list.prepend(entry);
  if (list.children.length > 8) list.lastElementChild.remove();
}

function render() {
  const state = evaluate();
  const level = tiers[state.tier];
  form.querySelector('[for="sim-speed"]').value = state.speed + ' km/h';
  form.querySelector('[for="sim-distance"]').value = state.distance + ' cm';
  form.querySelector('[for="sim-steering"]').value = state.steering + '°';
  document.querySelector('#distance-tag').textContent = state.distance + ' cm';
  road.className = 'road ' + fields.weather.value;
  traffic.src = fields.vehicle.value === 'motorcycle' ? '/assets/scooter.webp' : fields.vehicle.value === 'truck' ? '/assets/truck.webp' : '/assets/car.webp';
  traffic.alt = fields.vehicle.selectedOptions[0].textContent;
  traffic.style.scale = fields.vehicle.value === 'truck' ? '1.2' : '1';
  const [x, y] = positions[state.direction];
  const offset = (state.distance - 20) / 180;
  traffic.style.left = (x + (x - 50) * offset * .15) + '%';
  traffic.style.top = (y + (y > 50 ? 10 : -9) * offset) + '%';

  for (const sign of document.querySelectorAll('[data-led]')) {
    const active = Boolean(state.tier && state[sign.dataset.led]);
    sign.classList.toggle('active', active);
    sign.style.setProperty('--period', (level.hz ? 500 / level.hz : 0) + 'ms');
    sign.style.filter = active ? 'brightness(' + (0.58 + level.brightness / 100) + ')' : '';
  }
  document.querySelector('#tier').textContent = state.tier
    ? 'Tier ' + state.tier + ' · ' + level.label
    : state.pedestrian ? 'Pedestrian cue' : 'Clear';
  document.querySelector('#zone').textContent = state.tier
    ? 'Zone: ' + state.direction.replace('_', ' ') + ' · ' + level.brightness + '% · ' + level.hz + ' Hz'
    : 'Zones clear';
  document.querySelector('#buzzer').textContent = state.tier || state.pedestrian ? 'Buzzer active' : 'Buzzer idle';
  document.querySelector('#conflict').textContent = state.conflict ? 'Turning conflict' : '';
  document.querySelector('#pedestrian-state').textContent = state.pedestrianEnabled
    ? 'Pedestrian cue: ' + (state.pedestrian ? 'active' : state.speed < 5 ? 'standby' : 'idle') : '';

  const nextSignal = [state.tier, state.pedestrian, state.tier && state.direction, Boolean(state.conflict)].join('/');
  if (lastSignal && nextSignal !== lastSignal) {
    addEvent(state.tier ? 'Tier ' + state.tier + ' · ' + state.direction.replace('_', ' ') + ' · ' + state.distance + ' cm'
      + (state.conflict ? ' · turning conflict' : '') : state.pedestrian ? 'Low-speed pedestrian cue activated' : 'All zones clear');
  }
  lastSignal = nextSignal;
}

form.addEventListener('input', render);
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', () => requestAnimationFrame(render));
for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const values = presets[button.dataset.preset];
    ['speed', 'distance', 'steering', 'direction', 'vehicle', 'mode', 'motion', 'weather'].forEach((key, index) => {
      fields[key].value = values[index];
    });
    render();
  });
}
for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    const showRoad = button.dataset.view === 'road';
    road.hidden = !showRoad;
    document.querySelector('#rider').hidden = showRoad;
    for (const item of document.querySelectorAll('[data-view]')) item.setAttribute('aria-pressed', String(item === button));
  });
}
pause.addEventListener('click', () => {
  const isPaused = pause.getAttribute('aria-pressed') === 'false';
  pause.setAttribute('aria-pressed', String(isPaused));
  pause.textContent = isPaused ? 'Resume motion' : 'Pause motion';
});
sound.addEventListener('click', async () => {
  const enabled = sound.getAttribute('aria-pressed') === 'false';
  try {
    if (enabled) {
      audio ??= new AudioContext();
      await audio.resume();
    } else if (audio) {
      await audio.suspend();
    }
    sound.setAttribute('aria-pressed', String(enabled));
    sound.textContent = enabled ? 'Sound on' : 'Sound off';
  } catch {
    sound.textContent = 'Sound unavailable';
  }
});
document.querySelector('#clear-log').addEventListener('click', () => list.replaceChildren());

const motion = { stationary: 0, approaching: -4, movingAway: 4, overtaking: -7 };
setInterval(() => {
  const change = motion[fields.motion.value];
  if (!document.hidden && change && pause.getAttribute('aria-pressed') === 'false') {
    const distance = Number(fields.distance.value) + change;
    fields.distance.value = distance < 20 ? 200 : distance > 200 ? 20 : distance;
    render();
  }
  if (!audio || audio.state !== 'running' || document.hidden) return;
  const state = evaluate();
  const rhythm = state.tier ? tiers[state.tier].hz : state.pedestrian ? 1.5 : 0;
  if (!rhythm || audio.currentTime - lastNoteAt < 1 / rhythm) return;
  lastNoteAt = audio.currentTime;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.frequency.value = state.tier ? 850 : 440;
  gain.gain.setValueAtTime(.055, lastNoteAt);
  gain.gain.exponentialRampToValueAtTime(.001, lastNoteAt + .13);
  tone.connect(gain).connect(audio.destination);
  tone.start(lastNoteAt);
  tone.stop(lastNoteAt + .14);
}, 100);
render();
