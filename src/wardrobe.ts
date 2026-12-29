import { seededLuck } from './ecs/luck';

const WOMAN_CALLBACK_THRESHOLD         = 0.5;
const OLD_CALLBACK_THRESHOLD           = 0.12;
const CROWD_STYLE_CALLBACK_THRESHOLD   = 0.5;
const CROWD_STYLE_SKIN_LIMIT           = 4;
const CROWD_STYLE_CALLBACK_THRESHOLD_2 = 0.6;

export type Cut = 'short' | 'quiff' | 'curly' | 'bald' | 'long' | 'ponytail' | 'bun' | 'bob';

export type Face = 'bare' | 'mustache' | 'beard' | 'goatee' | 'earrings';

export type Eyes = 'dot' | 'round' | 'sparkle' | 'happy' | 'sleepy' | 'lashes' | 'angry' | 'wink';

export type Mouth = 'none' | 'smile' | 'grin' | 'tongue' | 'o' | 'flat' | 'smirk' | 'frown';

export type Cheeks = 'plain' | 'rosy' | 'freckles';

export type Winter = 'hood' | 'bobble' | 'earmuffs' | 'trapper';

export type Spring = 'cap' | 'band' | 'bare';

export type Summer = 'shades' | 'sunhat' | 'straw';

export type Fall = 'bobble' | 'beret' | 'flatcap';

export type Hat = 'top' | 'bowler' | 'brim' | 'pillbox' | 'bare';

export type Neck = 'bow' | 'tie' | 'pearls';

export interface Style {
    woman:  boolean;
    skin:   number;
    hair:   number;
    cut:    Cut;
    eyes:   Eyes;
    mouth:  Mouth;
    cheeks: Cheeks;
    face:   Face;

    // Whether their face changes with their mood (moods.ts).
    hasMoods?: boolean;

    glasses: number | null;

    legs: number;

    shoes: number;

    skirt: number | null;

    height: number;
    winter: Winter;
    spring: Spring;
    summer: Summer;
    fall:   Fall;

    fur: number;

    winterC: number;
    springC: number;
    summerC: number;
    fallC:   number;
    scarfC:  number;
    hat:     Hat;
    hatC:    number;
    neck:    Neck;
    neckC:   number;
}

export const SKINS = [0xF6D5BC, 0xF3C9A4, 0xE2AD84, 0xC68B5E, 0x9A6440, 0x6E4630];

export const HAIR   = [0x3B2A20, 0x6B4A2E, 0x1E1B1A, 0xC99A5B, 0x8A4B2A, 0xE0C07A, 0xA8432A];
const DARK_HAIR     = [0x1E1B1A, 0x2A1F19, 0x3B2A20];
export const GREY   = 0xA8A49F;
export const CAPS   = [0xF4A6B8, 0x9AD3E8, 0xF6E27A, 0xB7E4A8, 0xFFFFFF, 0xC9B6F2];
export const KNITS  = [0xC0392B, 0xE8A33D, 0x2E7D6B, 0x6A4C93, 0x3A6EA5, 0xD9775B];
export const FRAMES = [0x1F1F1F, 0x6B3A1E, 0x8A8F96, 0x2D4E7A];
const FURS          = [0xF8FAFC, 0xF8FAFC, 0xEDE3D0, 0xC9BBA5];

const MOUTHS: Mouth[] = ['none', 'none', 'smile', 'smile', 'grin', 'tongue', 'o', 'flat', 'smirk'];

const NO_HAT = ['bare', 'shades'];

// From above nobody can tell these two apart.
const STRAW_HATS = ['straw', 'sunhat'];

// ---------- the men's wardrobe ----------
const MEN = {
    cuts:   ['short', 'short', 'quiff', 'curly', 'bald'] as Cut[],
    faces:  ['bare', 'bare', 'mustache', 'beard', 'goatee'] as Face[],
    eyes:   ['dot', 'dot', 'round', 'sparkle', 'happy', 'sleepy', 'angry', 'wink'] as Eyes[],
    legs:   [0x2C3A47, 0x3D5A80, 0x5A4A3A, 0x3A3A3A, 0x8A7A5A],
    shoes:  [0x3A2E28, 0x1F1F1F, 0x5A3E2B, 0xF4F1EA, 0x6B5B4B],
    cheeks: ['plain', 'plain', 'plain', 'rosy', 'freckles'] as Cheeks[],
    winter: ['hood', 'hood', 'bobble', 'trapper'] as Winter[],

    trappers: [0x5A3E2B, 0x3A3A3A, 0x6B5B4B, 0x2F3B4A],
    spring:   ['cap', 'cap', 'bare'] as Spring[],
    summer:   ['shades', 'shades', 'straw'] as Summer[],
    fall:     ['bobble', 'flatcap'] as Fall[],

    caps:   [0x6B5B4B, 0x5A6B5A, 0x7A6A55, 0x4A4A55],
    hats:   ['top', 'top', 'bowler', 'bare'] as Hat[],
    hatC:   [0x1B2430, 0x1B2430, 0x4A3426],
    necks:  ['bow', 'tie'] as Neck[],
    neckC:  [0xC0392B, 0x1B2430, 0x2E4A7A, 0x7A1F2B],
    height: [0.98, 1.06],
};

