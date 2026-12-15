// The game's sound engine. Nearly everything is synthesised in the browser with the Web Audio API, from a few
// oscillators and a few seconds of noise, so sound costs a few kilobytes of code. The exceptions are recordings of
// people, which synthesis never makes convincing: the sumo ring's crowd (public/sounds, about 620 KB), loaded once
// sound starts, with a synthesised crowd until they're in; and the casino yacht's room tone (roomTone.ts), three
// recordings fetched the first time you walk out to it. It's voiced to suit the
// low-poly look: simple, rounded waveforms and short soft envelopes, like a box of toy instruments. Every pitched
// effect is on the major pentatonic scale of the music's key, so effects ring along with the music (and with each
// other) instead of clashing.
//
// Browsers only let a page make sound after a tap or a key press, so nothing starts before one. The sound effects
// (sfx.ts), the ambient bed (ambience.ts) and the music (music.ts) each have their own bus, with its own volume and
// mute in the settings menu, per device. Each bus (and a scene's own sound, see Out) goes on through a guard that lets
// only real samples through (see guard), so a filter that blows up can't silence the whole game.
import { testSilent } from './flags';
import { CELLAR_Y } from './layout';
import { CAM_YAW } from './render';
import type { XZ } from './util';

export type Bus = 'sfx' | 'amb' | 'music';
/**
 * Where a voice goes: a bus, or a scene's own sound (Mr. Fugu's), which carries on while the world goes quiet for it
 * (see hushWorld): `cue`, its effects, at the effects' volume and mute, and `scene`, its music, at the music's.
 */
export type Out = Bus | 'cue' | 'scene';
/** Which setting each output follows. */
const SETTING: Record<Out, Bus> = { sfx: 'sfx', amb: 'amb', music: 'music', cue: 'sfx', scene: 'music' };

// ---------- settings ----------
const PREFS = 'floe-market-sound';
const BUSES: Bus[] = ['sfx', 'amb', 'music'];
/**
 * How loud each kind of sound is, on the settings' 1 to 10 sliders, and whether it's muted: a per-device choice,
 * outside the save (like the songs' mute buttons).
 */
export const prefs = {
  level: { sfx: 7, amb: 7, music: 7 } as Record<Bus, number>,
  mute: { sfx: false, amb: false, music: false } as Record<Bus, boolean>,
};
/** A slider's step as a volume: 7 is the mix as it was set, and each step is about 2 dB (10 twice as loud, 1 a quarter). */
export const gainOf = (step: number) => 2 ** ((step - 7) / 3);
const step = (n: number) => Math.max(1, Math.min(10, Math.round(n)));
try {
  const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}') as Record<string, unknown>;
  const level = (p.level ?? {}) as Record<string, unknown>, mute = (p.mute ?? {}) as Record<string, unknown>;
  const vol = (p.vol ?? {}) as Record<string, unknown>;
  for (const b of BUSES) {
    // older settings: volumes as a share of the mix, and sound or music switched off
    const v = vol[b];
    if (typeof v === 'number' && v > 0 && v <= 2) prefs.level[b] = step(7 + 3 * Math.log2(v));
    if (p.sound === false || (b === 'music' && p.music === false)) prefs.mute[b] = true;
    const l = level[b], m = mute[b];
    if (typeof l === 'number' && l >= 1 && l <= 10) prefs.level[b] = step(l);
    if (typeof m === 'boolean') prefs.mute[b] = m;
  }
} catch { /* storage unavailable or unreadable: the defaults */ }

function keep() {
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* storage unavailable */ }
  level();
}
/** Sets how loud a kind of sound is, 1 to 10. */
export function setLevel(b: Bus, n: number) {
  prefs.level[b] = step(n);
  keep();
}
export function setMute(b: Bus, on: boolean) {
  prefs.mute[b] = on;
  keep();
}
/** What a bus's gain is, for its level and mute. */
const busLevel = (b: Bus) => (prefs.mute[b] ? 0 : LEVEL[b] * gainOf(prefs.level[b]));
/** A scene has the stage: the world's effects and ambience are silent (the music makes room by itself, music.ts). */
let hushed = false;
/** How far the world's effects and ambience step back besides, 0 to 1 (under the cooking game's music: potMusic.ts). */
let dimmed = 1;
const worldLevel = (b: Bus) => (hushed ? 0 : busLevel(b) * dimmed);

