import { testSilent } from './flags';
import { CELLAR_Y } from './layout';
import { CAM_YAW } from './render';
import type { XZ } from './util';

export const audioGraphState = {
    get hushed()
    {
        return hushed;
    },
    get ac()
    {
        return ac;
    },
    get noiseBuf()
    {
        return noiseBuf;
    },
    get softBuf()
    {
        return softBuf;
    },
    get clock()
    {
        return clock;
    },
};
const AUDIO_LEFT_LIMIT = 10;
export type Bus = 'sfx' | 'amb' | 'music';
export type Out = Bus | 'cue' | 'scene';
export const SETTING: Record<Out, Bus> = { sfx: 'sfx', amb: 'amb', music: 'music', cue: 'sfx', scene: 'music' };
// ---------- settings ----------
const PREFS        = 'floe-market-sound';
const BUSES: Bus[] = ['sfx', 'amb', 'music'];

export const prefs = {
    level: { sfx: 7, amb: 7, music: 7 } as Record<Bus, number>,
    mute:  { sfx: false, amb: false, music: false } as Record<Bus, boolean>,
};
export const gainOf = (step: number) => 2 ** ((step - 7) / 3);
const step          = (count: number) => Math.max(1, Math.min(10, Math.round(count)));

try
{
    const record = JSON.parse(localStorage.getItem(PREFS) ?? '{}') as Record<string, unknown>;
    const level  = (record.level ?? {}) as Record<string, unknown>;
    const mute   = (record.mute ?? {}) as Record<string, unknown>;
    const vol    = (record.vol ?? {}) as Record<string, unknown>;

    for (const second of BUSES)
    {
    // older settings: volumes as a share of the mix, and sound or music switched off
        const value2 = vol[second];

        if (typeof value2 === 'number' && value2 > 0 && value2 <= 2)
        {
            prefs.level[second] = step(7 + 3 * Math.log2(value2));
        }

        if (record.sound === false || (second === 'music' && record.music === false))
        {
            prefs.mute[second] = true;
        }

        const left  = level[second];
        const model = mute[second];

        if (typeof left === 'number' && left >= 1 && left <= AUDIO_LEFT_LIMIT)
        {
            prefs.level[second] = step(left);
        }

        if (typeof model === 'boolean')
        {
            prefs.mute[second] = model;
        }
    }
}
catch
{
// storage unavailable or unreadable: the defaults
}

function keep()
{
    try
    {
        localStorage.setItem(PREFS, JSON.stringify(prefs));
    }
    catch
    {
        // storage unavailable
    }

    level();
}

export function setLevel(bus2: Bus, count: number)
{
    prefs.level[bus2] = step(count);
    keep();
}

export function setMute({ bus2, on }: { bus2: Bus; on: boolean })
{
    prefs.mute[bus2] = on;
    keep();
}

const busLevel   = (bus2: Bus) => (prefs.mute[bus2] ? 0 : LEVEL[bus2] * gainOf(prefs.level[bus2]));
let hushed       = false;
let dimmed       = 1;
const worldLevel = (bus2: Bus) => (hushed ? 0 : busLevel(bus2) * dimmed);
// ---------- randomness ----------
let seed = 0x2F6B4A1D;

export function rnd()
{
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;

    return (seed >>> 0) / 4294967296;
}

export const between = (first: number, second2: number) => first + (second2 - first) * rnd();
// ---------- the context ----------
let ac: AudioContext | null = null;

export function audioContext()
{
    return ac;
}

export const buses = {} as Record<Out, GainNode>;
let master: GainNode;
let musicVol: GainNode;
let noiseBuf: AudioBuffer;
let softBuf: AudioBuffer;
export const NOISE_SECS          = 3;
const LEVEL: Record<Bus, number> = { sfx: 0.24, amb: 0.063, music: 0.17 };
const ready: (() => void)[]      = [];

export function onAudio(callback: () => void)
{
    if (ac)
    {
        callback();
    }
    else
    {
        ready.push(callback);
    }
}

