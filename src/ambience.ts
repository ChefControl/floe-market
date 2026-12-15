import { bed, between, clipBed, audioTime, ear, glide, onAudio, onBroken, prefs, rnd, tone } from './audio';
import { level, stage } from './layout';
import { crowd as ring, ringHears } from './ringSound';
import { rainIntensity } from './rain';
import { sushi } from './restaurant';
import { current, type Season } from './season';
import type { XZ } from './util';

const WAVE_POINT_THRESHOLD       = 0.3;
const CRICKET_STEP_COUNT         = 3;
const ENTRY_STAGE_N_VALUE        = 3;
const UPD_AMBIENCE_STAGE_N_VALUE = 3;
const VOICES_STAGE_N_VALUE       = 3;
const UPD_AMBIENCE_SEA_THRESHOLD = 0.3;
const UPD_AMBIENCE_DRY_THRESHOLD = 0.5;

type Bed = ReturnType<typeof bed>;
let beds: Record<'sea' | 'wash' | 'wind' | 'gust' | 'rain' | 'crowd' | 'cicadas' | 'ring' | 'voices' | 'shouts', Bed> | null = null;

function lay()
{
    if (beds)
    {
        Object.values(beds).forEach(second => second.stop());
    }

    beds = {
        sea:     bed({ kind: 'lowpass', f: 420, q: 0.5, soft: true, smooth: 800 }),
        wash:    bed({ kind: 'bandpass', f: 800, q: 0.5, soft: true, smooth: 1600 }),
        wind:    bed({ kind: 'bandpass', f: 330, q: 0.8, soft: true, smooth: 1200 }),
        // (from a set place in the noise, so the game's random numbers run as they did with one wind)
        gust:    bed({ kind: 'bandpass', f: 650, q: 0.8, soft: true, smooth: 1200, from: 1.5 }),
        rain:    bed({ kind: 'bandpass', f: 2200, q: 0.4, smooth: 3500 }),
        crowd:   bed({ kind: 'bandpass', f: 500, q: 1.2, soft: true, smooth: 1200, am: [3.3, 0.5] }),
        cicadas: bed({ kind: 'bandpass', f: 4200, q: 10, am: [15, 0.9] }),
        // the ring's room: a low rumble under the crowd (their voices are ringSound.ts's, people not noise)
        ring:    bed({ kind: 'bandpass', f: 520, q: 0.7, soft: true, smooth: 1600 }),
        voices:  bed({ kind: 'bandpass', f: 850, q: 1.6, smooth: 3000, am: [0.6, 0.5] }),
        // (from a set place in the noise, so sound's random numbers run as they did with one bed of voices)
        shouts:  bed({ kind: 'bandpass', f: 1300, q: 1.6, smooth: 3000, am: [0.6, 0.5], from: 2.1 }),
    };
}

onAudio(lay);
onBroken(bus =>
{
    if (bus === 'amb')
    {
        lay();
    }
});

const WIND: Record<Season, number> = { winter: 0.27, spring: 0.1, summer: 0.04, fall: 0.19 };
const ease                         = (factor: number) => factor * factor * (3 - 2 * factor);

const wave = (point: number) => (point < WAVE_POINT_THRESHOLD ? ease(point / 0.3) : (1 - (point - 0.3) / 0.7) ** 2);

const swell = () => 0.2 + 0.8 * Math.max(wave((audioTime() / 7.3) % 1), 0.7 * wave((audioTime() / 11.1 + 0.4) % 1));

const gust = () => (0.5 + 0.5 * Math.sin(audioTime() * 0.21) * Math.sin(audioTime() * 0.083 + 2)) ** 2;

const BAR = { x: 0, z: 10 };

function nearSea()
{
    const off = Math.max(0, ear.z + 6.6) + Math.max(0, ear.x - 7.5);

    return Math.max(0, 1 - off / 26);
}

function gulls()
{
    const at    = { x: ear.x + between(-10, 10), z: -14 };
    const count = 1 + Math.floor(rnd() * 3);

    for (let i = 0; i < count; i++)
    {
        tone({ at, bus: 'amb', t: i * 0.34, f: between(1500, 1800), f2: 1000, type: 'triangle', a: 0.04, d: 0.28, v: 0.08, vib: [11, 30] });
    }
}

function chirps(at: XZ)
{
    const count = 2 + Math.floor(rnd() * 3);
    const item  = between(2600, 3400);

    for (let i = 0; i < count; i++)
    {
        tone({ at, bus: 'amb', t: i * 0.09, f: item, f2: item * 1.4, d: 0.05, v: 0.05 });
    }
}

