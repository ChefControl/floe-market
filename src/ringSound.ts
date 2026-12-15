import {
    between, clip, clipBed, clipLength, ear, glide, hasClip, loadClips, noise, rnd, tone, vocal, type Clip, type ClipVoice, type NoiseVoice,
    type VocalVoice, type Vowel,
} from './audio';
import { RING, roomAt } from './cellar';

const MAN_RND_THRESHOLD     = 0.6;
const RATE_LOUD_THRESHOLD   = 0.02;
const RATE_EXCITE_THRESHOLD = 0.15;
const REACT_STEP_COUNT      = 6;
const LIVE_RND_THRESHOLD    = 0.5;
const LIVE_STEP_COUNT       = 6;

const MUFFLED = 0.15;

const ROOMS_HEAR = { landing: 0.3, kitchen: 0.24, craft: 0.12, prep: 0.13, grow: 0.07, office: 0.07, resto: 0.35, wing: 0.2, loo: 0.12, den: 0, loans: 0, vip: 0, cards: 0 } as const;

const RINGSIDE  = 6.5;
const ARENA_FAR = 12.5;
const ARENA_LOW = 0.45;

export function hearsAt({ point, down }: { point: { x: number; z: number }; down: boolean })
{
    const distance = Math.hypot(point.x - RING.x, point.z - RING.z);

    if (!down)
    {
        return MUFFLED / (1 + (distance / 7) ** 2);
    }

    const room = roomAt(point);

    if (room !== 'arena')
    {
        return ROOMS_HEAR[room];
    }

    return 1 - (1 - ARENA_LOW) * Math.min(1, Math.max(0, (distance - RINGSIDE) / (ARENA_FAR - RINGSIDE)));
}

let hears = 1;

let loud = 0;

export const ringHears = () => hears * loud;
const at               = { x: RING.x, z: RING.z };
const near             = <Item extends { v?: number }>(object: Item) => ({ ...object, at, through: true, flat: true, v: (object.v ?? 0.3) * hears * loud });
const compute          = (noiseVoice: NoiseVoice) => noise(near(noiseVoice));
const say              = (vocalVoice: VocalVoice) => vocal(near(vocalVoice));

const RECORDED = 0.3;
const rec      = (clipVoice: ClipVoice) => clip(near({ ...clipVoice, v: (clipVoice.v ?? 0.3) * RECORDED }));

function slice({ color, len, value2, dt = 0, fade = 0.06, rate = between(0.95, 1.05), release = 0.3 }: { color: Clip; len: number; value2: number; dt?: number; fade?: number; rate?: number; release?: number })
{
    rec({ clip: color, t: dt, from: between(0, Math.max(0, clipLength(color) - len * rate)), a: fade, hold: Math.max(0, len - fade - release), d: release, v: value2, rate });
}

// A whole cheer, the crowd erupting and dying away (eased in, so it grows out of the roar under it).
const cheer = ({ color, value2, dt = 0, rate = between(0.96, 1.04) }: { color: 'cheer1' | 'cheer2'; value2: number; dt?: number; rate?: number }) =>
    rec({ clip: color, t: dt, from: 0, a: 0.15, hold: clipLength(color) / rate - 0.6, d: 0.45, v: value2, rate });
// The recordings are in, to play instead of the synthesised crowd.
const recorded = () => (['chant', 'roar', 'applause', 'cheer1', 'cheer2', 'swell'] as const).every(hasClip);

export const crowd = { excite: 0, settle: 0.3, chant: 0, chantRest: 0, size: 0 };

const someone = () => crowd.size > 0;

function excited(to: number, rest = 0.3)
{
    crowd.excite = to;
    crowd.settle = rest;
}

function person()
{
    const man = rnd() < MAN_RND_THRESHOLD;

    return man ? { f: between(95, 165), throat: between(0.95, 1.05) } : { f: between(185, 290), throat: between(1.12, 1.2) };
}

function shout({ vowels, count, distance, value2, rise = 1, dt = 0 }: { vowels: Vowel[]; count: number; distance: number; value2: number; rise?: number; dt?: number })
{
    for (let i = 0; i < count; i++)
    {
        const point = person();
        const f2    = point.f * rise * between(0.92, 1.08);
        say({
            t:      dt + between(0, 0.14), f:      point.f, f2, vowel:  vowels[Math.floor(rnd() * vowels.length)], throat: point.throat,
            a:      between(0.03, 0.09), d:      distance * between(0.7, 1.3), v:      (value2 / Math.sqrt(count)) * between(0.6, 1), vib:    [between(4.5, 6.5), point.f * 0.03],
        });
    }
}

