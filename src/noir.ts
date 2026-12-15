// The Undertow's band: "Back booth", as picked on the listening page. The casino yacht's Five o'clock (lounge.ts) gone
// noir: the same tune and 3 + 2 groove, but in D minor (every B a B♭) and slower, at 104. The tune on a trumpet in a
// harmon mute over brushes, the upright bass and a sparse piano; a smoky tenor sax joins it for the last A, vibes
// harmonise the bridge, and each round of sixteen bars ends on the minor-major chord of every film noir.
//
// It plays into a mix of its own (music.ts fades it in in Mama Moray's restroom and has it to itself in the club), through a
// small room's reverb, and through the club's doors: a low-pass that muffles it while they're shut, and opens with them.
import { audioContext, buses, hz, noise, rnd, tone, type ToneVoice } from './audio';
import { FORM } from './lounge';

export const NOIR = { key: 62, sounds: 65, bpm: 104, swing: 0.6 };
/** How far the band's heard where the player is, 0 to 1 (and so how far the stage's music is faded out under it), how
 *  muffled (1: through the shut doors), and how loud it is besides (a little quieter through a side room's doorway), as
 *  the way in works it out (doorway.ts) for the music (music.ts). */
export const club = { k: 0, muffle: 1, vol: 1 };

/** The band's mix: `level` fades it in and out, `door` muffles it; `room` sends what goes through it to the reverb too. */
let level: GainNode | null = null, door: BiquadFilterNode, plain: GainNode, room: GainNode, reed: PeriodicWave;
const harmon: Record<number, PeriodicWave> = {};
function mix() {
  const audio = audioContext()!;
  level = audio.createGain(); level.gain.value = 0; level.connect(buses.music);
  door = audio.createBiquadFilter(); door.type = 'lowpass'; door.frequency.value = 400; door.Q.value = 0.5; door.connect(level);
  plain = audio.createGain(); plain.connect(door);
  room = audio.createGain(); room.connect(plain);
  const verb = audio.createConvolver(), send = audio.createGain();
  verb.buffer = impulse(2.8, 2.2); send.gain.value = 0.24;
  room.connect(send); send.connect(verb); verb.connect(door);
  const count = 9, re = new Float32Array(count), im = new Float32Array(count);
  for (let index = 1; index < count; index++) im[index] = (index % 2 ? 1 : 0.7) / index ** 1.1;
  reed = audio.createPeriodicWave(re, im);
}
/** A room's echo, `secs` long: noise dying away, a little differently in each ear. */
function impulse(secs: number, decay: number) {
  const audio = audioContext()!, count = Math.floor(audio.sampleRate * secs), audioBuffer = audio.createBuffer(2, count, audio.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const values = audioBuffer.getChannelData(ch);
    for (let i = 0; i < count; i++) values[i] = (rnd() * 2 - 1) * (1 - i / count) ** decay;
  }
  return audioBuffer;
}

// ---------- the band ----------
// Every note starts over at least 8 ms, and nothing is bright up high: a quick, high strike comes across as a pop.
const wet = (): Partial<ToneVoice> => ({ bus: 'music', out: room });
const dry = (): Partial<ToneVoice> => ({ bus: 'music', out: plain });
/** A soft piano's chord without its root, a hair apart (or, `roll`, rolled slowly up from the bottom). */
function keys({ name, time, value2, distance, roll = 0.007 }: { name: Chord; time: number; value2: number; distance: number; roll?: number }) {
  VOICINGS[name].forEach((model, j) => {
    const item = hz(model), partial = wet();
    tone({ ...partial, t: time + j * roll, f: item, a: 0.008, d: distance, v: value2 });
    tone({ ...partial, t: time + j * roll, f: item, type: 'triangle', detune: 5, a: 0.008, d: distance * 0.6, v: value2 * 0.4, lp: 2200 });
  });
}
/** An upright bass: round, with a little thump, plucked. */
function upright({ model, time, distance, value2 }: { model: number; time: number; distance: number; value2: number }) {
  const item = hz(model), partial = dry();
  tone({ ...partial, t: time, f: item, a: 0.012, d: distance, v: value2 });
  tone({ ...partial, t: time, f: item, type: 'triangle', a: 0.012, d: distance * 0.6, v: value2 * 0.45, lp: 520 });
}
/**
 * A trumpet in a harmon mute, the noir sound: thin and nasal, scooping up into each note, a quick vibrato, a little
 * breath, darkening as it goes. Its wave stops below 3.5 kHz whatever the note, so nothing shrill gets through.
 */
