import { audioContext, buses, hz, noise, rnd, tone, type ToneVoice } from './audio';
import { FORM } from './lounge';

const TUNE_THRESHOLD_VALUE     = 11;
const BASS_LINE_BAR_LIMIT      = 10;
const BASS_LINE_BAR_VALUE      = 10;
const BASS_LINE_BAR_VALUE_2    = 15;
const BRIDGE_BAR_LIMIT         = 8;
const BRIDGE_BAR_LIMIT_2       = 12;
const PLAY_NOIR_SCALE_VALUE    = 6;
const PLAY_NOIR_BAR_VALUE      = 15;
const PLAY_NOIR_SCALE_VALUE_2  = 7;
const PLAY_NOIR_BAR_LIMIT      = 12;
const NOIR_SCORE_SCALE_VALUE   = 6;
const NOIR_SCORE_SCALE_VALUE_2 = 7;
const NOIR_SCORE_BAR_VALUE     = 15;
const NOIR_SCORE_BAR_LIMIT     = 12;

export const NOIR = { key: 62, sounds: 65, bpm: 104, swing: 0.6 };

export const club = { k: 0, muffle: 1, vol: 1 };

let level: GainNode | null = null;
let door: BiquadFilterNode;
let plain: GainNode;
let room: GainNode;
let reed: PeriodicWave;
const harmon: Record<number, PeriodicWave> = {};

function mix()
{
    const audio = audioContext()!;
    level = audio.createGain();
    level.gain.value = 0;
    level.connect(buses.music);
    door = audio.createBiquadFilter();
    door.type = 'lowpass';
    door.frequency.value = 400;
    door.Q.value = 0.5;
    door.connect(level);
    plain = audio.createGain();
    plain.connect(door);
    room = audio.createGain();
    room.connect(plain);
    const verb = audio.createConvolver();
    applySend();

    function applySend()
    {
        const send = audio.createGain();
        verb.buffer = impulse(2.8, 2.2);
        send.gain.value = 0.24;
        room.connect(send);
        send.connect(verb);
        verb.connect(door);
        const count = 9;
        const re    = new Float32Array(count);
        const im    = new Float32Array(count);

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

// A soft piano's chord without its root, a hair apart (or, `roll`, rolled slowly up from the bottom).
function keys({ name, time, value2, distance, roll = 0.007 }: { name: Chord; time: number; value2: number; distance: number; roll?: number })
{
    VOICINGS[name].forEach((model, j) =>
    {
        const item    = hz(model);
        const partial = wet();
        tone({ ...partial, t: time + j * roll, f: item, a: 0.008, d: distance, v: value2 });
        tone({ ...partial, t: time + j * roll, f: item, type: 'triangle', detune: 5, a: 0.008, d: distance * 0.6, v: value2 * 0.4, lp: 2200 });
    });
}

function upright({ model, time, distance, value2 }: { model: number; time: number; distance: number; value2: number })
{
    const item    = hz(model);
    const partial = dry();
    tone({ ...partial, t: time, f: item, a: 0.012, d: distance, v: value2 });
    tone({ ...partial, t: time, f: item, type: 'triangle', a: 0.012, d: distance * 0.6, v: value2 * 0.45, lp: 520 });
}

function muted({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number })
{
    const item  = hz(model);
    const count = Math.max(2, Math.min(12, Math.floor(3500 / item)));

    if (!harmon[count])
    {
        const re = new Float32Array(count + 1);
        const im = new Float32Array(count + 1);

        for (let index = 1; index <= count; index++)
        {
            im[index] = 1 / index ** 0.6;
        }

        harmon[count] = audioContext()!.createPeriodicWave(re, im);
    }

    const partial = wet();
    tone({ ...partial, t: time, f: item, wave: harmon[count], scoop: 0.98, a: 0.03, hold, d: 0.12, v: value2 * 0.5, vib: [5.6, item * 0.005], lp: 3000, lp2: 1600, q: 1.4 });
    noise({ ...partial, t: time, f: 1500, q: 2, a: 0.03, hold: hold * 0.5, d: 0.08, v: value2 * 0.12 });
}

function tenor({ model, time, hold, value2 }: { model: number; time: number; hold: number; value2: number })
{
    const item    = hz(model - 24);
    const partial = wet();
    tone({ ...partial, t: time, f: item, wave: reed, scoop: 0.985, a: 0.07, hold, d: 0.22, v: value2, vib: [5, item * 0.004], lp: Math.min(2000, item * 5), lp2: Math.min(1200, item * 2.6) });
    noise({ ...partial, t: time, f: Math.min(1500, item * 3), q: 1, a: 0.06, hold: hold * 0.7, d: 0.14, v: value2 * 0.45 });
}

const vibes = ({ model, time, value2, distance }: { model: number; time: number; value2: number; distance: number }) => tone({ ...wet(), t: time, f: hz(model), a: 0.01, d: distance, v: value2, trem: [5.5, 0.7] });

const swirl = (time: number, len: number, value2 = 0.016) => noise({ ...dry(), t: time, f: 2300, f2: 2900, q: 0.6, a: len * 0.45, d: len * 0.55, v: value2 });
const brush = (time: number, value2: number) => noise({ ...dry(), t: time, f: 3200, q: 0.6, a: 0.03, d: 0.14, v: value2 });
const chick = (time: number, value2: number) => noise({ ...dry(), t: time, f: 3600, q: 1.4, a: 0.008, d: 0.05, v: value2 });

// ---------- the tune ----------
type Chord = 'Dmadd9' | 'Em7b5' | 'DmMaj9' | 'Bbmaj7' | 'Gm9' | 'A7';

const VOICINGS: Record<Chord, number[]> = {
    Dmadd9: [62, 65, 69, 76], Em7b5:  [58, 62, 64, 67], DmMaj9: [61, 65, 69, 76],
    Bbmaj7: [62, 65, 69, 72], Gm9:    [58, 62, 65, 69], A7:     [61, 64, 67, 70],
};

const TUNE            = FORM.map(bar => bar.map(([at, model, len]) => [at, model % 12 === TUNE_THRESHOLD_VALUE ? model - 1 : model, len] as [number, number, number]));
const BRIDGE: Chord[] = ['Bbmaj7', 'Bbmaj7', 'Gm9', 'A7'];

const bassLine = ({bar, bridge}: {bar: number; bridge: boolean}) =>
{
    const chooseBassLine = () =>
    {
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

    if (bridge)
    {
        return chooseBassLine();
    }

    return bar === BASS_LINE_BAR_VALUE_2 ? [38, 45, 41, 38, 37] : [38, 45, 41, 40, 46];
};

const MINOR      = [0, 2, 3, 5, 7, 8, 10];
const thirdUnder = (model: number) => model - (MINOR.includes((model - 4 - NOIR.key + 120) % 12) ? 4 : 3);

export function playNoir(i: number, time: number)
{
    if (!level)
    {
        mix();
    }

    const bar    = Math.floor(i / 10) % TUNE.length;
    const scale  = i % 10;
    const st     = eighth();
    const bridge = bar >= BRIDGE_BAR_LIMIT && bar < BRIDGE_BAR_LIMIT_2;
    const at     = scale % 2 ? time + (NOIR.swing - 0.5) * 2 * st : time;
    const beat   = scale % 2 ? -1 : scale / 2;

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
                keys({ name: 'Dmadd9', time: at, value2: 0.03, distance: st * 2.6 });
            }

            if (scale === PLAY_NOIR_SCALE_VALUE && bar === PLAY_NOIR_BAR_VALUE)
            {
                keys({ name: 'DmMaj9', time: at, value2: 0.026, distance: st * 4, roll: 0.035 });
            }
            else if (scale === PLAY_NOIR_SCALE_VALUE_2)
            {
                keys({ name: 'Em7b5', time: at, value2: 0.026, distance: st * 2.6 });
            }
        }
        else
        {
            if (scale === 0)
            {
                keys({ name: BRIDGE[bar - 8], time: at, value2: 0.03, distance: st * 5 });
            }

            if (scale === PLAY_NOIR_SCALE_VALUE)
            {
                keys({ name: BRIDGE[bar - 8], time: at, value2: 0.022, distance: st * 3 });
            }
        }

        if (scale === 0)
        {
            swirl(at, st * 5.5);
        }

        if (scale === PLAY_NOIR_SCALE_VALUE)
        {
            swirl(at, st * 3.5, 0.013);
            brush(at, 0.024);
        }
    }

    if (scale === 2 || scale === PLAY_NOIR_SCALE_VALUE)
    {
        chick(at, 0.011);
    }

    for (const [on, model, len] of TUNE[bar])
    {
        if (on !== scale)
        {
            continue;
        }

        muted({ model, time: at, hold: len * st * 0.85, value2: 0.05 });

        if (bar >= PLAY_NOIR_BAR_LIMIT)
        {
            tenor({ model, time: at + 0.012, hold: len * st * 0.85, value2: 0.034 });
        }

        if (bridge)
        {
            vibes({ model: thirdUnder(model), time: at, value2: 0.026, distance: Math.max(0.6, len * st) });
        }
    }
}

