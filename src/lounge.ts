import { audioContext, buses, hz, noise, rnd, tone, type ToneVoice } from './audio';

const BASS_LINE_BAR_LIMIT       = 10;
const BASS_LINE_BAR_VALUE       = 10;
const BRIDGE_BAR_LIMIT          = 8;
const BRIDGE_BAR_LIMIT_2        = 12;
const PLAY_LOUNGE_SCALE_VALUE   = 7;
const PLAY_LOUNGE_SCALE_VALUE_2 = 6;
const PLAY_LOUNGE_PARTS_LIMIT   = 4;
const PLAY_LOUNGE_BAR_LIMIT     = 12;

export const LOUNGE = { key: 62, sounds: 65, bpm: 132, swing: 0.6 };

let level: GainNode | null = null;
let plain: GainNode;
let room: GainNode;
let reed: PeriodicWave;

function mix()
{
    const audio = audioContext()!;
    level = audio.createGain();
    level.gain.value = 0;
    level.connect(buses.music);
    plain = audio.createGain();
    plain.connect(level);
    room = audio.createGain();
    room.connect(plain);
    const verb = audio.createConvolver();
    const send = audio.createGain();
    verb.buffer = impulse(2.6, 2.4);
    send.gain.value = 0.2;
    room.connect(send);
    send.connect(verb);
    verb.connect(level);
    // a reed: the first eight harmonics, the odd ones a little stronger
    const count = 9;
    const re    = new Float32Array(count);
    const im    = new Float32Array(count);

    applyAudio();

    function applyAudio()
    {
        for (let index = 1; index < count; index++)
        {
            im[index] = (index % 2 ? 1 : 0.7) / index ** 1.1;
        }

        reed = audio.createPeriodicWave(re, im);
    }
}

function impulse(secs: number, decay: number)
{
    const audio       = audioContext()!;
    const count       = Math.floor(audio.sampleRate * secs);
    const audioBuffer = audio.createBuffer(2, count, audio.sampleRate);

    for (let ch = 0; ch < 2; ch++)
    {
        const values = audioBuffer.getChannelData(ch);

        for (let i = 0; i < count; i++)
        {
            values[i] = (rnd() * 2 - 1) * (1 - i / count) ** decay;
        }
    }

    return audioBuffer;
}

const wet = (): Partial<ToneVoice> => ({ bus: 'music', out: room });
const dry = (): Partial<ToneVoice> => ({ bus: 'music', out: plain });

function piano({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number })
{
    const item    = hz(model);
    const partial = wet();
    tone({ ...partial, t: time, f: item, a: 0.008, d: distance, v: value2 });
    tone({ ...partial, t: time, f: item, type: 'triangle', detune: 5, a: 0.008, d: distance * 0.6, v: value2 * 0.4, lp: 2200 });
    tone({ ...partial, t: time, f: item * 2, a: 0.008, d: distance * 0.25, v: value2 * 0.15 });
}

// The piano's left hand: a chord without its root, the notes rolled a hair apart (no strike octave, to spare voices).
function keys({ name, time, value2, distance }: { name: Chord; time: number; value2: number; distance: number })
{
    VOICINGS[name].forEach((model, j) =>
    {
        const item    = hz(model);
        const partial = wet();
        tone({ ...partial, t: time + j * 0.007, f: item, a: 0.008, d: distance, v: value2 });
        tone({ ...partial, t: time + j * 0.007, f: item, type: 'triangle', detune: 5, a: 0.008, d: distance * 0.6, v: value2 * 0.4, lp: 2200 });
    });
}

function upright({ model, time, distance, value2 }: { model: number; time: number; distance: number; value2: number })
{
    const item    = hz(model);
    const partial = dry();
    tone({ ...partial, t: time, f: item, a: 0.012, d: distance, v: value2 });
    tone({ ...partial, t: time, f: item, type: 'triangle', a: 0.012, d: distance * 0.6, v: value2 * 0.45, lp: 520 });
}

function sax({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number })
{
    const item    = hz(model - 12);
    const partial = wet();
    tone({ ...partial, t: time, f: item, wave: reed, scoop: 0.985, a: 0.07, hold, d: 0.2, v: value2, vib: [5.2, item * 0.002], lp: Math.min(2400, item * 4), lp2: Math.min(1400, item * 2.2) });
    noise({ ...partial, t: time, f: Math.min(1800, item * 2), q: 1.1, a: 0.06, hold: hold * 0.7, d: 0.14, v: value2 * 0.3 });
}

const vibes = ({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number }) => tone({ ...wet(), t: time, f: hz(model), a: 0.01, d: distance, v: value2, trem: [5.5, 0.7] });

const swirl = (time: number, len: number, value2 = 0.016) => noise({ ...dry(), t: time, f: 2300, f2: 2900, q: 0.6, a: len * 0.45, d: len * 0.55, v: value2 });
const brush = (time: number, value2: number) => noise({ ...dry(), t: time, f: 3200, q: 0.6, a: 0.03, d: 0.14, v: value2 });
const chick = (time: number, value2: number) => noise({ ...dry(), t: time, f: 3600, q: 1.4, a: 0.008, d: 0.05, v: value2 });

// ---------- the tune ----------
type Chord = 'Dm9' | 'Em7' | 'Bbmaj7' | 'Gm9' | 'A7';
// The piano's chords, without their roots and with no half steps low down.
const VOICINGS: Record<Chord, number[]> = {
    Dm9: [65, 69, 72, 76], Em7: [62, 64, 67, 71], Bbmaj7: [62, 65, 69, 72], Gm9: [58, 62, 65, 69], A7: [61, 64, 67, 70],
};