// ---------- randomness ----------
let seed = 0x2F6B4A1D;
/**
 * Sound's own random numbers, 0 to 1. Math.random belongs to the game: keeping out of it leaves the game's runs the
 * same with sound on or off (the tests replay them, see test/setup.ts).
 */
export function rnd() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
}
export const between = (a: number, b: number) => a + (b - a) * rnd();

// ---------- the context ----------
let ac: AudioContext | null = null;
export function audioContext() { return ac; }
/** Where each kind of sound goes: every voice connects to its bus. */
export const buses = {} as Record<Out, GainNode>;
let master: GainNode, musicVol: GainNode;
/** Seconds of white noise, the raw material of every hiss, splash, swish and shaker. */
let noiseBuf: AudioBuffer;
/**
 * Seconds of brown noise: white noise added up as it goes, so its energy falls away towards the highs (6 dB an
 * octave). It's the low rumble of real surf and wind, without white noise's hiss.
 */
let softBuf: AudioBuffer;
const NOISE_SECS = 3;
/** Each bus's level, set by ear with the volume sliders: the effects, the world's own sound and the music. */
const LEVEL: Record<Bus, number> = { sfx: 0.24, amb: 0.063, music: 0.17 };

const ready: (() => void)[] = [];
/** Runs `f` once sound has started: straight away if it has. */
export function onAudio(f: () => void) {
  if (ac) f(); else ready.push(f);
}

/** Starts sound on the first tap or key press, and wakes it again on later ones if the browser put it to sleep. */
function wake() {
  if (ac) {
    if (ac.state !== 'running' && !document.hidden) void ac.resume();
    return;
  }
  if (typeof AudioContext === 'undefined') return;
  ac = new AudioContext();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 4;
  comp.connect(ac.destination);
  master = ac.createGain();
  // a game being tested is silent from the start, its mix at nothing before a sound is made, so not even a click gets
  // out (flags.ts); the player's own sound settings are left as they are
  if (testSilent()) {
    master.gain.value = 0;
    performance.mark?.('Sound is off for testing: add ?sound=on to the address to hear it.');
  }
  master.connect(comp);
  musicVol = ac.createGain(); musicVol.connect(master);
  for (const b of BUSES) {
    const g = buses[b] = ac.createGain();
    g.gain.value = b === 'music' ? 1 : worldLevel(b);
  }
  buses.cue = ac.createGain();
  buses.cue.gain.value = busLevel('sfx');
  // like the music's own bus, at full: the music's volume (musicVol) sets its level
  buses.scene = ac.createGain();
  guard(ac);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * NOISE_SECS, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  softBuf = ac.createBuffer(1, ac.sampleRate * NOISE_SECS, ac.sampleRate);
  const b = softBuf.getChannelData(0), n = b.length;
  let last = 0;
  for (let i = 0; i < n; i++) { last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
  // it loops: lean it so its end meets its start, or the seam would click every few seconds
  const lean = b[n - 1] - b[0];
  for (let i = 0; i < n; i++) b[i] -= lean * i / (n - 1);
  musicVol.gain.value = busLevel('music');
  void ac.resume();
  ticker();
  ready.splice(0).forEach(f => f());
}
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const) window.addEventListener(ev, wake, true);
// ---------- keeping time ----------
// The music is scheduled a moment ahead on the audio clock, a step at a time. From the game's frames alone it ran dry
// whenever the browser slowed them down, as it does for a window that isn't in front (alt-tabbed away): the notes
// already queued played on, the rest came late, crammed together, or not at all, and the music lost its beat. So the
// schedulers also run on a worker's timer, which a browser keeps ticking for a page in the background.
const ticks: (() => void)[] = [];
/** Runs `f` every few hundredths of a second while sound is running, between the game's frames as well as on them. */
export function onTick(f: () => void) { ticks.push(f); }
function ticker() {
  if (typeof Worker === 'undefined') return;
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 40)'], { type: 'text/javascript' })));
  w.onmessage = () => { if (ac?.state === 'running') ticks.forEach(f => f()); };
}

// Asleep while the page is hidden.
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) void ac.suspend(); else void ac.resume();
});

