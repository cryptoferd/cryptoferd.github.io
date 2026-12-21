(() => {
  const bpm = 140;
  const frequencies = note => 440 * 2 ** ((note - 69) / 12);
  const bassLines = [
    [29, 29, 41, 29, 29, 36, 29, 32],
    [29, 32, 29, 41, 27, 27, 39, 27],
    [25, 25, 37, 25, 27, 27, 39, 32],
    [29, 41, 29, 36, 29, 29, 41, 39]
  ];
  const arp = [65, 72, 68, 75, 77, 75, 72, 68];
  let context, master, music, noise, grit;
  let playing = false, muted = false;
  let next = 0, step = 0, forceDrop = false;
  let accents = [];

  function initialize() {
    if (context) return true;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    context = new Audio();
    master = context.createGain();
    master.gain.value = muted ? 0 : .60;
    music = context.createGain();
    music.gain.value = 0;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.ratio.value = 12;
    limiter.attack.value = .004;
    limiter.release.value = .13;
    music.connect(master);
    master.connect(limiter).connect(context.destination);
    grit = context.createWaveShaper();
    grit.curve = Float32Array.from({length: 257}, (_, i) => Math.tanh(2.25 * (i / 128 - 1)));
    grit.oversample = '2x';
    grit.connect(music);
    noise = context.createBuffer(1, Math.floor(context.sampleRate * .5), context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
    return true;
  }

  function envelope(source, destination, time, length, volume, attack = .003) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, time + length);
    source.connect(gain).connect(destination);
  }

  function tone({time, from, to = from, length, volume, type = 'sine', cutoff, destination = music, attack}) {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, time);
    oscillator.frequency.exponentialRampToValueAtTime(to, time + length * .75);
    if (cutoff) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 2.6;
      filter.frequency.setValueAtTime(cutoff, time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(100, cutoff * .28), time + length * .8);
      oscillator.connect(filter);
      envelope(filter, destination, time, length, volume, attack);
    } else {
      envelope(oscillator, destination, time, length, volume, attack);
    }
    oscillator.start(time);
    oscillator.stop(time + length);
  }

  function percussion(time, length, volume, frequency, type, destination = music) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    source.connect(filter);
    envelope(filter, destination, time, length, volume);
    source.start(time);
    source.stop(time + length);
  }

  function growl(time, hz, length, pattern) {
    const vowel = context.createBiquadFilter();
    vowel.type = 'bandpass';
    vowel.Q.value = 1.5;
    const sweeps = [[190, 980, 260], [1050, 420, 150], [250, 1550, 720], [580, 155, 780]];
    const [low, high, end] = sweeps[pattern];
    vowel.frequency.setValueAtTime(low, time);
    vowel.frequency.exponentialRampToValueAtTime(high, time + length * .35);
    vowel.frequency.exponentialRampToValueAtTime(end, time + length * .9);
    envelope(vowel, grit, time, length, .27, .008);
    for (const [ratio, shape] of [[1.006, 'sawtooth'], [1.99, 'square']]) {
      const oscillator = context.createOscillator();
      oscillator.type = shape;
      oscillator.frequency.setValueAtTime(hz * ratio, time);
      oscillator.frequency.exponentialRampToValueAtTime(hz * ratio * (pattern === 1 ? .91 : 1.02), time + length);
      oscillator.connect(vowel);
      oscillator.start(time);
      oscillator.stop(time + length);
    }
  }

  function beat(index, time, slice) {
    const position = index % 16;
    const bar = Math.floor(index / 16) % 16;
    const breakdown = bar < 2 || bar === 6 || bar === 7;
    const drop = bar === 8 && position === 0;
    const kick = position === 0 || !breakdown && (position === 6 || position === (bar % 2 ? 13 : 11));
    const snare = position === 8 || bar === 7 && position >= 10 && (position % 2 === 0 || position > 13);
    if (kick || snare || drop) accents.push({time, kick, snare, drop, beat: Math.floor(index / 4)});
    if (kick) {
      tone({time, from: 146, to: 40, length: drop ? .36 : .23, volume: drop ? .93 : .76});
      tone({time, from: 102, to: 39, length: .083, volume: .17, type: 'triangle'});
    }
    if (snare) {
      percussion(time, .19, .44, 1450, 'bandpass');
      percussion(time + .015, .12, .25, 3250, 'highpass');
      tone({time, from: 215, to: 142, length: .13, volume: .19, type: 'triangle'});
    }
    if (position % 2 === 0 || bar % 4 === 3 && position >= 12) {
      const open = position % 4 === 2;
      percussion(time, open ? .10 : .038, open ? .16 : .068, 7600, 'highpass');
    }
    if (drop) {
      percussion(time, .42, .28, 5000, 'highpass');
      tone({time, from: 74, to: 31, length: .53, volume: .29, type: 'triangle'});
    }
    if ([0, 3, 6, 9, 11, 14].includes(position) && !breakdown) {
      const line = bassLines[Math.floor(bar / 2) % bassLines.length];
      const hz = frequencies(line[Math.floor(position / 2)]);
      const start = time + (kick ? .024 : .003);
      const length = slice * (position === 0 || position === 3 ? 2.72 : 1.68);
      tone({time: start, from: hz, length, volume: .36, type: 'sine', attack: .008});
      growl(start, hz * 2, length, (position + bar) % 4);
    }
    if (breakdown && position % 2 === 0 || bar >= 8 && position % 8 === 4) {
      const hz = frequencies(arp[(position / 2 + bar * 3) % arp.length] + (bar === 7 && position >= 10 ? 12 : 0));
      tone({time, from: hz, length: slice * 2.1, volume: breakdown ? .14 : .09, type: 'square',
        cutoff: 2100, attack: .009});
      tone({time: time + slice * 3, from: hz, length: slice * 2.6, volume: .045, type: 'triangle'});
    }
  }

  function setPlaying(active) {
    if (active && !unlock()) return;
    if (!context || active === playing) return;
    playing = active;
    if (active) {
      next = context.currentTime + .029;
    }
    accents = [];
    music.gain.setTargetAtTime(active ? .82 : 0, context.currentTime, .027);
  }

  function unlock() {
    try {
      if (!initialize()) return false;
      if (context.state !== 'running') context.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  function setMuted(value) {
    muted = value;
    if (!context) return;
    master.gain.setTargetAtTime(muted ? 0 : .60, context.currentTime, .02);
  }

  function schedule(multiplier) {
    if (!playing || context.state !== 'running') return;
    const now = context.currentTime;
    const slice = 60 / (bpm * multiplier) / 4;
    if (next < now) next = now + .014;
    while (next < now + .085) {
      if (forceDrop && step % 4 === 0) {
        step = 8 * 16;
        forceDrop = false;
      }
      beat(step++, next, slice);
      next += slice;
    }
  }

  function lighting() {
    const light = {kick: 0, snare: 0, drop: 0, beat: 0};
    if (!playing || context.state !== 'running') return light;
    const now = context.currentTime;
    while (accents.length && now - accents[0].time > .55) accents.shift();
    for (const accent of accents) {
      const age = now - accent.time;
      if (age < 0) break;
      light.beat = accent.beat;
      if (accent.kick) light.kick = Math.max(light.kick, Math.exp(-age * 14));
      if (accent.snare) light.snare = Math.max(light.snare, Math.exp(-age * 13));
      if (accent.drop) light.drop = Math.max(light.drop, Math.exp(-age * 5));
    }
    return light;
  }

  function cue(name) {
    if (!context || muted || context.state !== 'running') return;
    const time = context.currentTime + .012;
    if (name === 'super') forceDrop = true;
    const sequences = {
      eat: [[81, 88], .085, .13],
      level: [[72, 79, 84, 91], .16, .19],
      'super-spawn': [[77, 80, 89], .16, .12],
      'wave-warning': [[59, 65, 59], .17, .16],
      'wave-live': [[47, 54], .17, .16],
      clear: [[65, 72, 77, 84, 89, 96], .26, .21],
      super: [[65, 72, 77, 84, 89], .23, .25],
      crash: [[53, 46, 41], .21, .24]
    };
    const sequence = sequences[name];
    if (!sequence) return;
    const [notes, length, volume] = sequence;
    notes.forEach((note, i) => tone({time: time + i * .037, from: frequencies(note),
      to: frequencies(note - (name === 'crash' ? 7 : 0)), length, volume, type: 'triangle', destination: master}));
    if (name === 'super' || name === 'crash') percussion(time, .24, .19, 1450, 'bandpass', master);
  }

  function reset() {
    setPlaying(false);
    step = 0;
    forceDrop = false;
  }

  window.cubewrapAudio = {bpm, cue, schedule, lighting, setPlaying, setMuted, reset, unlock};
})();