function wake()
{
    if (ac)
    {
        if (ac.state !== 'running' && !document.hidden)
        {
            void ac.resume();
        }

        return;
    }

    if (typeof AudioContext === 'undefined')
    {
        return;
    }

    ac = new AudioContext();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 10;
    const context = ac;
    applyCreateGain();

    applyValues2();

    musicVol.gain.value = busLevel('music');
    void ac.resume();
    ticker();
    ready.splice(0).forEach(callback => callback());

    function applyCreateGain()
    {
        comp.ratio.value = 4;
        comp.connect(context.destination);
        master = context.createGain();

        if (testSilent())
        {
            master.gain.value = 0;
            performance.mark?.('Sound is off for testing: add ?sound=on to the address to hear it.');
        }

        master.connect(comp);
        musicVol = context.createGain();
        musicVol.connect(master);

        for (const bus2 of BUSES)
        {
            const gain2 = buses[bus2] = context.createGain();
            gain2.gain.value = bus2 === 'music' ? 1 : worldLevel(bus2);
        }

        buses.cue = context.createGain();
        buses.cue.gain.value = busLevel('sfx');
        // like the music's own bus, at full: the music's volume (musicVol) sets its level
        buses.scene = context.createGain();
        guard(context);
        noiseBuf = context.createBuffer(1, context.sampleRate * NOISE_SECS, context.sampleRate);
        const values = noiseBuf.getChannelData(0);

        for (let i = 0; i < values.length; i++)
        {
            values[i] = rnd() * 2 - 1;
        }
    }

    function applyValues2()
    {
        softBuf = context.createBuffer(1, context.sampleRate * NOISE_SECS, context.sampleRate);
        const values2 = softBuf.getChannelData(0);
        const count   = values2.length;
        let last      = 0;

        for (let i = 0; i < count; i++)
        {
            last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02;
            values2[i] = last * 3.5;
        }

        // it loops: lean it so its end meets its start, or the seam would click every few seconds
        const lean = values2[count - 1] - values2[0];

        for (let i = 0; i < count; i++)
        {
            values2[i] -= lean * i / (count - 1);
        }
    }
}

for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const)
{
    window.addEventListener(ev, wake, true);
}

const ticks: (() => void)[] = [];

export function onTick(callback: () => void)
{
    ticks.push(callback);
}

function ticker()
{
    if (typeof Worker === 'undefined')
    {
        return;
    }

    const worker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 40)'], { type: 'text/javascript' })));

    worker.onmessage = () =>
    {
        if (ac?.state === 'running')
        {
            ticks.forEach(callback => callback());
        }
    };
}

// Asleep while the page is hidden.
document.addEventListener('visibilitychange', () =>
{
    if (!ac)
    {
        return;
    }

    if (document.hidden)
    {
        void ac.suspend();
    }
    else
    {
        void ac.resume();
    }
});

// Follows the settings: each kind of sound at its volume, or silent while it's muted.
function level()
{
    if (!ac)
    {
        return;
    }

    musicVol.gain.setTargetAtTime(busLevel('music'), ac.currentTime, 0.1);

    for (const bus2 of ['sfx', 'amb'] as Bus[])
    {
        buses[bus2].gain.setTargetAtTime(worldLevel(bus2), ac.currentTime, 0.05);
    }

    buses.cue.gain.setTargetAtTime(busLevel('sfx'), ac.currentTime, 0.05);
}

export function hushWorld(on: boolean)
{
    if (hushed === on)
    {
        return;
    }

    hushed = on;

    if (!ac)
    {
        return;
    }

    for (const bus2 of ['sfx', 'amb'] as Bus[])
    {
        buses[bus2].gain.setTargetAtTime(worldLevel(bus2), ac.currentTime, on ? 0.1 : 0.4);
    }
}

export function dimWorld(factor: number, secs: number)
{
    dimmed = factor;

    if (!ac)
    {
        return;
    }

    for (const bus2 of ['sfx', 'amb'] as Bus[])
    {
        buses[bus2].gain.setTargetAtTime(worldLevel(bus2), ac.currentTime, secs / 3);
    }
}

export const GUARD = `registerProcessor('guard', class extends AudioWorkletProcessor {
  constructor() { super(); this.told = -1e9; }
  process([input], [output]) {
    let bad = false;
    output.forEach((o, c) => {
      const i = input[c] ?? input[0];
      if (!i) { o.fill(0); return; }
      for (let k = 0; k < o.length; k++) {
        const x = i[k];
        if (x > -4 && x < 4) o[k] = x; else { o[k] = 0; bad = true; }
      }
    });
    if (bad && currentTime - this.told > 1) { this.told = currentTime; this.port.postMessage('bad'); }
    return true;
  }
});`;
const OUTS: Out[] = [...BUSES, 'cue', 'scene'];

