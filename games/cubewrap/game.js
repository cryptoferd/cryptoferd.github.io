(() => {
  const cubeSize = 50; // The board size can be supplied per mode.
  const growthPerFood = 3;
  const initialLength = 6;
  const tickMs = 98;
  const foodCount = 3;
  const superGrowth = 10;
  const boostMs = 6000;
  const superLifetime = 16000;
  const pulseSpacing = 60;
  const pulseDuration = 215;
  const trailDuration = 2300;
  const waveInterval = 15000;
  const waveWarning = 2600;
  const maxWaveGroups = 42;
  const campaign = [
    {size: 18, goal: 3, groups: 0, span: 0, pace: 1},
    {size: 24, goal: 4, groups: 0, span: 0, pace: 1},
    {size: 32, goal: 5, groups: 0, span: 0, pace: 1},
    {size: 36, goal: 6, groups: 6, span: 3, pace: 1},
    {size: 42, goal: 7, groups: 10, span: 4, pace: 1},
    {size: 48, goal: 8, groups: 15, span: 5, pace: 1},
    {size: 54, goal: 10, groups: 20, span: 6, pace: 1.15},
    {size: 60, goal: 12, groups: 25, span: 7, pace: 1.30}
  ];
  const {axes, scale, add, sub, dot, cross, unit, blend, equal, faces, faceNames, centerOf, cellKey, advance, spawnFood, steering} =
    typeof module !== 'undefined' && module.exports ? require('./core.js') : window.cubewrapCore;

  const nextSuperDelay = random => 12000 + random() * 10000;
  const speedLevel = run => run.stage && run.stage.pace === 1 ? 0 : Math.min(20, Math.floor(run.score / 5));
  const baseSpeed = run => ((100 + speedLevel(run) * 5) / 100) * (run.stage?.pace ?? 1);
  const boosted = run => run.elapsed < run.boostUntil;
  const speed = run => baseSpeed(run) * (boosted(run) ? 1.35 : 1);

  function growthPulse(age, segment) {
    const progress = (age - segment * pulseSpacing) / pulseDuration;
    return progress > 0 && progress < 1 ? Math.sin(progress * Math.PI) ** 2 : 0;
  }

  function createRun(size, random = Math.random, mode = 'endless', stageIndex = 0) {
    const [right, up, n] = axes;
    const middle = Math.floor(size / 2);
    const body = Array.from({length: Math.min(initialLength, size)}, (_, i) => ({
      p: [Math.max(Math.min(initialLength - 1, size - 1), middle - 4) - i, middle + (size > 2 ? 1 : 0), size - 1],
      n, right, up, direction: right
    }));
    const front = body[0];
    const food = {...front, p: [Math.min(size - 1, front.p[0] + 8), front.p[1], size - 1]};
    const occupied = new Set(body.map(cellKey));
    const run = {
      size, mode, stageIndex, stage: mode === 'levels' ? campaign[stageIndex] : null,
      body, occupied, foods: occupied.has(cellKey(food)) ? [] : [food],
      superFood: null, nextSuper: nextSuperDelay(random), superExpires: 0, boostUntil: 0,
      obstacleGroups: [], obstacles: new Set(), pendingWave: null, wave: 1, waveAt: waveInterval, crashReason: '',
      elapsed: 0, score: 0, growth: 0, queued: [], phase: 'ready'
    };
    fillFood(run, random);
    if (mode === 'obstacles') setHazards(run, makeHazards(run, 7, 4, random));
    if (run.stage?.groups) setHazards(run, makeHazards(run, run.stage.groups, run.stage.span, random));
    return run;
  }

  function foodReservations(run) {
    return [
      ...run.foods, ...run.obstacleGroups.flat(), ...(run.pendingWave?.incoming.flat() ?? []),
      ...(run.superFood ? [run.superFood] : [])
    ];
  }

  function distanceFromHead(run, cell) {
    const offset = sub(centerOf(cell, run.size), centerOf(run.body[0], run.size));
    return Math.hypot(...offset);
  }

  function makeHazards(run, count, span, random) {
    const excluded = new Set([...run.occupied, ...foodReservations(run).map(cellKey)]);
    const groups = [];
    const faceOffset = Math.floor(random() * faces.length);
    for (let attempt = 0; groups.length < count && attempt < count * 45; attempt++) {
      const n = faces[(faceOffset + attempt) % faces.length];
      const normalAxis = n.findIndex(Boolean);
      const across = [0, 1, 2].filter(axis => axis !== normalAxis);
      const line = across[Math.floor(random() * 2)];
      const p = [0, 0, 0];
      p[normalAxis] = n[normalAxis] > 0 ? run.size - 1 : 0;
      for (const axis of across) {
        // Keep barriers away from seams so each face retains clear entry and exit lanes.
        p[axis] = 2 + Math.floor(random() * (run.size - (axis === line ? span : 1) - 3));
      }
      const group = Array.from({length: span}, (_, i) => ({p: add(p, scale(axes[line], i)), n}));
      if (group.some(cell => excluded.has(cellKey(cell)) || distanceFromHead(run, cell) < 10)) continue;
      group.forEach(cell => excluded.add(cellKey(cell)));
      groups.push(group);
    }
    return groups;
  }

  function setHazards(run, groups) {
    run.obstacleGroups = groups;
    run.obstacles = new Set(groups.flat().map(cellKey));
  }

  function advanceHazards(run, random = Math.random) {
    if (run.mode !== 'obstacles') return null;
    if (run.pendingWave && run.elapsed >= run.waveAt) {
      const {kept, incoming} = run.pendingWave;
      const safe = incoming.filter(group => group.every(cell =>
        !run.occupied.has(cellKey(cell)) && distanceFromHead(run, cell) >= 5
      ));
      // A warning the snake blocks is cancelled. Keep old barriers as needed so the wave never shrinks.
      const minimum = Math.max(0, run.obstacleGroups.length - kept.length - safe.length);
      const holdovers = run.obstacleGroups.filter(group => !kept.includes(group)).slice(0, minimum);
      setHazards(run, [...kept, ...safe, ...holdovers]);
      run.pendingWave = null;
      run.wave++;
      run.waveAt = run.elapsed + waveInterval;
      return 'wave-live';
    }
    if (!run.pendingWave && run.elapsed >= run.waveAt - waveWarning) {
      const kept = run.obstacleGroups.filter((_, index) => (index + run.wave) % 3 !== 0);
      const target = Math.min(maxWaveGroups, 7 + run.wave * 3);
      const span = Math.min(8, 4 + Math.floor(run.wave / 2));
      run.pendingWave = {kept, incoming: makeHazards(run, target - kept.length, span, random)};
      return 'wave-warning';
    }
    return null;
  }

  function fillFood(run, random) {
    while (run.foods.length < foodCount) {
      const cell = spawnFood(run.size, run.occupied, random, foodReservations(run));
      if (!cell) return;
      run.foods.push(cell);
    }
  }

  function advanceClock(run, dt, random = Math.random) {
    run.elapsed += dt;
    if (run.superFood && run.elapsed >= run.superExpires) {
      run.superFood = null;
      run.nextSuper = run.elapsed + nextSuperDelay(random);
      fillFood(run, random);
    }
    if (!run.superFood && run.elapsed >= run.nextSuper) {
      run.superFood = spawnFood(run.size, run.occupied, random, foodReservations(run));
      run.superExpires = run.elapsed + superLifetime;
      run.nextSuper = run.elapsed + nextSuperDelay(random);
      if (run.superFood) return 'super-spawn';
    }
    return null;
  }

  function tick(run, random = Math.random) {
    const head = run.body[0];
    let direction = head.direction;
    while (run.queued.length) {
      const candidate = steering(head, run.queued.shift());
      if (dot(candidate, direction) === 0) {
        direction = candidate;
        break;
      }
    }
    const next = advance(head, direction, run.size);
    const key = cellKey(next);
    const foodIndex = run.foods.findIndex(food => cellKey(food) === key);
    const eatsSuper = run.superFood && cellKey(run.superFood) === key;
    const grows = run.growth > 0 || foodIndex >= 0 || eatsSuper;
    const tailKey = cellKey(run.body.at(-1));
    if (run.obstacles.has(key) || run.occupied.has(key) && (grows || key !== tailKey)) {
      run.phase = 'over';
      run.crashReason = run.obstacles.has(key) ? 'obstacle' : 'tail';
      return 'crash';
    }

    if (!grows) {
      run.body.pop();
      run.occupied.delete(tailKey);
    }
    run.body.unshift(next);
    run.occupied.add(key);
    let event = null;
    if (eatsSuper || foodIndex >= 0) {
      const previousLevel = speedLevel(run);
      run.score++;
      if (eatsSuper) {
        run.superFood = null;
        run.nextSuper = run.elapsed + nextSuperDelay(random);
        run.boostUntil = run.elapsed + boostMs;
        run.growth += superGrowth;
        event = 'super';
      } else {
        run.foods.splice(foodIndex, 1);
        run.growth += growthPerFood;
        event = speedLevel(run) > previousLevel ? 'level' : 'eat';
      }
    }
    if (grows) run.growth--;
    fillFood(run, random);
    if (run.stage && run.score >= run.stage.goal) run.phase = 'cleared';
    else if (run.body.length === 6 * run.size * run.size - run.obstacles.size) run.phase = 'won';
    return event;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {advance, advanceClock, advanceHazards, campaign, createRun, tick, steering, spawnFood, cellKey, faces, speed, baseSpeed, growthPulse};
    return;
  }

  const canvas = document.querySelector('#field');
  const ctx = canvas.getContext('2d');
  const byId = id => document.getElementById(id);
  const action = byId('action');
  const pause = byId('pause');
  const sound = byId('sound');
  const arena = canvas.closest('.arena');
  const audio = window.cubewrapAudio;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const modeButtons = [...document.querySelectorAll('[data-mode]')];
  const playIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m8 5 11 7-11 7Z"/></svg>';
  const pauseIcon = pause.innerHTML;
  let run = createRun(cubeSize);
  let best = 0;
  let muted = false;
  let campaignCheckpoint = 0;
  let campaignCleared = false;
  let choosingLevel = false;
  try { best = Number(localStorage.getItem('cubewrap-best')) || 0; } catch {}
  try { muted = localStorage.getItem('cubewrap-muted') === 'true'; } catch {}
  try {
    const saved = Number(localStorage.getItem('cubewrap-checkpoint'));
    if (Number.isInteger(saved) && campaign[saved]) campaignCheckpoint = saved;
    campaignCleared = localStorage.getItem('cubewrap-campaign-cleared') === 'true';
  } catch {}
  let motion = 0;
  let previousBody = run.body;
  let particles = [];
  let effects = [];
  let born = new WeakMap();
  let effectTime = 0;
  let crashAt = null;
  let noticeUntil = 0;
  let growthWaves = [];
  let litTiles = new Map();
  let width = 0, height = 0, pixelRatio = 1;
  let lastFrame = 0;
  let camera = {};

  function resetCamera() {
    const head = run.body[0];
    camera = {normal: head.n, right: head.right, focus: scale(centerOf(head, run.size), .24)};
  }

  function updateSound() {
    sound.setAttribute('aria-pressed', String(muted));
    sound.setAttribute('aria-label', muted ? 'Unmute soundtrack and effects' : 'Mute soundtrack and effects');
    audio.setMuted(muted);
  }

  function bestKey() {
    if (run.stage) return 'cubewrap-best-level-' + (run.stageIndex + 1);
    return run.mode === 'obstacles' ? 'cubewrap-best-obstacles' : 'cubewrap-best';
  }

  function saveCheckpoint(index) {
    campaignCheckpoint = index;
    try { localStorage.setItem('cubewrap-checkpoint', String(index)); } catch {}
  }

  function paintMode(mode) {
    for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }

  function openLevelSelect() {
    if (run.phase === 'playing') togglePause();
    choosingLevel = true;
    paintMode('levels');
    byId('game-layout').hidden = true;
    byId('level-select').hidden = false;
    pause.disabled = true;
    const cleared = campaignCleared ? campaign.length : campaignCheckpoint;
    byId('level-summary').textContent = cleared + ' / ' + campaign.length + ' cleared';
    const cards = campaign.map((stage, index) => {
      const card = document.createElement('button');
      const locked = !campaignCleared && index > campaignCheckpoint;
      card.type = 'button';
      card.className = 'level-card';
      card.disabled = locked;
      const status = index < cleared ? 'Cleared' : locked ? 'Locked' : 'Unlocked';
      card.innerHTML = '<span class="level-status">' + status + '</span><strong>Level ' + (index + 1) +
        '</strong><span class="level-stats"><span>Cube <b>' + [stage.size, stage.size, stage.size].join(' × ') +
        '</b></span><span>Food goal <b>' + stage.goal + '</b></span></span>';
      card.dataset.status = status.toLowerCase();
      card.addEventListener('click', () => restart('levels', index));
      return card;
    });
    byId('level-grid').replaceChildren(...cards);
    byId('level-heading').focus();
  }

  function updateObjective() {
    const objective = byId('objective');
    const show = run.stage || run.mode === 'obstacles';
    objective.hidden = !show;
    if (!show) return;
    const isWarning = Boolean(run.pendingWave);
    const label = run.stage ? 'Level ' + (run.stageIndex + 1) + ' / ' + campaign.length : 'Wave ' + run.wave;
    const counter = run.stage ? run.score + ' / ' + run.stage.goal + ' food' :
      'Shift in ' + Math.max(0, Math.ceil((run.waveAt - run.elapsed) / 1000)) + 's';
    if (byId('objective-label').textContent !== label) byId('objective-label').textContent = label;
    if (byId('objective-counter').textContent !== counter) byId('objective-counter').textContent = counter;
    objective.classList.toggle('warning', isWarning);
  }

  function updateHud() {
    const head = run.body[0];
    byId('face').textContent = faceNames[faces.findIndex(face => equal(face, head.n))];
    byId('score').textContent = run.score;
    byId('best').textContent = best;
    byId('length').textContent = run.body.length;
    byId('dims').textContent = [run.size, run.size, run.size].join(' × ');
    byId('speed').textContent = speed(run).toFixed(2) + '×';
    byId('tempo').textContent = Math.round(audio.bpm * speed(run)) + ' BPM';
    byId('speed-meter').value = speedLevel(run) * 5;
    const fixedPace = run.stage?.pace === 1;
    byId('speed-meter').hidden = fixedPace;
    byId('speed-step').textContent = fixedPace ? 'Level pace' :
      speedLevel(run) === 20 ? 'Max base speed' : (5 - run.score % 5) + ' to next increase';
    const lastStage = run.stageIndex === campaign.length - 1;
    pause.disabled = run.phase !== 'playing' && run.phase !== 'paused';
    pause.innerHTML = run.phase === 'paused' ? playIcon : pauseIcon;
    pause.setAttribute('aria-label', run.phase === 'paused' ? 'Resume game' : 'Pause game');
    const messages = {
      ready: run.stage
        ? ['Level ' + (run.stageIndex + 1), 'Eat ' + run.stage.goal + ' food cubes to advance' + (run.stage.groups ? '. Avoid red barriers.' : '.'), 'Play']
        : run.mode === 'obstacles'
          ? ['Obstacle Endless', 'Dodge red barriers. Outlines warn you before the next wave.', 'Play']
          : ['Lock in.', 'Press any direction key to start.', 'Play'],
      paused: ['Paused', 'Press P or Esc to resume.', 'Resume'],
      over: ['Wipeout', run.crashReason === 'obstacle' ? 'You hit a barrier.' : 'You hit your tail.', run.stage ? 'Retry level' : 'Play again'],
      won: ['Cube filled', 'You covered all six faces.', 'Play again'],
      cleared: lastStage
        ? ['Campaign cleared', 'You completed all ' + campaign.length + ' levels.', 'Level select']
        : ['Level cleared', 'Level ' + (run.stageIndex + 2) + ' unlocked.', 'Next level']
    };
    const message = run.phase === 'over' && crashAt !== null && effectTime - crashAt < 720 ? null : messages[run.phase];
    byId('dialog').hidden = !message;
    if (message) {
      byId('status-title').textContent = message[0];
      byId('status-detail').textContent = message[1];
      action.textContent = message[2];
    }
    updateObjective();
  }

  function updateBoost() {
    const active = boosted(run) && (run.phase === 'playing' || run.phase === 'paused');
    byId('boost').hidden = !active;
    byId('boost-meter').hidden = !active;
    byId('boost-meter').value = Math.max(0, run.boostUntil - run.elapsed);
    arena.classList.toggle('boosting', active);
  }

  function begin() {
    run.phase = 'playing';
    const head = run.body[0];
    litTiles.set(cellKey(head), {cell: head, time: effectTime});
    audio.setPlaying(true);
    lastFrame = performance.now();
    updateHud();
  }

  function restart(mode = run.mode, index = run.stageIndex) {
    choosingLevel = false;
    byId('level-select').hidden = true;
    byId('game-layout').hidden = false;
    const size = mode === 'levels' ? campaign[index].size : cubeSize;
    run = createRun(size, Math.random, mode, index);
    best = 0;
    try { best = Number(localStorage.getItem(bestKey())) || 0; } catch {}
    paintMode(mode);
    byId('choose-level').hidden = mode !== 'levels';
    byId('hazard-legend').hidden = mode !== 'obstacles' && !run.stage?.groups;
    byId('restart-label').textContent = run.stage ? 'Restart level' : 'Restart run';
    byId('pace-help').textContent = run.stage?.pace === 1 ? '' : 'Every 5 pickups turns up the speed.';
    previousBody = run.body;
    motion = 0;
    effectTime = 0;
    crashAt = null;
    particles = [];
    effects = [];
    born = new WeakMap();
    growthWaves = [];
    litTiles.clear();
    noticeUntil = 0;
    byId('event').hidden = true;
    audio.reset();
    resetCamera();
    updateHud();
    updateBoost();
    if (mode === 'levels') action.focus();
  }

  function togglePause() {
    if (run.phase === 'paused') begin();
    else if (run.phase === 'playing') {
      run.phase = 'paused';
      run.queued.length = 0;
      audio.setPlaying(false);
      updateHud();
    }
  }

  function steer(input) {
    if (run.phase === 'ready') begin();
    if (run.phase !== 'playing' || run.queued.length === 2 || run.queued.at(-1) === input) return;
    const head = run.body[0];
    const direction = steering(head, input);
    if (run.queued.length || dot(direction, head.direction) === 0) run.queued.push(input);
  }

  const controls = {
    arrowup: 'up', w: 'up', arrowleft: 'left', a: 'left',
    arrowdown: 'down', s: 'down', arrowright: 'right', d: 'right'
  };
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (choosingLevel && key !== 'm') return;
    if (Object.hasOwn(controls, key)) {
      event.preventDefault();
      if (!event.repeat) steer(controls[key]);
    } else if (!event.repeat && (key === 'p' || key === 'escape')) togglePause();
    else if (!event.repeat && key === 'm') toggleSound();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && run.phase === 'playing') togglePause();
  });
  action.addEventListener('click', () => {
    if (run.phase === 'cleared') {
      const nextIndex = run.stageIndex + 1;
      if (nextIndex === campaign.length) openLevelSelect();
      else restart('levels', nextIndex);
      return;
    }
    if (run.phase === 'over' || run.phase === 'won') restart();
    begin();
  });
  pause.addEventListener('click', togglePause);
  function toggleSound() {
    muted = !muted;
    try { localStorage.setItem('cubewrap-muted', String(muted)); } catch {}
    updateSound();
  }
  sound.addEventListener('click', toggleSound);
  byId('restart').addEventListener('click', () => restart());
  byId('choose-level').addEventListener('click', openLevelSelect);
  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      if (button.dataset.mode === 'levels') openLevelSelect();
      else if (choosingLevel || button.dataset.mode !== run.mode) restart(button.dataset.mode, 0);
    });
  }
  document.querySelectorAll('[data-steer]').forEach(button =>
    button.addEventListener('click', () => steer(button.dataset.steer))
  );
  let swipeStart;
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    swipeStart = [event.clientX, event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointercancel', () => { swipeStart = null; });
  canvas.addEventListener('pointerup', event => {
    if (!swipeStart || !event.isPrimary) return;
    const [x, y] = swipeStart;
    swipeStart = null;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    if (Math.hypot(dx, dy) < 18) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }
  new ResizeObserver(resize).observe(canvas);

  function path(points, closed = false) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    if (closed) ctx.closePath();
  }

  function square(center, u, v, half) {
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) =>
      add(center, add(scale(u, i * half), scale(v, j * half)))
    );
  }

  function tangentAxes(normal) {
    return axes.filter(axis => dot(axis, normal) === 0);
  }

  function announce(message, type) {
    const notice = byId('event');
    notice.textContent = message;
    notice.dataset.type = type;
    notice.hidden = false;
    noticeUntil = effectTime + (type === 'super-spawn' ? 2500 : 1450);
  }

  function burst(cell, type) {
    const origin = add(centerOf(cell, run.size), scale(cell.n, .8));
    const color = type === 'super' ? '#ff59d6' : type === 'crash' ? '#d5ff72' : '#ffc66b';
    const duration = type === 'crash' ? 720 : type === 'super' ? 660 : 420;
    effects.push({origin, color, start: effectTime, duration});
    const count = reducedMotion.matches ? 4 : type === 'super' || type === 'crash' ? 42 : 16;
    const [u, v] = tangentAxes(cell.n);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (type === 'eat' ? 8 : 17) * (.35 + Math.random() * .65);
      const radial = add(scale(u, Math.cos(angle)), scale(v, Math.sin(angle)));
      particles.push({
        origin, color, start: effectTime, duration: duration * (.55 + Math.random() * .45),
        direction: scale(add(radial, scale(cell.n, .14 + Math.random() * .55)), velocity),
        size: .13 + Math.random() * .33
      });
    }
  }

  function showTickEvent(name) {
    if (!name) return;
    audio.cue(name);
    if (name === 'crash') {
      crashAt = effectTime;
      burst(run.body[0], name);
      announce('SIGNAL LOST', name);
      return;
    }
    growthWaves.push({
      time: effectTime, segments: run.body.length + run.growth,
      strength: name === 'super' ? .78 : .58
    });
    burst(run.body[0], name);
    announce(name === 'super' ? 'OVERDRIVE  +10' : name === 'level' ? '+5% SPEED  /  +3' : '+3', name);
  }

  function render(dt) {
    if (!width || !height) return;
    const head = run.body[0];
    const damping = 1 - Math.exp(-dt / 138);
    camera.normal = blend(camera.normal, head.n, damping);
    camera.right = blend(camera.right, head.right, damping);
    const smoothStep = Math.min(1, motion);
    const headPosition = blend(centerOf(previousBody[0], run.size), centerOf(head, run.size), smoothStep);
    camera.focus = blend(camera.focus, scale(headPosition, .24), damping);
    const normal = unit(camera.normal);
    const right = unit(sub(camera.right, scale(normal, dot(camera.right, normal))));
    const up = cross(normal, right);
    const viewingOffset = add(scale(normal, 2.76), add(scale(right, -.83), scale(up, .69)));
    const eye = add(camera.focus, scale(viewingOffset, run.size));
    const look = unit(sub(camera.focus, eye));
    const screenRight = unit(cross(look, up));
    const screenUp = cross(screenRight, look);
    const activeBoost = boosted(run) && run.phase !== 'over';
    const reduced = reducedMotion.matches;
    const lighting = reduced ? {kick: 0, snare: 0, drop: 0} : audio.lighting();
    const slowCycle = reduced ? 0 : Math.sin(effectTime / 3550);
    const cyanHue = 187 + slowCycle * 22;
    const violetHue = (activeBoost ? 321 : 267) + slowCycle * 18;
    const glow = lighting.kick * .13 + lighting.snare * .08 + lighting.drop * .12;
    const crashAge = crashAt === null ? 0 : effectTime - crashAt;
    const crashShake = crashAt !== null && !reducedMotion.matches ? Math.max(0, 1 - crashAge / 250) * 5 : 0;
    const focal = Math.min(width, height * .96) * (activeBoost && !reducedMotion.matches ? 1.57 : 1.63);
    const centerX = width / 2 + Math.sin(crashAge * .12) * crashShake;
    const centerY = height * .465 + Math.cos(crashAge * .15) * crashShake;
    const project = position => {
      const relative = sub(position, eye);
      const depth = Math.max(1, dot(relative, look));
      return [centerX + dot(relative, screenRight) * focal / depth, centerY - dot(relative, screenUp) * focal / depth, depth];
    };

    const background = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(width, height) * .67);
    background.addColorStop(0, 'hsl(' + violetHue + ' 42% ' + (15 + 11 * glow) + '%)');
    background.addColorStop(.63, '#110d20');
    background.addColorStop(1, '#060710');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 5; i++) {
      const phase = reduced ? i : effectTime / (2350 + i * 320) + i * 2.34;
      const sourceX = width * (.05 + i * .225);
      const sourceY = i % 2 ? height * .89 : height * .11;
      const targetX = centerX + width * .59 * Math.sin(phase);
      const targetY = i % 2 ? height * .04 : height * .94;
      const spread = (width * .085 + 10) * (1 + glow);
      const hue = i % 2 ? cyanHue : violetHue + 22;
      const intensity = reduced ? .057 : .072 + (i % 2 ? lighting.kick : lighting.snare) * .088 + lighting.drop * .1;
      const beam = ctx.createLinearGradient(sourceX, sourceY, targetX, targetY);
      beam.addColorStop(0, 'hsla(' + hue + ', 96%, 61%, ' + intensity + ')');
      beam.addColorStop(1, 'hsla(' + hue + ', 97%, 58%, 0)');
      path([[sourceX - 3, sourceY], [sourceX + 3, sourceY], [targetX + spread, targetY], [targetX - spread, targetY]], true);
      ctx.fillStyle = beam;
      ctx.fill();
      path([[sourceX - 3, sourceY], [sourceX + 3, sourceY]]);
      ctx.strokeStyle = 'hsla(' + hue + ', 96%, 69%, ' + (intensity * 3) + ')';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (run.phase === 'playing' && !reduced) {
      ctx.lineWidth = 1;
      for (let i = 0; i < 40; i++) {
        const angle = i * 2.39996;
        const travel = (run.elapsed / (activeBoost ? 490 : 1020) + i * .618) % 1;
        const distance = .34 + travel * .65;
        const x = Math.cos(angle) * width * distance, y = Math.sin(angle) * height * distance;
        const tail = activeBoost ? .93 : .98;
        path([[centerX + x * tail, centerY + y * tail], [centerX + x, centerY + y]]);
        const alpha = .09 + glow * (activeBoost ? .97 : .52);
        ctx.strokeStyle = 'hsla(' + (i % 2 ? cyanHue : violetHue) + ', 94%, 69%, ' + alpha + ')';
        ctx.stroke();
      }
    }

    const half = run.size / 2;
    const floor = scale(up, -(half + 14));
    const pitch = run.size / 5;
    ctx.lineWidth = 1;
    for (let i = -13; i <= 13; i++) {
      const opacity = (.16 + glow * .6) * (1 - Math.abs(i) / 14);
      ctx.strokeStyle = 'hsla(' + (i % 5 === 0 ? cyanHue : violetHue) + ', 88%, 66%, ' + opacity + ')';
      for (const [a, b] of [[right, normal], [normal, right]]) {
        const lineCenter = add(floor, scale(a, i * pitch));
        const start = project(add(lineCenter, scale(b, -pitch * 12)));
        const end = project(add(lineCenter, scale(b, pitch * 12)));
        if (start[2] > 3 && end[2] > 3) {
          path([start, end]);
          ctx.stroke();
        }
      }
    }
    const shadow = project(floor);
    ctx.save();
    ctx.translate(shadow[0], shadow[1]);
    ctx.scale(1, .24);
    const shadowRadius = focal * half * 1.7 / shadow[2];
    const shadowFill = ctx.createRadialGradient(0, 0, 0, 0, 0, shadowRadius);
    shadowFill.addColorStop(0, '#080312d9');
    shadowFill.addColorStop(1, '#08031200');
    ctx.fillStyle = shadowFill;
    ctx.fillRect(-shadowRadius, -shadowRadius, shadowRadius * 2, shadowRadius * 2);
    ctx.restore();

    const geometry = faces.map(n => {
      const center = scale(n, half);
      return {n, center, tangent: tangentAxes(n), near: dot(sub(eye, center), n) > 0, depth: project(center)[2]};
    }).sort((a, b) => b.depth - a.depth);

    for (const face of geometry) {
      const [u, v] = face.tangent;
      const corners = square(face.center, u, v, half).map(project);
      const hue = Math.abs(dot(face.n, right)) > .58 ? cyanHue : violetHue;
      path(corners, true);
      ctx.fillStyle = 'hsla(' + hue + ', 60%, 52%, ' + (face.near ? .15 + glow * .20 : .052) + ')';
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Each pair of seams shades one-cell-wide tiles. Batch the projected paths per material.
      const layers = face.near
        ? [[0, 1, 'rgba(4,5,15,.38)', 1.25], [.11, 1, 'hsla(' + hue + ', 81%, 72%, .22)', .72],
          [0, 5, 'hsla(' + hue + ', 82%, 76%, .21)', .74]]
        : [[0, 5, 'hsla(' + hue + ', 76%, 67%, .12)', .7]];
      for (const [offset, stride, color, lineWidth] of layers) {
        ctx.beginPath();
        for (let i = stride; i < run.size; i += stride) {
          for (const [a, b] of [[u, v], [v, u]]) {
            const center = add(face.center, scale(a, i - half + offset));
            const start = project(add(center, scale(b, -half)));
            const end = project(add(center, scale(b, half)));
            ctx.moveTo(start[0], start[1]);
            ctx.lineTo(end[0], end[1]);
          }
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
      ctx.restore();
      path(corners, true);
      if (face.near && !reduced) {
        ctx.strokeStyle = 'hsla(' + hue + ', 96%, 63%, ' + (.12 + glow * .55) + ')';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.strokeStyle = 'hsla(' + hue + ', 86%, 76%, ' + (face.near ? .72 + glow * .35 : .20) + ')';
      ctx.lineWidth = face.near ? 1.3 : .8;
      ctx.stroke();
    }

    function tile(cell, color, opacity, tileSize = .47) {
      const surface = centerOf(cell, run.size);
      const [u, v] = tangentAxes(cell.n);
      const near = dot(sub(eye, surface), cell.n) > 0;
      path(square(add(surface, scale(cell.n, .016)), u, v, tileSize).map(project), true);
      ctx.globalAlpha = opacity * (near ? 1 : .35);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = .9;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function barrier({group, position, near, type}) {
      const pending = type === 'warning';
      const first = group[0];
      const span = sub(group.at(-1).p, first.p);
      const halfWidths = span.map((value, i) => first.n[i] ? .31 : .46 + Math.abs(value) / 2);
      const center = add(position, scale(first.n, .33));
      const outline = pending ? '#ff936e' : '#ff6078';
      const lit = pending && !reduced ? .66 + .27 * Math.sin(effectTime / 105) : 1;
      const surfaces = faces.flatMap(n => {
        const normalAxis = n.findIndex(Boolean);
        const location = add(center, scale(n, halfWidths[normalAxis]));
        if (dot(sub(eye, location), n) < 0) return [];
        return [{n, location, depth: project(location)[2]}];
      }).sort((a, b) => b.depth - a.depth);
      for (const {n, location} of surfaces) {
        const [u, v] = tangentAxes(n).map(axis => scale(axis, halfWidths[axis.findIndex(Boolean)]));
        path(square(location, u, v, 1).map(project), true);
        const top = equal(n, first.n);
        ctx.globalAlpha = (near ? 1 : .52) * lit;
        ctx.fillStyle = pending ? 'rgba(255,96,82,.15)' : top ? '#632133' : '#311021';
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = top ? 1.3 : .85;
        if (pending) ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (near && !pending) {
        const along = unit(span);
        const across = cross(first.n, along);
        const top = add(center, scale(first.n, .33));
        ctx.strokeStyle = '#ff92a0';
        ctx.lineWidth = 1.25;
        ctx.globalAlpha = .83;
        for (let i = 0; i < group.length; i++) {
          const stripe = add(top, scale(along, i - (group.length - 1) / 2));
          path([project(add(stripe, add(scale(across, -.32), scale(along, -.26)))),
            project(add(stripe, add(scale(across, .32), scale(along, .26))))]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    for (const {cell, time} of litTiles.values()) {
      const fade = Math.max(0, 1 - (effectTime - time) / trailDuration);
      tile(cell, activeBoost ? '#ff79dc' : '#a6ffdc', fade ** 1.4 * (.51 + glow * .32));
    }

    function block({cell, type, index, position}) {
      const isSuper = type === 'super', isFood = type === 'food' || isSuper, isHead = type === 'head';
      const [u, v] = tangentAxes(cell.n);
      let surface = position;
      const hidden = dot(sub(eye, surface), cell.n) < 0;
      let offset = isFood ? .7 : .47;
      let stretch = 1;
      let fade = 1;
      let swell = 0;
      const animationTime = effectTime;
      if (isFood) {
        const age = effectTime - (born.get(cell) ?? -1000);
        const emergence = reduced ? 1 : Math.min(1, age / 530);
        const rising = emergence ** 2 * (3 - 2 * emergence);
        offset = -.38 + (isSuper ? 1.64 : .94) * rising;
        stretch = .12 + .88 * rising;
        if (!reduced) offset += Math.sin(animationTime / 265 + cell.p[0]) * rising * (isSuper ? .19 : .055);
        tile(cell, isSuper ? '#ff72da' : '#ffc15c', .20 + .51 * Math.sin(rising * Math.PI));
        if (rising < 1) {
          const [anchorX, anchorY] = project(surface);
          const [liftX, liftY] = project(add(surface, scale(cell.n, Math.max(0, offset))));
          path([[anchorX, anchorY], [liftX, liftY]]);
          ctx.strokeStyle = isSuper ? '#ff9be5' : '#ffd992';
          ctx.globalAlpha = .3 + rising * .4;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      } else {
        for (const wave of growthWaves) {
          if (index < wave.segments) swell = Math.max(swell, growthPulse(effectTime - wave.time, index) * wave.strength);
        }
        stretch += swell;
        offset += swell * .47;
        if (!reduced) {
          const seed = Math.sin((cell.p[0] + cell.p[1] * 13 + cell.p[2] * 19) * 12.9898);
          const bounce = Math.max(0, Math.sin(animationTime / 85 - index * .84 + seed * .45));
          offset += Math.pow(bounce, 7) * (.12 + (seed + 1) * .1);
          if (index >= previousBody.length) stretch *= .35 + smoothStep * .65;
        }
      }
      if (!isFood && crashAt !== null) {
        const delay = reducedMotion.matches ? 0 : Math.min(380, index * 16);
        const breakProgress = Math.max(0, Math.min(1, (crashAge - delay) / 335));
        if (breakProgress >= 1) return;
        offset += reducedMotion.matches ? 0 : breakProgress * 8;
        surface = add(surface, scale(u, breakProgress * Math.sin(index * 13) * (reducedMotion.matches ? 0 : 5)));
        fade = 1 - breakProgress;
        stretch *= 1 - breakProgress * .8;
      }
      const center = add(surface, scale(cell.n, offset));
      const [x, y, depth] = project(center);
      const size = (isSuper ? .78 : isFood ? .5 : isHead ? .57 : .47) * stretch;

      if (isFood || isHead || swell > .19) {
        const radius = Math.max(10, focal * (isSuper ? 5.4 : isFood ? 3.3 : 2.5) / depth);
        const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
        halo.addColorStop(0, isSuper ? 'rgba(255,66,205,.57)' : isFood ? 'rgba(255,174,85,.43)' : 'rgba(218,255,172,.36)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.globalAlpha = fade * (isFood || isHead ? 1 : swell);
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        ctx.globalAlpha = 1;
      }

      const blockFaces = faces.flatMap(n => {
        const location = add(center, scale(n, size));
        if (dot(sub(eye, location), n) <= 0) return [];
        return [{n, location, depth: project(location)[2]}];
      }).sort((a, b) => b.depth - a.depth);
      for (const {n, location} of blockFaces) {
        const [a, b] = tangentAxes(n);
        const light = dot(n, cell.n);
        path(square(location, a, b, size).map(project), true);
        ctx.fillStyle = isSuper ? (light === 1 ? '#ffd8f6' : '#ff65d7') :
          isFood ? (light === 1 ? '#ffda94' : '#df8643') :
          (light === 1 ? (isHead || swell > .24 ? '#edffd5' : '#d4efa5') : '#92b76a');
        ctx.globalAlpha = fade * (hidden ? (isFood ? .8 : .46) : 1);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (isHead && !hidden && fade > .85) {
        const upper = add(center, scale(cell.n, size + .012));
        const side = cross(cell.n, cell.direction);
        for (const offset of [-.24, .24]) {
          const eyePosition = add(upper, add(scale(cell.direction, .22), scale(side, offset)));
          path(square(eyePosition, u, v, .095).map(project), true);
          ctx.fillStyle = '#405537';
          ctx.fill();
        }
      }
      if (isFood) {
        const radius = Math.max(isSuper ? 14 : 8, focal * (isSuper ? 2.3 : 1.55) / depth) +
          (reducedMotion.matches ? 0 : Math.sin(animationTime / 215) * 2);
        ctx.beginPath();
        if (isSuper) path([[x, y - radius], [x + radius, y], [x, y + radius], [x - radius, y]], true);
        else ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.lineWidth = isSuper ? 1.5 : 1;
        ctx.strokeStyle = isSuper ? '#ff7ddb' : 'rgba(255,192,113,.65)';
        if (hidden) ctx.setLineDash([2, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    const objects = run.body.map((cell, index) => {
      const previous = previousBody[index] ?? previousBody.at(-1);
      const position = blend(centerOf(previous, run.size), centerOf(cell, run.size), smoothStep);
      return {cell, index, position, type: index === 0 ? 'head' : 'body'};
    });
    for (const cell of run.foods) objects.push({cell, position: centerOf(cell, run.size), type: 'food'});
    if (run.superFood) objects.push({cell: run.superFood, position: centerOf(run.superFood, run.size), type: 'super'});
    for (const [groups, type] of [[run.obstacleGroups, 'barrier'], [run.pendingWave?.incoming ?? [], 'warning']]) {
      for (const group of groups) {
        const cell = group[0];
        const position = blend(centerOf(cell, run.size), centerOf(group.at(-1), run.size), .5);
        objects.push({group, cell, position, type});
      }
    }
    for (const item of objects) {
      item.depth = project(item.position)[2];
      item.near = dot(sub(eye, item.position), item.cell.n) >= 0;
    }
    objects.sort((a, b) => Number(a.near) - Number(b.near) || b.depth - a.depth);
    for (const item of objects) {
      if (item.group) barrier(item);
      else block(item);
    }
    for (const effect of effects) {
      const progress = (effectTime - effect.start) / effect.duration;
      const [x, y, depth] = project(effect.origin);
      const radius = (1.8 + 11 * progress) * focal / depth;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.strokeStyle = effect.color;
      ctx.globalAlpha = (1 - progress) * .61;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    for (const particle of particles) {
      const age = (effectTime - particle.start) / 1000;
      const progress = (effectTime - particle.start) / particle.duration;
      const [x, y, depth] = project(add(particle.origin, scale(particle.direction, age)));
      const size = Math.max(1, particle.size * focal / depth);
      ctx.fillStyle = particle.color;
      ctx.globalAlpha = 1 - progress;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const dt = Math.min(80, Math.max(0, now - lastFrame));
    if (run.phase !== 'paused') effectTime += dt;
    if (run.phase === 'playing') {
      const clockEvent = advanceClock(run, dt);
      if (clockEvent === 'super-spawn') {
        born.set(run.superFood, effectTime);
        audio.cue(clockEvent);
        announce('SUPER FOOD ON THE CUBE', clockEvent);
      }
      const waveEvent = advanceHazards(run);
      if (waveEvent) {
        audio.cue(waveEvent);
        announce(waveEvent === 'wave-warning' ? 'BARRIERS SHIFTING' : 'WAVE ' + run.wave, waveEvent);
      }
      motion += dt * speed(run) / tickMs;
      while (motion >= 1 && run.phase === 'playing') {
        motion -= 1;
        previousBody = run.body.slice();
        const previousFood = new Set(run.foods);
        const event = tick(run);
        if (event !== 'crash') {
          const head = run.body[0];
          litTiles.set(cellKey(head), {cell: head, time: effectTime});
        }
        for (const cell of run.foods) if (!previousFood.has(cell)) born.set(cell, effectTime);
        showTickEvent(event);
        if (run.score > best) {
          best = run.score;
          try { localStorage.setItem(bestKey(), String(best)); } catch {}
        }
        if (run.phase === 'cleared') {
          if (run.stageIndex < campaign.length - 1) saveCheckpoint(Math.max(campaignCheckpoint, run.stageIndex + 1));
          else {
            campaignCleared = true;
            try { localStorage.setItem('cubewrap-campaign-cleared', 'true'); } catch {}
          }
          audio.cue('clear');
        }
        updateHud();
      }
      audio.schedule(speed(run));
      if (run.phase !== 'playing') audio.setPlaying(false);
    } else if (run.phase === 'over' && byId('dialog').hidden && effectTime - crashAt >= 720) {
      updateHud();
    }
    if (effectTime >= noticeUntil) byId('event').hidden = true;
    if (run.mode === 'obstacles') updateObjective();
    updateBoost();
    particles = particles.filter(particle => effectTime - particle.start < particle.duration);
    effects = effects.filter(effect => effectTime - effect.start < effect.duration);
    growthWaves = growthWaves.filter(wave => effectTime - wave.time < wave.segments * pulseSpacing + pulseDuration);
    for (const [key, {time}] of litTiles) if (effectTime - time >= trailDuration) litTiles.delete(key);
    if (!choosingLevel) render(Math.min(dt, 48));
    lastFrame = now;
    requestAnimationFrame(frame);
  }

  resetCamera();
  updateHud();
  updateSound();
  resize();
  requestAnimationFrame(frame);
})();
