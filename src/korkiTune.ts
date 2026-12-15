// Korki's tune at his golden statue (korki.ts): "5,000 km", as picked on the audition page, our own, in the game's own
// sound. It's sad, then heroic, for the good times: a felt piano plays a falling tune in B minor, alone and a little
// muffled, over two notes rocking back and forth (his alarm, slowed right down and far away); then the timpani swell and
// it turns to D major and climbs, the strings in octaves over a horn, a piano driving the chords, soft timpani and a
// march snare. The second time it climbs higher, a horn under the tune, and comes home to D major before the sad tune
// comes round again. It took its tempo, key and muffled sound from the song the statue played before; the tune and
// chords are our own.
//
// Thirty-two bars at 72, about a minute and three quarters, then round again. While it plays the game's sounds are on D
// major pentatonic (the same notes as B minor pentatonic). It plays into a mix of its own, through a room's reverb and
// a gentle low-pass (nothing much over 3 kHz), and music.ts fades it in as the player lingers on the statue's pad. As
// with the rest of the music: every note starts over at least 8 ms, nothing is bright above about 4 kHz, and nothing
// drops fast.
import { audioContext, buses, hz, noise, rnd, tone, type ToneVoice } from './audio';
import { type Bar, bars } from './score';

export const KORKI_TUNE = { sounds: 62, bpm: 72 };

// ---------- the tune ----------
/** The sad tune, sixteen bars: falling, with room in it, ending each half on the leading note or home. */
const SAD = bars(`r:2 d5 c#5 b4:4 | r:2 d5 e5 f#5:3 e5 | d5:4 a4:4 | c#5:2 b4 a4 e5:4 |
  r:2 d5 c#5 b4:2 f#5:2 | g5:3 f#5 e5:2 d5:2 | e5:2 d5 c#5 b4:2 g4:2 | a#4:6 r:2 |
  r:2 b5:2 a5 g5 f#5:2 | f#5:4 e5:2 d5:2 | e5:3 d5 b4:2 e5:2 | d5:6 r:2 |
  r:2 b5:2 a5 g5 d6:2 | c#6:4 b5:2 a5:2 | a#5:2 b5 c#6 f#5:4 | d5:2 c#5 b4:5`);
/** The good times: in D, rising in fourths. */
const HERO = bars(`a4:3 d5 e5:2 f#5:2 | e5:3 a4 c#5:2 e5:2 | f#5:3 e5 d5:2 b4:2 | d5:4 r:2 a4 d5 |
  g5:3 f#5 e5:2 d5:2 | f#5:3 e5 d5:2 a5:2 | g5:3 f#5 e5:2 e5 f#5 | e5:6 r:2`);
/** ...and the second time, climbing higher and home. */
const HOME = [...HERO.slice(0, 6), ...bars('b5:3 a5 g5:2 f#5 e5 | d5:6 r:2')];
const TUNE: Bar[] = [...SAD, ...HERO, ...HOME];

interface Chord { root: number; tones: number[] }
const ch = (root: number, tones: number[]): Chord => ({ root, tones });
/** Each chord's bass, and three notes in the middle. */
const CHORDS: Record<string, Chord> = {
  Bm: ch(47, [59, 62, 66]), G: ch(43, [59, 62, 66]), D: ch(50, [57, 62, 66]), A: ch(45, [57, 61, 64]),
  Em: ch(40, [59, 62, 67]), 'F#7': ch(42, [58, 61, 64]), Dmaj: ch(50, [57, 62, 66]), Gmaj: ch(43, [59, 62, 67]),
};
/** A chord a bar. */
const HARMONY = [
  'Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'F#7', 'G', 'D', 'Em', 'Bm', 'G', 'A', 'F#7', 'Bm',
  'Dmaj', 'A', 'Bm', 'Gmaj', 'Gmaj', 'Dmaj', 'Em', 'A', 'Dmaj', 'A', 'Bm', 'Gmaj', 'Gmaj', 'Dmaj', 'Gmaj', 'Dmaj',
].map(label => CHORDS[label]);
/** The two rocking notes: the chord's top two, an octave up, in eighths. */
const rock = (chord: Chord, scale: number) => chord.tones[scale % 2 ? 2 : 1] + 12;
/** The horn's note under the tune: the bar's chord tone nearest a tenth below it, so it's always in the chord. */
function under(chord: Chord, count: number) {
  const pcs = [chord.root, ...chord.tones].map(point => point % 12);
  let model = count - 14;
  while (!pcs.includes(((model % 12) + 12) % 12)) model--;
  return model;
}

