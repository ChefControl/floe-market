import { audioContext, buses, duck, ear, hz, key, noise, onAudio, onBroken, onTick, prefs, rnd, tone, type Voice } from './audio';
import { korkiK } from './korki';
import { eighth as korkiEighth, KORKI_STEPS, KORKI_TUNE, korkiLevel, playKorki } from './korkiTune';
import { aboard, casinoBoat, level, SHIP, stage } from './layout';
import { eighth as loungeEighth, LOUNGE, LOUNGE_STEPS, loungeLevel, loungeMix, playLounge } from './lounge';
import { club, eighth as noirEighth, NOIR, NOIR_STEPS, noirLevel, noirMix, playNoir } from './noir';
import { offerPlaying } from './offerState';
import { potFading, potPlaying } from './potMusic';
import { rainSongK } from './rain';
import { eighth as rainEighth, RAIN_STEPS, RAIN_TUNE, rainLevel, playRain } from './rainTune';
import { current, type Season } from './season';
import { staging } from './stageView';
import { stageProgress } from './upgradeTiles';
import type { XZ } from './util';

const DRUMS_THRESHOLD_VALUE           = 5;
const VALUE_MODEL_LIMIT               = 66;
const VALUE_MODEL_LIMIT_2             = 54;
const VOICING_TRIES_LIMIT             = 4;
const COMPOSE_OUT_COUNT               = 4;
const COMPOSE_OUT_COUNT_2             = 5;
const KALIMBA_THRESHOLD_LIMIT         = 3500;
const PLAY_MARKET_SCALE_VALUE         = 5;
const PLAY_MARKET_SCALE_VALUE_2       = 4;
const PLAY_MARKET_PARTS_LIMIT         = 3;
const PLAY_MARKET_PARTS_LIMIT_2       = 4;
const PLAY_GLOOP_SCALE_VALUE          = 6;
const PLAY_GLOOP_SCALE_VALUE_2        = 10;
const PLAY_GLOOP_SCALE_VALUE_3        = 13;
const PLAY_GLOOP_SECOND_VALUE         = 3;
const PLAY_GLOOP_SCALE_VALUE_4        = 14;
const PLAY_GLOOP_LAYER_LIMIT          = 3;
const PLAY_GLOOP_SCALE_VALUE_5        = 3;
const PLAY_GLOOP_ROOT_LIMIT           = 8;
const PLAY_GLOOP_SCALE_VALUE_6        = 8;
const PLAY_GLOOP_THRESHOLD_VALUE      = 7;
const PLAY_GLOOP_SCALE_VALUE_7        = 12;
const PLAY_GLOOP_LAYER_LIMIT_2        = 4;
const PLAY_GLOOP_THRESHOLD_LIMIT      = 4;
const CELLAR_STAGE_N_VALUE            = 3;
const NEW_VERSE_POS_VALUE             = 4;
const PLAY_CAFE_PARTS_LIMIT           = 3;
const PLAY_CAFE_SCALE_VALUE           = 3;
const PLAY_CAFE_SECOND_LIMIT          = 4;
const PLAY_CAFE_PARTS_LIMIT_2         = 4;
const UPD_LOUNGE_FACTOR_THRESHOLD     = 0.001;
const UPD_KORKI_TUNE_FACTOR_THRESHOLD = 0.001;
const UPD_RAIN_TUNE_FACTOR_THRESHOLD  = 0.001;
const UPD_NOIR_FACTOR_THRESHOLD       = 0.001;
const UPD_MUSIC_HARBOR_THRESHOLD      = 0.5;
const UPD_MUSIC_KORKI_THRESHOLD       = 0.5;
const UPD_MUSIC_RAIN_THRESHOLD        = 0.5;
const UPD_MUSIC_DEN_THRESHOLD         = 0.5;
const SCHEDULE_AWAY_THRESHOLD         = 0.999;

