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
const step = (count: number) => Math.max(1, Math.min(10, Math.round(count)));
try {
  const record = JSON.parse(localStorage.getItem(PREFS) ?? '{}') as Record<string, unknown>;
  const level = (record.level ?? {}) as Record<string, unknown>, mute = (record.mute ?? {}) as Record<string, unknown>;
  const vol = (record.vol ?? {}) as Record<string, unknown>;
  for (const second of BUSES) {
    // older settings: volumes as a share of the mix, and sound or music switched off
    const value2 = vol[second];
    if (typeof value2 === 'number' && value2 > 0 && value2 <= 2) prefs.level[second] = step(7 + 3 * Math.log2(value2));
    if (record.sound === false || (second === 'music' && record.music === false)) prefs.mute[second] = true;
    const left = level[second], model = mute[second];
    if (typeof left === 'number' && left >= 1 && left <= 10) prefs.level[second] = step(left);
    if (typeof model === 'boolean') prefs.mute[second] = model;
  }
} catch { /* storage unavailable or unreadable: the defaults */ }

function keep() {
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* storage unavailable */ }
  level();
}
/** Sets how loud a kind of sound is, 1 to 10. */
export function setLevel(bus2: Bus, count: number) {
  prefs.level[bus2] = step(count);
  keep();
}
export function setMute({ bus2, on }: { bus2: Bus; on: boolean }) {
  prefs.mute[bus2] = on;
  keep();
}
/** What a bus's gain is, for its level and mute. */
const busLevel = (bus2: Bus) => (prefs.mute[bus2] ? 0 : LEVEL[bus2] * gainOf(prefs.level[bus2]));
/** A scene has the stage: the world's effects and ambience are silent (the music makes room by itself, music.ts). */
let hushed = false;
/** How far the world's effects and ambience step back besides, 0 to 1 (under the cooking game's music: potMusic.ts). */
let dimmed = 1;
const worldLevel = (bus2: Bus) => (hushed ? 0 : busLevel(bus2) * dimmed);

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
export const between = (first: number, second2: number) => first + (second2 - first) * rnd();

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
export function onAudio(callback: () => void) {
  if (ac) callback(); else ready.push(callback);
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
  for (const bus2 of BUSES) {
    const gain2 = buses[bus2] = ac.createGain();
    gain2.gain.value = bus2 === 'music' ? 1 : worldLevel(bus2);
  }
  buses.cue = ac.createGain();
  buses.cue.gain.value = busLevel('sfx');
  // like the music's own bus, at full: the music's volume (musicVol) sets its level
  buses.scene = ac.createGain();
  guard(ac);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * NOISE_SECS, ac.sampleRate);
  const values = noiseBuf.getChannelData(0);
  for (let i = 0; i < values.length; i++) values[i] = rnd() * 2 - 1;
  softBuf = ac.createBuffer(1, ac.sampleRate * NOISE_SECS, ac.sampleRate);
  const values2 = softBuf.getChannelData(0), count = values2.length;
  let last = 0;
  for (let i = 0; i < count; i++) { last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02; values2[i] = last * 3.5; }
  // it loops: lean it so its end meets its start, or the seam would click every few seconds
  const lean = values2[count - 1] - values2[0];
  for (let i = 0; i < count; i++) values2[i] -= lean * i / (count - 1);
  musicVol.gain.value = busLevel('music');
  void ac.resume();
  ticker();
  ready.splice(0).forEach(callback => callback());
}
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const) window.addEventListener(ev, wake, true);
// ---------- keeping time ----------
// The music is scheduled a moment ahead on the audio clock, a step at a time. From the game's frames alone it ran dry
// whenever the browser slowed them down, as it does for a window that isn't in front (alt-tabbed away): the notes
// already queued played on, the rest came late, crammed together, or not at all, and the music lost its beat. So the
// schedulers also run on a worker's timer, which a browser keeps ticking for a page in the background.
const ticks: (() => void)[] = [];
/** Runs `f` every few hundredths of a second while sound is running, between the game's frames as well as on them. */
export function onTick(callback: () => void) { ticks.push(callback); }
function ticker() {
  if (typeof Worker === 'undefined') return;
  const worker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 40)'], { type: 'text/javascript' })));
  worker.onmessage = () => { if (ac?.state === 'running') ticks.forEach(callback => callback()); };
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
  for (const bus2 of ['sfx', 'amb'] as Bus[]) buses[bus2].gain.setTargetAtTime(worldLevel(bus2), ac.currentTime, 0.05);
  buses.cue.gain.setTargetAtTime(busLevel('sfx'), ac.currentTime, 0.05);
}