// ---------- the mix ----------
/** `level` fades it in and out (through a gentle low-pass); `dry` plays straight in, `wet` through a room's reverb as well. */
let level: GainNode | null = null, dry: GainNode, wet: GainNode, saw: PeriodicWave, reed: PeriodicWave;
function mix() {
  const audio = audioContext()!;
  level = audio.createGain(); level.gain.value = 0;
  const lp = audio.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.5;
  level.connect(lp); lp.connect(buses.music);
  dry = audio.createGain(); dry.connect(level);
  wet = audio.createGain(); wet.connect(dry);
  const room = audio.createConvolver(), count = Math.floor(audio.sampleRate * 3), ir = audio.createBuffer(2, count, audio.sampleRate);
  for (let index = 0; index < 2; index++) {
    const values = ir.getChannelData(index);
    for (let i = 0; i < count; i++) values[i] = (rnd() * 2 - 1) * (1 - i / count) ** 2;
  }
  room.buffer = ir;
  const send = audio.createGain(); send.gain.value = 0.4;
  wet.connect(send); send.connect(room); room.connect(level);
  // soft waveforms with only their first few harmonics: a plain sawtooth clicks at its peaks
  const wave = (height: number[]) => {
    const re = new Float32Array(height.length + 1), im = new Float32Array(height.length + 1);
    height.forEach((value2, index2) => { im[index2 + 1] = value2; });
    return audio.createPeriodicWave(re, im);
  };
  saw = wave([1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 7, 1 / 8]);
  reed = wave([1, 0.5, 0.33, 0.18, 0.2, 0.08, 0.1, 0.04]);
}
const into = (room = true): Partial<ToneVoice> => ({ bus: 'music', out: room ? wet : dry });

// ---------- the band ----------
/** A felt piano: the hammer muffled, round and soft. */
function felt({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number }) {
  const item = hz(model);
  tone({ ...into(), t: time, f: item, a: 0.012, d: distance, v: value2, lp: Math.min(1600, item * 3), lp2: item * 1.2 });
  tone({ ...into(), t: time, f: item, type: 'triangle', detune: 4, a: 0.012, d: distance * 0.6, v: value2 * 0.35, lp: 1200 });
}
/** A soft pad, slow in. */
const pad = ({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number }) =>
  tone({ ...into(), t: time, f: hz(model), type: 'triangle', a: 0.5, hold, d: 1.2, v: value2, lp: 1200, vib: [0.3, 1] });
/** Strings: two soft sawtooths a few cents apart. */
function strings({ model, time, hold, value2, first = 0.4 }: { model: number; time: number; hold: number; value2: number; first?: number }) {
  const item = hz(model);
  for (const detune of [-7, 7]) tone({ ...into(), t: time, f: item, wave: saw, detune, a: first, hold, d: 0.9, v: value2 / 2, lp: Math.min(1800, item * 4), vib: [5, item * 0.003] });
}
/** A soft acoustic piano. */
function piano({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number }) {
  const item = hz(model);
  tone({ ...into(), t: time, f: item, a: 0.008, d: distance, v: value2 });
  tone({ ...into(), t: time, f: item, type: 'triangle', detune: 5, a: 0.008, d: distance * 0.6, v: value2 * 0.4, lp: 2200 });
  if (item < 1000) tone({ ...into(), t: time, f: item * 2, a: 0.008, d: distance * 0.25, v: value2 * 0.15 });
}
/** A round bass. */
function bass({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number }) {
  const item = hz(model);
  tone({ ...into(false), t: time, f: item, a: 0.015, d: distance, v: value2 });
  tone({ ...into(false), t: time, f: item, type: 'triangle', a: 0.015, d: distance * 0.6, v: value2 * 0.4, lp: 500 });
}
/** A French horn: warm, slow in, round. */
function horn({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number }) {
  const item = hz(model);
  tone({ ...into(), t: time, f: item, wave: reed, a: 0.12, hold, d: 0.5, v: value2, lp: Math.min(1400, item * 3), vib: [4.5, item * 0.002] });
  tone({ ...into(), t: time, f: item, a: 0.12, hold, d: 0.5, v: value2 * 0.6 });
}
/** A soft timpani: a low tom barely bending, nothing much under 95 Hz. */
function timp(time: number, value2: number) {
  tone({ ...into(), t: time, f: 120, f2: 98, a: 0.015, d: 0.6, v: value2 });
  noise({ ...into(), t: time, f: 400, kind: 'lowpass', a: 0.012, d: 0.08, v: value2 * 0.2 });
}
/** A march snare, soft. */
function snare(time: number, value2: number) {
  noise({ ...into(), t: time, f: 1700, q: 0.7, a: 0.01, d: 0.16, v: value2 });
  tone({ ...into(), t: time, f: 190, f2: 170, type: 'triangle', a: 0.01, d: 0.08, v: value2 * 0.6 });
}

