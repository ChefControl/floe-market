import { testSilent } from './flags';
import { CELLAR_Y } from './layout';
import { CAM_YAW } from './render';
import type { XZ } from './util';

const AUDIO_LEFT_LIMIT = 10;

export type Bus = 'sfx' | 'amb' | 'music';

export type Out = Bus | 'cue' | 'scene';

const SETTING: Record<Out, Bus> = { sfx: 'sfx', amb: 'amb', music: 'music', cue: 'sfx', scene: 'music' };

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
    const  mute  = (record.mute ?? {}) as Record<string, unknown>;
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

        const left   = level[second];
        const  model = mute[second];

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

const busLevel = (bus2: Bus) => (prefs.mute[bus2] ? 0 : LEVEL[bus2] * gainOf(prefs.level[bus2]));

let hushed = false;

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
let  musicVol: GainNode;

let noiseBuf: AudioBuffer;

let softBuf: AudioBuffer;
const NOISE_SECS = 3;

const LEVEL: Record<Bus, number> = { sfx: 0.24, amb: 0.063, music: 0.17 };

const ready: (() => void)[] = [];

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

applyValues2();

function applyValues2()
{
softBuf = context.createBuffer(1, context.sampleRate * NOISE_SECS, context.sampleRate);
    const values2 = softBuf.getChannelData(0);
    const  count  = values2.length;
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

    musicVol.gain.value = busLevel('music');
    void ac.resume();
    ticker();
    ready.splice(0).forEach(callback => callback());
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
let ducked    = 1;
let  hushTill = 0;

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
    const  back        = currentTime2 + secs;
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

const RIGHT = { x: Math.cos(CAM_YAW), z: -Math.sin(CAM_YAW) };

const NEAR = 7;
const  FAR = 26;

export const panOf = (at: XZ) => Math.max(-0.8, Math.min(0.8, ((at.x - ear.x) * RIGHT.x + (at.z - ear.z) * RIGHT.z) / 10));

function place({ at, through = false, flat = false }: { at?: XZ; through?: boolean; flat?: boolean } = {})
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

export interface ToneVoice extends Voice {
    f: number;

    f2?:   number;
    type?: OscillatorType;

    wave?: PeriodicWave;

    scoop?: number;

    lp?:  number;
    lp2?: number;
    q?:   number;

    vib?: [number, number];

    trem?: [number, number];

    detune?: number;
}

export interface NoiseVoice extends Voice {
    // The filter (band-pass unless `kind` says otherwise): its frequency, gliding to `f2`, and its Q.
    f:     number;
    f2?:   number;
    q?:    number;
    kind?: BiquadFilterType;
}

export const forEar = (item: number) => 1 / (1 + Math.exp(-(Math.log2(item / 3200) ** 2) / 1.6));

// Voices sounding now, capped so a busy moment on a phone can't pile up hundreds.
let voices = 0;

const MAX_VOICES = 64;

function envelope(voice: Voice, item: number)
{
    const bus = voice.bus ?? 'sfx';

    if (!ac || ac.state !== 'running' || voices >= MAX_VOICES || prefs.mute[SETTING[bus]])
    {
        return null;
    }

    // nobody hears the world while a scene is on: no need to play it, or to spend voices the scene needs
    if (hushed && (bus === 'sfx' || bus === 'amb'))
    {
        return null;
    }

    const point = place({ at: voice.at, through: voice.through, flat: voice.flat });

    const context = ac;
return finishGain2();

function finishGain2()
{
if (!point)
    {
        return null;
    }

    const t0      = context.currentTime + 0.01 + (voice.t ?? 0);
    const  first  = voice.a ?? 0.004;
    const  top    = t0 + first + (voice.hold ?? 0);
    const  t1     = top + voice.d;
    const gain2   = context.createGain();
    const  value3 = (voice.v ?? 0.3) * point.v * forEar(item);

    gain2.gain.value = 0;
    gain2.gain.setValueAtTime(0.0001, t0);
    gain2.gain.linearRampToValueAtTime(value3, t0 + first);
    gain2.gain.setValueAtTime(value3, top);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t1);
const activePoint = point;
return finishPan();

function finishPan()
{
const nodes: AudioNode[] = [gain2];
    const into               = voice.out ?? buses[bus];
    const  pan               = voice.pan ?? activePoint.pan;
    let last: AudioNode      = gain2;

    if (pan)
    {
        const stereoPannerNode = context.createStereoPanner();
        stereoPannerNode.pan.value = pan;
        stereoPannerNode.connect(into);
        gain2.connect(stereoPannerNode);
        nodes.push(stereoPannerNode);
        last = stereoPannerNode;
    }
    else
    {
        gain2.connect(into);
    }

    for (const [to, factor] of voice.sends ?? [])
    {
        const gain3 = context.createGain();
        gain3.gain.value = factor;
        last.connect(gain3);
        gain3.connect(to);
        nodes.push(gain3);
    }

    voices++;

    return { g: gain2, t0, top, t1, nodes };
}
}
}

