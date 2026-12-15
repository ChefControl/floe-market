import { NOISE_SECS, SETTING, audioGraphState, buses, onAudio, place, prefs, rnd, type Voice } from './audioGraph';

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
let voices       = 0;
const MAX_VOICES = 64;

export function envelope(voice: Voice, item: number)
{
    const bus = voice.bus ?? 'sfx';

    if (!audioGraphState.ac || audioGraphState.ac.state !== 'running' || voices >= MAX_VOICES || prefs.mute[SETTING[bus]])
    {
        return null;
    }

    // nobody hears the world while a scene is on: no need to play it, or to spend voices the scene needs
    if (audioGraphState.hushed && (bus === 'sfx' || bus === 'amb'))
    {
        return null;
    }

    const point = place({ at: voice.at, through: voice.through, flat: voice.flat });

    const context = audioGraphState.ac;

    return finishGain2();

    function finishGain2()
    {
        if (!point)
        {
            return null;
        }

        const t0     = context.currentTime + 0.01 + (voice.t ?? 0);
        const first  = voice.a ?? 0.004;
        const top    = t0 + first + (voice.hold ?? 0);
        const t1     = top + voice.d;
        const gain2  = context.createGain();
        const value3 = (voice.v ?? 0.3) * point.v * forEar(item);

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
            const pan                = voice.pan ?? activePoint.pan;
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

export function release(src: AudioScheduledSourceNode, nodes: AudioNode[])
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

    const audio       = audioGraphState.ac!;
    const osc         = audio.createOscillator();
    const activeVoice = entry;
    applyToneVoice();

    function applyToneVoice()
    {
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

        osc.frequency.setValueAtTime(toneVoice.f * (toneVoice.scoop ?? 1), activeVoice.t0);

        if (toneVoice.scoop)
        {
            osc.frequency.linearRampToValueAtTime(toneVoice.f, activeVoice.t0 + 0.07);
        }

        if (toneVoice.f2)
        {
            osc.frequency.exponentialRampToValueAtTime(toneVoice.f2, activeVoice.t1);
        }
    }

    let out: AudioNode = osc;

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
            const lfo   = audio.createOscillator();
            const depth = audio.createGain();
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
            const lfo     = audio.createOscillator();
            const depth   = audio.createGain();
            const shimmer = audio.createGain();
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
    const re    = new Float32Array(count + 1);
    const im    = new Float32Array(count + 1);

    for (let index = 1; index <= count; index++)
    {
        im[index] = 1 / index ** 1.1;
    }

    folds = audioGraphState.ac!.createPeriodicWave(re, im);
});

export function vocal(vocalVoice: VocalVoice)
{
    const entry = envelope(vocalVoice, 700);

    if (!entry)
    {
        return;
    }

    const audio  = audioGraphState.ac!;
    const osc    = audio.createOscillator();
    const factor = vocalVoice.throat ?? 1;

    const activeVoice = entry;
    const sum         = makeSum();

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
            const bp    = audio.createBiquadFilter();
            const gain2 = audio.createGain();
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
            const lfo   = audio.createOscillator();
            const depth = audio.createGain();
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

    const audio            = audioGraphState.ac!;
    const src              = audio.createBufferSource();
    const biquadFilterNode = audio.createBiquadFilter();
    src.buffer = audioGraphState.noiseBuf;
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
    const audio = audioGraphState.ac!;
    const src   = audio.createBufferSource();
    const fl    = audio.createBiquadFilter();
    const gain2 = audio.createGain();
    src.buffer = bed2.soft ? audioGraphState.softBuf : audioGraphState.noiseBuf;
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
            const throb = audio.createGain();
            const depth = audio.createGain();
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
export const clips: Partial<Record<Clip, AudioBuffer>> = {};
