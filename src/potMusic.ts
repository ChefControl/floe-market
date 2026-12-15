import { audioContext, buses, dimWorld, hz, noise, type NoiseVoice, onAudio, onTick, prefs, tone, type ToneVoice } from './audio';

const PLAY_SCALE_VALUE   = 4;
const PLAY_SCALE_VALUE_2 = 6;
const PLAY_SCALE_VALUE_3 = 8;
const PLAY_SCALE_VALUE_4 = 11;
const PLAY_SCALE_VALUE_5 = 12;
const PLAY_SCALE_VALUE_6 = 14;
const PLAY_SECOND_VALUE  = 3;
const PLAY_SCALE_VALUE_7 = 10;
const PLAY_BAR_LIMIT     = 8;
const PLAY_THRESHOLD     = 0.12;
const PLAY_ROOT_LIMIT    = 8;

// ---------- where it plays ----------
type Part = Partial<ToneVoice & NoiseVoice>;

const outs: { dry: Part; wet: Part } = { dry: { bus: 'music' }, wet: { bus: 'music' } };

export function playInto(dry: AudioNode, wet: AudioNode)
{
    outs.dry = { bus: 'music', out: dry };
    outs.wet = { bus: 'music', out: wet };
}

const compute  = () => outs.dry;
const compute2 = () => outs.wet;

const waves = new WeakMap<BaseAudioContext, Map<number, PeriodicWave>>();

function saw(count: number)
{
    const audio = audioContext()!;
    let entries = waves.get(audio);

    if (!entries)
    {
        waves.set(audio, entries = new Map<number, PeriodicWave>());
    }

    let periodicWave = entries.get(count);

    if (!periodicWave)
    {
        const re = new Float32Array(count + 1);
        const im = new Float32Array(count + 1);

        for (let index = 1; index <= count; index++)
        {
            im[index] = 1 / index;
        }

        entries.set(count, periodicWave = audio.createPeriodicWave(re, im));
    }

    return periodicWave;
}

const hash = (i: number) =>
{
    let x = Math.imul(i ^ 0x5BD1E995, 0x2C1B3C6D);
    x ^= x >>> 15;
    x = Math.imul(x, 0x297A2D39);

    return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
};

const taiko = (time: number, value2 = 0.2) =>
{
    tone({ ...compute2(), f: 66, f2: 50, t: time, a: 0.015, d: 0.45, v: value2 });
    noise({ ...compute2(), t: time, f: 320, kind: 'lowpass', a: 0.012, d: 0.08, v: value2 * 0.3 });
};

const shami = ({ model, time, value2 = 0.05, distance = 0.3 }: { model: number; time: number; value2?: number; distance?: number }) => tone({ ...compute2(), f: hz(model), t: time, wave: saw(6), a: 0.01, d: distance, v: value2, lp: hz(model) * 4, lp2: hz(model) * 1.2, q: 3 });

function gloop({ model, time, distance, value2 = 0.16, slide = -0.7 }: { model: number; time: number; distance: number; value2?: number; slide?: number })
{
    const item = hz(model);
    const f2   = item * 2 ** (slide / 12);
    tone({ ...compute(), f: item, f2, t: time, wave: saw(24), a: 0.012, d: distance, v: value2 * 0.45, lp: 1100, lp2: 170, q: 6 });
    tone({ ...compute(), f: item, f2, t: time, a: 0.012, d: distance, v: value2 });
}

const clapper = (time: number, value2 = 0.03) =>
{
    tone({ ...compute2(), f: 784, t: time, a: 0.008, d: 0.07, v: value2 });
    tone({ ...compute2(), f: 784 * 2.6, t: time, a: 0.008, d: 0.035, v: value2 * 0.15 });
};

const splat = (time: number, value2 = 0.05) =>
{
    noise({ ...compute2(), t: time, f: 1500, f2: 450, q: 1.4, a: 0.016, d: 0.13, v: value2 });
    tone({ ...compute(), f: 170, f2: 130, t: time, a: 0.012, d: 0.09, v: value2 * 0.8 });
};

const grit = (time: number, value2 = 0.014) => noise({ ...compute(), t: time, f: 2600, q: 1.2, a: 0.01, d: 0.04, v: value2 });