function release(src: AudioScheduledSourceNode, nodes: AudioNode[])
{
    src.onended = () =>
    {
        voices--;
        nodes.forEach(audioNode => audioNode.disconnect());
    };
}

export function tone(toneVoice: ToneVoice)
{
    const entry = envelope(toneVoice, toneVoice.f);

    if (!entry)
    {
        return;
    }

    const audio = ac!;
    const  osc  = audio.createOscillator();

    if (toneVoice.wave)
    {
        osc.setPeriodicWave(toneVoice.wave);
    }
    else
    {
        osc.type = toneVoice.type ?? 'sine';
    }

    if (toneVoice.detune)
    {
        osc.detune.value = toneVoice.detune;
    }

    osc.frequency.setValueAtTime(toneVoice.f * (toneVoice.scoop ?? 1), entry.t0);

    if (toneVoice.scoop)
    {
        osc.frequency.linearRampToValueAtTime(toneVoice.f, entry.t0 + 0.07);
    }

    if (toneVoice.f2)
    {
        osc.frequency.exponentialRampToValueAtTime(toneVoice.f2, entry.t1);
    }

    let out: AudioNode = osc;

    const activeVoice = entry;
addToneVoice();

function addToneVoice()
{
if (toneVoice.lp)
    {
        const biquadFilterNode = audio.createBiquadFilter();

        if (toneVoice.q)
        {
            biquadFilterNode.Q.value = toneVoice.q;
        }

        biquadFilterNode.frequency.setValueAtTime(toneVoice.lp, activeVoice.t0);

        if (toneVoice.lp2)
        {
            biquadFilterNode.frequency.exponentialRampToValueAtTime(toneVoice.lp2, activeVoice.top + toneVoice.d * 0.5);
        }

        osc.connect(biquadFilterNode);
        out = biquadFilterNode;
        activeVoice.nodes.push(biquadFilterNode);
    }

    if (toneVoice.vib)
    {
        const lfo    = audio.createOscillator();
        const  depth = audio.createGain();
        lfo.frequency.value = toneVoice.vib[0];
        depth.gain.value = toneVoice.vib[1];
        lfo.connect(depth);
        depth.connect(osc.frequency);
        lfo.start(activeVoice.t0);
        lfo.stop(activeVoice.t1);
        activeVoice.nodes.push(lfo, depth);
    }
}

addToneVoice2();

function addToneVoice2()
{
if (toneVoice.trem)
    {
        const lfo      = audio.createOscillator();
        const  depth   = audio.createGain();
        const  shimmer = audio.createGain();
        lfo.frequency.value = toneVoice.trem[0];
        depth.gain.value = toneVoice.trem[1] / 2;
        shimmer.gain.value = 1 - toneVoice.trem[1] / 2;
        lfo.connect(depth);
        depth.connect(shimmer.gain);
        out.connect(shimmer);
        out = shimmer;
        lfo.start(activeVoice.t0);
        lfo.stop(activeVoice.t1);
        activeVoice.nodes.push(lfo, depth, shimmer);
    }

    out.connect(activeVoice.g);
    osc.start(activeVoice.t0);
    osc.stop(activeVoice.t1 + 0.02);
    activeVoice.nodes.push(osc);
    release(osc, activeVoice.nodes);
}
}

export const VOWELS = {
    a: [[730, 1], [1090, 0.5], [2440, 0.16]],
    o: [[570, 1], [840, 0.55], [2410, 0.1]],
    e: [[530, 1], [1840, 0.4], [2480, 0.18]],
    u: [[440, 1], [1020, 0.32], [2240, 0.08]],
    i: [[300, 1], [2290, 0.3], [3010, 0.12]],
} as const;
export type Vowel = keyof typeof VOWELS;

export interface VocalVoice extends Voice {

    f:     number;
    f2?:   number;
    vowel: Vowel;

    throat?: number;
    // Vibrato: its rate and depth, in Hz (a voice without it sounds like a machine, and a crowd of them, phasey).
    vib?:    [number, number];
}

let folds: PeriodicWave | null = null;
onAudio(() =>
{
    const count = 16;
    const  re   = new Float32Array(count + 1);
    const  im   = new Float32Array(count + 1);

    for (let index = 1; index <= count; index++)
    {
        im[index] = 1 / index ** 1.1;
    }

    folds = ac!.createPeriodicWave(re, im);
});

