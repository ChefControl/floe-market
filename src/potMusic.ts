// The cooking game's music (stage 3): "Gloop rush", as picked on its audition page, plays while the show's on at the
// pot (chanko.ts). It's the cellar's gloop ring (music.ts) with the brakes off: the same muddy bass, now bouncing in
// eighths, with the cellar's slides into each chord; a taiko on the one and the three and the wet slap on every
// backbeat (not the ring's half time); grit between; the ring's clappers every fourth bar; and a quicker, higher
// shamisen tune of its own, in C minor at 132, with mud bubbles here and there and, in the second half, shadowing the
// tune an octave up. It loops every sixteen bars, comes in from the top on a quick fade as the show starts, and fades
// out when it's over; the cellar's music fades out under it, and the crowd and the rest of the world's sound step back.
//
// As with the rest of the music: every note starts over at least 8 ms, nothing is bright above about 4 kHz, the waves
// are soft (only their first few harmonics, so a note's peak doesn't click), and no kick starts high and drops fast.
import { audioContext, buses, dimWorld, hz, noise, type NoiseVoice, onAudio, onTick, prefs, tone, type ToneVoice } from './audio';

// ---------- where it plays ----------
type Part = Partial<ToneVoice & NoiseVoice>;
/** Where the band plays into: dry, and through the room (a small reverb). The mix below sets them (and the audition
 *  page its own, so it plays this same code). */
const outs: { dry: Part; wet: Part } = { dry: { bus: 'music' }, wet: { bus: 'music' } };
export function playInto(dry: AudioNode, wet: AudioNode) { outs.dry = { bus: 'music', out: dry }; outs.wet = { bus: 'music', out: wet }; }
const compute = () => outs.dry, compute2 = () => outs.wet;

