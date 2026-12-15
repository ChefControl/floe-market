import { audioContext, buses, hz, noise, onAudio, rnd, tone, type Voice } from './audio';
import { level, stage } from './layout';
import { current, type Season } from './season';

export const musicThemesState = {
    get stageMix()
    {
        return stageMix;
    },
    get band()
    {
        return band;
    },
    get tune()
    {
        return tune;
    },
    get verses()
    {
        return verses;
    },
    set verses(value)
    {
        verses = value;
    },
    get resting()
    {
        return resting;
    },
};
const DRUMS_THRESHOLD_VALUE                  = 5;
const VALUE_MODEL_LIMIT                      = 66;
const VALUE_MODEL_LIMIT_2                    = 54;
const VOICING_TRIES_LIMIT                    = 4;
const COMPOSE_OUT_COUNT                      = 4;
const COMPOSE_OUT_COUNT_2                    = 5;
const KALIMBA_THRESHOLD_LIMIT                = 3500;
const PLAY_MARKET_SCALE_VALUE                = 5;
const PLAY_MARKET_SCALE_VALUE_2              = 4;
const PLAY_MARKET_PARTS_LIMIT                = 3;
const PLAY_MARKET_PARTS_LIMIT_2              = 4;
export const PLAY_GLOOP_SCALE_VALUE          = 6;
export const PLAY_GLOOP_SCALE_VALUE_2        = 10;
export const PLAY_GLOOP_SCALE_VALUE_3        = 13;
export const PLAY_GLOOP_SECOND_VALUE         = 3;
export const PLAY_GLOOP_SCALE_VALUE_4        = 14;
export const PLAY_GLOOP_LAYER_LIMIT          = 3;
export const PLAY_GLOOP_SCALE_VALUE_5        = 3;
export const PLAY_GLOOP_ROOT_LIMIT           = 8;
export const PLAY_GLOOP_SCALE_VALUE_6        = 8;
export const PLAY_GLOOP_THRESHOLD_VALUE      = 7;
export const PLAY_GLOOP_SCALE_VALUE_7        = 12;
export const PLAY_GLOOP_LAYER_LIMIT_2        = 4;
export const PLAY_GLOOP_THRESHOLD_LIMIT      = 4;
const CELLAR_STAGE_N_VALUE                   = 3;
const NEW_VERSE_POS_VALUE                    = 4;
export const PLAY_CAFE_PARTS_LIMIT           = 3;
export const PLAY_CAFE_SCALE_VALUE           = 3;
export const PLAY_CAFE_SECOND_LIMIT          = 4;
export const PLAY_CAFE_PARTS_LIMIT_2         = 4;
export const UPD_LOUNGE_FACTOR_THRESHOLD     = 0.001;
export const UPD_KORKI_TUNE_FACTOR_THRESHOLD = 0.001;
export const UPD_RAIN_TUNE_FACTOR_THRESHOLD  = 0.001;
export const UPD_NOIR_FACTOR_THRESHOLD       = 0.001;
export const UPD_MUSIC_HARBOR_THRESHOLD      = 0.5;
export const UPD_MUSIC_KORKI_THRESHOLD       = 0.5;
export const UPD_MUSIC_RAIN_THRESHOLD        = 0.5;
export const UPD_MUSIC_DEN_THRESHOLD         = 0.5;
export const SCHEDULE_AWAY_THRESHOLD         = 0.999;

export const rotation = {
    maj9:  [0, 4, 7, 11, 14], m9:    [0, 3, 7, 10, 14], m7:    [0, 3, 7, 10], dom13: [0, 4, 10, 14, 21], dom9:  [0, 4, 10, 14],
    dom7:  [0, 4, 7, 10],
};
type Chord = [root: number, quality: keyof typeof rotation];
interface Band {

    key:   number;
    bpm:   number;
    swing: number;

    chords: Chord[];
    lead:   (model: number, time: number, value2: number) => void;
    drums:  (step: number, time: number) => void;
}
export const MAJOR                   = [0, 2, 4, 5, 7, 9, 11];
export const partial: Partial<Voice> = { bus: 'music' };
// The stage's music goes through a level of its own, so the lounge band can take over from it.
let stageMix: GainNode | null = null;
onAudio(() =>
{
    stageMix = audioContext()!.createGain();
    stageMix.connect(buses.music);
    partial.out = stageMix;
});

export function ep({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number })
{
    const item = hz(model);
    tone({ ...partial, t: time, f: item, a: 0.01, d: distance, v: value2, trem: [4.5, 0.4] });
    tone({ ...partial, t: time, f: item * 2, a: 0.012, d: distance * 0.25, v: value2 * 0.25 });
    tone({ ...partial, t: time, f: item, type: 'triangle', a: 0.01, d: distance, v: value2 * 0.5, detune: 8 });
}