/** Follows the settings: each kind of sound at its volume, or silent while it's muted. */
function level() {
  if (!ac) return;
  musicVol.gain.setTargetAtTime(busLevel('music'), ac.currentTime, 0.1);
  for (const b of ['sfx', 'amb'] as Bus[]) buses[b].gain.setTargetAtTime(worldLevel(b), ac.currentTime, 0.05);
  buses.cue.gain.setTargetAtTime(busLevel('sfx'), ac.currentTime, 0.05);
}

/** Quiets the world's effects and ambience for a scene (on), or brings them back (off). */
export function hushWorld(on: boolean) {
  if (hushed === on) return;
  hushed = on;
  if (!ac) return;
  for (const b of ['sfx', 'amb'] as Bus[]) buses[b].gain.setTargetAtTime(worldLevel(b), ac.currentTime, on ? 0.1 : 0.4);
}
/** Turns the world's effects and ambience down to `k` of their level (1: back up), over about `secs`. */
export function dimWorld(k: number, secs: number) {
  dimmed = k;
  if (!ac) return;
  for (const b of ['sfx', 'amb'] as Bus[]) buses[b].gain.setTargetAtTime(worldLevel(b), ac.currentTime, secs / 3);
}

// ---------- the guard ----------
/**
 * What each output goes through on its way to the mix: an audio worklet that lets through only real samples. A filter that
 * goes unstable rings louder and louder at its own pitch (a horn, say) till its numbers run out, Infinity then NaN, and
 * it stays NaN. One NaN into the shared compressor leaves that NaN for good too, and the whole game silent. The guard
 * turns such samples, and any runaway level, into silence, and says so (at most once a second), so the bus's endless
 * sounds can be built again (onBroken).
 */
export const GUARD = `registerProcessor('guard', class extends AudioWorkletProcessor {
  constructor() { super(); this.told = -1e9; }
  process([input], [output]) {
    let bad = false;
    output.forEach((o, c) => {
      const i = input[c] ?? input[0];
      if (!i) { o.fill(0); return; }
      for (let k = 0; k < o.length; k++) {
        const x = i[k];
        if (x > -4 && x < 4) o[k] = x; else { o[k] = 0; bad = true; }
      }
    });
    if (bad && currentTime - this.told > 1) { this.told = currentTime; this.port.postMessage('bad'); }
    return true;
  }
});`;
/** Every output, each with a guard of its own: the three buses, and a scene's effects and music. */
const OUTS: Out[] = [...BUSES, 'cue', 'scene'];
/** Connects each output on to the mix through its guard; straight on where there are no worklets (an old browser). */
function guard(c: AudioContext) {
  // (the music and a scene's music through the music's volume, the rest straight into the mix)
  const to = (b: Out) => b === 'music' || b === 'scene' ? musicVol : master;
  const straight = () => OUTS.forEach(b => buses[b].connect(to(b)));
  if (!c.audioWorklet) { straight(); return; }
  c.audioWorklet.addModule(URL.createObjectURL(new Blob([GUARD], { type: 'text/javascript' }))).then(() => {
    for (const b of OUTS) {
      const n = new AudioWorkletNode(c, 'guard', { outputChannelCount: [2] });
      n.port.onmessage = () => broken(b);
      buses[b].connect(n); n.connect(to(b));
    }
  }, straight);
}
const fixes: ((bus: Out) => void)[] = [];
/** Runs `f` with the output whenever its guard finds something gone wrong on it, to build its endless sounds again. */
export function onBroken(f: (bus: Out) => void) { fixes.push(f); }
/** Something on `bus` has gone wrong (NaN, or a runaway level): its guard has silenced it; build it again. */
export function broken(bus: Out) { fixes.forEach(f => f(bus)); }

/** Where the music's been faded to (duck), for a hush to bring it back to; and till when a hush holds it down. */
let ducked = 1, hushTill = 0;
/** Fades the music down (0) or back up (1): under the songs, and for the stage-up's fanfare. (Not during a hush: it
 *  comes back to this when the hush is over.) */
export function duck(k: number, secs: number) {
  ducked = k;
  if (ac && ac.currentTime >= hushTill) buses.music.gain.setTargetAtTime(k, ac.currentTime, secs / 3);
}
/**
 * Everything but the cues (the music, the world's effects and its ambience) drops away almost to nothing for `secs`,
 * then swells back: the gong's stroke ringing out over a cellar gone quiet. Smooth both ways, no step in any gain.
 */