const rotation = {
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

const MAJOR = [0, 2, 4, 5, 7, 9, 11];

const partial: Partial<Voice> = { bus: 'music' };
// The stage's music goes through a level of its own, so the lounge band can take over from it.
let stageMix: GainNode | null = null;
onAudio(() =>
{
    stageMix = audioContext()!.createGain();
    stageMix.connect(buses.music);
    partial.out = stageMix;
});

function ep({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number })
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

const kick = (time: number, value2 = 0.12) => tone({ ...partial, t: time, f: 72, f2: 52, a: 0.015, d: 0.28, v: value2 });

const rim = (time: number) => tone({ ...partial, t: time, f: 880, type: 'triangle', a: 0.01, d: 0.06, v: 0.035 });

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
const BARS   = 8;
const  STEPS = 8;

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
interface Note { s: number; m: number }

function bar(second: Band, chord: Chord, start: number): { notes: Note[]; end: number }
{
    const rh             = RHYTHMS[Math.floor(rnd() * RHYTHMS.length)];
    const  pcs           = classes(second.key, chord);
    const  notes: Note[] = [];
    let count            = start;
    const pitch          = (factor: number) => second.key + 12 + 12 * Math.floor(factor / 7) + MAJOR[((factor % 7) + 7) % 7];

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

        const pc       = pitch(count) % 12;
        const  passing = step2 % 2 === 1 && rh[step2 + 1] === 'x';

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
        const pc       = note.m % 12;
        const  passing = note.s % 2 === 1 && notes[j + 1]?.s === note.s + 1;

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
    const  home    = second.key + 12;
    const  pcs     = classes(second.key, second.chords[BARS - 1]);
    const distance = [0, -1, 1, -2, 2, -3, 3].find(x => pcs.has((home + x) % 12)) ?? 0;

    if (last.length)
    {
        last[last.length - 1] = { s: last[last.length - 1].s, m: home + distance };
    }

    return out;
}

const MARKET = { key: 62, sounds: 65, bpm: 92, swing: 0.54 };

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
    const base   = MARKET.key + 12;
    const  count = MINOR_PENTA.length;
    const pitch  = (factor: number) => base + 12 * Math.floor(factor / count) + MINOR_PENTA[((factor % count) + count) % count];
    let count2   = 0;

    return Array.from({ length: BARS }, (_, second) =>
    {
        const [root, iv]     = MARKET_CHORDS[second % 4];
        const  pcs           = new Set(iv.map(x => (MARKET.key + root + x) % 12));
        const rh             = MARKET_RHYTHMS[Math.floor(rnd() * MARKET_RHYTHMS.length)];
        const  notes: Note[] = [];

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

            const pc       = pitch(count2) % 12;
            const  passing = step2 % 2 === 1 && rh[step2 + 1] === 'x';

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

function playMarket(i: number, at: number, parts: number)
{
    const second      = Math.floor(i / STEPS);
    const  scale      = i % STEPS;
    const  [root, iv] = MARKET_CHORDS[second % 4];
    const  factor     = MARKET.key + root;
    // root, fifth, tenth and octave, picked in the same pattern every bar: just the down-beats to start
    const pattern = [factor, factor + iv[2], factor + 12 + iv[1], factor + 12];
    const  PICK   = [0, 1, 2, 1, 3, 1, 2, 1];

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

const GLOOP = { key: 60, sounds: 63, bpm: 96, swing: 0.54, steps: 16 };

const GLOOP_CHORDS: [number, number[]][] = [[0, [0, 3, 7]], [0, [0, 3, 7]], [8, [0, 4, 7]], [10, [0, 4, 7]]];

export const GLOOP_TUNE: Note[][] = [
    [[0, 67], [6, 72], [10, 67]], [[0, 67], [6, 67], [10, 72]], [[0, 72], [6, 72], [10, 72]], [[0, 70], [8, 65], [10, 70], [12, 70]],
    [[0, 72], [3, 75], [6, 75], [12, 72]], [[4, 72], [7, 70], [10, 72], [12, 67]], [[0, 72], [3, 70], [6, 63], [12, 60]], [[4, 58], [7, 60], [10, 58], [12, 58]],
].map(bar => bar.map(([scale, model]) => ({ s: scale, m: model })));
// Soft sawtooths: only the first few harmonics, so a note's peak doesn't click as a plain sawtooth's does.
let saw24: PeriodicWave;
let  saw6: PeriodicWave;

function softSaw(count: number)
{
    const re  = new Float32Array(count + 1);
    const  im = new Float32Array(count + 1);

    for (let index = 1; index <= count; index++)
    {
        im[index] = 1 / index;
    }

    return audioContext()!.createPeriodicWave(re, im);
}

onAudio(() =>
{
    saw24 = softSaw(24);
    saw6 = softSaw(6);
});

let room: { rev: GainNode; dly: GainNode; outs: AudioNode[] } | null = null;

function cellarRoom()
{
    if (room)
    {
        return room;
    }

    const audio = audioContext()!;
    const  to   = stageMix ?? buses.music;
    const count = Math.floor(audio.sampleRate * 2.6);
    const  ir   = audio.createBuffer(2, count, audio.sampleRate);

    for (let ch = 0; ch < 2; ch++)
    {
        const values = ir.getChannelData(ch);

        for (let i = 0; i < count; i++)
        {
            values[i] = (rnd() * 2 - 1) * (1 - i / count) ** 2.4;
        }
    }

    const verb  = audio.createConvolver();
    const  rev  = audio.createGain();
    const  dly  = audio.createGain();
    const  echo = audio.createDelay(2);
    const  back = audio.createGain();
    const  wet  = audio.createGain();
    applyConnect();

function applyConnect()
{
verb.buffer = ir;
    rev.connect(verb);
    verb.connect(to);
    echo.delayTime.value = 60 / GLOOP.bpm * 0.75;
    back.gain.value = 0.35;
    wet.gain.value = 0.6;
    dly.connect(echo);
    echo.connect(back);
    back.connect(echo);
    echo.connect(wet);
    wet.connect(to);
    wet.connect(rev);
}

    return room = { rev, dly, outs: [verb, echo, wet] };
}

// (if something on the music's bus blows up, the room's echo would keep it going round: it's built again, empty)
onBroken(bus =>
{
    if (bus === 'music' && room)
    {
        room.outs.forEach(audioNode => audioNode.disconnect());
        room = null;
    }
});

const wet = (rev: number, dly = 0): Partial<Voice> =>
{
    const radius                        = cellarRoom();
    const  sends: [AudioNode, number][] = [[radius.rev, rev]];

    if (dly)
    {
        sends.push([radius.dly, dly]);
    }

    return { sends };
};

const gloop = ({ model, time, distance, value2 = 0.18, slide = -0.7 }: { model: number; time: number; distance: number; value2?: number; slide?: number }) =>
{
    const item = hz(model);
    const  f2  = item * 2 ** (slide / 12);
    tone({ ...partial, f: item, f2, t: time, wave: saw24, a: 0.012, d: distance, v: value2 * 0.45, lp: 1100, lp2: 170, q: 6 });
    tone({ ...partial, f: item, f2, t: time, a: 0.012, d: distance, v: value2 });
};

const blub = ({ model, time, value2, x }: { model: number; time: number; value2: number; x: Partial<Voice> }) => tone({ ...partial, ...x, f: hz(model), f2: hz(model) * 1.7, t: time, a: 0.01, d: 0.09, v: value2 });

const taiko = (time: number, value2 = 0.2) =>
{
    tone({ ...partial, ...wet(0.15), f: 66, f2: 50, t: time, a: 0.015, d: 0.45, v: value2 });
    noise({ ...partial, ...wet(0.15), t: time, f: 320, kind: 'lowpass', a: 0.012, d: 0.08, v: value2 * 0.3 });
};

const splat = (time: number, value2 = 0.06) =>
{
    noise({ ...partial, ...wet(0.3), t: time, f: 1500, f2: 450, q: 1.4, a: 0.016, d: 0.13, v: value2 });
    tone({ ...partial, f: 170, f2: 130, t: time, a: 0.012, d: 0.09, v: value2 * 0.8 });
};

const clapper = (time: number, value2 = 0.03) =>
{
    tone({ ...partial, ...wet(0.4), f: 784, t: time, a: 0.008, d: 0.07, v: value2 });
    tone({ ...partial, ...wet(0.4), f: 784 * 2.6, t: time, a: 0.008, d: 0.035, v: value2 * 0.15 });
};

const shami = (model: number, time: number) => tone({ ...partial, ...wet(0.2, 0.12), f: hz(model), t: time, wave: saw6, a: 0.01, d: 0.4, v: 0.06, lp: hz(model) * 4, lp2: hz(model) * 1.2, q: 3 });
const grit  = (time: number, value2 = 0.016) => noise({ ...partial, t: time, f: 2600, q: 1.2, a: 0.01, d: 0.04, v: value2 });

function playGloop(i: number, at: number, layer: number)
{
    const bar         = Math.floor(i / GLOOP.steps);
    const  second     = bar % 4;
    const  scale      = i % GLOOP.steps;
    const  [root, iv] = GLOOP_CHORDS[second];
    // the bass, down round C2: C2, A♭1, B♭1
    const low = 36 + ((root + 4) % 12) - 4;

    applyGloop();

function applyGloop()
{
if (scale === 0)
    {
        gloop({ model: low, time: at, distance: 0.55 });
    }

    if (scale === PLAY_GLOOP_SCALE_VALUE)
    {
        gloop({ model: low, time: at, distance: 0.22, value2: 0.15 });
    }

    if (scale === PLAY_GLOOP_SCALE_VALUE_2)
    {
        gloop({ model: low + 12, time: at, distance: 0.18, value2: 0.11 });
    }

    if (second === 1 && scale === PLAY_GLOOP_SCALE_VALUE_3)
    {
        gloop({ model: low, time: at, distance: 0.45, value2: 0.15, slide: -5 });
    } // C sliding down to G, into A♭

    if (second === PLAY_GLOOP_SECOND_VALUE && scale === PLAY_GLOOP_SCALE_VALUE_4)
    {
        gloop({ model: low, time: at, distance: 0.3, value2: 0.13, slide: 2 });
    }

    if (layer >= PLAY_GLOOP_LAYER_LIMIT && scale === PLAY_GLOOP_SCALE_VALUE_5)
    {
        gloop({ model: low + 7, time: at, distance: 0.12, value2: 0.09 });
    }

    // bubbles rising out of the mud, on the chord's notes, here and there round the room
    if ((layer >= PLAY_GLOOP_LAYER_LIMIT || scale % 2 === 0) && rnd() < [0, 0.12, 0.14, 0.16, 0.18][layer])
    {
        blub({ model: 72 + root % 12 + iv[Math.floor(rnd() * 3)] - (root >= PLAY_GLOOP_ROOT_LIMIT ? 12 : 0), time: at, value2: 0.03, x: { pan: rnd() * 1.2 - 0.6, ...wet(0, 0.3) } });
    }
}

    if (layer >= 2)
    {
        if (scale === 0 || scale === PLAY_GLOOP_SCALE_VALUE_2)
        {
            taiko(at, scale ? 0.14 : 0.2);
        }

        if (scale === PLAY_GLOOP_SCALE_VALUE_6)
        {
            splat(at);
        }

        if (scale % 4 === 2 || (layer >= PLAY_GLOOP_LAYER_LIMIT && scale % 2 === 1))
        {
            grit(at, scale % 4 === 2 ? 0.016 : 0.01);
        }

        if (bar % 8 === PLAY_GLOOP_THRESHOLD_VALUE && (scale === PLAY_GLOOP_SCALE_VALUE_7 || scale === PLAY_GLOOP_SCALE_VALUE_4))
        {
            clapper(at);
        }
    }

    applyTriangle();

function applyTriangle()
{
if (layer >= PLAY_GLOOP_LAYER_LIMIT && (Math.floor(bar / 2) % 2 === 1 || layer >= PLAY_GLOOP_LAYER_LIMIT_2))
    {
        for (const note of GLOOP_TUNE[bar % 8])
        {
            if (note.s === scale)
            {
                shami(note.m, at);
            }
        }
    }

    if (layer >= PLAY_GLOOP_LAYER_LIMIT_2)
    {
        if (scale === 0 && bar % 2 === 0)
        {
            for (const x of [0, 7])
            {
                tone({ ...partial, ...wet(0.4), f: hz(43 + (root + x + 5) % 12), t: at, type: 'triangle', a: 0.5, hold: 0.8, d: 2.2, v: 0.03, lp: 700, vib: [0.3, 1.2] });
            }
        }

        if (bar % 8 >= PLAY_GLOOP_THRESHOLD_LIMIT)
        {
            for (const note2 of GLOOP_TUNE[bar % 8])
            {
                if (note2.s === scale)
                {
                    blub({ model: note2.m + 12, time: at + 60 / GLOOP.bpm / 4, value2: 0.025, x: wet(0, 0.2) });
                }
            }
        }
    }
}
}

// ---------- playing ----------
let band            = BANDS.winter;
let  tune: Note[][] = [];
// Verses played, the eighth the music is on, and when the next one is due (on the audio clock).
let verses        = 0;
let  step         = 0;
let  next         = 0;
let  on           = false;
let  playingStage = 0;
let  resting      = false;

let hushed   = 0;
const market = () => stage.n === 1;

const cellar = () => stage.n === CELLAR_STAGE_N_VALUE && level.down;

const which = () =>
{
    const chooseWhich = () =>
    {
        if (market())
        {
            return 1;
        }

        if (cellar())
        {
            return 3;
        }

        return 2;
    };

    return (chooseWhich());
};

const stepLen  = () => (cellar() ? 60 / GLOOP.bpm / 4 : 60 / (market() ? MARKET.bpm : band.bpm) / 2);
const verseLen = () => (cellar() ? GLOOP.steps * BARS : STEPS * BARS);

function newVerse()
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

function play(i: number, time: number)
{
    const parts = 1 + Math.floor(stageProgress() * 3);

    // swing: the off-beats come late
    const chooseSwing = () =>
    {
        if (market())
        {
            return MARKET.swing;
        }

        if (cellar())
        {
            return GLOOP.swing;
        }

        return band.swing;
    };

    const swing = chooseSwing();
    const at    = i % 2 ? time + (swing - 0.5) * 2 * stepLen() : time;

    if (market())
    {
        playMarket(i, at, parts);
    }
    else if (cellar())
    {
        playGloop(i, at, parts);
    }
    else
    {
        playCafe(i, at, parts);
    }
}

function playCafe(i: number, at: number, parts: number)
{
    const second = Math.floor(i / STEPS);
    const  scale = i % STEPS;
    const  chord = band.chords[second];
    const  root  = band.key + chord[0];
    // the bass: half notes to start, walking once the drums are in, stepping into the next chord on the last beat
    const into   = band.chords[(second + 1) % BARS][0];
    const bassAt = (count: number, distance: number) => tone({ ...partial, t: at, f: hz(36 + ((count % 12) + 12) % 12), type: 'triangle', lp: 700, a: 0.01, d: distance, v: 0.24 });

    applyValue2();

function applyValue2()
{
if (parts >= 2 && scale % 2 === 0)
    {
        bassAt([chord[0], chord[0] + rotation[chord[1]][1], chord[0] + 7, into + (into > chord[0] ? -1 : 1)][scale / 2] + band.key, 0.3);
    }
    else if (parts < 2 && scale % 4 === 0)
    {
        bassAt(root + (scale ? 7 : 0), 0.6);
    }

    // the piano: the chord on the one, then the Charleston as the restaurant grows
    const value2 = voicing(band.key, chord);

    if (scale === 0)
    {
        value2.forEach(model => ep({ model, time: at, value2: 0.04, distance: parts >= PLAY_CAFE_PARTS_LIMIT ? 0.7 : 1.6 }));
    }

    if (parts >= PLAY_CAFE_PARTS_LIMIT && scale === PLAY_CAFE_SCALE_VALUE)
    {
        value2.forEach(model => ep({ model, time: at, value2: 0.035, distance: 0.4 }));
    }

    // the tune: phrases in the first four bars to start, answered in the last four as the stage grows
    if (!resting && (second < PLAY_CAFE_SECOND_LIMIT || parts >= PLAY_CAFE_PARTS_LIMIT))
    {
        for (const note of tune[second])
        {
            if (note.s === scale)
            {
                band.lead(note.m, at, 0.07);
            }
        }
    }
}

    // a second voice in the answer, a third below the tune (major or minor, whichever is in the key)
    if (!resting && parts >= PLAY_CAFE_PARTS_LIMIT_2 && second >= PLAY_CAFE_SECOND_LIMIT)
    {
        for (const note2 of tune[second])
        {
            if (note2.s === scale && scale % 2 === 0)
            {
                band.lead(note2.m - (MAJOR.includes((note2.m - 4 - band.key + 120) % 12) ? 4 : 3), at, 0.035);
            }
        }
    }

    if (parts >= 2)
    {
        band.drums(scale, at);
    }
}

const HARBOR_FADE = 8;

export function harborK(point: XZ = ear)
{
    // (not a note of it down in the cellar)
    if (!casinoBoat.open || level.down)
    {
        return 0;
    }

    if (aboard(point))
    {
        return 1;
    }

    const dx     = Math.max(0, Math.abs(point.x - SHIP.x) - SHIP.half);
    const  dz    = Math.max(0, Math.abs(point.z - SHIP.z) - SHIP.beam);
    const factor = Math.max(0, 1 - Math.hypot(dx, dz) / HARBOR_FADE);

    return factor * factor * (3 - 2 * factor);
}

// The lounge band's place: the eighth it's on and when the next is due; it starts from the top each time it comes in.
let lounge = { on: false, step: 0, next: 0 };

function updLounge(factor: number, now: number)
{
    loungeLevel(Math.sin(factor * Math.PI / 2));

    if (factor < UPD_LOUNGE_FACTOR_THRESHOLD)
    {
        lounge.on = false;

        return;
    }

    if (!lounge.on || lounge.next < now - 5)
    {
        lounge = { on: true, step: 0, next: now + 0.1 };
    }

    const parts = Math.max(3, 1 + Math.floor(stageProgress() * 3));

    while (lounge.next < now + 0.2)
    {
        if (lounge.next >= now && hushed < 2)
        {
            playLounge(lounge.step, lounge.next - now, parts);
        }

        lounge.next += loungeEighth();
        lounge.step = (lounge.step + 1) % LOUNGE_STEPS;
    }
}

let statue = { on: false, step: 0, next: 0 };

function updKorkiTune(factor: number, now: number)
{
    korkiLevel(Math.sin(factor * Math.PI / 2));

    if (factor < UPD_KORKI_TUNE_FACTOR_THRESHOLD)
    {
        statue.on = false;

        return;
    }

    if (!statue.on || statue.next < now - 5)
    {
        statue = { on: true, step: 0, next: now + 0.1 };
    }

    while (statue.next < now + 0.2)
    {
        if (statue.next >= now && hushed < 2)
        {
            playKorki(statue.step, statue.next - now);
        }

        statue.next += korkiEighth();
        statue.step = (statue.step + 1) % KORKI_STEPS;
    }
}

let house = { on: false, step: 0, next: 0 };

function updRainTune(factor: number, now: number)
{
    rainLevel(Math.sin(factor * Math.PI / 2));

    if (factor < UPD_RAIN_TUNE_FACTOR_THRESHOLD)
    {
        house.on = false;

        return;
    }

    if (!house.on || house.next < now - 5)
    {
        house = { on: true, step: 0, next: now + 0.1 };
    }

    while (house.next < now + 0.2)
    {
        if (house.next >= now && hushed < 2)
        {
            playRain(house.step, house.next - now);
        }

        house.next += rainEighth();
        house.step = (house.step + 1) % RAIN_STEPS;
    }
}

let noir = { on: false, step: 0, next: 0 };

function updNoir(factor: number, muffle: number, vol: number, now: number)
{
    noirLevel(Math.sin(factor * Math.PI / 2) * vol, muffle);

    if (!noir.on)
    {
        if (factor < UPD_NOIR_FACTOR_THRESHOLD)
        {
            return;
        }

        noir = { on: true, step: 0, next: now + 0.1 };
    }

    if (noir.next < now - 5)
    {
        const skip = Math.ceil((now - noir.next) / noirEighth());
        noir.next += skip * noirEighth();
        noir.step = (noir.step + skip) % NOIR_STEPS;
    }

    while (noir.next < now + 0.2)
    {
        if (noir.next >= now && hushed < 2 && factor >= UPD_NOIR_FACTOR_THRESHOLD)
        {
            playNoir(noir.step, noir.next - now);
        }

        noir.next += noirEighth();
        noir.step = (noir.step + 1) % NOIR_STEPS;
    }
}

export const noirHeard = () =>
{
    const context = audioContext();

    if (!context || !noir.on)
    {
        return null;
    }

    // (what's coming out of the speakers now went in a little before: the output's own delay)
    const out = context.currentTime - (context.outputLatency || 0) - (context.baseLatency || 0);

    return (((noir.step - (noir.next - out) / noirEighth()) % NOIR_STEPS) + NOIR_STEPS) % NOIR_STEPS;
};

export const musicMix = () => ({ stage: stageMix?.gain.value ?? 1, lounge: loungeMix(), noir: noirMix() });

export function updMusic(dt: number)
{
    if (!audioContext())
    {
        return;
    }

    const hush = staging() || offerPlaying();
    duck(hush ? 0 : 1, hush ? 1.5 : 3);
    hushed = hush ? hushed + dt : 0;
    // the game's sounds in the key of whichever music is on top (schedule crossfades them)
    const harbor = harborK();
    const  den   = club.k;
    const  korki = korkiK();
    const  rain  = rainSongK();

    const chooseRoot = (): number =>
    {
        if (harbor > UPD_MUSIC_HARBOR_THRESHOLD)
        {
            return LOUNGE.sounds;
        }

        if (korki > UPD_MUSIC_KORKI_THRESHOLD)
        {
            return KORKI_TUNE.sounds;
        }

        if (rain > UPD_MUSIC_RAIN_THRESHOLD)
        {
            return RAIN_TUNE.sounds;
        }

        if (den > UPD_MUSIC_DEN_THRESHOLD)
        {
            return NOIR.sounds;
        }

        if (market())
        {
            return MARKET.sounds;
        }

        if (cellar())
        {
            return GLOOP.sounds;
        }

        return band.key;
    };

    key.root = chooseRoot();
    schedule();
}

function schedule()
{
    const context = audioContext();

    if (!context)
    {
        return;
    }

    if (prefs.mute.music || context.state !== 'running')
    {
        on = false;
        lounge.on = false;
        noir.on = false;
        statue.on = false;
        house.on = false;

        return;
    }

    const now     = context.currentTime;
    const  harbor = harborK();
    const  den    = club.k;
    const  korki  = korkiK();
    const  rain   = rainSongK();
    const  pot    = potPlaying();
    const away    = Math.max(harbor, den, korki, rain);

    applyClub();

function applyClub()
{
stageMix?.gain.setTargetAtTime(pot ? 0 : Math.cos(away * Math.PI / 2), now, potFading() ? 0.5 : 0.15);
    updLounge(harbor, now);
    updKorkiTune(korki, now);
    updRainTune(rain, now);
    updNoir(den, club.muffle, club.vol, now);

    // a fresh start: the first time, after the music was off or a long stall, and in a new stage (or down the ladder)
    if (!on || next < now - 5 || playingStage !== which())
    {
        on = true;
        playingStage = which();
        step = 0;
        next = now + 0.1;
        verses = 0;
        newVerse();
    }

    while (next < now + 0.2)
    {

        if (next >= now && hushed < 2 && away < SCHEDULE_AWAY_THRESHOLD && !pot)
        {
            play(step, next - now);
        }

        next += stepLen();

        if (++step === verseLen())
        {
            step = 0;
            newVerse();
        }
    }
}
}

onAudio(() => onTick(schedule));
