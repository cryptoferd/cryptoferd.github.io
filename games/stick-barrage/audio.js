import {scoreFor} from './scores.js';

const settingsKey = 'volley-audio';
const minimum = .0001;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const panAt = x => Math.max(-.93, Math.min(.93, x / 480 - 1));

export function createAudio(slider, mute) {
  let volume = .63, muted = false;
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey));
    if (typeof saved?.volume === 'number') volume = Math.max(0, Math.min(1, saved.volume));
    if (typeof saved?.muted === 'boolean') muted = saved.muted;
  } catch {}

  let ctx, master, sound, music, noiseBuffer, currentScore, track, scheduler, rotor, aircraft;
  let lastCue = 0;

  function refresh() {
    slider.value = Math.round(volume * 100);
    mute.setAttribute('aria-pressed', String(muted));
    mute.title = muted ? 'Unmute audio' : 'Mute audio';
    mute.textContent = muted ? 'Unmute' : 'Mute';
    if (master) master.gain.setTargetAtTime(muted ? 0 : volume ** 1.5, ctx.currentTime, .025);
  }

  function save() {
    try { localStorage.setItem(settingsKey, JSON.stringify({volume, muted})); } catch {}
    refresh();
  }

  async function unlock() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      try { ctx = new Audio(); } catch { return; }
      master = ctx.createGain();
      sound = ctx.createGain();
      music = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -16;
      limiter.knee.value = 19;
      limiter.ratio.value = 5;
      master.gain.value = muted ? 0 : volume ** 1.5;
      sound.gain.value = .63;
      music.gain.value = .29;
      sound.connect(master);
      music.connect(master);
      master.connect(limiter);
      limiter.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') {
      try { await ctx.resume(); } catch { return; }
    }
    if (!track && currentScore) startTrack(currentScore);
    updateAircraft(aircraft);
  }

  slider.addEventListener('input', () => {
    volume = Number(slider.value) / 100;
    if (volume > 0) muted = false;
    save();
    unlock();
  });
  mute.addEventListener('click', () => { muted = !muted; save(); unlock(); });
  for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, unlock, {passive: true});
  refresh();

  function route(x, bus = sound) {
    if (!ctx.createStereoPanner) return bus;
    const node = ctx.createStereoPanner();
    node.pan.value = panAt(x);
    node.connect(bus);
    setTimeout(() => node.disconnect(), 1600);
    return node;
  }

  function envelope(out, start, duration, volume, attack = .009) {
    const node = ctx.createGain();
    node.gain.setValueAtTime(minimum, start);
    node.gain.exponentialRampToValueAtTime(Math.max(minimum, volume), start + attack);
    node.gain.exponentialRampToValueAtTime(minimum, start + duration);
    node.connect(out);
    return node;
  }

  function tone(out, wave, from, to, at, duration, volume, attack) {
    const voice = ctx.createOscillator();
    const gain = envelope(out, at, duration, volume, attack);
    voice.type = wave;
    voice.frequency.setValueAtTime(Math.max(1, from), at);
    voice.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + duration * .9);
    voice.connect(gain);
    voice.start(at);
    voice.stop(at + duration + .025);
    voice.onended = () => { voice.disconnect(); gain.disconnect(); };
  }

  function noise(out, type, from, to, at, duration, volume, q = .85) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration * .95);
    const gain = envelope(out, at, duration, volume, .005);
    source.connect(filter);
    filter.connect(gain);
    source.start(at, Math.random() * .6);
    source.stop(at + duration + .025);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  function play(cue) {
    const at = ctx.currentTime + .013;
    const out = route(cue.x);
    switch (cue.name) {
      case 'pin':
        tone(out, 'triangle', 2100, 920, at, .059, .20);
        noise(out, 'highpass', 3200, 1600, at + .014, .065, .19);
        break;
      case 'grenade':
        noise(out, 'bandpass', 470, 1100, at, .22, .27);
        tone(out, 'triangle', 780, 280, at + .027, .105, .16);
        break;
      case 'bounce':
        tone(out, 'triangle', 1090, 540, at, .095, .13);
        noise(out, 'bandpass', 1500, 450, at, .12, .12, 2);
        break;
      case 'mortar':
        tone(out, 'sine', 185, 48, at, .33, .52);
        noise(out, 'lowpass', 1900, 430, at, .29, .53);
        noise(out, 'bandpass', 890, 1840, at + .07, .44, .13);
        break;
      case 'rail':
        tone(out, 'sawtooth', 120, 720, at, .14, .17);
        tone(out, 'triangle', 2300, 530, at + .046, .38, .28);
        noise(out, 'bandpass', 6100, 240, at + .033, .25, .30, 2.9);
        break;
      case 'machine':
        noise(out, 'bandpass', 2900, 850, at, .087, .43);
        tone(out, 'triangle', 160, 70, at, .086, .20);
        break;
      case 'sniper':
        noise(out, 'highpass', 2600, 780, at, .23, .56);
        tone(out, 'sine', 132, 40, at, .31, .57);
        noise(out, 'lowpass', 1540, 280, at + .13, .48, .21);
        break;
      case 'radio':
        noise(out, 'bandpass', 2100, 1700, at, .34, .22, 3);
        tone(out, 'square', 680, 660, at + .039, .096, .10);
        tone(out, 'square', 1030, 990, at + .16, .14, .085);
        break;
      case 'drop':
        tone(out, 'sine', 1250, 480, at, .31, .078, .037);
        break;
      case 'explosion': {
        const small = cue.detail === 'bomb';
        tone(out, 'sine', small ? 111 : 86, 29, at, small ? .38 : .62, small ? .59 : .83);
        noise(out, 'lowpass', small ? 1720 : 2460, 135, at, small ? .49 : .83, small ? .51 : .78);
        if (!small) noise(out, 'bandpass', 1850, 520, at + .09, .31, .15);
        break;
      }
      case 'hit':
        noise(out, 'bandpass', cue.detail === 'shot' ? 690 : 390, 145, at + .021, .105, .22);
        tone(out, 'triangle', 210, 120, at + .023, .12, .15);
        break;
    }
  }

  function updateAircraft(air) {
    aircraft = air;
    if (ctx?.state !== 'running') return;
    const at = ctx.currentTime;
    if (!air) {
      if (!rotor) return;
      rotor.output.gain.setTargetAtTime(0, at, .085);
      rotor.blade.stop(at + .36);
      rotor.engine.stop(at + .36);
      rotor = null;
      return;
    }
    if (!rotor) {
      const output = ctx.createGain();
      output.gain.value = 0;
      const pan = ctx.createStereoPanner?.();
      if (pan) output.connect(pan).connect(sound);
      else output.connect(sound);
      const engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 290;
      const blade = ctx.createOscillator();
      blade.type = 'triangle';
      blade.frequency.value = 15;
      const thump = ctx.createGain();
      thump.gain.value = .105;
      engine.connect(filter).connect(output);
      blade.connect(thump).connect(output.gain);
      engine.onended = () => { engine.disconnect(); blade.disconnect(); thump.disconnect(); filter.disconnect(); output.disconnect(); pan?.disconnect(); };
      engine.start(at);
      blade.start(at);
      rotor = {engine, blade, output, pan};
    }
    const proximity = Math.max(0, 1 - Math.abs(air.x - 480) / 620);
    rotor.output.gain.setTargetAtTime(.02 + proximity * .23, at, .12);
    rotor.engine.frequency.setTargetAtTime(80 - air.x / 52, at, .10);
    rotor.pan?.pan.setTargetAtTime(panAt(air.x), at, .11);
  }

  function playPulse(target, at, pulse) {
    const {score, bus, step} = target;
    const i = pulse % score.pulses, bar = Math.floor(pulse / score.pulses) % score.chords.length;
    const chord = score.chords[bar];
    const note = score.phrases[bar][i];
    if (i === 0) {
      for (const pitch of chord) {
        tone(bus, 'sine', hz(pitch), hz(pitch), at, step * score.pulses * 1.22, .085, step * .83);
      }
    }
    if (i === 0 || i === Math.floor(score.pulses / 2)) {
      const bass = hz(chord[i === 0 ? 0 : 2] - (score.percussion === 'metal' ? 0 : 12));
      tone(bus, 'triangle', bass, bass, at, step * 2.3, .16, .03);
    }
    if (note) {
      const voice = score.voice === 'bell' ? 'sine' : score.voice === 'reed' ? 'triangle' : score.voice;
      const frequency = hz(note);
      tone(bus, voice, frequency, frequency, at, step * (score.voice === 'bell' ? 2.8 : 1.55), .149, .022);
      if (score.voice === 'bell') tone(bus, 'sine', frequency * 2.51, frequency * 2.51, at, step * .74, .054);
      if (score.voice === 'reed') tone(bus, 'sine', frequency * 1.994, frequency * 2, at, step * 1.04, .057);
    }
    switch (score.percussion) {
      case 'march':
        if (i % 2 === 0) noise(bus, 'bandpass', 1900, 920, at, .125, i % 4 === 0 ? .11 : .21);
        if (i === 7) noise(bus, 'highpass', 2350, 1550, at, .10, .095);
        break;
      case 'metal':
        if (i % 2 === 0) tone(bus, 'sine', 129, 37, at, .19, .36);
        if ([2, 5, 7].includes(i)) noise(bus, 'bandpass', 3300, 940, at, .12, .18, 4);
        break;
      case 'surf':
        if (i === 0 || i === 3) noise(bus, 'lowpass', 560, 1110, at, step * 2.2, .13);
        break;
      case 'brush':
        if (i === 0) tone(bus, 'sine', 110, 49, at, .21, .17);
        if (i % 2) noise(bus, 'bandpass', 1210, 720, at, .13, .10);
        break;
    }
  }

  function startTrack(score) {
    clearInterval(scheduler);
    const at = ctx.currentTime;
    if (track) {
      const previous = track.bus;
      previous.gain.setTargetAtTime(0, at, .19);
      setTimeout(() => previous.disconnect(), 1100);
    }
    track = null;
    if (!score) return;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.gain.setTargetAtTime(1, at, .25);
    bus.connect(music);
    track = {bus, score, next: at + .05, pulse: 0, step: 30 / score.bpm};
    const schedule = () => {
      if (ctx.state !== 'running' || !track) return;
      const now = ctx.currentTime;
      // If background throttling paused this loop, continue without queuing missed notes.
      if (track.next < now - .05) track.next = now + .03;
      while (track.next < now + .22) {
        playPulse(track, track.next, track.pulse++);
        track.next += track.step;
      }
    };
    schedule();
    scheduler = setInterval(schedule, 70);
  }

  function theme(id) {
    const score = scoreFor(id);
    if (currentScore === score) return;
    currentScore = score;
    if (ctx) startTrack(score);
  }

  function observe(game) {
    updateAircraft(game?.air);
    for (const cue of game?.cues ?? []) {
      if (cue.id <= lastCue) continue;
      lastCue = cue.id;
      if (ctx?.state === 'running' && !muted && volume > 0) play(cue);
    }
  }

  return {theme, observe, reset() { lastCue = 0; updateAircraft(null); }};
}
