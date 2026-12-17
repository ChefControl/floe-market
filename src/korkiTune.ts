import { audioContext, buses, hz, noise, rnd, tone, type ToneVoice } from './audio';
import { type Bar, bars } from './score';

const PIANO_ITEM_LIMIT             = 1000;
const HERO_BAR_LIMIT               = 16;
const FACTOR_BAR_LIMIT             = 24;
const PLAY_KORKI_BAR_LIMIT         = 8;
const PLAY_KORKI_BAR_VALUE         = 15;
const PLAY_KORKI_SCALE_LIMIT       = 4;
const PLAY_KORKI_SCALE_VALUE       = 4;
const PLAY_KORKI_SCALE_VALUE_2     = 6;
const PLAY_KORKI_SCALE_VALUE_3     = 7;
const PLAY_KORKI_BAR_LIMIT_2       = 24;
const KORKI_LEVEL_FACTOR_THRESHOLD = 0.001;

export const KORKI_TUNE = { sounds: 62, bpm: 72 };

const SAD = bars(`r:2 d5 c#5 b4:4 | r:2 d5 e5 f#5:3 e5 | d5:4 a4:4 | c#5:2 b4 a4 e5:4 |
  r:2 d5 c#5 b4:2 f#5:2 | g5:3 f#5 e5:2 d5:2 | e5:2 d5 c#5 b4:2 g4:2 | a#4:6 r:2 |
  r:2 b5:2 a5 g5 f#5:2 | f#5:4 e5:2 d5:2 | e5:3 d5 b4:2 e5:2 | d5:6 r:2 |
  r:2 b5:2 a5 g5 d6:2 | c#6:4 b5:2 a5:2 | a#5:2 b5 c#6 f#5:4 | d5:2 c#5 b4:5`);

const HERO = bars(`a4:3 d5 e5:2 f#5:2 | e5:3 a4 c#5:2 e5:2 | f#5:3 e5 d5:2 b4:2 | d5:4 r:2 a4 d5 |
  g5:3 f#5 e5:2 d5:2 | f#5:3 e5 d5:2 a5:2 | g5:3 f#5 e5:2 e5 f#5 | e5:6 r:2`);

const HOME        = [...HERO.slice(0, 6), ...bars('b5:3 a5 g5:2 f#5 e5 | d5:6 r:2')];
const TUNE: Bar[] = [...SAD, ...HERO, ...HOME];

interface Chord { root: number; tones: number[] }
const ch = (root: number, tones: number[]): Chord => ({ root, tones });

const CHORDS: Record<string, Chord> = {
    Bm:    ch(47, [59, 62, 66]), G:     ch(43, [59, 62, 66]), D:     ch(50, [57, 62, 66]), A:     ch(45, [57, 61, 64]),
    Em:    ch(40, [59, 62, 67]), 'F#7': ch(42, [58, 61, 64]), Dmaj:  ch(50, [57, 62, 66]), Gmaj:  ch(43, [59, 62, 67]),
};

const HARMONY = [
    'Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'F#7', 'G', 'D', 'Em', 'Bm', 'G', 'A', 'F#7', 'Bm',
    'Dmaj', 'A', 'Bm', 'Gmaj', 'Gmaj', 'Dmaj', 'Em', 'A', 'Dmaj', 'A', 'Bm', 'Gmaj', 'Gmaj', 'Dmaj', 'Gmaj', 'Dmaj',
].map(label => CHORDS[label]);

const rock = (chord: Chord, scale: number) => chord.tones[scale % 2 ? 2 : 1] + 12;

// The horn's note under the tune: the bar's chord tone nearest a tenth below it, so it's always in the chord.
function under(chord: Chord, count: number)
{
    const pcs = [chord.root, ...chord.tones].map(point => point % 12);
    let model = count - 14;

    while (!pcs.includes(((model % 12) + 12) % 12))
    {
        model--;
    }

    return model;
}

let level: GainNode | null = null;
let dry: GainNode;
let wet: GainNode;
let saw: PeriodicWave;
let reed: PeriodicWave;