const vibes = (model: number, time: number, value2: number) => tone({ ...partial, t: time, f: hz(model), a: 0.01, d: 1.0, v: value2, trem: [5.5, 0.6] });

const flute = (model: number, time: number, value2: number) =>
{
    tone({ ...partial, t: time, f: hz(model), a: 0.06, hold: 0.12, d: 0.35, v: value2, vib: [5, 4] });
    noise({ ...partial, t: time, f: hz(model) * 2, q: 3, a: 0.04, d: 0.1, v: value2 * 0.25 });
};

const reed = (model: number, time: number, value2: number) => tone({ ...partial, t: time, f: hz(model), type: 'square', lp: 1700, a: 0.04, hold: 0.1, d: 0.35, v: value2 * 0.55, vib: [5, 3] });

const celesta = (model: number, time: number, value2: number) =>
{
    const item = hz(model);
    tone({ ...partial, t: time, f: item, a: 0.008, d: 0.9, v: value2 * 0.9 });
    tone({ ...partial, t: time, f: item * 2, a: 0.008, d: 0.25, v: value2 * 0.15 });
};

const brush = (time: number, value2 = 0.05) => noise({ ...partial, t: time, f: 3200, q: 0.6, a: 0.03, d: 0.14, v: value2 });
const ride  = (time: number, value2 = 0.03) => noise({ ...partial, t: time, f: 6500, kind: 'highpass', q: 0.7, a: 0.01, d: 0.14, v: value2 });
const hat   = (time: number, value2 = 0.02) => noise({ ...partial, t: time, f: 6000, kind: 'highpass', q: 0.7, a: 0.008, d: 0.04, v: value2 });
const kick  = (time: number, value2 = 0.12) => tone({ ...partial, t: time, f: 72, f2: 52, a: 0.015, d: 0.28, v: value2 });
const rim   = (time: number) => tone({ ...partial, t: time, f: 880, type: 'triangle', a: 0.01, d: 0.06, v: 0.035 });
const bells = (time: number) => noise({ ...partial, t: time, f: 5200, q: 2, a: 0.02, d: 0.1, v: 0.02 });

// ---------- the bands, one a season ----------
export const BANDS: Record<Season, Band> = {
    // D major, a slow ballad: celesta over brushes and sleigh bells
    winter: {
        key:    62, bpm:    84, swing:  0.6, lead:   celesta,
        chords: [[0, 'maj9'], [9, 'm9'], [2, 'm9'], [7, 'dom13'], [4, 'm7'], [9, 'm9'], [2, 'm9'], [7, 'dom13']],
        drums:  (scale, time) =>
        {
            if (scale % 4 === 2)
            {
                brush(time);
            }

            if (scale % 2 === 0)
            {
                bells(time);
            }
        },
    },
    // F major, a bossa nova: flute over a rim-click clave and a shaker, the eighths straight
    spring: {
        key:    65, bpm:    92, swing:  0.5, lead:   flute,
        chords: [[0, 'maj9'], [2, 'm9'], [4, 'm7'], [5, 'maj9'], [2, 'm9'], [7, 'dom9'], [0, 'maj9'], [0, 'maj9']],
        drums:  (scale, time) =>
        {
            if ([0, 3, 6].includes(scale % 8))
            {
                rim(time);
            }

            hat(time, 0.02);

            if (scale % 4 === 0)
            {
                kick(time, 0.1);
            }
        },
    },
    // G major, a brighter swing: vibraphone over the ride cymbal
    summer: {
        key:    67, bpm:    96, swing:  0.64, lead:   vibes,
        chords: [[2, 'm7'], [7, 'dom9'], [0, 'maj9'], [4, 'dom7'], [2, 'm9'], [7, 'dom13'], [0, 'maj9'], [0, 'maj9']],
        drums:  (scale, time) =>
        {
            if (scale % 8 !== 1 && scale % 8 !== DRUMS_THRESHOLD_VALUE)
            {
                ride(time, scale % 2 ? 0.02 : 0.03);
            }

            if (scale % 4 === 2)
            {
                hat(time, 0.02);
            }
        },
    },
    // C minor (on E-flat's notes), a warm, slow swing: a reed over brushes
    fall: {
        key:    63, bpm:    82, swing:  0.6, lead:   reed,
        chords: [[9, 'm9'], [2, 'm9'], [7, 'dom13'], [0, 'maj9'], [9, 'm9'], [5, 'maj9'], [2, 'm9'], [7, 'dom13']],
        drums:  (scale, time) =>
        {
            if (scale % 4 === 2)
            {
                brush(time, 0.06);
            }

            if (scale % 8 === 0)
            {
                kick(time, 0.1);
            }
        },
    },
};
export const BARS    = 8;
export const STEPS   = 8;
export const classes = (key: number, [root, other]: Chord) => new Set(rotation[other].map(i => (key + root + i) % 12));

