import type { Person } from './person';
import type { Season } from './season';
import { ALL, NOT_SUMMER, shade } from './characterMeshes';
import { SEA_COAT } from './seaCustomer';
import type { Cut, Style } from './wardrobe';

const WHITE      = 0xFFFFFF;
const CREAM      = 0xF4F1EA;
const FUR        = 0xFBFDFF;
const STRAW      = 0xF0D694;
const PLUME      = 0xFFE3BD;
const PEARL      = 0xFBF6EC;
const BRASS      = 0xF0C070;
const GOLD       = 0xF0C85A;
const RED        = 0xC0392B;
const KERCHIEF   = 0xE5484D;
const DENIM      = 0x4F77A8;
const WELLIES    = 0x4F7F48;
const BLACK      = 0x1F1F1F;
const KITCHEN    = 0x2E3338;
const SUIT_LEGS  = 0x1E1F26;
const TRACKSUIT  = 0x23262B;
const FAN_CAP    = 0x1E2A3A;
const MUFF_BAND  = 0x4A4A52;
const FELT       = 0x8A5A3A;
const PERM       = 0x15130F;
const SINGER     = { skin: 0xE0A97F, hair: 0x1E1B1A };
const SASH_SHADE = 0.62;

const COLD: Season[]   = ['winter', 'fall'];
const WARM: Season[]   = ['spring', 'summer'];
const WINTER: Season[] = ['winter'];
const SPRING: Season[] = ['spring'];
const SUMMER: Season[] = ['summer'];
const FALL: Season[]   = ['fall'];
const MILD: Season[]   = ['spring', 'fall'];

const CUTS: Record<Cut, string> = {
    short: 'hairShort', quiff: 'hairQuiff', curly: 'hairCurly', bald: 'hairBald', long: 'hairLong', ponytail: 'hairPonytail', bun: 'hairBun', bob: 'hairBob',
};

// Hair that stands up is flat under a hat. The rest shows below it.
const UNDER_HAT: Record<Cut, string> = {
    short: 'hairShort', quiff: 'hairShort', curly: 'hairShort', bald: 'hairBald', long: 'hairLong', ponytail: 'hairPonytail', bun: 'hairShort', bob: 'hairBob',
};

const HATS_OFF: Style['spring'][] = ['bare', 'band'];

function hairdo(person: Person, { cut, hair }: Style, { loose, flat }: { loose: Season[]; flat: Season[] })
{
    person.put(CUTS[cut], hair, loose);
    person.put(UNDER_HAT[cut], hair, flat);
}

function longSleeves(person: Person, color: number, skin: number)
{
    person.put('sleeve', color);
    person.put('cuff', color);
    person.put('hand', skin);
}

function trousers(person: Person, color: number, shoes: number)
{
    person.put('trouser', color);
    person.put('shoe', shoes);
}

export function everyday(person: Person, style: Style, color: number)
{
    coat(person, style, color);
    sleeves(person, style, color);
    legs(person, style);
    winterHat(person, style, color);
    springHat(person, style);
    summerHat(person, style);
    fallHat(person, style);
    everydayHair(person, style);
    person.put('scarf', style.scarfC, style.winter === 'hood' ? FALL : COLD);
    person.put('scarfTail', style.scarfC, style.winter === 'hood' ? FALL : COLD);
}

// Their head, scarf and tail are a model of their own (characters.ts).
export function seaClothes(person: Person, style: Style)
{
    coat(person, style, SEA_COAT);
    sleeves(person, style, SEA_COAT);
    legs(person, style);
}

function coat(person: Person, { skirt }: Style, color: number)
{
    person.put('coat', color, COLD);
    person.put('toggles', BRASS, COLD);
    person.put('jacket', color, SPRING);
    person.put('tee', color, SUMMER);

    if (skirt !== null)
    {
        person.put('skirt', skirt, WARM);
    }
}