function cricket(at: XZ)
{
    for (let i = 0; i < CRICKET_STEP_COUNT; i++)
    {
        tone({ at, bus: 'amb', t: i * 0.05, f: 4400, a: 0.005, d: 0.025, v: 0.03 });
    }
}

const nearby = () => ({ x: ear.x + between(-12, 12), z: ear.z + between(-9, 9) });

const next = { gull: 4, bird: 3, cricket: 2 };

let murmur: { g: GainNode } | null = null;

export function updAmbience()
{
    if (!beds || prefs.mute.amb)
    {
        return;
    }

    // down in the cellar, nothing from up in the world: not the sea, the sky or the restaurant's diners
    const season = current();
    const dusk   = stage.n >= 2;
    const out    = level.down ? 0 : 1;
    const dry    = (1 - rainIntensity()) * out;
    // the sea, wave after wave, and a soft wash as each one breaks
    const sea   = nearSea() * out;
    const width = swell();
    const group = gust();
    glide(beds.sea.g.gain, 0.22 * sea * width, 0.25);
    glide(beds.wash.g.gain, 0.3 * sea * Math.max(0, width - 0.75), 0.2);
    // the wind, in gusts, a little higher as it blows harder: from the low wind over to the high one, as loud all along
    const wind = WIND[season] * dry * (0.3 + 0.7 * group);
    glide(beds.wind.g.gain, wind * Math.cos(group * Math.PI / 2), 0.8);
    const activeBeds = beds;
    advanceGlide();

    function advanceGlide()
    {
        glide(activeBeds.gust.g.gain, wind * Math.sin(group * Math.PI / 2), 0.8);
        // (softer than it was, about 8 dB down, so the song at her house comes through it)
        glide(activeBeds.rain.g.gain, 0.2 * rainIntensity() * out, 0.5);
        // the diners: louder with more of them, and closer
        const near = Math.max(0, 1 - Math.hypot(ear.x - BAR.x, ear.z - BAR.z) / 20);
        glide(activeBeds.crowd.g.gain, dusk ? 0.19 * Math.min(1, sushi.diners.length / 14) * near * out : 0, 0.6);

        const entry  = stage.n === ENTRY_STAGE_N_VALUE ? ring.excite : 0;
        const factor = ringHears();

        // the recorded murmur of the crowd, once it's loaded, louder as they're worked up (and the rumble under it quieter)
        if (stage.n === UPD_AMBIENCE_STAGE_N_VALUE)
        {
            murmur ??= clipBed('murmur');
        }

        if (murmur)
        {
            glide(murmur.g.gain, stage.n === UPD_AMBIENCE_STAGE_N_VALUE ? (0.15 + 0.5 * entry) * factor : 0, 0.3);
        }

        glide(activeBeds.ring.g.gain, stage.n === UPD_AMBIENCE_STAGE_N_VALUE ? (murmur ? 0.08 + 0.1 * entry : 0.22 + 0.3 * entry) * factor : 0, 0.25);
        // (the synthesised voices, till it is: higher as they're worked up, from the hubbub over to the shouts)
        const voices = stage.n === VOICES_STAGE_N_VALUE && !murmur ? 0.08 * entry * entry * factor : 0;
        const up     = Math.min(1, entry) * Math.PI / 2;
        glide(activeBeds.voices.g.gain, voices * Math.cos(up), 0.2);
        glide(activeBeds.shouts.g.gain, voices * Math.sin(up), 0.2);
        glide(activeBeds.cicadas.g.gain, season === 'summer' ? 0.03 * dry : 0, 1.5);

        if (audioTime() > next.gull)
        {
            next.gull = audioTime() + between(7, 18);

            if (sea > UPD_AMBIENCE_SEA_THRESHOLD && dry > UPD_AMBIENCE_DRY_THRESHOLD)
            {
                gulls();
            }
        }
    }

    advanceSummer();

    function advanceSummer()
    {
        if (audioTime() > next.bird)
        {
            next.bird = audioTime() + between(2.5, 7);

            if (!dusk && (season === 'spring' || season === 'summer') && dry > UPD_AMBIENCE_DRY_THRESHOLD)
            {
                chirps(nearby());
            }
        }

        if (audioTime() > next.cricket)
        {
            next.cricket = audioTime() + between(1.2, 3);

            if (dusk && (season === 'summer' || season === 'fall') && dry > UPD_AMBIENCE_DRY_THRESHOLD)
            {
                cricket(nearby());
            }
        }
    }
}