type Bar = [number, number, number][];
const bar2: Bar[] = [
    [[0, 81, 3], [3, 79, 1], [4, 77, 2], [6, 76, 1], [7, 74, 3]],
    [[0, 72, 2], [2, 74, 4], [6, 69, 4]],
    [[0, 81, 3], [3, 83, 1], [4, 84, 2], [6, 83, 1], [7, 81, 3]],
    [[0, 77, 3], [3, 76, 1], [4, 72, 2], [6, 74, 4]],
];
const TURN: Bar   = [[0, 76, 2], [2, 77, 2], [4, 72, 2], [6, 74, 4]];
const bar3: Bar[] = [
    [[0, 77, 3], [3, 81, 1], [4, 77, 2], [6, 74, 4]],
    [[0, 72, 2], [2, 74, 2], [4, 77, 2], [6, 81, 4]],
    [[0, 82, 3], [3, 81, 1], [4, 79, 2], [6, 77, 4]],
    [[0, 76, 2], [2, 73, 2], [4, 76, 2], [6, 79, 2], [8, 76, 2]],
];

export const FORM: Bar[] = [...bar2, ...bar2.slice(0, 3), TURN, ...bar3, ...bar2];
const BRIDGE: Chord[]    = ['Bbmaj7', 'Bbmaj7', 'Gm9', 'A7'];

const bassLine = ({bar, bridge}: {bar: number; bridge: boolean}) =>
{
    if (!bridge)
    {
        return [38, 45, 41, 40, 47];
    }

    if (bar < BASS_LINE_BAR_LIMIT)
    {
        return [34, 41, 38, 34, 41];
    }

    if (bar === BASS_LINE_BAR_VALUE)
    {
        return [43, 50, 46, 43, 50];
    }

    return [33, 40, 37, 33, 40];
};

const MINOR      = [0, 2, 3, 5, 7, 8, 10];
const thirdUnder = (model: number) => model - (MINOR.includes((model - 4 - LOUNGE.key + 120) % 12) ? 4 : 3);

export function playLounge(i: number, time: number, parts: number)
{
    if (!level)
    {
        mix();
    }

    const bar    = Math.floor(i / 10) % FORM.length;
    const scale  = i % 10;
    const st     = eighth();
    const bridge = bar >= BRIDGE_BAR_LIMIT && bar < BRIDGE_BAR_LIMIT_2;
    // swing: the off-beats come late
    const at   = scale % 2 ? time + (LOUNGE.swing - 0.5) * 2 * st : time;
    const beat = scale % 2 ? -1 : scale / 2;

    applyKeys();

    function applyKeys()
    {
        if (beat >= 0)
        {
            upright({ model: bassLine({bar, bridge})[beat], time: at, distance: st * 1.7, value2: 0.19 });
        }

        if (!bridge)
        {
            if (scale === 0)
            {
                keys({ name: 'Dm9', time: at, value2: 0.03, distance: st * 2.6 });
            }

            if (scale === PLAY_LOUNGE_SCALE_VALUE)
            {
                keys({ name: 'Em7', time: at, value2: 0.028, distance: st * 2.6 });
            }
        }
        else
        {
            if (scale === 0)
            {
                keys({ name: BRIDGE[bar - 8], time: at, value2: 0.03, distance: st * 5 });
            }

            if (scale === PLAY_LOUNGE_SCALE_VALUE_2)
            {
                keys({ name: BRIDGE[bar - 8], time: at, value2: 0.024, distance: st * 3 });
            }
        }

        if (scale === 0)
        {
            swirl(at, st * 5.5);
        }

        if (scale === PLAY_LOUNGE_SCALE_VALUE_2)
        {
            swirl(at, st * 3.5, 0.013);
            brush(at, 0.026);
        }

        if (scale === 2 || scale === PLAY_LOUNGE_SCALE_VALUE_2)
        {
            chick(at, 0.012);
        }
    }

    for (const [on, model, len] of FORM[bar])
    {
        if (on !== scale)
        {
            continue;
        }

        const distance = Math.max(0.5, len * st * 1.3);
        piano({ model, time: at, value2: 0.05, distance });
        piano({ model: model - 12, time: at + 0.004, value2: 0.032, distance });

        if (parts >= PLAY_LOUNGE_PARTS_LIMIT && bar >= PLAY_LOUNGE_BAR_LIMIT)
        {
            sax({ model, time: at + 0.01, hold: len * st * 0.85, value2: 0.029 });
        }

        if (parts >= PLAY_LOUNGE_PARTS_LIMIT && bridge)
        {
            vibes({ model: thirdUnder(model), time: at, value2: 0.03, distance: Math.max(0.6, len * st) });
        }
    }
}

export const eighth = () => 60 / LOUNGE.bpm / 2;

export const LOUNGE_STEPS = FORM.length * 10;

// The band at full: with its reverb it would be about 4 dB louder than the café band, so it's turned down to match.
const FULL = 0.7;

export function loungeLevel(factor: number)
{
    const context = audioContext();

    if (!context)
    {
        return;
    }

    if (!level)
    {
        mix();
    }

    level!.gain.setTargetAtTime(factor * FULL, context.currentTime, 0.15);
}

export const loungeMix = () => (level?.gain.value ?? 0) / FULL;