function sleeves(person: Person, { skin, scarfC }: Style, color: number)
{
    person.put('sleeve', color, NOT_SUMMER);
    person.put('cuff', scarfC, WINTER);
    person.put('mitt', scarfC, WINTER);
    person.put('cuff', color, MILD);
    person.put('shortSleeve', color, SUMMER);
    person.put('bareArm', skin, SUMMER);
    person.put('hand', skin, ['spring', 'summer', 'fall']);
}

function legs(person: Person, { skirt, legs: color, shoes, skin }: Style)
{
    person.put('boot', shoes, WINTER);
    person.put('shoe', shoes, ['spring', 'summer', 'fall']);
    person.put('trouser', color, COLD);

    if (skirt !== null)
    {
        person.put('shin', skin, WARM);

        return;
    }

    person.put('hips', color, WARM);
    person.put('trouser', color, SPRING);
    person.put('shorts', color, SUMMER);
    person.put('shin', skin, SUMMER);
}

function winterHat(person: Person, { winter, winterC, fur }: Style, color: number)
{
    if (winter === 'hood')
    {
        person.put('hood', color, WINTER);
        person.put('hoodFur', fur, WINTER);
    }

    if (winter === 'bobble')
    {
        bobbleHat(person, winterC, WINTER);
    }

    if (winter === 'earmuffs')
    {
        person.put('muffBand', MUFF_BAND, WINTER);
        person.put('muffs', winterC, WINTER);
    }

    if (winter === 'trapper')
    {
        person.put('trapper', FELT, WINTER);
        person.put('trapperFur', fur, WINTER);
    }
}

function bobbleHat(person: Person, color: number, seasons: Season[])
{
    person.put('beanie', color, seasons);
    person.put('beanieFold', color, seasons);
    person.put('bobble', FUR, seasons);
}

function springHat(person: Person, { spring, springC }: Style)
{
    if (person.bandOn !== null)
    {
        return;
    }

    if (spring === 'cap')
    {
        person.put('cap', springC, SPRING);
    }

    if (spring === 'band')
    {
        person.put('muffBand', springC, SPRING);
    }
}

function summerHat(person: Person, { summer, summerC }: Style)
{
    if (summer === 'shades')
    {
        return;
    }

    person.put(summer === 'sunhat' ? 'sunhat' : 'strawhat', STRAW, SUMMER);
    person.put('hatRibbon', summerC, SUMMER);
}

function fallHat(person: Person, { fall, fallC }: Style)
{
    if (fall === 'bobble')
    {
        bobbleHat(person, fallC, FALL);

        return;
    }

    person.put(fall, fallC, FALL);
}

function everydayHair(person: Person, style: Style)
{
    const flat: Season[]  = ['fall'];
    const loose: Season[] = [];

    if (style.winter !== 'hood')
    {
        (style.winter === 'earmuffs' ? loose : flat).push('winter');
    }

    (person.bandOn !== null || HATS_OFF.includes(style.spring) ? loose : flat).push('spring');
    (style.summer === 'shades' ? loose : flat).push('summer');
    hairdo(person, style, { loose, flat });
}

export function dressUp(person: Person, style: Style, color: number)
{
    const { woman, skin, shoes } = style;
    longSleeves(person, color, skin);
    person.put('ruff', FUR, COLD);
    smartHat(person, style);

    if (woman)
    {
        person.put('dress', color);
        person.put('sash', shade(color, SASH_SHADE));
        person.put('pearls', PEARL);
        person.put('shin', skin);
        person.put('shoe', shoes);

        return;
    }

    suit(person, style, color);
    person.put('shirtFront', WHITE);
    person.put(style.neck === 'tie' ? 'tie' : 'bow', style.neckC);
}

function suit(person: Person, { legs: legsC, shoes }: Style, color: number)
{
    person.put('suit', color);
    person.put('lapels', color);
    trousers(person, legsC, shoes);
}

