import { audioGraphState, buses, rnd, type Bus, type Voice } from './audioGraph';
export { type Bus, type Out, prefs, gainOf, setLevel, setMute, rnd, between, audioContext, buses, onAudio, onTick, hushWorld, dimWorld, GUARD, onBroken, broken, duck, hushFor, ear, audioTime, updAudio, panOf, type Voice } from './audioGraph';
import { CLIPS, clips, envelope, release, tone, type Clip } from './voices';
export { type ToneVoice, type NoiseVoice, forEar, tone, VOWELS, type Vowel, type VocalVoice, vocal, noise, type Bed, bed, CLIPS, type Clip } from './voices';

let fetched                                     = false;
export function loadClips()
{
    if (fetched || !audioGraphState.ac || typeof audioGraphState.ac.decodeAudioData !== 'function' || typeof fetch !== 'function')
    {
        return;
    }

    fetched = true;

    for (const [factor, url] of Object.entries(CLIPS) as [Clip, string][])
    {
        fetch(url).then(response => (response.ok ? response.arrayBuffer() : Promise.reject())).then(arrayBuffer2 => audioGraphState.ac!.decodeAudioData(arrayBuffer2))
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

    const src = audioGraphState.ac!.createBufferSource();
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

    if (!buf || !audioGraphState.ac)
    {
        return null;
    }

    const src    = audioGraphState.ac.createBufferSource();
    const gain2 = audioGraphState.ac.createGain();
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
    audioParam.setTargetAtTime(value3, audioGraphState.ac!.currentTime, factor);
}
// ---------- pacing ----------
const lastAt: Record<string, number> = {};
// True at most once every `gap` seconds of play for `key`, so a quick run (coins by the dozen) plays as a patter.
export function every(key: string, gap: number)
{
    if (audioGraphState.clock - (lastAt[key] ?? -1e9) < gap)
    {
        return false;
    }

    lastAt[key] = audioGraphState.clock;

    return true;
}
const runs: Record<string, { n: number; t: number }> = {};
export function streak(key: string, gap = 0.45)
{
    const radius = runs[key] ??= { n: -1, t: -1e9 };
    radius.n = audioGraphState.clock - radius.t < gap ? radius.n + 1 : 0;
    radius.t = audioGraphState.clock;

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