export function hushFor(secs: number) {
  if (!ac) return;
  const t = ac.currentTime, back = t + secs;
  // (the music's ducking keeps off till it's swelled most of the way back)
  hushTill = back + 1.2;
  const dip = (g: GainNode, to: number) => {
    // (held where it is, mid-fade or not: Firefox has no cancelAndHoldAtTime, and takes its last value instead)
    if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(t);
    else { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); }
    g.gain.setTargetAtTime(to * 0.03, t, 0.04);
    g.gain.setTargetAtTime(to, back, 0.35);
  };
  dip(buses.music, ducked);
  for (const b of ['sfx', 'amb'] as Bus[]) dip(buses[b], worldLevel(b));
}

// ---------- where sounds come from ----------
/** Where the ears are (the player, and whether down in the cellar), and the game's clock for sound; kept by updAudio. */
export const ear = { x: 0, z: 0, down: false };
let clock = 0;
export function audioTime() { return clock; }
/** Whether a place is down in the cellar (stage 3), under the dock: anywhere without a height is up in the world. */
const below = (p: XZ & { y?: number }) => (p.y ?? 0) < CELLAR_Y / 2;
export function updAudio(dt: number, at: XZ & { y?: number }) {
  clock += dt;
  ear.x = at.x; ear.z = at.z; ear.down = below(at);
}

/** The screen's right, along the ground: things to the player's right on screen sound from the right. */
const RIGHT = { x: Math.cos(CAM_YAW), z: -Math.sin(CAM_YAW) };
/** At NEAR metres a sound is at half its volume; past FAR it isn't heard at all. */
const NEAR = 7, FAR = 26;
/** How far left or right on screen `at` is from the player, as a pan (-0.8 to 0.8). */
export const panOf = (at: XZ) => Math.max(-0.8, Math.min(0.8, ((at.x - ear.x) * RIGHT.x + (at.z - ear.z) * RIGHT.z) / 10));
function place(at?: XZ, through = false, flat = false) {
  if (!at) return { v: 1, pan: 0 };
  // the world above and the cellar don't hear each other
  if (!through && below(at) !== ear.down) return null;
  const d = Math.hypot(at.x - ear.x, at.z - ear.z);
  if (d > FAR) return null;
  return { v: flat ? 1 : 1 / (1 + (d / NEAR) ** 2), pan: panOf(at) };
}

// ---------- voices ----------
export interface Voice {
  /** Seconds from now. */
  t?: number;
  /** Where in the world it comes from, heard from the player. Left out, it's right here: the player's own, the UI.
   *  Heard only on its own level (by its height): up in the world, or down in the cellar. */
  at?: XZ & { y?: number };
  /** Heard from the other level too (the ring's crowd, through the floor), as loud as it says. */
  through?: boolean;
  /** Placed left or right only, not quieter with distance: its caller works out how far it carries (the crowd's, by
   *  the room the player's in). */
  flat?: boolean;
  /** Peak volume, 0 to 1. */
  v?: number;
  /** Seconds rising to the peak, held there, and dying away. */
  a?: number;
  hold?: number;
  d: number;
  bus?: Out;
  /** A node of the bus's own to go through instead of straight into it (the lounge band's mix, music.ts). */
  out?: AudioNode;
  /** Left (-1) or right (1), for a sound with no place in the world (the gloop ring's bubbles): in place of `at`'s. */
  pan?: number;
  /** Some of it sent on to other nodes as well, [node, how much] each: the gloop ring's reverb and echo (music.ts). */
  sends?: [AudioNode, number][];
}
export interface ToneVoice extends Voice {
  f: number;
  /** Glides to this pitch over the sound. */
  f2?: number;
  type?: OscillatorType;
  /** A waveform of its own (the gloop band's soft sawtooths, a reed's), in place of `type`. */
  wave?: PeriodicWave;
  /** Starts this much under the pitch (0.985: a little flat) and slides up onto it, the way a sax scoops into a note. */
  scoop?: number;
  /** A low-pass filter at this frequency, closing to `lp2` (a pluck's brightness fading), resonant by `q`. */
  lp?: number;
  lp2?: number;
  q?: number;
  /** Vibrato: its rate and depth, in Hz. */
  vib?: [number, number];
  /** Tremolo: its rate in Hz, and how deep, 0 to 1 (an electric piano's or a vibraphone's shimmer). */
  trem?: [number, number];
  /** Detuned this many cents (a second voice a hair off the first, for warmth). */
  detune?: number;
}
export interface NoiseVoice extends Voice {
  /** The filter (band-pass unless `kind` says otherwise): its frequency, gliding to `f2`, and its Q. */
  f: number;
  f2?: number;
  q?: number;
  kind?: BiquadFilterType;
}