function mix()
{
    const audio  = audioContext()!;
    const output = level = audio.createGain();
    level.gain.value = 0;
    const lp = audio.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    lp.Q.value = 0.5;
    level.connect(lp);
    lp.connect(buses.music);
    dry = audio.createGain();
    dry.connect(output);
    wet = audio.createGain();
    wet.connect(dry);
    const room  = audio.createConvolver();
    const count = Math.floor(audio.sampleRate * 3);
    const ir    = audio.createBuffer(2, count, audio.sampleRate);

    applySend();

    function applySend()
    {
        for (let index = 0; index < 2; index++)
        {
            const values = ir.getChannelData(index);

            for (let i = 0; i < count; i++)
            {
                values[i] = (rnd() * 2 - 1) * (1 - i / count) ** 2;
            }
        }

        room.buffer = ir;
        const send = audio.createGain();
        send.gain.value = 0.4;
        wet.connect(send);
        send.connect(room);
        room.connect(output);

        // soft waveforms with only their first few harmonics: a plain sawtooth clicks at its peaks
        const wave = (height: number[]) =>
        {
            const re = new Float32Array(height.length + 1);
            const im = new Float32Array(height.length + 1);
            height.forEach((value2, index2) =>
            {
                im[index2 + 1] = value2;
            });

            return audio.createPeriodicWave(re, im);
        };

        saw = wave([1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 7, 1 / 8]);
        reed = wave([1, 0.5, 0.33, 0.18, 0.2, 0.08, 0.1, 0.04]);
    }
}

const into = (room = true): Partial<ToneVoice> => ({ bus: 'music', out: room ? wet : dry });

function felt({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number })
{
    const item = hz(model);
    tone({ ...into(), t: time, f: item, a: 0.012, d: distance, v: value2, lp: Math.min(1600, item * 3), lp2: item * 1.2 });
    tone({ ...into(), t: time, f: item, type: 'triangle', detune: 4, a: 0.012, d: distance * 0.6, v: value2 * 0.35, lp: 1200 });
}

const pad = ({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number }) =>
    tone({ ...into(), t: time, f: hz(model), type: 'triangle', a: 0.5, hold, d: 1.2, v: value2, lp: 1200, vib: [0.3, 1] });

function strings({ model, time, hold, value2, first = 0.4 }: { model: number; time: number; hold: number; value2: number; first?: number })
{
    const item = hz(model);

    for (const detune of [-7, 7])
    {
        tone({ ...into(), t: time, f: item, wave: saw, detune, a: first, hold, d: 0.9, v: value2 / 2, lp: Math.min(1800, item * 4), vib: [5, item * 0.003] });
    }
}

function piano({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number })
{
    const item = hz(model);
    tone({ ...into(), t: time, f: item, a: 0.008, d: distance, v: value2 });
    tone({ ...into(), t: time, f: item, type: 'triangle', detune: 5, a: 0.008, d: distance * 0.6, v: value2 * 0.4, lp: 2200 });

    if (item < PIANO_ITEM_LIMIT)
    {
        tone({ ...into(), t: time, f: item * 2, a: 0.008, d: distance * 0.25, v: value2 * 0.15 });
    }
}

function bass({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number })
{
    const item = hz(model);
    tone({ ...into(false), t: time, f: item, a: 0.015, d: distance, v: value2 });
    tone({ ...into(false), t: time, f: item, type: 'triangle', a: 0.015, d: distance * 0.6, v: value2 * 0.4, lp: 500 });
}

function horn({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number })
{
    const item = hz(model);
    tone({ ...into(), t: time, f: item, wave: reed, a: 0.12, hold, d: 0.5, v: value2, lp: Math.min(1400, item * 3), vib: [4.5, item * 0.002] });
    tone({ ...into(), t: time, f: item, a: 0.12, hold, d: 0.5, v: value2 * 0.6 });
}

function timp(time: number, value2: number)
{
    tone({ ...into(), t: time, f: 120, f2: 98, a: 0.015, d: 0.6, v: value2 });
    noise({ ...into(), t: time, f: 400, kind: 'lowpass', a: 0.012, d: 0.08, v: value2 * 0.2 });
}

function snare(time: number, value2: number)
{
    noise({ ...into(), t: time, f: 1700, q: 0.7, a: 0.01, d: 0.16, v: value2 });
    tone({ ...into(), t: time, f: 190, f2: 170, type: 'triangle', a: 0.01, d: 0.08, v: value2 * 0.6 });
}