export function noirScore(i: number)
{
    const bar     = Math.floor(i / 10) % TUNE.length;
    const scale   = i % 10;
    const bridge  = bar >= BRIDGE_BAR_LIMIT && bar < BRIDGE_BAR_LIMIT_2;
    const blowing = TUNE[bar].some(([on, , len]) => on <= scale && scale < on + len);
    const note    = TUNE[bar].some(([on]) => on === scale);

    return {
        bar, s:          scale, beat:       scale % 2 === 0, bridge,
        chord:      bridge ? scale === 0 || scale === NOIR_SCORE_SCALE_VALUE : scale === 0 || scale === NOIR_SCORE_SCALE_VALUE_2 || (scale === NOIR_SCORE_SCALE_VALUE && bar === NOIR_SCORE_BAR_VALUE),
        swirl:      scale === 0 || scale === NOIR_SCORE_SCALE_VALUE, chick:      scale === 2 || scale === NOIR_SCORE_SCALE_VALUE,
        trumpet:    blowing, sax:        bar >= NOIR_SCORE_BAR_LIMIT, saxBlowing: bar >= NOIR_SCORE_BAR_LIMIT && blowing, vibes:      bridge && note,
    };
}

export const eighth = () => 60 / NOIR.bpm / 2;

export const NOIR_STEPS = TUNE.length * 10;

const FULL = 0.7;

export function noirLevel(factor: number, muffle: number)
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

    level!.gain.setTargetAtTime(factor * FULL, context.currentTime, 0.2);
    door.frequency.setTargetAtTime(400 * Math.pow(18000 / 400, 1 - muffle), context.currentTime, 0.12);
}

export const noirMix = () => (level?.gain.value ?? 0) / FULL;