// ---------- the women's wardrobe ----------
const WOMEN = {
    cuts:   ['long', 'ponytail', 'bun', 'bob', 'curly'] as Cut[],
    faces:  ['bare', 'earrings', 'earrings'] as Face[],
    eyes:   ['dot', 'round', 'sparkle', 'sparkle', 'happy', 'sleepy', 'lashes', 'lashes', 'wink'] as Eyes[],
    legs:   [0x2C3A47, 0x3D5A80, 0x1B1B1B, 0x5B4A6B],
    shoes:  [0x1F1F1F, 0xC0392B, 0xF4F1EA, 0x8A5A3A, 0x2C3A47, 0xE8A0B4],
    cheeks: ['plain', 'rosy', 'rosy', 'freckles'] as Cheeks[],
    skirts: [0xE86F7E, 0x5B8DEF, 0xF2B33D, 0x3FA37C, 0x9B5DE5, 0x2C3A47],
    winter: ['hood', 'hood', 'earmuffs', 'bobble'] as Winter[],
    spring: ['cap', 'band', 'band', 'bare'] as Spring[],
    summer: ['shades', 'sunhat', 'sunhat'] as Summer[],
    fall:   ['bobble', 'beret'] as Fall[],
    hats:   ['brim', 'brim', 'pillbox', 'bare'] as Hat[],
    hatC:   [0xF4EBDD, 0x1B2430, 0x7A1F2B, 0x2F4A44],
    height: [0.92, 0.99],
};

export const LEGS = [...new Set([...MEN.legs, ...WOMEN.legs])];

export const SHOES  = [0x3A2E28, 0x1F1F1F, 0xF4F1EA, 0xC0392B, 0x8A5A3A, 0x2C3A47, 0xE8A0B4, 0x5A3E2B];
export const SKIRTS = WOMEN.skirts;

export const DRESSES = [0x7A1F2B, 0x1B2430, 0x2F4A44, 0x5A2E6B, 0xB8860B, 0x24476B];

// The crowd is mixed with dice of its own.
export const rng = seededLuck;

let people = 0;

// `front` is who they queue up behind, whose hat and its colour they never wear, in any season.
export const crowd = (front?: Style) => crowdStyle(++people, front);

export function crowdStyle(count: number, front: Partial<Style> = {}): Style
{
    const callback = rng(count * 0x9E3779B9);
    const one      = <Item>(first: readonly Item[]) => first[Math.floor(callback() * first.length)];
    const woman    = callback() < WOMAN_CALLBACK_THRESHOLD;
    const winner   = woman ? WOMEN : MEN;
    const other    = (colours: readonly number[], worn?: number) => one(colours.filter(colour => colour !== worn));
    const hatOf    = <Item extends string>(hats: readonly Item[], worn?: Item) => one(hats.filter(hat => !isSameHat(hat, worn)));
    const skin     = Math.floor(callback() * SKINS.length);
    const old      = callback() < OLD_CALLBACK_THRESHOLD;
    let cut        = one(winner.cuts);
    const winter   = hatOf(winner.winter, front.winter);

    if (old && !woman && callback() < CROWD_STYLE_CALLBACK_THRESHOLD)
    {
        cut = 'bald';
    }

    const chooseWinterC = (): number =>
    {
        if (winter === 'trapper')
        {
            return other(MEN.trappers, front.winterC);
        }

        if (winter === 'earmuffs')
        {
            return other(CAPS, front.winterC);
        }

        return other(KNITS, front.winterC);
    };

    return {
        woman,
        skin:    SKINS[skin],
        hair:    old ? GREY : one(skin >= CROWD_STYLE_SKIN_LIMIT ? DARK_HAIR : HAIR),
        cut,
        face:    one(winner.faces),
        glasses: callback() < (old ? 0.6 : 0.2) ? one(FRAMES) : null,
        legs:    one(winner.legs),
        skirt:   woman && callback() < CROWD_STYLE_CALLBACK_THRESHOLD_2 ? one(WOMEN.skirts) : null,
        height:  winner.height[0] + callback() * (winner.height[1] - winner.height[0]),
        winter,
        spring:  hatOf(winner.spring, front.spring),
        summer:  hatOf(winner.summer, front.summer),
        fall:    hatOf(winner.fall, front.fall),
        fur:     one(FURS),
        winterC: chooseWinterC(),
        springC: other(CAPS, front.springC),
        summerC: one(KNITS),
        fallC:   other(woman ? KNITS : [...KNITS, ...MEN.caps], front.fallC),
        scarfC:  one(KNITS),
        hat:     one(winner.hats),
        hatC:    one(woman ? WOMEN.hatC : MEN.hatC),
        neck:    woman ? 'pearls' : one(MEN.necks),
        neckC:   one(MEN.neckC),
        eyes:    one(winner.eyes),
        mouth:   one(MOUTHS),
        shoes:   one(winner.shoes),
        cheeks:  one(winner.cheeks),
    };
}

export function isSameHat(hat: string, other: string | undefined)
{
    if (other === undefined || NO_HAT.includes(hat))
    {
        return false;
    }

    return hat === other || (STRAW_HATS.includes(hat) && STRAW_HATS.includes(other));
}

export function plain(count: number): Style
{
    return {
        woman:   false, skin:    SKINS[1], hair:    HAIR[count % 5], cut:     'short', eyes:    'dot', mouth:   'none', cheeks:  'plain', face:    'bare', glasses: null, legs:    0x2C3A47, shoes:   0x3A2E28,
        skirt:   null, height:  1, winter:  'hood', spring:  'cap', summer:  'shades', fall:    'bobble', fur:     0xF8FAFC, winterC: KNITS[0],
        springC: CAPS[count % CAPS.length], summerC: KNITS[0], fallC:   KNITS[(count + 2) % KNITS.length], scarfC:  KNITS[(count + 4) % KNITS.length],
        hat:     'top', hatC:    0x1B2430, neck:    'bow', neckC:   0xC0392B,
    };
}