/** Plays eighth `i` of the 32 bars at `t` seconds from now. */
export function playKorki(i: number, time: number) {
  if (!level) mix();
  const bar = Math.floor(i / 8) % TUNE.length, scale = i % 8, chord = HARMONY[bar], entry = eighth(), hero = bar >= 16;
  const factor = bar >= 24 ? 1.15 : 1;
  if (!hero) {
    // the felt piano alone: the bass note, the two rocking notes, a soft pad from the second half
    if (scale === 0) felt({ model: chord.root, time, value2: 0.06, distance: 2.4 });
    felt({ model: rock(chord, scale), time, value2: scale % 2 ? 0.016 : 0.022, distance: 0.7 });
    if (scale === 0 && bar >= 8) for (const tone2 of chord.tones) pad({ model: tone2, time, hold: 8 * entry - 0.5, value2: 0.008 });
    // into the good times: the timpani swelling through the last bar
    if (bar === 15 && scale >= 4) timp(time, 0.03 + (scale - 4) * 0.015);
  } else {
    if (scale === 0) for (const tone3 of chord.tones) strings({ model: tone3, time, hold: 8 * entry - 0.4, value2: 0.012 * factor });
    if (scale % 2 === 0) for (const tone4 of chord.tones) piano({ model: tone4, time, value2: (scale ? 0.014 : 0.02) * factor, distance: 0.8 });
    if (scale % 2 === 0) bass({ model: chord.root + (scale === 4 ? 7 : 0), time, value2: (scale % 4 ? 0.07 : 0.11) * factor, distance: 0.6 });
    if (scale === 0) horn({ model: chord.tones[1] - 12, time, hold: 8 * entry - 0.6, value2: 0.03 * factor });
    if (scale === 0 || scale === 4) timp(time, (scale ? 0.05 : 0.08) * factor);
    if (scale === 2 || scale === 6) snare(time, 0.022 * factor);
    // a little ruff into the next bar
    if (scale === 7) { snare(time, 0.01 * factor); snare(time + entry / 2, 0.014 * factor); }
  }
  for (const [on, model, len] of TUNE[bar]) {
    if (on !== scale) continue;
    const hold = len * entry - 0.08;
    if (!hero) felt({ model, time, value2: 0.07, distance: Math.min(2.6, len * entry + 0.8) });
    else {
      // the strings take the tune in octaves; the second time a horn sings under it
      strings({ model, time, hold, value2: 0.028 * factor, first: 0.06 });
      strings({ model: model - 12, time, hold, value2: 0.022 * factor, first: 0.06 });
      if (bar >= 24) horn({ model: under(chord, model), time, hold, value2: 0.018 });
    }
  }
}
/** An eighth note, in seconds. */
export const eighth = () => 60 / KORKI_TUNE.bpm / 2;
/** The 32 bars of eight eighths. */
export const KORKI_STEPS = TUNE.length * 8;

/** At full: a little under the rest of the music (rendered offline through the game's audio: at 0.5 it came out level
 *  with another place's tune at its full), as his song was kept low, background to his story. */
const FULL = 0.35;
/** Fades the mix to `k` (0 to 1). Nothing's made until it's first heard. */
export function korkiLevel(factor: number) {
  const context = audioContext();
if (!context || (!level && factor < 0.001)) return;
  if (!level) mix();
  level!.gain.setTargetAtTime(factor * FULL, context.currentTime, 0.15);
}
/** How far the mix is faded in, 0 to 1, for the tests. */
export const korkiMix = () => (level?.gain.value ?? 0) / FULL;