function smartHat(person: Person, style: Style)
{
    const { hat, hatC, neckC } = style;
    const showsHair            = hat === 'bare' || (hat === 'pillbox' && style.cut !== 'bun');
    hairdo(person, style, showsHair ? { loose: ALL, flat: [] } : { loose: [], flat: ALL });

    if (hat === 'top')
    {
        person.put('tophat', hatC);
        person.put('topBand', RED);
    }

    if (hat === 'bowler')
    {
        person.put('bowler', hatC);
    }

    if (hat === 'brim')
    {
        person.put('widehat', hatC);
        person.put('wideBand', neckC);
        person.put('plume', PLUME);
    }

    if (hat === 'pillbox')
    {
        person.put('pillbox', hatC);
        person.put('pillFeather', PLUME);
    }
}

export function chefWhites(person: Person, style: Style, color: number)
{
    longSleeves(person, color, style.skin);
    trousers(person, style.legs, KITCHEN);
    person.put('whites', color);
    person.put('scarf', KERCHIEF);
    person.put('knot', KERCHIEF);
    hairdo(person, style, { loose: [], flat: ALL });
    person.toqueOn();
}

export function serverClothes(person: Person, style: Style, color: number)
{
    longSleeves(person, color, style.skin);
    trousers(person, style.legs, BLACK);
    person.put('tee', color);
    person.put('hips', style.legs);
    person.put('sash', RED);
    person.put('apron', CREAM);
    person.put('headband', WHITE);
    hairdo(person, style, { loose: ALL, flat: [] });
}

export function farmerClothes(person: Person, style: Style, color: number)
{
    longSleeves(person, color, style.skin);
    person.put('tee', color);
    person.put('overalls', DENIM);
    person.put('trouser', DENIM);
    person.put('boot', WELLIES);
    person.put('farmerHat', STRAW);
    person.put('scarf', style.scarfC, COLD);
    hairdo(person, style, { loose: [], flat: ALL });
}

export function yakuza(person: Person, style: Style, color: number)
{
    longSleeves(person, color, style.skin);
    suit(person, { ...style, legs: SUIT_LEGS }, color);
    person.put('shirtFront', style.neckC);

    if (style.neck === 'tie')
    {
        person.put('pearls', GOLD);
    }

    if (style.woman || style.cut === 'bald')
    {
        hairdo(person, style, { loose: ALL, flat: [] });

        return;
    }

    if (style.cut === 'curly')
    {
        person.put('hairCurly', PERM);

        return;
    }

    person.put(style.cut === 'quiff' ? 'hairQuiff' : 'hairSlick', style.hair);
}

export function hooligan(person: Person, style: Style, color: number)
{
    longSleeves(person, color, style.skin);
    trousers(person, style.legs, style.shoes);
    person.put('jacket', color);
    person.put('hips', style.legs);
    person.put('stripe', CREAM);
    person.put('scarf', color);
    person.put('scarfTail', color);

    if (style.winter === 'hood')
    {
        person.put('hood', color);
        person.put('hoodFur', color);

        return;
    }

    const hatless = style.winter === 'earmuffs';
    hairdo(person, style, hatless ? { loose: ALL, flat: [] } : { loose: [], flat: ALL });

    if (style.winter === 'bobble')
    {
        person.put('beanie', TRACKSUIT);
        person.put('beanieFold', TRACKSUIT);
    }

    if (style.winter === 'trapper')
    {
        person.put('cap', FAN_CAP);
    }
}

// The heartbroken chef who sings in the rain at her house (singer.ts).
export function singerClothes(person: Person)
{
    const { skin, hair } = SINGER;
    longSleeves(person, WHITE, skin);
    trousers(person, person.style.legs, KITCHEN);
    person.put('head', skin);
    person.put('eyesDot');
    person.put('browsSad');
    person.put('mouthNone');
    person.put('hairShort', hair);
    person.put('whites', WHITE);
    person.put('scarf', KERCHIEF);
    person.put('knot', KERCHIEF);
    person.toqueOn();
}
