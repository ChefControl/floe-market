import { audioContext, buses, ear, hz, noise, onAudio, onBroken, rnd, tone, type Voice } from './audio';
import { aboard, casinoBoat, level, SHIP } from './layout';
import { stageProgress } from './upgradeTiles';
import type { XZ } from './util';
import { BARS, MAJOR, MARKET, PLAY_CAFE_PARTS_LIMIT, PLAY_CAFE_PARTS_LIMIT_2, PLAY_CAFE_SCALE_VALUE, PLAY_CAFE_SECOND_LIMIT, PLAY_GLOOP_LAYER_LIMIT, PLAY_GLOOP_LAYER_LIMIT_2, PLAY_GLOOP_ROOT_LIMIT, PLAY_GLOOP_SCALE_VALUE, PLAY_GLOOP_SCALE_VALUE_2, PLAY_GLOOP_SCALE_VALUE_3, PLAY_GLOOP_SCALE_VALUE_4, PLAY_GLOOP_SCALE_VALUE_5, PLAY_GLOOP_SCALE_VALUE_6, PLAY_GLOOP_SCALE_VALUE_7, PLAY_GLOOP_SECOND_VALUE, PLAY_GLOOP_THRESHOLD_LIMIT, PLAY_GLOOP_THRESHOLD_VALUE, STEPS, cellar, ep, market, musicThemesState, partial, playMarket, rotation, type Note, voicing } from './musicThemes';

export const GLOOP                       = { key: 60, sounds: 63, bpm: 96, swing: 0.54, steps: 16 };
const GLOOP_CHORDS: [number, number[]][] = [[0, [0, 3, 7]], [0, [0, 3, 7]], [8, [0, 4, 7]], [10, [0, 4, 7]]];

export const GLOOP_TUNE: Note[][] = [
    [[0, 67], [6, 72], [10, 67]], [[0, 67], [6, 67], [10, 72]], [[0, 72], [6, 72], [10, 72]], [[0, 70], [8, 65], [10, 70], [12, 70]],
    [[0, 72], [3, 75], [6, 75], [12, 72]], [[4, 72], [7, 70], [10, 72], [12, 67]], [[0, 72], [3, 70], [6, 63], [12, 60]], [[4, 58], [7, 60], [10, 58], [12, 58]],
].map(bar => bar.map(([scale, model]) => ({ s: scale, m: model })));
// Soft sawtooths: only the first few harmonics, so a note's peak doesn't click as a plain sawtooth's does.
let saw24: PeriodicWave;
let saw6: PeriodicWave;

function softSaw(count: number)
{
    const re = new Float32Array(count + 1);
    const im = new Float32Array(count + 1);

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
    const to    = musicThemesState.stageMix ?? buses.music;
    const count = Math.floor(audio.sampleRate * 2.6);
    const ir    = audio.createBuffer(2, count, audio.sampleRate);

    for (let ch = 0; ch < 2; ch++)
    {
        const values = ir.getChannelData(ch);

        for (let i = 0; i < count; i++)
        {
            values[i] = (rnd() * 2 - 1) * (1 - i / count) ** 2.4;
        }
    }

    const verb = audio.createConvolver();
    const rev  = audio.createGain();
    const dly  = audio.createGain();
    const echo = audio.createDelay(2);
    const back = audio.createGain();
    const wet  = audio.createGain();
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
    const radius                       = cellarRoom();
    const sends: [AudioNode, number][] = [[radius.rev, rev]];

    if (dly)
    {
        sends.push([radius.dly, dly]);
    }

    return { sends };
};

const gloop = ({ model, time, distance, value2 = 0.18, slide = -0.7 }: { model: number; time: number; distance: number; value2?: number; slide?: number }) =>
{
    const item = hz(model);
    const f2   = item * 2 ** (slide / 12);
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
    const bar        = Math.floor(i / GLOOP.steps);
    const second     = bar % 4;
    const scale      = i % GLOOP.steps;
    const [root, iv] = GLOOP_CHORDS[second];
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

export const which = () =>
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

export const stepLen  = () => (cellar() ? 60 / GLOOP.bpm / 4 : 60 / (market() ? MARKET.bpm : musicThemesState.band.bpm) / 2);
export const verseLen = () => (cellar() ? GLOOP.steps * BARS : STEPS * BARS);

export function play(i: number, time: number)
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

        return musicThemesState.band.swing;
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
    const scale  = i % STEPS;
    const chord  = musicThemesState.band.chords[second];
    const root   = musicThemesState.band.key + chord[0];
    // the bass: half notes to start, walking once the drums are in, stepping into the next chord on the last beat
    const into   = musicThemesState.band.chords[(second + 1) % BARS][0];
    const bassAt = (count: number, distance: number) => tone({ ...partial, t: at, f: hz(36 + ((count % 12) + 12) % 12), type: 'triangle', lp: 700, a: 0.01, d: distance, v: 0.24 });

    applyValue2();

    function applyValue2()
    {
        if (parts >= 2 && scale % 2 === 0)
        {
            bassAt([chord[0], chord[0] + rotation[chord[1]][1], chord[0] + 7, into + (into > chord[0] ? -1 : 1)][scale / 2] + musicThemesState.band.key, 0.3);
        }
        else if (parts < 2 && scale % 4 === 0)
        {
            bassAt(root + (scale ? 7 : 0), 0.6);
        }

        // the piano: the chord on the one, then the Charleston as the restaurant grows
        const value2 = voicing(musicThemesState.band.key, chord);

        if (scale === 0)
        {
            value2.forEach(model => ep({ model, time: at, value2: 0.04, distance: parts >= PLAY_CAFE_PARTS_LIMIT ? 0.7 : 1.6 }));
        }

        if (parts >= PLAY_CAFE_PARTS_LIMIT && scale === PLAY_CAFE_SCALE_VALUE)
        {
            value2.forEach(model => ep({ model, time: at, value2: 0.035, distance: 0.4 }));
        }

        // the tune: phrases in the first four bars to start, answered in the last four as the stage grows
        if (!musicThemesState.resting && (second < PLAY_CAFE_SECOND_LIMIT || parts >= PLAY_CAFE_PARTS_LIMIT))
        {
            for (const note of musicThemesState.tune[second])
            {
                if (note.s === scale)
                {
                    musicThemesState.band.lead(note.m, at, 0.07);
                }
            }
        }
    }

    // a second voice in the answer, a third below the tune (major or minor, whichever is in the key)
    if (!musicThemesState.resting && parts >= PLAY_CAFE_PARTS_LIMIT_2 && second >= PLAY_CAFE_SECOND_LIMIT)
    {
        for (const note2 of musicThemesState.tune[second])
        {
            if (note2.s === scale && scale % 2 === 0)
            {
                musicThemesState.band.lead(note2.m - (MAJOR.includes((note2.m - 4 - musicThemesState.band.key + 120) % 12) ? 4 : 3), at, 0.035);
            }
        }
    }

    if (parts >= 2)
    {
        musicThemesState.band.drums(scale, at);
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
    const dz     = Math.max(0, Math.abs(point.z - SHIP.z) - SHIP.beam);
    const factor = Math.max(0, 1 - Math.hypot(dx, dz) / HARBOR_FADE);

    return factor * factor * (3 - 2 * factor);
}