export function vocal(vocalVoice: VocalVoice)
{
    const entry = envelope(vocalVoice, 700);

    if (!entry)
    {
        return;
    }

    const audio   = ac!;
    const  osc    = audio.createOscillator();
    const  factor = vocalVoice.throat ?? 1;

const activeVoice = entry;
const sum = makeSum();

function makeSum()
{
if (folds)
    {
        osc.setPeriodicWave(folds);
    }
    else
    {
        osc.type = 'sawtooth';
    }

    osc.frequency.setValueAtTime(vocalVoice.f, activeVoice.t0);

    if (vocalVoice.f2)
    {
        osc.frequency.exponentialRampToValueAtTime(vocalVoice.f2, activeVoice.t1);
    }

    const sum = audio.createGain();
    // a narrow formant lets little of the buzz through: made up for, so a voice is about as loud as a tone at its level
    sum.gain.value = 3.2;

    for (const [item, amp] of VOWELS[vocalVoice.vowel])
    {
        const bp     = audio.createBiquadFilter();
        const  gain2 = audio.createGain();
        bp.type = 'bandpass';
        bp.frequency.value = item * factor;
        bp.Q.value = (item * factor) / 90;
        gain2.gain.value = amp;
        osc.connect(bp);
        bp.connect(gain2);
        gain2.connect(sum);
        activeVoice.nodes.push(bp, gain2);
    }
return sum;
}

addLfo();

function addLfo()
{
if (vocalVoice.vib)
    {
        const lfo    = audio.createOscillator();
        const  depth = audio.createGain();
        lfo.frequency.value = vocalVoice.vib[0];
        depth.gain.value = vocalVoice.vib[1];
        lfo.connect(depth);
        depth.connect(osc.frequency);
        lfo.start(activeVoice.t0);
        lfo.stop(activeVoice.t1);
        activeVoice.nodes.push(lfo, depth);
    }
}

    sum.connect(entry.g);
    osc.start(entry.t0);
    osc.stop(entry.t1 + 0.02);
    entry.nodes.push(osc, sum);
    release(osc, entry.nodes);
}

export function noise(noiseVoice: NoiseVoice)
{
    const entry = envelope(noiseVoice, noiseVoice.f);

    if (!entry)
    {
        return;
    }

    const audio             = ac!;
    const  src              = audio.createBufferSource();
    const  biquadFilterNode = audio.createBiquadFilter();
    src.buffer = noiseBuf;
    src.loop = true;
    biquadFilterNode.type = noiseVoice.kind ?? 'bandpass';
    biquadFilterNode.Q.value = noiseVoice.q ?? 1;
    biquadFilterNode.frequency.setValueAtTime(noiseVoice.f, entry.t0);

    if (noiseVoice.f2)
    {
        biquadFilterNode.frequency.exponentialRampToValueAtTime(noiseVoice.f2, entry.t1);
    }

    src.connect(biquadFilterNode);
    biquadFilterNode.connect(entry.g);
    src.start(entry.t0, rnd() * (NOISE_SECS - 1));
    src.stop(entry.t1 + 0.02);
    entry.nodes.push(src, biquadFilterNode);
    release(src, entry.nodes);
}

export interface Bed {
    // The filter (its type, frequency and Q), on brown noise if `soft`, white otherwise.
    kind:  BiquadFilterType;
    f:     number;
    q:     number;
    soft?: boolean;

    smooth?: number;

    am?: [number, number];

    from?: number;
}

export function bed(bed2: Bed)
{
    const audio  = ac!;
    const  src   = audio.createBufferSource();
    const  fl    = audio.createBiquadFilter();
    const  gain2 = audio.createGain();
    src.buffer = bed2.soft ? softBuf : noiseBuf;
    src.loop = true;
    fl.type = bed2.kind;
    fl.frequency.value = bed2.f;
    fl.Q.value = bed2.q;
    gain2.gain.value = 0;
    src.connect(fl);
    let out: AudioNode = fl;

    applyLowpass();

function applyLowpass()
{
if (bed2.smooth)
    {
        const lp = audio.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = bed2.smooth;
        out.connect(lp);
        out = lp;
    }
}

    let lfo: OscillatorNode | undefined;

    return finishStop();

function finishStop()
{
if (bed2.am)
    {
        const throb  = audio.createGain();
        const  depth = audio.createGain();
        lfo = audio.createOscillator();
        throb.gain.value = 1 - bed2.am[1] / 2;
        lfo.frequency.value = bed2.am[0];
        depth.gain.value = bed2.am[1] / 2;
        lfo.connect(depth);
        depth.connect(throb.gain);
        lfo.start();
        out.connect(throb);
        out = throb;
    }

    out.connect(gain2);
    gain2.connect(buses.amb);
    src.start(0, bed2.from ?? rnd() * NOISE_SECS);

    const stop = () =>
    {
        src.stop();
        lfo?.stop();
        gain2.disconnect();
    };

    return { g: gain2, stop };
}
}