export function playKorki(i: number, time: number)
{
    if (!level)
    {
        mix();
    }

    const bar    = Math.floor(i / 8) % TUNE.length;
    const scale  = i % 8;
    const chord  = HARMONY[bar];
    const entry  = eighth();
    const hero   = bar >= HERO_BAR_LIMIT;
    const factor = bar >= FACTOR_BAR_LIMIT ? 1.15 : 1;

    applyFelt();

    for (const [on, model, len] of TUNE[bar])
    {
        if (on !== scale)
        {
            continue;
        }

        const hold = len * entry - 0.08;

        if (!hero)
        {
            felt({ model, time, value2: 0.07, distance: Math.min(2.6, len * entry + 0.8) });
        }
        else
        {
            // the strings take the tune in octaves; the second time a horn sings under it
            strings({ model, time, hold, value2: 0.028 * factor, first: 0.06 });
            strings({ model: model - 12, time, hold, value2: 0.022 * factor, first: 0.06 });

            if (bar >= PLAY_KORKI_BAR_LIMIT_2)
            {
                horn({ model: under(chord, model), time, hold, value2: 0.018 });
            }
        }
    }

    function applyFelt()
    {
        if (!hero)
        {
            // the felt piano alone: the bass note, the two rocking notes, a soft pad from the second half
            if (scale === 0)
            {
                felt({ model: chord.root, time, value2: 0.06, distance: 2.4 });
            }

            felt({ model: rock(chord, scale), time, value2: scale % 2 ? 0.016 : 0.022, distance: 0.7 });

            if (scale === 0 && bar >= PLAY_KORKI_BAR_LIMIT)
            {
                for (const tone2 of chord.tones)
                {
                    pad({ model: tone2, time, hold: 8 * entry - 0.5, value2: 0.008 });
                }
            }

            // into the good times: the timpani swelling through the last bar
            if (bar === PLAY_KORKI_BAR_VALUE && scale >= PLAY_KORKI_SCALE_LIMIT)
            {
                timp(time, 0.03 + (scale - 4) * 0.015);
            }
        }
        else
        {
            const applyChord = () =>
            {
                if (scale === 0)
                {
                    for (const tone3 of chord.tones)
                    {
                        strings({ model: tone3, time, hold: 8 * entry - 0.4, value2: 0.012 * factor });
                    }
                }

                if (scale % 2 === 0)
                {
                    for (const tone4 of chord.tones)
                    {
                        piano({ model: tone4, time, value2: (scale ? 0.014 : 0.02) * factor, distance: 0.8 });
                    }
                }

                if (scale % 2 === 0)
                {
                    bass({ model: chord.root + (scale === PLAY_KORKI_SCALE_VALUE ? 7 : 0), time, value2: (scale % 4 ? 0.07 : 0.11) * factor, distance: 0.6 });
                }

                if (scale === 0)
                {
                    horn({ model: chord.tones[1] - 12, time, hold: 8 * entry - 0.6, value2: 0.03 * factor });
                }

                if (scale === 0 || scale === PLAY_KORKI_SCALE_VALUE)
                {
                    timp(time, (scale ? 0.05 : 0.08) * factor);
                }

                if (scale === 2 || scale === PLAY_KORKI_SCALE_VALUE_2)
                {
                    snare(time, 0.022 * factor);
                }
            };

            applyChord();

            // a little ruff into the next bar
            if (scale === PLAY_KORKI_SCALE_VALUE_3)
            {
                snare(time, 0.01 * factor);
                snare(time + entry / 2, 0.014 * factor);
            }
        }
    }
}

export const eighth = () => 60 / KORKI_TUNE.bpm / 2;

export const KORKI_STEPS = TUNE.length * 8;

const FULL = 0.35;

export function korkiLevel(factor: number)
{
    const context = audioContext();

    if (!context || (!level && factor < KORKI_LEVEL_FACTOR_THRESHOLD))
    {
        return;
    }

    if (!level)
    {
        mix();
    }

    level!.gain.setTargetAtTime(factor * FULL, context.currentTime, 0.15);
}

export const korkiMix = () => (level?.gain.value ?? 0) / FULL;