let chatter              = 0;
const SYLLABLES: Vowel[] = ['a', 'o', 'e', 'u', 'i'];

export function updRingSound(dt: number)
{
    loadClips();
    hears += (hearsAt({ point: ear, down: ear.down }) - hears) * Math.min(1, dt * 3);
    // (a small crowd is quieter, and none silent: `size` is how full the hall is, 0 to 1, from the fans in it)
    loud += (Math.sqrt(Math.min(1, Math.max(0, crowd.size))) - loud) * Math.min(1, dt * 1.5);
    crowd.excite += (crowd.settle - crowd.excite) * Math.min(1, dt * 0.6);
    crowd.chant += (crowd.chantRest - crowd.chant) * Math.min(1, dt * 0.5);
    layers();

    // (the recorded murmur, when it's in, is ambience.ts's)
    if (hasClip('murmur'))
    {
        return;
    }

    const excite2 = crowd.excite;
    const rate    = loud > RATE_LOUD_THRESHOLD ? 12 * excite2 + (excite2 > RATE_EXCITE_THRESHOLD ? 2 : 0) : 0;
    chatter -= dt * rate;

    while (chatter <= 0 && rate > 0)
    {
        chatter += between(0.5, 1.5);
        const point = person();
        say({
            f:      point.f, f2:     point.f * between(0.85, 1.05), vowel:  SYLLABLES[Math.floor(rnd() * SYLLABLES.length)], throat: point.throat,
            a:      0.03, d:      between(0.1, 0.24), v:      0.03 * (0.5 + excite2), vib:    [between(4, 6), point.f * 0.02],
        });
    }
}

let chantBed: { g: GainNode } | null = null;
let roarBed: { g: GainNode } | null  = null;

const CHANT_V = 0.2;
const ROAR_V  = 0.22;

function toward(audioParam: AudioParam, value2: number)
{
    glide(audioParam, value2, value2 > audioParam.value ? 0.12 : 0.6);
}

export const roarLevel = () => Math.min(1.3, Math.max(0, (crowd.excite - 0.45) / 0.6));

function layers()
{
    if (!recorded())
    {
        return;
    }

    chantBed ??= clipBed('chant', 'sfx');
    roarBed ??= clipBed('roar', 'sfx');

    if (!chantBed || !roarBed)
    {
        return;
    }

    const factor = hears * loud;
    toward(chantBed.g.gain, CHANT_V * crowd.chant * factor);
    toward(roarBed.g.gain, ROAR_V * roarLevel() * factor);
}

function applause({ secs, per, value2, dt = 0 }: { secs: number; per: number; value2: number; dt?: number })
{
    const count = Math.round(secs * per);

    for (let i = 0; i < count; i++)
    {
        const when = dt + between(0, secs);
        const fade = 1 - (when - dt) / secs * 0.7;
        compute({ t: when, f: between(1100, 2300), q: 1.6, a: 0.003, d: between(0.025, 0.05), v: value2 * fade * between(0.5, 1) });
    }
}

function thud({ value2 = 0.3, dt = 0, item = 70, ring = false }: { value2?: number; dt?: number; item?: number; ring?: boolean } = {})
{
    const factor = ring ? hears : hears * loud;
    const object = { at, through: true, flat: true };
    tone({ ...object, t: dt, f: item, f2: item * 0.7, a: 0.008, d: 0.22, v: value2 * factor });
    noise({ ...object, t: dt, f: 260, kind: 'lowpass', a: 0.006, d: 0.08, v: value2 * 0.4 * factor });
}

export type Moment = 'billing' | 'stomp' | 'crouch' | 'charge' | 'edge' | 'win' | 'upset' | 'bow';