/**
 * How much to turn a sound down for the ear: it's most sensitive around 3 kHz (the equal-loudness contours of
 * ISO 226), where a tone sounds several decibels louder, and sharper, than the same tone lower down. Turned down by
 * up to half there, tunes that climb don't get louder and harsher as they go.
 */
export const forEar = (f: number) => 1 / (1 + Math.exp(-(Math.log2(f / 3200) ** 2) / 1.6));

/** Voices sounding now, capped so a busy moment on a phone can't pile up hundreds. */
let voices = 0;
/** (Room for a crowd's shout, a dozen voices at once, over the music and everything else.) */
const MAX_VOICES = 64;

/** A voice's envelope, into its bus and placed left or right, at frequency `f`; null when it can't or needn't be heard. */
function envelope(o: Voice, f: number) {
  const bus = o.bus ?? 'sfx';
  if (!ac || ac.state !== 'running' || voices >= MAX_VOICES || prefs.mute[SETTING[bus]]) return null;
  // nobody hears the world while a scene is on: no need to play it, or to spend voices the scene needs
  if (hushed && (bus === 'sfx' || bus === 'amb')) return null;
  const p = place(o.at, o.through, o.flat);
  if (!p) return null;
  const t0 = ac.currentTime + 0.01 + (o.t ?? 0), a = o.a ?? 0.004, top = t0 + a + (o.hold ?? 0), t1 = top + o.d;
  const g = ac.createGain(), v = (o.v ?? 0.3) * p.v * forEar(f);
  // Silent until the envelope starts. A gain starts at 1, and a sound that starts between two samples lets its first
  // sample through at that before the envelope takes over: for noise, which can start anywhere up to full scale, a
  // loud click.
  g.gain.value = 0;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v, t0 + a);
  g.gain.setValueAtTime(v, top);
  g.gain.exponentialRampToValueAtTime(0.0001, t1);
  const nodes: AudioNode[] = [g];
  const into = o.out ?? buses[bus], pan = o.pan ?? p.pan;
  let last: AudioNode = g;
  if (pan) {
    const s = ac.createStereoPanner();
    s.pan.value = pan; s.connect(into); g.connect(s);
    nodes.push(s); last = s;
  } else g.connect(into);
  for (const [to, k] of o.sends ?? []) {
    const s = ac.createGain();
    s.gain.value = k; last.connect(s); s.connect(to);
    nodes.push(s);
  }
  voices++;
  return { g, t0, top, t1, nodes };
}
/** Lets go of a voice's nodes once its source has stopped. */
function release(src: AudioScheduledSourceNode, nodes: AudioNode[]) {
  src.onended = () => { voices--; nodes.forEach(n => n.disconnect()); };
}