function guard(audio: AudioContext)
{
    // (the music and a scene's music through the music's volume, the rest straight into the mix)
    const to       = (out2: Out) => out2 === 'music' || out2 === 'scene' ? musicVol : master;
    const straight = () => OUTS.forEach(out2 => buses[out2].connect(to(out2)));

    if (!audio.audioWorklet)
    {
        straight();

        return;
    }

    audio.audioWorklet.addModule(URL.createObjectURL(new Blob([GUARD], { type: 'text/javascript' }))).then(() =>
    {
        for (const out2 of OUTS)
        {
            const audioWorkletNode = new AudioWorkletNode(audio, 'guard', { outputChannelCount: [2] });
            audioWorkletNode.port.onmessage = () => broken(out2);
            buses[out2].connect(audioWorkletNode);
            audioWorkletNode.connect(to(out2));
        }
    }, straight);
}

const fixes: ((bus: Out) => void)[] = [];

export function onBroken(callback: (bus: Out) => void)
{
    fixes.push(callback);
}

export function broken(bus: Out)
{
    fixes.forEach(callback => callback(bus));
}

// Where the music's been faded to (duck), for a hush to bring it back to; and till when a hush holds it down.
let ducked   = 1;
let hushTill = 0;

export function duck(factor: number, secs: number)
{
    ducked = factor;

    if (ac && ac.currentTime >= hushTill)
    {
        buses.music.gain.setTargetAtTime(factor, ac.currentTime, secs / 3);
    }
}

export function hushFor(secs: number)
{
    if (!ac)
    {
        return;
    }

    const currentTime2 = ac.currentTime;
    const back         = currentTime2 + secs;
    // (the music's ducking keeps off till it's swelled most of the way back)
    hushTill = back + 1.2;

    const dip = (gain2: GainNode, to: number) =>
    {
    // (held where it is, mid-fade or not: Firefox has no cancelAndHoldAtTime, and takes its last value instead)
        if (gain2.gain.cancelAndHoldAtTime)
        {
            gain2.gain.cancelAndHoldAtTime(currentTime2);
        }
        else
        {
            gain2.gain.cancelScheduledValues(currentTime2);
            gain2.gain.setValueAtTime(gain2.gain.value, currentTime2);
        }

        gain2.gain.setTargetAtTime(to * 0.03, currentTime2, 0.04);
        gain2.gain.setTargetAtTime(to, back, 0.35);
    };

    dip(buses.music, ducked);

    for (const bus2 of ['sfx', 'amb'] as Bus[])
    {
        dip(buses[bus2], worldLevel(bus2));
    }
}

export const ear = { x: 0, z: 0, down: false };
let clock        = 0;

export function audioTime()
{
    return clock;
}

// Whether a place is down in the cellar (stage 3), under the dock: anywhere without a height is up in the world.
const below = (point: XZ & { y?: number }) => (point.y ?? 0) < CELLAR_Y / 2;

export function updAudio(dt: number, at: XZ & { y?: number })
{
    clock += dt;
    ear.x = at.x;
    ear.z = at.z;
    ear.down = below(at);
}

const RIGHT        = { x: Math.cos(CAM_YAW), z: -Math.sin(CAM_YAW) };
const NEAR         = 7;
const FAR          = 26;
export const panOf = (at: XZ) => Math.max(-0.8, Math.min(0.8, ((at.x - ear.x) * RIGHT.x + (at.z - ear.z) * RIGHT.z) / 10));

export function place({ at, through = false, flat = false }: { at?: XZ; through?: boolean; flat?: boolean } = {})
{
    if (!at)
    {
        return { v: 1, pan: 0 };
    }

    // the world above and the cellar don't hear each other
    if (!through && below(at) !== ear.down)
    {
        return null;
    }

    const distance = Math.hypot(at.x - ear.x, at.z - ear.z);

    if (distance > FAR)
    {
        return null;
    }

    return { v: flat ? 1 : 1 / (1 + (distance / NEAR) ** 2), pan: panOf(at) };
}

// ---------- voices ----------
export interface Voice {

    t?: number;

    at?: XZ & { y?: number };

    through?: boolean;

    flat?: boolean;

    v?: number;

    a?:    number;
    hold?: number;
    d:     number;
    bus?:  Out;
    // A node of the bus's own to go through instead of straight into it (the lounge band's mix, music.ts).
    out?:  AudioNode;

    pan?: number;

    sends?: [AudioNode, number][];
}