export const CLIPS = {
    murmur:   'sounds/crowd-murmur.mp3', chant:    'sounds/crowd-chant-loop.mp3', roar:     'sounds/crowd-roar-loop.mp3',
    applause: 'sounds/crowd-applause.mp3', cheer1:   'sounds/crowd-cheer-1.mp3', cheer2:   'sounds/crowd-cheer-2.mp3',
    swell:    'sounds/crowd-swell.mp3',
} as const;
export type Clip = keyof typeof CLIPS;
const clips: Partial<Record<Clip, AudioBuffer>> = {};
let fetched                                     = false;

export function loadClips()
{
    if (fetched || !ac || typeof ac.decodeAudioData !== 'function' || typeof fetch !== 'function')
    {
        return;
    }

    fetched = true;

    for (const [factor, url] of Object.entries(CLIPS) as [Clip, string][])
    {
        fetch(url).then(response => (response.ok ? response.arrayBuffer() : Promise.reject())).then(arrayBuffer2 => ac!.decodeAudioData(arrayBuffer2))
            .then(buf =>
            {
                clips[factor] = buf;
            }).catch(() =>
            {
                // offline, or no such file: the synthesised crowd plays
            });
    }
}

export const hasClip = (factor: Clip) => !!clips[factor];

export const clipLength = (factor: Clip) => clips[factor]?.duration ?? 0;

export function setClip(factor: Clip, buf: AudioBuffer)
{
    clips[factor] = buf;
}

export interface ClipVoice extends Voice {
    clip: Clip;

    from?: number;
    rate?: number;
}

export function clip(clipVoice: ClipVoice)
{
    const buf = clips[clipVoice.clip];

    if (!buf)
    {
        return false;
    }

    const entry = envelope(clipVoice, 100);

    if (!entry)
    {
        return true;
    }

    const src = ac!.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = clipVoice.rate ?? 1;
    src.connect(entry.g);
    src.start(entry.t0, Math.max(0, Math.min(clipVoice.from ?? 0, buf.duration - 0.2)));
    src.stop(entry.t1 + 0.02);
    entry.nodes.push(src);
    release(src, entry.nodes);

    return true;
}

export function clipBed(factor: Clip, bus: Bus = 'amb')
{
    const buf = clips[factor];

    if (!buf || !ac)
    {
        return null;
    }

    const src    = ac.createBufferSource();
    const  gain2 = ac.createGain();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0.06;
    src.loopEnd = buf.duration - 0.06;
    gain2.gain.value = 0;
    src.connect(gain2);
    gain2.connect(buses[bus]);
    src.start(0, 0.06 + rnd() * (buf.duration - 0.2));

    return { g: gain2 };
}

export function glide(audioParam: AudioParam, value3: number, factor = 0.3)
{
    audioParam.setTargetAtTime(value3, ac!.currentTime, factor);
}

// ---------- pacing ----------
const lastAt: Record<string, number> = {};

// True at most once every `gap` seconds of play for `key`, so a quick run (coins by the dozen) plays as a patter.
export function every(key: string, gap: number)
{
    if (clock - (lastAt[key] ?? -1e9) < gap)
    {
        return false;
    }

    lastAt[key] = clock;

    return true;
}

const runs: Record<string, { n: number; t: number }> = {};

export function streak(key: string, gap = 0.45)
{
    const radius = runs[key] ??= { n: -1, t: -1e9 };
    radius.n = clock - radius.t < gap ? radius.n + 1 : 0;
    radius.t = clock;

    return radius.n;
}

const PENTA = [0, 2, 4, 7, 9];

export const key = { root: 62 };
export const hz  = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function deg(count: number, oct = 0)
{
    const object = Math.floor(count / 5);

    return hz(key.root + 12 * (object + oct) + PENTA[count - object * 5]);
}

// ---------- instruments ----------
type Play = Partial<Voice>;

export function marimba(item: number, partial: Play = {})
{
    tone({ d: 0.45, ...partial, f: item, a: 0.003 });
    tone({ ...partial, f: item * 4, a: 0.002, d: 0.07, v: (partial.v ?? 0.3) * 0.3 });
}

export function pluck(item: number, partial: Play = {})
{
    tone({ d: 0.9, ...partial, f: item, type: 'sawtooth', a: 0.003, lp: item * 7, lp2: item * 1.3 });
}

export function bell(item: number, partial: Play = {})
{
    tone({ d: 1.1, ...partial, f: item, a: 0.002 });
    tone({ ...partial, f: item * 2.76, a: 0.002, d: 0.45, v: (partial.v ?? 0.3) * 0.35 });
    tone({ ...partial, f: item * 5.4, a: 0.002, d: 0.2, v: (partial.v ?? 0.3) * 0.15 });
}