export function voicing(key: number, [root, other]: Chord)
{
    const value2 = rotation[other].slice(1).map(i =>
    {
        let model = key + root + i;

        while (model >= VALUE_MODEL_LIMIT)
        {
            model -= 12;
        }

        while (model < VALUE_MODEL_LIMIT_2)
        {
            model += 12;
        }

        return model;
    });

    for (let tries = 0; tries < VOICING_TRIES_LIMIT; tries++)
    {
        value2.sort((first, second) => first - second);
        const i = value2.findIndex((model, j) => j > 0 && model - value2[j - 1] === 1);

        if (i < 0)
        {
            break;
        }

        value2[i - 1] += 12;
    }

    return value2.sort((first, second) => first - second);
}

const RHYTHMS = ['x.x.xx..', 'xx.x..x.', 'x..xx.x.', '.x.x.xx.', 'x.....x.', 'x.x.x.x.', '..xx.x..', 'x..x..x.'];
export interface Note { s: number; m: number }

function bar(second: Band, chord: Chord, start: number): { notes: Note[]; end: number }
{
    const rh            = RHYTHMS[Math.floor(rnd() * RHYTHMS.length)];
    const pcs           = classes(second.key, chord);
    const notes: Note[] = [];
    let count           = start;
    const pitch         = (factor: number) => second.key + 12 + 12 * Math.floor(factor / 7) + MAJOR[((factor % 7) + 7) % 7];

    for (let step2 = 0; step2 < STEPS; step2++)
    {
        if (rh[step2] !== 'x')
        {
            continue;
        }

        const applyPassing2 = () =>
        {
            if (notes.length)
            {
                count = Math.max(0, Math.min(8, count + [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)]));
            }

            // on the beat, to the nearest note of the chord
            if (step2 % 2 === 0)
            {
                for (const distance of [0, 1, -1, 2, -2])
                {
                    if (pcs.has(pitch(count + distance) % 12))
                    {
                        count += distance;
                        break;
                    }
                }
            }

            const pc      = pitch(count) % 12;
            const passing = step2 % 2 === 1 && rh[step2 + 1] === 'x';

            if (!passing && !pcs.has(pc) && pcs.has((pc + 11) % 12))
            {
                count -= 1;
            }
        };

        applyPassing2();

        notes.push({ s: step2, m: pitch(count) });
    }

    return { notes, end: count };
}

function settle(notes: Note[], second: Band, chord: Chord)
{
    const pcs = classes(second.key, chord);

    return notes.map((note, j) =>
    {
        const pc      = note.m % 12;
        const passing = note.s % 2 === 1 && notes[j + 1]?.s === note.s + 1;

        return !passing && !pcs.has(pc) && pcs.has((pc + 11) % 12) ? { s: note.s, m: note.m - 1 } : note;
    });
}

export function compose(second: Band): Note[][]
{
    const out: Note[][] = [];
    let count           = 7;

    for (let i = 0; i < BARS; i++)
    {
        if (i === COMPOSE_OUT_COUNT || i === COMPOSE_OUT_COUNT_2)
        {
            out.push(settle(out[i - 4], second, second.chords[i]));
            continue;
        }

        const radius = bar(second, second.chords[i], count);
        out.push(radius.notes);
        count = radius.end;
    }

    const last     = out[BARS - 1];
    const home     = second.key + 12;
    const pcs      = classes(second.key, second.chords[BARS - 1]);
    const distance = [0, -1, 1, -2, 2, -3, 3].find(x => pcs.has((home + x) % 12)) ?? 0;

    if (last.length)
    {
        last[last.length - 1] = { s: last[last.length - 1].s, m: home + distance };
    }

    return out;
}

export const MARKET                              = { key: 62, sounds: 65, bpm: 92, swing: 0.54 };
export const MARKET_CHORDS: [number, number[]][] = [[0, [0, 3, 7]], [10, [0, 4, 7]], [8, [0, 4, 7]], [10, [0, 4, 7]]];
const MINOR_PENTA                                = [0, 3, 5, 7, 10];
const MARKET_RHYTHMS                             = ['x...x...', 'x.x...x.', '..x.x...', 'x.....x.'];

const kalimba = (model: number, time: number, value2: number) =>
{
    const item = hz(model);
    tone({ ...partial, t: time, f: item, a: 0.006, d: 1.1, v: value2 });

    if (item * 3 < KALIMBA_THRESHOLD_LIMIT)
    {
        tone({ ...partial, t: time, f: item * 3, a: 0.006, d: 0.12, v: value2 * 0.12 });
    }
};

const frameDrum = (time: number, value2: number) =>
{
    tone({ ...partial, t: time, f: 95, f2: 70, a: 0.012, d: 0.3, v: value2 });
    noise({ ...partial, t: time, f: 400, kind: 'lowpass', a: 0.01, d: 0.06, v: value2 * 0.25 });
};