const blub = (model: number, time: number, value2 = 0.025) => tone({ ...compute2(), f: hz(model), f2: hz(model) * 1.7, t: time, a: 0.01, d: 0.09, v: value2 });

type Note = [scale: number, melody: number, len: number];

export interface PotStyle {
    name: string;
    bpm:  number;

    spb:   number;
    steps: number;
    swing: number;

    play: (i: number, time: number) => void;
}

const on = (bar: Note[], scale: number) => bar.filter(note => note[0] === scale);

const GLOOP_ROOTS = [0, 0, 8, 10];

const RUSH: Note[][] = [
    [[0, 67, 2], [3, 72, 1], [6, 72, 2], [10, 67, 2], [12, 70, 2]], [[0, 72, 2], [6, 67, 2], [10, 72, 2], [14, 75, 2]],
    [[0, 72, 3], [6, 75, 2], [10, 72, 2], [12, 68, 2]], [[0, 70, 2], [4, 74, 2], [8, 77, 2], [10, 74, 2], [12, 70, 2]],
    [[0, 79, 2], [3, 75, 1], [6, 72, 2], [10, 75, 2], [12, 79, 2]], [[0, 77, 2], [4, 75, 2], [7, 72, 1], [10, 70, 2], [12, 67, 2]],
    [[0, 72, 2], [3, 75, 1], [6, 72, 2], [8, 68, 2], [12, 63, 2]], [[0, 65, 2], [4, 70, 2], [8, 74, 2], [12, 72, 4]],
];
const rush: PotStyle = {
    name: 'Gloop rush', bpm: 132, spb: 4, steps: 16, swing: 0.54,
    play(i, time)
    {
        const bar    = Math.floor(i / 16) % 16;
        const second = bar % 4;
        const scale  = i % 16;
        const root   = GLOOP_ROOTS[second];
        const low    = 36 + ((root + 4) % 12) - 4;

        // the bass, bouncing: C2, A♭1, B♭1, with the cellar's slides into the next chord
        const chooseSlide = (): number | undefined =>
        {
            if (second === 1)
            {
                return -5;
            }

            if (second === PLAY_SECOND_VALUE)
            {
                return 2;
            }

            return -0.7;
        };

        applyGloop();

        function applyGloop()
        {
            if (scale === 0)
            {
                gloop({ model: low, time, distance: 0.3 });
            }
            else if (scale === PLAY_SCALE_VALUE)
            {
                gloop({ model: low + 12, time, distance: 0.12, value2: 0.1 });
            }
            else if (scale === PLAY_SCALE_VALUE_2)
            {
                gloop({ model: low, time, distance: 0.15, value2: 0.13 });
            }
            else if (scale === PLAY_SCALE_VALUE_3)
            {
                gloop({ model: low, time, distance: 0.25, value2: 0.15 });
            }
            else if (scale === PLAY_SCALE_VALUE_4)
            {
                gloop({ model: low + 12, time, distance: 0.1, value2: 0.09 });
            }
            else if (scale === PLAY_SCALE_VALUE_5)
            {
                gloop({ model: low + 7, time, distance: 0.12, value2: 0.11 });
            }
            else if (scale === PLAY_SCALE_VALUE_6)
            {
                gloop({ model: low, time, distance: 0.2, value2: 0.13, slide: chooseSlide() });
            }

            // the taiko on the one and the three, the wet slap on every backbeat, grit between
            if (scale === 0)
            {
                taiko(time, 0.2);
            }
            else if (scale === PLAY_SCALE_VALUE_3)
            {
                taiko(time, 0.15);
            }
            else if (scale === PLAY_SCALE_VALUE_7 && bar % 2)
            {
                taiko(time, 0.1);
            }
        }

        applyGrit();

        function applyGrit()
        {
            if (scale === PLAY_SCALE_VALUE || scale === PLAY_SCALE_VALUE_5)
            {
                splat(time);
            }

            if (scale % 2 === 1)
            {
                grit(time, 0.009);
            }
            else if (scale % 4 === 2)
            {
                grit(time, 0.015);
            }

            if (second === PLAY_SECOND_VALUE && (scale === PLAY_SCALE_VALUE_5 || scale === PLAY_SCALE_VALUE_6))
            {
                clapper(time);
            }

            for (const [, model] of on(RUSH[bar % 8], scale))
            {
                shami({ model, time, value2: 0.055, distance: 0.3 });

                // the second half: a bubble shadowing it an octave up
                if (bar >= PLAY_BAR_LIMIT)
                {
                    blub(model + 12, time + 60 / 132 / 4, 0.022);
                }
            }
        }

        // bubbles here and there, on the chord's notes
        if (scale % 2 === 0 && hash(i) < PLAY_THRESHOLD)
        {
            blub(72 + root % 12 + [0, root ? 4 : 3, 7][Math.floor(hash(i + 999) * 3)] - (root >= PLAY_ROOT_LIMIT ? 12 : 0), time, 0.022);
        }
    },
};