export function react(moment: Moment)
{
    if (!someone())
    {
        const applyStomp = () =>
        {
            if (moment === 'stomp')
            {
                thud({ value2: 0.35, dt: 0, item: 62, ring: true });
            }

            if (moment === 'charge')
            {
                thud({ value2: 0.5, dt: 0, item: 82, ring: true });
            }
        };

        applyStomp();

        return;
    }

    if (recorded())
    {
        live(moment);

        return;
    }

    switch (moment)
    {
        case 'billing':
            excited(0.5);
            break;
        case 'stomp': // a foot comes down: "yoisho!" and a few claps
            thud({ value2: 0.35, dt: 0, item: 62, ring: true });
            shout({ vowels: ['o', 'e'], count: 8, distance: 0.28, value2: 0.1, rise: 1.2, dt: 0.02 });
            applause({ secs: 0.35, per: 40, value2: 0.05, dt: 0.02 });
            excited(Math.max(crowd.excite, 0.55));
            break;
        case 'crouch':
            excited(0.06, 0.06);
            break; // hush
        case 'charge':
            thud({ value2: 0.5, dt: 0, item: 82, ring: true });
            shout({ vowels: ['a', 'o'], count: 12, distance: 0.9, value2: 0.16, rise: 1.1 });
            excited(1, 0.75);
            break;
        case 'edge':
            shout({ vowels: ['u', 'o'], count: 10, distance: 0.8, value2: 0.13, rise: 1.35 });
            excited(1, 0.8);
            break; // a heel on the straw: "ooh"
        case 'win':
            shout({ vowels: ['a', 'e'], count: 14, distance: 1.1, value2: 0.16, rise: 0.9 });
            applause({ secs: 3, per: 70, value2: 0.06, dt: 0.1 });
            excited(1.1, 0.35);
            break;
        case 'upset': // the lighter man won: louder, a long "ohhh", and cushions thrown into the ring
            shout({ vowels: ['o', 'a'], count: 14, distance: 1.6, value2: 0.18, rise: 0.72 });
            applause({ secs: 3.6, per: 90, value2: 0.07, dt: 0.2 });

            for (let i = 0; i < REACT_STEP_COUNT; i++)
            {
                thud({ value2: 0.08, dt: between(0.4, 2.2), item: between(90, 140) });
            }

            excited(1.25, 0.4);
            break;
        case 'bow':
            applause({ secs: 1.6, per: 45, value2: 0.04 });
            break;
    }
}

function live(moment: Moment)
{
    switch (moment)
    {
        case 'billing': // the wrestlers step up: the chant starts up
            crowd.chantRest = 0.5;
            crowd.chant = Math.max(crowd.chant, 0.5);
            excited(0.5);
            break;
        case 'stomp': // a foot comes down: the chant lifts with it, and a few claps
            thud({ value2: 0.35, dt: 0, item: 62, ring: true });
            crowd.chant = 1;
            slice({ color: 'applause', len: 0.6, value2: 0.1, dt: 0.05, fade: 0.08 });
            excited(Math.max(crowd.excite, 0.55));
            break;
        case 'crouch': // the hush: the chant and the chatter fall away
            crowd.chant = crowd.chantRest = 0;
            excited(0.06, 0.06);
            break;
        case 'charge': // they hit: the roar surges, and rumbles on through the push
            thud({ value2: 0.5, dt: 0, item: 82, ring: true });
            excited(1, 0.75);
            break;
        case 'edge': // a heel on the straw: the "ooh" rising over the roar
            rec({ clip: 'swell', from: between(2.2, 2.8), a: 0.25, hold: 0.9, d: 0.6, v: 0.45 });
            excited(1, 0.8);
            break;
        case 'win': // the winner's known: a cheer grows out of the roar, and applause after, as the roar drains away
            cheer({ color: rnd() < LIVE_RND_THRESHOLD ? 'cheer1' : 'cheer2', value2: 0.6 });
            slice({ color: 'applause', len: 3.2, value2: 0.3, dt: 0.8, fade: 0.6, rate: undefined, release: 1.0 });
            excited(1.1, 0.3);
            break;
        case 'upset': // the lighter man won: the biggest cheer, held longer, and cushions thrown into the ring
            cheer({ color: 'cheer2', value2: 0.7 });
            slice({ color: 'applause', len: 3.8, value2: 0.38, dt: 0.9, fade: 0.6, rate: undefined, release: 1.2 });

            for (let i = 0; i < LIVE_STEP_COUNT; i++)
            {
                thud({ value2: 0.08, dt: between(0.4, 2.2), item: between(90, 140) });
            }

            excited(1.25, 0.35);
            break;
        case 'bow':
            slice({ color: 'applause', len: 2.4, value2: 0.3, dt: 0, fade: 0.4, rate: undefined, release: 0.9 });
            break;
    }
}