/** A pitched sound: an oscillator through its envelope. */
export function tone(o: ToneVoice) {
  const e = envelope(o, o.f);
  if (!e) return;
  const c = ac!, osc = c.createOscillator();
  if (o.wave) osc.setPeriodicWave(o.wave); else osc.type = o.type ?? 'sine';
  if (o.detune) osc.detune.value = o.detune;
  osc.frequency.setValueAtTime(o.f * (o.scoop ?? 1), e.t0);
  if (o.scoop) osc.frequency.linearRampToValueAtTime(o.f, e.t0 + 0.07);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, e.t1);
  let out: AudioNode = osc;
  if (o.lp) {
    const f = c.createBiquadFilter();
    if (o.q) f.Q.value = o.q;
    f.frequency.setValueAtTime(o.lp, e.t0);
    if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, e.top + o.d * 0.5);
    osc.connect(f); out = f; e.nodes.push(f);
  }
  if (o.vib) {
    const lfo = c.createOscillator(), depth = c.createGain();
    lfo.frequency.value = o.vib[0]; depth.gain.value = o.vib[1];
    lfo.connect(depth); depth.connect(osc.frequency);
    lfo.start(e.t0); lfo.stop(e.t1);
    e.nodes.push(lfo, depth);
  }
  if (o.trem) {
    const lfo = c.createOscillator(), depth = c.createGain(), shimmer = c.createGain();
    lfo.frequency.value = o.trem[0]; depth.gain.value = o.trem[1] / 2; shimmer.gain.value = 1 - o.trem[1] / 2;
    lfo.connect(depth); depth.connect(shimmer.gain);
    out.connect(shimmer); out = shimmer;
    lfo.start(e.t0); lfo.stop(e.t1);
    e.nodes.push(lfo, depth, shimmer);
  }
  out.connect(e.g);
  osc.start(e.t0); osc.stop(e.t1 + 0.02);
  e.nodes.push(osc);
  release(osc, e.nodes);
}

/** The vowels a voice can shout, by their first three formants (Hz) and how loud each is, for a grown man's voice. */
export const VOWELS = {
  a: [[730, 1], [1090, 0.5], [2440, 0.16]],
  o: [[570, 1], [840, 0.55], [2410, 0.1]],
  e: [[530, 1], [1840, 0.4], [2480, 0.18]],
  u: [[440, 1], [1020, 0.32], [2240, 0.08]],
  i: [[300, 1], [2290, 0.3], [3010, 0.12]],
} as const;
export type Vowel = keyof typeof VOWELS;
export interface VocalVoice extends Voice {
  /** The pitch it starts on, and glides to. */
  f: number;
  f2?: number;
  vowel: Vowel;
  /** Formants scaled up for a smaller throat (1 a man's, about 1.15 a woman's). */
  throat?: number;
  /** Vibrato: its rate and depth, in Hz (a voice without it sounds like a machine, and a crowd of them, phasey). */
  vib?: [number, number];
}
/** A soft sawtooth for the vocal folds' buzz: its first 16 harmonics, falling off gently. */
let folds: PeriodicWave | null = null;
onAudio(() => {
  const n = 16, re = new Float32Array(n + 1), im = new Float32Array(n + 1);
  for (let k = 1; k <= n; k++) im[k] = 1 / k ** 1.1;
  folds = ac!.createPeriodicWave(re, im);
});
/**
 * A voice: the vocal folds' buzz through the throat's resonances (a band-pass filter at each of a vowel's formants),
 * with vibrato. One person's "hey!" or "ooh"; many at once, each at their own pitch, time and length, are a crowd.
 */
export function vocal(o: VocalVoice) {
  const e = envelope(o, 700);
  if (!e) return;
  const c = ac!, osc = c.createOscillator(), k = o.throat ?? 1;
  if (folds) osc.setPeriodicWave(folds); else osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(o.f, e.t0);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, e.t1);
  const sum = c.createGain();
  // a narrow formant lets little of the buzz through: made up for, so a voice is about as loud as a tone at its level
  sum.gain.value = 3.2;
  for (const [f, amp] of VOWELS[o.vowel]) {
    const bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = f * k; bp.Q.value = (f * k) / 90;
    g.gain.value = amp;
    osc.connect(bp); bp.connect(g); g.connect(sum);
    e.nodes.push(bp, g);
  }
  if (o.vib) {
    const lfo = c.createOscillator(), depth = c.createGain();
    lfo.frequency.value = o.vib[0]; depth.gain.value = o.vib[1];
    lfo.connect(depth); depth.connect(osc.frequency);
    lfo.start(e.t0); lfo.stop(e.t1);
    e.nodes.push(lfo, depth);
  }
  sum.connect(e.g);
  osc.start(e.t0); osc.stop(e.t1 + 0.02);
  e.nodes.push(osc, sum);
  release(osc, e.nodes);
}