const slap = (time: number) =>
{
    tone({ ...partial, t: time, f: 220, f2: 190, type: 'triangle', a: 0.008, d: 0.07, v: 0.05 });
    noise({ ...partial, t: time, f: 1300, q: 1, a: 0.006, d: 0.035, v: 0.025 });
};

const shaker = (time: number) => noise({ ...partial, t: time, f: 7000, kind: 'highpass', q: 0.7, a: 0.008, d: 0.03, v: 0.02 });

export function marketTune(): Note[][]
{
    const base  = MARKET.key + 12;
    const count = MINOR_PENTA.length;
    const pitch = (factor: number) => base + 12 * Math.floor(factor / count) + MINOR_PENTA[((factor % count) + count) % count];
    let count2  = 0;

    return Array.from({ length: BARS }, (_, second) =>
    {
        const [root, iv]    = MARKET_CHORDS[second % 4];
        const pcs           = new Set(iv.map(x => (MARKET.key + root + x) % 12));
        const rh            = MARKET_RHYTHMS[Math.floor(rnd() * MARKET_RHYTHMS.length)];
        const notes: Note[] = [];

        for (let step2 = 0; step2 < STEPS; step2++)
        {
            if (rh[step2] !== 'x')
            {
                continue;
            }

            if (notes.length)
            {
                count2 = Math.max(-2, Math.min(4, count2 + [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)]));
            }

            const applyPassing = () =>
            {
                if (step2 % 2 === 0)
                {
                    for (const distance of [0, 1, -1, 2, -2])
                    {
                        if (pcs.has(pitch(count2 + distance) % 12))
                        {
                            count2 += distance;
                            break;
                        }
                    }
                }

                const pc      = pitch(count2) % 12;
                const passing = step2 % 2 === 1 && rh[step2 + 1] === 'x';

                if (!passing && !pcs.has(pc))
                {
                    if (pcs.has((pc + 11) % 12))
                    {
                        count2 -= 1;
                    }
                    else if (pcs.has((pc + 1) % 12))
                    {
                        count2 += 1;
                    }
                }
            };

            applyPassing();

            notes.push({ s: step2, m: pitch(count2) });
        }

        return notes;
    });
}

export function playMarket(i: number, at: number, parts: number)
{
    const second     = Math.floor(i / STEPS);
    const scale      = i % STEPS;
    const [root, iv] = MARKET_CHORDS[second % 4];
    const factor     = MARKET.key + root;
    // root, fifth, tenth and octave, picked in the same pattern every bar: just the down-beats to start
    const pattern = [factor, factor + iv[2], factor + 12 + iv[1], factor + 12];
    const PICK    = [0, 1, 2, 1, 3, 1, 2, 1];

    if (parts >= 2 || scale % 2 === 0)
    {
        kalimba(pattern[PICK[scale]], at, scale === 0 ? 0.07 : 0.05);
    }

    applyNote();

    function applyNote()
    {
        if (parts >= 2)
        {
            if (scale === 0 || scale === PLAY_MARKET_SCALE_VALUE)
            {
                frameDrum(at, scale ? 0.1 : 0.16);
            }

            if (scale === PLAY_MARKET_SCALE_VALUE_2)
            {
                slap(at);
            }
        }

        if (parts >= PLAY_MARKET_PARTS_LIMIT)
        {
            if (scale % 2 === 1)
            {
                shaker(at);
            }

            // the tune: every other pair of bars, then every bar once the market's built
            if (!resting && (Math.floor(second / 2) % 2 === 1 || parts >= PLAY_MARKET_PARTS_LIMIT_2))
            {
                for (const note of tune[second])
                {
                    if (note.s === scale)
                    {
                        kalimba(note.m, at, 0.05);
                    }
                }
            }
        }
    }

    if (parts >= PLAY_MARKET_PARTS_LIMIT_2 && (scale === 0 || scale === PLAY_MARKET_SCALE_VALUE_2))
    {
        kalimba(factor - 12, at, 0.06);
    }
}

// ---------- playing ----------
let band           = BANDS.winter;
let tune: Note[][] = [];
// Verses played, the eighth the music is on, and when the next one is due (on the audio clock).
let verses          = 0;
let resting         = false;
export const market = () => stage.n === 1;
export const cellar = () => stage.n === CELLAR_STAGE_N_VALUE && level.down;

export function newVerse()
{
    band = BANDS[current()];
    // five verses round: a new tune, again, another new one, again, and a rest
    const pos = verses % 5;
    resting = pos === NEW_VERSE_POS_VALUE;

    // (the gloop ring has one tune of its own, and no rests)
    if (!cellar() && (pos === 0 || pos === 2))
    {
        tune = market() ? marketTune() : compose(band);
    }

    verses++;
}
