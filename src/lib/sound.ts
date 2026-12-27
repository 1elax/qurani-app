/* The film's sound. Nothing is downloaded and nothing is recorded: each
   bed is filtered noise and a few resonances, drawn into an AudioBuffer
   once the reader asks for sound. Buffers loop to the sample, where an
   audio element would leave a seam at every turn. */

export type Bed = "hills" | "city" | "haram" | "valleys" | "temple";

const RATE = 44100;

type Voice = { gain: number; freq: number; q: number };
type Recipe = { seconds: number; noise: number; lowpass: number; voices: Voice[] };

const RECIPES: Record<Bed, Recipe> = {
  hills: {
    seconds: 14,
    noise: 0.5,
    lowpass: 900,
    voices: [
      { gain: 1, freq: 110, q: 0.7 },
      { gain: 0.5, freq: 220, q: 1.1 },
      { gain: 0.18, freq: 440, q: 1.6 },
    ],
  },
  city: {
    seconds: 12,
    noise: 0.28,
    lowpass: 520,
    voices: [
      { gain: 1, freq: 146.8, q: 1.4 },
      { gain: 0.62, freq: 196, q: 1.9 },
      { gain: 0.32, freq: 293.7, q: 2.4 },
    ],
  },
  haram: {
    seconds: 16,
    noise: 0.22,
    lowpass: 2400,
    voices: [
      { gain: 1, freq: 130.8, q: 1.2 },
      { gain: 0.44, freq: 261.6, q: 2.2 },
      { gain: 0.2, freq: 392, q: 3 },
      { gain: 0.1, freq: 784, q: 4 },
    ],
  },
  valleys: {
    seconds: 18,
    noise: 0.42,
    lowpass: 1400,
    voices: [
      { gain: 1, freq: 98, q: 0.9 },
      { gain: 0.38, freq: 196, q: 1.5 },
    ],
  },
  temple: {
    seconds: 15,
    noise: 0.16,
    lowpass: 1800,
    voices: [
      { gain: 1, freq: 174.6, q: 2.2 },
      { gain: 0.48, freq: 349.2, q: 3.2 },
      { gain: 0.16, freq: 523.3, q: 4.4 },
    ],
  },
};

/* A loop whose every partial closes on a whole number of cycles, so the
   end of the buffer is the start of it again. */
function snapToLoop(freq: number, seconds: number) {
  return Math.max(1, Math.round(freq * seconds)) / seconds;
}

function render(ctx: BaseAudioContext, recipe: Recipe): AudioBuffer {
  const length = Math.floor(recipe.seconds * RATE);
  const buffer = ctx.createBuffer(2, length, RATE);
  const noise = new Float32Array(length);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    /* pink-ish: a one-pole filter on white noise, which is the colour of
       wind rather than the hiss of a signal */
    const white = Math.random() * 2 - 1;
    last = last * 0.965 + white * 0.035;
    noise[i] = last * 9;
  }
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    const drift = channel ? 0.75 : 1;
    for (let i = 0; i < length; i += 1) {
      const t = i / RATE;
      let sample = 0;
      for (const voice of recipe.voices) {
        const f = snapToLoop(voice.freq * drift, recipe.seconds);
        /* three partials, detuned slightly, the way a room spreads a note */
        const phase = 2 * Math.PI * f * t;
        sample +=
          voice.gain *
          (Math.sin(phase) * 0.62 +
            Math.sin(phase * 2.004) * 0.22 +
            Math.sin(phase * 2.996) * 0.12);
      }
      /* a slow swell across the loop, itself whole cycles of the loop */
      const swell = 0.72 + 0.28 * Math.sin((2 * Math.PI * t) / recipe.seconds);
      sample = sample * swell + noise[i] * recipe.noise;
      data[i] = Math.tanh(sample * 0.6) * 0.5;
    }
  }
  return buffer;
}

/* --- one bell, struck --- */
function renderBell(ctx: BaseAudioContext) {
  const seconds = 3.2;
  const length = Math.floor(seconds * RATE);
  const buffer = ctx.createBuffer(1, length, RATE);
  const data = buffer.getChannelData(0);
  const partials = [
    [1, 1],
    [2.01, 0.42],
    [2.98, 0.26],
    [4.07, 0.13],
    [5.42, 0.07],
  ];
  for (let i = 0; i < length; i += 1) {
    const t = i / RATE;
    let sample = 0;
    for (const [ratio, gain] of partials) {
      sample += gain * Math.sin(2 * Math.PI * 392 * ratio * t) * Math.exp(-t * (1.6 + ratio * 0.7));
    }
    data[i] = sample * 0.24;
  }
  return buffer;
}

type Engine = {
  ctx: AudioContext;
  master: GainNode;
  fade: GainNode;
  buffers: Map<Bed, AudioBuffer>;
  sources: Map<Bed, AudioBufferSourceNode>;
  gains: Map<Bed, GainNode>;
  bell: AudioBuffer | null;
};

let engine: Engine | null = null;
let listening = false;

export const isListening = () => listening;

/* Nothing is fetched or drawn until the reader asks for sound. */
export function wake(): Engine {
  if (engine) {
    if (engine.ctx.state === "suspended") void engine.ctx.resume();
    return engine;
  }
  const ctx = new AudioContext({ latencyHint: "playback", sampleRate: RATE });
  const master = ctx.createGain();
  master.gain.value = 0.0001;
  const fade = ctx.createGain();
  fade.gain.value = 0;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 12000;
  master.connect(fade);
  fade.connect(lowpass);
  lowpass.connect(ctx.destination);
  engine = { ctx, master, fade, buffers: new Map(), sources: new Map(), gains: new Map(), bell: null };
  return engine;
}

export function activate() {
  const e = wake();
  listening = true;
  e.master.gain.cancelScheduledValues(e.ctx.currentTime);
  e.master.gain.setTargetAtTime(0.9, e.ctx.currentTime, 0.9);
}

export function silence() {
  listening = false;
  if (!engine) return;
  engine.master.gain.cancelScheduledValues(engine.ctx.currentTime);
  engine.master.gain.setTargetAtTime(0.0001, engine.ctx.currentTime, 0.5);
}

function bed(bed: Bed, level: number) {
  const e = wake();
  let buffer = e.buffers.get(bed);
  if (!buffer) {
    buffer = render(e.ctx, RECIPES[bed]);
    e.buffers.set(bed, buffer);
  }
  const existing = e.gains.get(bed);
  if (existing) return existing;
  const source = e.ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = e.ctx.createGain();
  gain.gain.value = level;
  source.connect(gain);
  gain.connect(e.master);
  source.start();
  e.sources.set(bed, source);
  e.gains.set(bed, gain);
  return gain;
}

/* The mix follows the film: how much room each scene is in, moving by
   hundredths over a second, never cutting. */
export function mix(levels: Partial<Record<Bed, number>>) {
  if (!listening || !engine) return;
  for (const [name, level] of Object.entries(levels)) {
    const gain = bed(name as Bed, level ?? 0);
    gain.gain.setTargetAtTime(level ?? 0, engine.ctx.currentTime, 0.35);
  }
}

export function bell() {
  if (!listening || !engine) return;
  engine.bell ??= renderBell(engine.ctx);
  const source = engine.ctx.createBufferSource();
  source.buffer = engine.bell;
  const gain = engine.ctx.createGain();
  gain.gain.value = 0.6;
  source.connect(gain);
  gain.connect(engine.master);
  source.start();
}