/** A burst of filtered noise: a splash, a swish, a crunch, a shaker. */
export function noise(o: NoiseVoice) {
  const e = envelope(o, o.f);
  if (!e) return;
  const c = ac!, src = c.createBufferSource(), f = c.createBiquadFilter();
  src.buffer = noiseBuf; src.loop = true;
  f.type = o.kind ?? 'bandpass'; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f, e.t0);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, e.t1);
  src.connect(f); f.connect(e.g);
  src.start(e.t0, rnd() * (NOISE_SECS - 1)); src.stop(e.t1 + 0.02);
  e.nodes.push(src, f);
  release(src, e.nodes);
}

export interface Bed {
  /** The filter (its type, frequency and Q), on brown noise if `soft`, white otherwise. */
  kind: BiquadFilterType;
  f: number;
  q: number;
  soft?: boolean;
  /** A second, low-pass filter at this frequency, to take off what hiss is left. */
  smooth?: number;
  /** Throbbing: its rate in Hz, and how much, 0 to 1 (the way cicadas do). */
  am?: [number, number];
  /** Where in the noise it starts, in seconds: somewhere at random if not given. */
  from?: number;
}
/**
 * A never-ending noise, filtered, starting silent: the ambient beds (ambience.ts) set its level as they go. Its filters
 * stay put: a filter moved on every frame can blow up (see guard), so a sound that changes colour fades between two.
 */
export function bed(o: Bed) {
  const c = ac!, src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  src.buffer = o.soft ? softBuf : noiseBuf; src.loop = true;
  fl.type = o.kind; fl.frequency.value = o.f; fl.Q.value = o.q;
  g.gain.value = 0;
  src.connect(fl);
  let out: AudioNode = fl;
  if (o.smooth) {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = o.smooth;
    out.connect(lp); out = lp;
  }
  let lfo: OscillatorNode | undefined;
  if (o.am) {
    const throb = c.createGain(), depth = c.createGain();
    lfo = c.createOscillator();
    throb.gain.value = 1 - o.am[1] / 2;
    lfo.frequency.value = o.am[0]; depth.gain.value = o.am[1] / 2;
    lfo.connect(depth); depth.connect(throb.gain); lfo.start();
    out.connect(throb); out = throb;
  }
  out.connect(g);
  g.connect(buses.amb);
  src.start(0, o.from ?? rnd() * NOISE_SECS);
  /** Stops it for good, to make way for a new one. */
  const stop = () => { src.stop(); lfo?.stop(); g.disconnect(); };
  return { g, stop };
}

// ---------- recordings ----------
/**
 * The few recorded sounds, for the ring's crowd (synthesised, people sound like wind): a stadium crowd, and a hall
 * of people chatting for the murmur, cut down in public/sounds (see its CREDITS.md). They load the first time the ring's crowd is heard (stage 3), so nobody
 * downloads them before; until they're in, or if they can't load, ringSound.ts's synthesised crowd plays instead.
 */
export const CLIPS = {
  murmur: 'sounds/crowd-murmur.mp3', chant: 'sounds/crowd-chant-loop.mp3', roar: 'sounds/crowd-roar-loop.mp3',
  applause: 'sounds/crowd-applause.mp3', cheer1: 'sounds/crowd-cheer-1.mp3', cheer2: 'sounds/crowd-cheer-2.mp3',
  swell: 'sounds/crowd-swell.mp3',
} as const;
export type Clip = keyof typeof CLIPS;
const clips: Partial<Record<Clip, AudioBuffer>> = {};
let fetched = false;
/** Fetches the recordings, the first time it's called once sound is on (ringSound.ts, every frame of stage 3). */
export function loadClips() {
  if (fetched || !ac || typeof ac.decodeAudioData !== 'function' || typeof fetch !== 'function') return;
  fetched = true;
  for (const [k, url] of Object.entries(CLIPS) as [Clip, string][]) {
    fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject())).then(b => ac!.decodeAudioData(b))
      .then(buf => { clips[k] = buf; }).catch(() => { /* offline, or no such file: the synthesised crowd plays */ });
  }
}
/** Whether a recording's loaded (or, for tests, hands one in). */
export const hasClip = (k: Clip) => !!clips[k];
/** A loaded recording's length, in seconds (0 till it's in). */
export const clipLength = (k: Clip) => clips[k]?.duration ?? 0;
export function setClip(k: Clip, buf: AudioBuffer) { clips[k] = buf; }
export interface ClipVoice extends Voice {
  clip: Clip;
  /** Seconds into the recording to start from, and how fast to play it (a little slower is a little lower). */
  from?: number;
  rate?: number;
}
/**
 * Plays part of a recording, through an envelope like any other voice: from `from` seconds in, for the envelope's
 * length. False when it isn't loaded (so the caller can play something else).
 */