function muted({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number }) {
  const item = hz(model), count = Math.max(2, Math.min(12, Math.floor(3500 / item)));
  if (!harmon[count]) {
    const re = new Float32Array(count + 1), im = new Float32Array(count + 1);
    for (let index = 1; index <= count; index++) im[index] = 1 / index ** 0.6;
    harmon[count] = audioContext()!.createPeriodicWave(re, im);
  }
  const partial = wet();
  tone({ ...partial, t: time, f: item, wave: harmon[count], scoop: 0.98, a: 0.03, hold, d: 0.12, v: value2 * 0.5, vib: [5.6, item * 0.005], lp: 3000, lp2: 1600, q: 1.4 });
  noise({ ...partial, t: time, f: 1500, q: 2, a: 0.03, hold: hold * 0.5, d: 0.08, v: value2 * 0.12 });
}
/** A tenor sax: breathy and warm, an octave under the tune, more vibrato than the yacht's alto. */
function tenor({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number }) {
  const item = hz(model - 24), partial = wet();
  tone({ ...partial, t: time, f: item, wave: reed, scoop: 0.985, a: 0.07, hold, d: 0.22, v: value2, vib: [5, item * 0.004], lp: Math.min(2000, item * 5), lp2: Math.min(1200, item * 2.6) });
  noise({ ...partial, t: time, f: Math.min(1500, item * 3), q: 1, a: 0.06, hold: hold * 0.7, d: 0.14, v: value2 * 0.45 });
}
const vibes = ({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number }) => tone({ ...wet(), t: time, f: hz(model), a: 0.01, d: distance, v: value2, trem: [5.5, 0.7] });
/** A brush swirled round the snare, a brush tap, and the hi-hat's foot: all kept under about 4 kHz. */
const swirl = (time: number, len: number, value2 = 0.016) => noise({ ...dry(), t: time, f: 2300, f2: 2900, q: 0.6, a: len * 0.45, d: len * 0.55, v: value2 });
const brush = (time: number, value2: number) => noise({ ...dry(), t: time, f: 3200, q: 0.6, a: 0.03, d: 0.14, v: value2 });
const chick = (time: number, value2: number) => noise({ ...dry(), t: time, f: 3600, q: 1.4, a: 0.008, d: 0.05, v: value2 });

// ---------- the tune ----------
type Chord = 'Dmadd9' | 'Em7b5' | 'DmMaj9' | 'Bbmaj7' | 'Gm9' | 'A7';
/** The piano's chords, without their roots and with no half steps low down (Em7♭5 sits under the tune's A so they
 *  never rub a half step apart). */
const VOICINGS: Record<Chord, number[]> = {
  Dmadd9: [62, 65, 69, 76], Em7b5: [58, 62, 64, 67], DmMaj9: [61, 65, 69, 76],
  Bbmaj7: [62, 65, 69, 72], Gm9: [58, 62, 65, 69], A7: [61, 64, 67, 70],
};
/** Five o'clock's tune in D minor: every B a B♭. */
const TUNE = FORM.map(bar => bar.map(([at, model, len]) => [at, model % 12 === 11 ? model - 1 : model, len] as [number, number, number]));
const BRIDGE: Chord[] = ['Bbmaj7', 'Bbmaj7', 'Gm9', 'A7'];
/** The bass a beat at a time, 3 + 2: root, fifth, third over Dm, then E and B♭ under Em7♭5; the last bar walks D, C♯
 *  back to the top; the bridge's chords a bar each. */
const bassLine = (bar: number, bridge: boolean) => bridge
  ? (bar < 10 ? [34, 41, 38, 34, 41] : bar === 10 ? [43, 50, 46, 43, 50] : [33, 40, 37, 33, 40])
  : bar === 15 ? [38, 45, 41, 38, 37] : [38, 45, 41, 40, 46];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const thirdUnder = (model: number) => model - (MINOR.includes((model - 4 - NOIR.key + 120) % 12) ? 4 : 3);