export const POT_STYLES = { rush };

export function playPot(style: PotStyle, i: number, time: number)
{
    const st = 60 / style.bpm / style.spb;
    style.play(i, i % 2 ? time + (style.swing - 0.5) * 2 * st : time);
}

export const potStep  = (style: PotStyle) => 60 / style.bpm / style.spb;
export const potSteps = (style: PotStyle) => style.steps * 16;

const style: PotStyle = rush;

const FULL = 0.9;

const WORLD = 0.35;

let level: GainNode | null = null;

function mix()
{
    const audio  = audioContext()!;
    const dry    = audio.createGain();
    const room   = audio.createGain();
    const send   = audio.createGain();
    const verb   = audio.createConvolver();
    const output = level = audio.createGain();
    level.gain.value = 0;
    level.connect(buses.music);
    const count = Math.floor(audio.sampleRate * 1.6);
    const ir    = audio.createBuffer(2, count, audio.sampleRate);
    let seed    = 7;

    applyConnect();

    function applyConnect()
    {
        for (let ch = 0; ch < 2; ch++)
        {
            const values = ir.getChannelData(ch);

            for (let i = 0; i < count; i++)
            {
                seed = (seed * 16807) % 2147483647;
                values[i] = (seed / 2147483647 * 2 - 1) * (1 - i / count) ** 2.6;
            }
        }

        verb.buffer = ir;
        send.gain.value = 0.2;
        dry.connect(output);
        room.connect(dry);
        room.connect(send);
        send.connect(verb);
        verb.connect(output);
        playInto(dry, room);
    }
}

// Where the cue is: playing (or fading out, till `until`), the step it's on and when the next is due.
const cue = { on: false, step: 0, next: 0, until: Infinity };

export function potMusic({ play }: { play: boolean })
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

    const gain2 = level!.gain;
    const now   = context.currentTime;

    if (play)
    {
        Object.assign(cue, { on: true, step: 0, next: now + 0.05, until: Infinity });
        gain2.setTargetAtTime(FULL, now, 0.12);
        dimWorld(WORLD, 0.6);
    }
    else if (cue.on)
    {
        cue.until = now + 1.6;
        gain2.setTargetAtTime(0, now, 0.25);
        dimWorld(1, 1.2);
    }

    schedule();
}

export const potPlaying = () => cue.on && cue.until === Infinity;
export const potFading  = () => cue.on && cue.until < Infinity;

// Queues the cue's next steps on the audio clock (on the timer: the game holds still while the show's on).
function schedule()
{
    const context = audioContext();

    if (!context || !cue.on)
    {
        return;
    }

    const now = context.currentTime;

    if (now > cue.until || prefs.mute.music || context.state !== 'running')
    {
        if (now > cue.until)
        {
            cue.on = false;
        }

        return;
    }

    // (a step whose time has gone by, the page held up, is let go: the cue carries on on its beat)
    while (cue.next < now + 0.2)
    {
        if (cue.next >= now)
        {
            playPot(style, cue.step, cue.next - now);
        }

        cue.next += potStep(style);
        cue.step = (cue.step + 1) % potSteps(style);
    }
}

onAudio(() => onTick(schedule));

export const potState = () => ({ on: cue.on, playing: potPlaying(), level: (level?.gain.value ?? 0) / FULL, style: style.name });