export function clip(o: ClipVoice) {
  const buf = clips[o.clip];
  if (!buf) return false;
  const e = envelope(o, 100);
  if (!e) return true;
  const src = ac!.createBufferSource();
  src.buffer = buf; src.playbackRate.value = o.rate ?? 1;
  src.connect(e.g);
  src.start(e.t0, Math.max(0, Math.min(o.from ?? 0, buf.duration - 0.2)));
  src.stop(e.t1 + 0.02);
  e.nodes.push(src);
  release(src, e.nodes);
  return true;
}
/** A recording looping endlessly into `bus`, silent until its level's set (like a bed): null till it's loaded.
 *  (Its ends are left off the loop: an MP3 is padded with a moment of silence at each.) */
export function clipBed(k: Clip, bus: Bus = 'amb') {
  const buf = clips[k];
  if (!buf || !ac) return null;
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = buf; src.loop = true; src.loopStart = 0.06; src.loopEnd = buf.duration - 0.06;
  g.gain.value = 0;
  src.connect(g); g.connect(buses[bus]);
  src.start(0, 0.06 + rnd() * (buf.duration - 0.2));
  return { g };
}

/** Moves a level or a frequency smoothly towards `v`, over about `k` seconds. */
export function glide(p: AudioParam, v: number, k = 0.3) {
  p.setTargetAtTime(v, ac!.currentTime, k);
}

// ---------- pacing ----------
const lastAt: Record<string, number> = {};
/** True at most once every `gap` seconds of play for `key`, so a quick run (coins by the dozen) plays as a patter. */
export function every(key: string, gap: number) {
  if (clock - (lastAt[key] ?? -1e9) < gap) return false;
  lastAt[key] = clock;
  return true;
}
const runs: Record<string, { n: number; t: number }> = {};
/** How many `key`s in a row have come less than `gap` seconds apart: a run of pick-ups climbs the scale. */
export function streak(key: string, gap = 0.45) {
  const r = runs[key] ??= { n: -1, t: -1e9 };
  r.n = clock - r.t < gap ? r.n + 1 : 0;
  r.t = clock;
  return r.n;
}

// ---------- pitch ----------
/** The major pentatonic scale, in semitones up from its root: five notes that sound well together in any order. */
const PENTA = [0, 2, 4, 7, 9];
/** The key everything is in, as a MIDI note; the music moves it with the seasons. */
export const key = { root: 62 };
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** The n-th note of the scale from the key's root (n can go below 0 or past 4, into other octaves), `oct` up. */
export function deg(n: number, oct = 0) {
  const o = Math.floor(n / 5);
  return hz(key.root + 12 * (o + oct) + PENTA[n - o * 5]);
}

// ---------- instruments ----------
type Play = Partial<Voice>;
/** A wooden bar, struck softly (the market's marimba): a sine, and a quick overtone two octaves up. */
export function marimba(f: number, o: Play = {}) {
  tone({ d: 0.45, ...o, f, a: 0.003 });
  tone({ ...o, f: f * 4, a: 0.002, d: 0.07, v: (o.v ?? 0.3) * 0.3 });
}
/** A plucked string, bright then mellow (the restaurant's koto). */
export function pluck(f: number, o: Play = {}) {
  tone({ d: 0.9, ...o, f, type: 'sawtooth', a: 0.003, lp: f * 7, lp2: f * 1.3 });
}
/**
 * A little bell: a few partials out of tune with each other, ringing out. Out-of-tune partials are less easy on the
 * ear than a harmonic tone's, so it's for one-off news, not for tunes.
 */
export function bell(f: number, o: Play = {}) {
  tone({ d: 1.1, ...o, f, a: 0.002 });
  tone({ ...o, f: f * 2.76, a: 0.002, d: 0.45, v: (o.v ?? 0.3) * 0.35 });
  tone({ ...o, f: f * 5.4, a: 0.002, d: 0.2, v: (o.v ?? 0.3) * 0.15 });
}