/** Soft sawtooths, made once for each audio context: a sawtooth's first `n` harmonics. */
const waves = new WeakMap<BaseAudioContext, Map<number, PeriodicWave>>();
function saw(count: number) {
  const audio = audioContext()!;
  let entries = waves.get(audio);
  if (!entries) waves.set(audio, entries = new Map<number, PeriodicWave>());
  let periodicWave = entries.get(count);
  if (!periodicWave) {
    const re = new Float32Array(count + 1), im = new Float32Array(count + 1);
    for (let index = 1; index <= count; index++) im[index] = 1 / index;
    entries.set(count, periodicWave = audio.createPeriodicWave(re, im));
  }
  return periodicWave;
}
/** A number from 0 to 1 for step `i`, the same every time round (the bubbles' places): the game's luck isn't used. */
const hash = (i: number) => { let x = Math.imul(i ^ 0x5BD1E995, 0x2C1B3C6D); x ^= x >>> 15; x = Math.imul(x, 0x297A2D39); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

// ---------- the instruments ----------
/** A taiko: low, barely bending, eased in, with a dull skin. */
const taiko = (time: number, value2 = 0.2) => { tone({ ...compute2(), f: 66, f2: 50, t: time, a: 0.015, d: 0.45, v: value2 }); noise({ ...compute2(), t: time, f: 320, kind: 'lowpass', a: 0.012, d: 0.08, v: value2 * 0.3 }); };
/** A shamisen: a twangy pluck, filtered dark. */
const shami = ({ model, time, value2 = 0.05, distance = 0.3 }: { model: number; time: number; value2?: number; distance?: number }) => tone({ ...compute2(), f: hz(model), t: time, wave: saw(6), a: 0.01, d: distance, v: value2, lp: hz(model) * 4, lp2: hz(model) * 1.2, q: 3 });
/** The gloop ring's bass: a soft sawtooth through a resonant low-pass that snaps shut, over a sine; sagging as it dies. */
function gloop({ model, time, distance, value2 = 0.16, slide = -0.7 }: { model: number; time: number; distance: number; value2?: number; slide?: number }) {
  const item = hz(model), f2 = item * 2 ** (slide / 12);
  tone({ ...compute(), f: item, f2, t: time, wave: saw(24), a: 0.012, d: distance, v: value2 * 0.45, lp: 1100, lp2: 170, q: 6 });
  tone({ ...compute(), f: item, f2, t: time, a: 0.012, d: distance, v: value2 });
}
/** The ring's wooden clappers (hyoshigi). */
const clapper = (time: number, value2 = 0.03) => { tone({ ...compute2(), f: 784, t: time, a: 0.008, d: 0.07, v: value2 }); tone({ ...compute2(), f: 784 * 2.6, t: time, a: 0.008, d: 0.035, v: value2 * 0.15 }); };
/** The gloop ring's wet slap: noise falling over a dull thud. */
const splat = (time: number, value2 = 0.05) => { noise({ ...compute2(), t: time, f: 1500, f2: 450, q: 1.4, a: 0.016, d: 0.13, v: value2 }); tone({ ...compute(), f: 170, f2: 130, t: time, a: 0.012, d: 0.09, v: value2 * 0.8 }); };
const grit = (time: number, value2 = 0.014) => noise({ ...compute(), t: time, f: 2600, q: 1.2, a: 0.01, d: 0.04, v: value2 });
/** A mud bubble: a sine rising quickly as it fades. */
const blub = (model: number, time: number, value2 = 0.025) => tone({ ...compute2(), f: hz(model), f2: hz(model) * 1.7, t: time, a: 0.01, d: 0.09, v: value2 });
// ---------- the tune ----------
/** A note of a tune: on which step of its bar, which note, and how many steps long. */
type Note = [scale: number, melody: number, len: number];
export interface PotStyle {
  name: string;
  bpm: number;
  /** Steps a beat (2: eighths, 4: sixteenths), steps a bar, and how late the off-steps fall (0.5: straight). */
  spb: number;
  steps: number;
  swing: number;
  /** Plays step `i` of the sixteen bars at `t` seconds from now (swung by the caller). */
  play: (i: number, time: number) => void;
}
/** Each bar's notes that start on step `s`. */
const on = (bar: Note[], scale: number) => bar.filter(note => note[0] === scale);

// ---- Gloop rush: the gloop ring, in C minor, at twice the pace ----
/** Cm, Cm, A♭, B♭, as in the cellar. */
const GLOOP_ROOTS = [0, 0, 8, 10];
/** The shamisen's tune, in sixteenths: the cellar's tune's shape, quicker and higher. */
const RUSH: Note[][] = [
  [[0, 67, 2], [3, 72, 1], [6, 72, 2], [10, 67, 2], [12, 70, 2]], [[0, 72, 2], [6, 67, 2], [10, 72, 2], [14, 75, 2]],
  [[0, 72, 3], [6, 75, 2], [10, 72, 2], [12, 68, 2]], [[0, 70, 2], [4, 74, 2], [8, 77, 2], [10, 74, 2], [12, 70, 2]],
  [[0, 79, 2], [3, 75, 1], [6, 72, 2], [10, 75, 2], [12, 79, 2]], [[0, 77, 2], [4, 75, 2], [7, 72, 1], [10, 70, 2], [12, 67, 2]],
  [[0, 72, 2], [3, 75, 1], [6, 72, 2], [8, 68, 2], [12, 63, 2]], [[0, 65, 2], [4, 70, 2], [8, 74, 2], [12, 72, 4]],
];
const rush: PotStyle = {
  name: 'Gloop rush', bpm: 132, spb: 4, steps: 16, swing: 0.54,
  play(i, time) {
    const bar = Math.floor(i / 16) % 16, second = bar % 4, scale = i % 16, root = GLOOP_ROOTS[second], low = 36 + ((root + 4) % 12) - 4;
    // the bass, bouncing: C2, A♭1, B♭1, with the cellar's slides into the next chord
    if (scale === 0) gloop({ model: low, time, distance: 0.3 });
    else if (scale === 4) gloop({ model: low + 12, time, distance: 0.12, value2: 0.1 });
    else if (scale === 6) gloop({ model: low, time, distance: 0.15, value2: 0.13 });
    else if (scale === 8) gloop({ model: low, time, distance: 0.25, value2: 0.15 });
    else if (scale === 11) gloop({ model: low + 12, time, distance: 0.1, value2: 0.09 });
    else if (scale === 12) gloop({ model: low + 7, time, distance: 0.12, value2: 0.11 });
    else if (scale === 14) gloop({ model: low, time, distance: 0.2, value2: 0.13, slide: second === 1 ? -5 : second === 3 ? 2 : -0.7 });
    // the taiko on the one and the three, the wet slap on every backbeat, grit between
    if (scale === 0) taiko(time, 0.2); else if (scale === 8) taiko(time, 0.15); else if (scale === 10 && bar % 2) taiko(time, 0.1);
    if (scale === 4 || scale === 12) splat(time);
    if (scale % 2 === 1) grit(time, 0.009); else if (scale % 4 === 2) grit(time, 0.015);
    if (second === 3 && (scale === 12 || scale === 14)) clapper(time);
    for (const [, model] of on(RUSH[bar % 8], scale)) {
      shami({ model, time, value2: 0.055, distance: 0.3 });
      // the second half: a bubble shadowing it an octave up
      if (bar >= 8) blub(model + 12, time + 60 / 132 / 4, 0.022);
    }
    // bubbles here and there, on the chord's notes
    if (scale % 2 === 0 && hash(i) < 0.12) blub(72 + root % 12 + [0, root ? 4 : 3, 7][Math.floor(hash(i + 999) * 3)] - (root >= 8 ? 12 : 0), time, 0.022);
  },
};

export const POT_STYLES = { rush };
/** Plays step `i` of `style` `t` seconds from now, the off-steps swung late. */
export function playPot(style: PotStyle, i: number, time: number) {
  const st = 60 / style.bpm / style.spb;
  style.play(i, i % 2 ? time + (style.swing - 0.5) * 2 * st : time);
}
/** A step of `style`, in seconds, and how many steps go round before it starts again (sixteen bars). */
export const potStep = (style: PotStyle) => 60 / style.bpm / style.spb;
export const potSteps = (style: PotStyle) => style.steps * 16;

// ---------- playing it at the pot ----------
/** The style that plays in the game. */
const style: PotStyle = rush;
/** The cue at full: a touch over the gloop ring (measured on the music's bus at the pot, three bosses down: 0.042 to its
 *  0.039 RMS), as the moment's the player's. */
const FULL = 0.9;
/** How far the crowd and the rest of the world's sound step back under it. */
const WORLD = 0.35;
/** The cue's mix: `level` fades it in and out; the band plays into `dry`, and into `room`, its reverb, as well. */
let level: GainNode | null = null;
function mix() {
  const audio = audioContext()!, dry = audio.createGain(), room = audio.createGain(), send = audio.createGain(), verb = audio.createConvolver();
  level = audio.createGain(); level.gain.value = 0; level.connect(buses.music);
  const count = Math.floor(audio.sampleRate * 1.6), ir = audio.createBuffer(2, count, audio.sampleRate);
  let seed = 7;
  for (let ch = 0; ch < 2; ch++) {
    const values = ir.getChannelData(ch);
    for (let i = 0; i < count; i++) { seed = (seed * 16807) % 2147483647; values[i] = (seed / 2147483647 * 2 - 1) * (1 - i / count) ** 2.6; }
  }
  verb.buffer = ir; send.gain.value = 0.2;
  dry.connect(level); room.connect(dry); room.connect(send); send.connect(verb); verb.connect(level);
  playInto(dry, room);
}
/** Where the cue is: playing (or fading out, till `until`), the step it's on and when the next is due. */
const cue = { on: false, step: 0, next: 0, until: Infinity };
/** Starts the cue from the top, fading in (the show's begun), or fades it out (it's over). */
export function potMusic({ play }: { play: boolean }) {
  const context = audioContext();
if (!context) return;
  if (!level) mix();
  const gain2 = level!.gain, now = context.currentTime;
  if (play) {
    Object.assign(cue, { on: true, step: 0, next: now + 0.05, until: Infinity });
    gain2.setTargetAtTime(FULL, now, 0.12);
    dimWorld(WORLD, 0.6);
  } else if (cue.on) {
    cue.until = now + 1.6;
    gain2.setTargetAtTime(0, now, 0.25);
    dimWorld(1, 1.2);
  }
  schedule();
}
/** Whether the cue has the music now (music.ts fades the stage's music out under it, and back as it fades out). */
export const potPlaying = () => cue.on && cue.until === Infinity;
export const potFading = () => cue.on && cue.until < Infinity;
/** Queues the cue's next steps on the audio clock (on the timer: the game holds still while the show's on). */
function schedule() {
  const context = audioContext();
if (!context || !cue.on) return;
  const now = context.currentTime;
  if (now > cue.until || prefs.mute.music || context.state !== 'running') { if (now > cue.until) cue.on = false; return; }
  // (a step whose time has gone by, the page held up, is let go: the cue carries on on its beat)
  while (cue.next < now + 0.2) {
    if (cue.next >= now) playPot(style, cue.step, cue.next - now);
    cue.next += potStep(style);
    cue.step = (cue.step + 1) % potSteps(style);
  }
}
onAudio(() => onTick(schedule));
/** For the tests: whether it's on, and how far it's faded in (0 to 1). */
export const potState = () => ({ on: cue.on, playing: potPlaying(), level: (level?.gain.value ?? 0) / FULL, style: style.name });