/** Plays eighth `i` of the sixteen bars (ten eighths a bar), at `t` seconds from now. */
export function playNoir(i: number, time: number) {
  if (!level) mix();
  const bar = Math.floor(i / 10) % TUNE.length, scale = i % 10, st = eighth(), bridge = bar >= 8 && bar < 12;
  const at = scale % 2 ? time + (NOIR.swing - 0.5) * 2 * st : time;
  const beat = scale % 2 ? -1 : scale / 2;
  if (beat >= 0) upright({ model: bassLine(bar, bridge)[beat], time: at, distance: st * 1.7, value2: 0.19 });
  if (!bridge) {
    if (scale === 0) keys({ name: 'Dmadd9', time: at, value2: 0.03, distance: st * 2.6 });
    if (scale === 6 && bar === 15) keys({ name: 'DmMaj9', time: at, value2: 0.026, distance: st * 4, roll: 0.035 });
    else if (scale === 7) keys({ name: 'Em7b5', time: at, value2: 0.026, distance: st * 2.6 });
  } else {
    if (scale === 0) keys({ name: BRIDGE[bar - 8], time: at, value2: 0.03, distance: st * 5 });
    if (scale === 6) keys({ name: BRIDGE[bar - 8], time: at, value2: 0.022, distance: st * 3 });
  }
  if (scale === 0) swirl(at, st * 5.5);
  if (scale === 6) { swirl(at, st * 3.5, 0.013); brush(at, 0.024); }
  if (scale === 2 || scale === 6) chick(at, 0.011);
  for (const [on, model, len] of TUNE[bar]) {
    if (on !== scale) continue;
    muted({ model, time: at, hold: len * st * 0.85, value2: 0.05 });
    if (bar >= 12) tenor({ model, time: at + 0.012, hold: len * st * 0.85, value2: 0.034 });
    if (bridge) vibes({ model: thirdUnder(model), time: at, value2: 0.026, distance: Math.max(0.6, len * st) });
  }
}
/** What the band plays on eighth `i`, as playNoir has it, for the band on the stand to play along (band.ts): which bar,
 *  which eighth of it, whether it's on a beat, a piano chord, a brush swirl or tap, the hi-hat; whether the trumpet's
 *  blowing (a note of the tune sounding), the sax is in (the last A) and blowing, and a vibes note (the bridge). */
export function noirScore(i: number) {
  const bar = Math.floor(i / 10) % TUNE.length, scale = i % 10, bridge = bar >= 8 && bar < 12;
  const blowing = TUNE[bar].some(([on, , len]) => on <= scale && scale < on + len), note = TUNE[bar].some(([on]) => on === scale);
  return {
    bar, s: scale, beat: scale % 2 === 0, bridge,
    chord: bridge ? scale === 0 || scale === 6 : scale === 0 || scale === 7 || (scale === 6 && bar === 15),
    swirl: scale === 0 || scale === 6, chick: scale === 2 || scale === 6,
    trumpet: blowing, sax: bar >= 12, saxBlowing: bar >= 12 && blowing, vibes: bridge && note,
  };
}
/** An eighth note, in seconds. */
export const eighth = () => 60 / NOIR.bpm / 2;
/** Sixteen bars of ten eighths. */
export const NOIR_STEPS = TUNE.length * 10;

/** The band at full, matched to the café band's loudness (as the yacht's is). */
const FULL = 0.7;
/** Fades the band's mix to `k` (0 to 1), muffled by `muffle` (1: through the shut doors, 0: in the room with it). */
export function noirLevel(factor: number, muffle: number) {
  const context = audioContext();
if (!context) return;
  if (!level) mix();
  level!.gain.setTargetAtTime(factor * FULL, context.currentTime, 0.2);
  door.frequency.setTargetAtTime(400 * Math.pow(18000 / 400, 1 - muffle), context.currentTime, 0.12);
}
/** How far the band's mix is faded in, 0 to 1, for the tests. */
export const noirMix = () => (level?.gain.value ?? 0) / FULL;