/** Quiets the world's effects and ambience for a scene (on), or brings them back (off). */
export function hushWorld(on: boolean) {
  if (hushed === on) return;
  hushed = on;
  if (!ac) return;
  for (const bus2 of ['sfx', 'amb'] as Bus[]) buses[bus2].gain.setTargetAtTime(worldLevel(bus2), ac.currentTime, on ? 0.1 : 0.4);
}
/** Turns the world's effects and ambience down to `k` of their level (1: back up), over about `secs`. */
export function dimWorld(factor: number, secs: number) {
  dimmed = factor;
  if (!ac) return;
  for (const bus2 of ['sfx', 'amb'] as Bus[]) buses[bus2].gain.setTargetAtTime(worldLevel(bus2), ac.currentTime, secs / 3);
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
function guard(audio: AudioContext) {
  // (the music and a scene's music through the music's volume, the rest straight into the mix)
  const to = (out2: Out) => out2 === 'music' || out2 === 'scene' ? musicVol : master;
  const straight = () => OUTS.forEach(out2 => buses[out2].connect(to(out2)));
  if (!audio.audioWorklet) { straight(); return; }
  audio.audioWorklet.addModule(URL.createObjectURL(new Blob([GUARD], { type: 'text/javascript' }))).then(() => {
    for (const out2 of OUTS) {
      const audioWorkletNode = new AudioWorkletNode(audio, 'guard', { outputChannelCount: [2] });
      audioWorkletNode.port.onmessage = () => broken(out2);
      buses[out2].connect(audioWorkletNode); audioWorkletNode.connect(to(out2));
    }
  }, straight);
}
const fixes: ((bus: Out) => void)[] = [];
/** Runs `f` with the output whenever its guard finds something gone wrong on it, to build its endless sounds again. */
export function onBroken(callback: (bus: Out) => void) { fixes.push(callback); }
/** Something on `bus` has gone wrong (NaN, or a runaway level): its guard has silenced it; build it again. */
export function broken(bus: Out) { fixes.forEach(callback => callback(bus)); }

/** Where the music's been faded to (duck), for a hush to bring it back to; and till when a hush holds it down. */
let ducked = 1, hushTill = 0;
/** Fades the music down (0) or back up (1): under the songs, and for the stage-up's fanfare. (Not during a hush: it
 *  comes back to this when the hush is over.) */
export function duck(factor: number, secs: number) {
  ducked = factor;
  if (ac && ac.currentTime >= hushTill) buses.music.gain.setTargetAtTime(factor, ac.currentTime, secs / 3);
}
/**
 * Everything but the cues (the music, the world's effects and its ambience) drops away almost to nothing for `secs`,
 * then swells back: the gong's stroke ringing out over a cellar gone quiet. Smooth both ways, no step in any gain.
 */
export function hushFor(secs: number) {
  if (!ac) return;
  const currentTime2 = ac.currentTime, back = currentTime2 + secs;
  // (the music's ducking keeps off till it's swelled most of the way back)
  hushTill = back + 1.2;
  const dip = (gain2: GainNode, to: number) => {
    // (held where it is, mid-fade or not: Firefox has no cancelAndHoldAtTime, and takes its last value instead)
    if (gain2.gain.cancelAndHoldAtTime) gain2.gain.cancelAndHoldAtTime(currentTime2);
    else { gain2.gain.cancelScheduledValues(currentTime2); gain2.gain.setValueAtTime(gain2.gain.value, currentTime2); }
    gain2.gain.setTargetAtTime(to * 0.03, currentTime2, 0.04);
    gain2.gain.setTargetAtTime(to, back, 0.35);
  };
  dip(buses.music, ducked);
  for (const bus2 of ['sfx', 'amb'] as Bus[]) dip(buses[bus2], worldLevel(bus2));
}

// ---------- where sounds come from ----------
/** Where the ears are (the player, and whether down in the cellar), and the game's clock for sound; kept by updAudio. */
export const ear = { x: 0, z: 0, down: false };
let clock = 0;
export function audioTime() { return clock; }
/** Whether a place is down in the cellar (stage 3), under the dock: anywhere without a height is up in the world. */
const below = (point: XZ & { y?: number }) => (point.y ?? 0) < CELLAR_Y / 2;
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
function place({ at, through = false, flat = false }: { at?: XZ; through?: boolean; flat?: boolean } = {}) {
  if (!at) return { v: 1, pan: 0 };
  // the world above and the cellar don't hear each other
  if (!through && below(at) !== ear.down) return null;
  const distance = Math.hypot(at.x - ear.x, at.z - ear.z);
  if (distance > FAR) return null;
  return { v: flat ? 1 : 1 / (1 + (distance / NEAR) ** 2), pan: panOf(at) };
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
export const forEar = (item: number) => 1 / (1 + Math.exp(-(Math.log2(item / 3200) ** 2) / 1.6));

/** Voices sounding now, capped so a busy moment on a phone can't pile up hundreds. */
let voices = 0;
/** (Room for a crowd's shout, a dozen voices at once, over the music and everything else.) */
const MAX_VOICES = 64;

/** A voice's envelope, into its bus and placed left or right, at frequency `f`; null when it can't or needn't be heard. */
function envelope(voice: Voice, item: number) {
  const bus = voice.bus ?? 'sfx';
  if (!ac || ac.state !== 'running' || voices >= MAX_VOICES || prefs.mute[SETTING[bus]]) return null;
  // nobody hears the world while a scene is on: no need to play it, or to spend voices the scene needs
  if (hushed && (bus === 'sfx' || bus === 'amb')) return null;
  const point = place({ at: voice.at, through: voice.through, flat: voice.flat });
  if (!point) return null;
  const t0 = ac.currentTime + 0.01 + (voice.t ?? 0), first = voice.a ?? 0.004, top = t0 + first + (voice.hold ?? 0), t1 = top + voice.d;
  const gain2 = ac.createGain(), value3 = (voice.v ?? 0.3) * point.v * forEar(item);
  // Silent until the envelope starts. A gain starts at 1, and a sound that starts between two samples lets its first
  // sample through at that before the envelope takes over: for noise, which can start anywhere up to full scale, a
  // loud click.
  gain2.gain.value = 0;
  gain2.gain.setValueAtTime(0.0001, t0);
  gain2.gain.linearRampToValueAtTime(value3, t0 + first);
  gain2.gain.setValueAtTime(value3, top);
  gain2.gain.exponentialRampToValueAtTime(0.0001, t1);
  const nodes: AudioNode[] = [gain2];
  const into = voice.out ?? buses[bus], pan = voice.pan ?? point.pan;
  let last: AudioNode = gain2;
  if (pan) {
    const stereoPannerNode = ac.createStereoPanner();
    stereoPannerNode.pan.value = pan; stereoPannerNode.connect(into); gain2.connect(stereoPannerNode);
    nodes.push(stereoPannerNode); last = stereoPannerNode;
  } else gain2.connect(into);
  for (const [to, factor] of voice.sends ?? []) {
    const gain3 = ac.createGain();
    gain3.gain.value = factor; last.connect(gain3); gain3.connect(to);
    nodes.push(gain3);
  }
  voices++;
  return { g: gain2, t0, top, t1, nodes };
}
/** Lets go of a voice's nodes once its source has stopped. */
function release(src: AudioScheduledSourceNode, nodes: AudioNode[]) {
  src.onended = () => { voices--; nodes.forEach(audioNode => audioNode.disconnect()); };
}

/** A pitched sound: an oscillator through its envelope. */
export function tone(toneVoice: ToneVoice) {
  const entry = envelope(toneVoice, toneVoice.f);
  if (!entry) return;
  const audio = ac!, osc = audio.createOscillator();
  if (toneVoice.wave) osc.setPeriodicWave(toneVoice.wave); else osc.type = toneVoice.type ?? 'sine';
  if (toneVoice.detune) osc.detune.value = toneVoice.detune;
  osc.frequency.setValueAtTime(toneVoice.f * (toneVoice.scoop ?? 1), entry.t0);
  if (toneVoice.scoop) osc.frequency.linearRampToValueAtTime(toneVoice.f, entry.t0 + 0.07);
  if (toneVoice.f2) osc.frequency.exponentialRampToValueAtTime(toneVoice.f2, entry.t1);
  let out: AudioNode = osc;
  if (toneVoice.lp) {
    const biquadFilterNode = audio.createBiquadFilter();
    if (toneVoice.q) biquadFilterNode.Q.value = toneVoice.q;
    biquadFilterNode.frequency.setValueAtTime(toneVoice.lp, entry.t0);
    if (toneVoice.lp2) biquadFilterNode.frequency.exponentialRampToValueAtTime(toneVoice.lp2, entry.top + toneVoice.d * 0.5);
    osc.connect(biquadFilterNode); out = biquadFilterNode; entry.nodes.push(biquadFilterNode);
  }
  if (toneVoice.vib) {
    const lfo = audio.createOscillator(), depth = audio.createGain();
    lfo.frequency.value = toneVoice.vib[0]; depth.gain.value = toneVoice.vib[1];
    lfo.connect(depth); depth.connect(osc.frequency);
    lfo.start(entry.t0); lfo.stop(entry.t1);
    entry.nodes.push(lfo, depth);
  }
  if (toneVoice.trem) {
    const lfo = audio.createOscillator(), depth = audio.createGain(), shimmer = audio.createGain();
    lfo.frequency.value = toneVoice.trem[0]; depth.gain.value = toneVoice.trem[1] / 2; shimmer.gain.value = 1 - toneVoice.trem[1] / 2;
    lfo.connect(depth); depth.connect(shimmer.gain);
    out.connect(shimmer); out = shimmer;
    lfo.start(entry.t0); lfo.stop(entry.t1);
    entry.nodes.push(lfo, depth, shimmer);
  }
  out.connect(entry.g);
  osc.start(entry.t0); osc.stop(entry.t1 + 0.02);
  entry.nodes.push(osc);
  release(osc, entry.nodes);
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
  const count = 16, re = new Float32Array(count + 1), im = new Float32Array(count + 1);
  for (let index = 1; index <= count; index++) im[index] = 1 / index ** 1.1;
  folds = ac!.createPeriodicWave(re, im);
});
/**
 * A voice: the vocal folds' buzz through the throat's resonances (a band-pass filter at each of a vowel's formants),
 * with vibrato. One person's "hey!" or "ooh"; many at once, each at their own pitch, time and length, are a crowd.
 */
export function vocal(vocalVoice: VocalVoice) {
  const entry = envelope(vocalVoice, 700);
  if (!entry) return;
  const audio = ac!, osc = audio.createOscillator(), factor = vocalVoice.throat ?? 1;
  if (folds) osc.setPeriodicWave(folds); else osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(vocalVoice.f, entry.t0);
  if (vocalVoice.f2) osc.frequency.exponentialRampToValueAtTime(vocalVoice.f2, entry.t1);
  const sum = audio.createGain();
  // a narrow formant lets little of the buzz through: made up for, so a voice is about as loud as a tone at its level
  sum.gain.value = 3.2;
  for (const [item, amp] of VOWELS[vocalVoice.vowel]) {
    const bp = audio.createBiquadFilter(), gain2 = audio.createGain();
    bp.type = 'bandpass'; bp.frequency.value = item * factor; bp.Q.value = (item * factor) / 90;
    gain2.gain.value = amp;
    osc.connect(bp); bp.connect(gain2); gain2.connect(sum);
    entry.nodes.push(bp, gain2);
  }
  if (vocalVoice.vib) {
    const lfo = audio.createOscillator(), depth = audio.createGain();
    lfo.frequency.value = vocalVoice.vib[0]; depth.gain.value = vocalVoice.vib[1];
    lfo.connect(depth); depth.connect(osc.frequency);
    lfo.start(entry.t0); lfo.stop(entry.t1);
    entry.nodes.push(lfo, depth);
  }
  sum.connect(entry.g);
  osc.start(entry.t0); osc.stop(entry.t1 + 0.02);
  entry.nodes.push(osc, sum);
  release(osc, entry.nodes);
}

/** A burst of filtered noise: a splash, a swish, a crunch, a shaker. */
export function noise(noiseVoice: NoiseVoice) {
  const entry = envelope(noiseVoice, noiseVoice.f);
  if (!entry) return;
  const audio = ac!, src = audio.createBufferSource(), biquadFilterNode = audio.createBiquadFilter();
  src.buffer = noiseBuf; src.loop = true;
  biquadFilterNode.type = noiseVoice.kind ?? 'bandpass'; biquadFilterNode.Q.value = noiseVoice.q ?? 1;
  biquadFilterNode.frequency.setValueAtTime(noiseVoice.f, entry.t0);
  if (noiseVoice.f2) biquadFilterNode.frequency.exponentialRampToValueAtTime(noiseVoice.f2, entry.t1);
  src.connect(biquadFilterNode); biquadFilterNode.connect(entry.g);
  src.start(entry.t0, rnd() * (NOISE_SECS - 1)); src.stop(entry.t1 + 0.02);
  entry.nodes.push(src, biquadFilterNode);
  release(src, entry.nodes);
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
export function bed(bed2: Bed) {
  const audio = ac!, src = audio.createBufferSource(), fl = audio.createBiquadFilter(), gain2 = audio.createGain();
  src.buffer = bed2.soft ? softBuf : noiseBuf; src.loop = true;
  fl.type = bed2.kind; fl.frequency.value = bed2.f; fl.Q.value = bed2.q;
  gain2.gain.value = 0;
  src.connect(fl);
  let out: AudioNode = fl;
  if (bed2.smooth) {
    const lp = audio.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = bed2.smooth;
    out.connect(lp); out = lp;
  }
  let lfo: OscillatorNode | undefined;
  if (bed2.am) {
    const throb = audio.createGain(), depth = audio.createGain();
    lfo = audio.createOscillator();
    throb.gain.value = 1 - bed2.am[1] / 2;
    lfo.frequency.value = bed2.am[0]; depth.gain.value = bed2.am[1] / 2;
    lfo.connect(depth); depth.connect(throb.gain); lfo.start();
    out.connect(throb); out = throb;
  }
  out.connect(gain2);
  gain2.connect(buses.amb);
  src.start(0, bed2.from ?? rnd() * NOISE_SECS);
  /** Stops it for good, to make way for a new one. */
  const stop = () => { src.stop(); lfo?.stop(); gain2.disconnect(); };
  return { g: gain2, stop };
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
  for (const [factor, url] of Object.entries(CLIPS) as [Clip, string][]) {
    fetch(url).then(response => (response.ok ? response.arrayBuffer() : Promise.reject())).then(arrayBuffer2 => ac!.decodeAudioData(arrayBuffer2))
      .then(buf => { clips[factor] = buf; }).catch(() => { /* offline, or no such file: the synthesised crowd plays */ });
  }
}
/** Whether a recording's loaded (or, for tests, hands one in). */
export const hasClip = (factor: Clip) => !!clips[factor];
/** A loaded recording's length, in seconds (0 till it's in). */
export const clipLength = (factor: Clip) => clips[factor]?.duration ?? 0;
export function setClip(factor: Clip, buf: AudioBuffer) { clips[factor] = buf; }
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
export function clip(clipVoice: ClipVoice) {
  const buf = clips[clipVoice.clip];
  if (!buf) return false;
  const entry = envelope(clipVoice, 100);
  if (!entry) return true;
  const src = ac!.createBufferSource();
  src.buffer = buf; src.playbackRate.value = clipVoice.rate ?? 1;
  src.connect(entry.g);
  src.start(entry.t0, Math.max(0, Math.min(clipVoice.from ?? 0, buf.duration - 0.2)));
  src.stop(entry.t1 + 0.02);
  entry.nodes.push(src);
  release(src, entry.nodes);
  return true;
}
/** A recording looping endlessly into `bus`, silent until its level's set (like a bed): null till it's loaded.
 *  (Its ends are left off the loop: an MP3 is padded with a moment of silence at each.) */
export function clipBed(factor: Clip, bus: Bus = 'amb') {
  const buf = clips[factor];
  if (!buf || !ac) return null;
  const src = ac.createBufferSource(), gain2 = ac.createGain();
  src.buffer = buf; src.loop = true; src.loopStart = 0.06; src.loopEnd = buf.duration - 0.06;
  gain2.gain.value = 0;
  src.connect(gain2); gain2.connect(buses[bus]);
  src.start(0, 0.06 + rnd() * (buf.duration - 0.2));
  return { g: gain2 };
}

/** Moves a level or a frequency smoothly towards `v`, over about `k` seconds. */
export function glide(audioParam: AudioParam, value3: number, factor = 0.3) {
  audioParam.setTargetAtTime(value3, ac!.currentTime, factor);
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
  const radius = runs[key] ??= { n: -1, t: -1e9 };
  radius.n = clock - radius.t < gap ? radius.n + 1 : 0;
  radius.t = clock;
  return radius.n;
}

// ---------- pitch ----------
/** The major pentatonic scale, in semitones up from its root: five notes that sound well together in any order. */
const PENTA = [0, 2, 4, 7, 9];
/** The key everything is in, as a MIDI note; the music moves it with the seasons. */
export const key = { root: 62 };
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** The n-th note of the scale from the key's root (n can go below 0 or past 4, into other octaves), `oct` up. */
export function deg(count: number, oct = 0) {
  const object = Math.floor(count / 5);
  return hz(key.root + 12 * (object + oct) + PENTA[count - object * 5]);
}

// ---------- instruments ----------
type Play = Partial<Voice>;
/** A wooden bar, struck softly (the market's marimba): a sine, and a quick overtone two octaves up. */
export function marimba(item: number, partial: Play = {}) {
  tone({ d: 0.45, ...partial, f: item, a: 0.003 });
  tone({ ...partial, f: item * 4, a: 0.002, d: 0.07, v: (partial.v ?? 0.3) * 0.3 });
}
/** A plucked string, bright then mellow (the restaurant's koto). */
export function pluck(item: number, partial: Play = {}) {
  tone({ d: 0.9, ...partial, f: item, type: 'sawtooth', a: 0.003, lp: item * 7, lp2: item * 1.3 });
}
/**
 * A little bell: a few partials out of tune with each other, ringing out. Out-of-tune partials are less easy on the
 * ear than a harmonic tone's, so it's for one-off news, not for tunes.
 */
export function bell(item: number, partial: Play = {}) {
  tone({ d: 1.1, ...partial, f: item, a: 0.002 });
  tone({ ...partial, f: item * 2.76, a: 0.002, d: 0.45, v: (partial.v ?? 0.3) * 0.35 });
  tone({ ...partial, f: item * 5.4, a: 0.002, d: 0.2, v: (partial.v ?? 0.3) * 0.15 });
}
