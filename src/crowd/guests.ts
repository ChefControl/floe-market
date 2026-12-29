type Head = 'headGoldfish' | 'headParrot' | 'headCarp' | 'headHumbug' | 'headMackerel' | 'headTuna' | 'headAngel' | 'headBetta' | 'headFlounder' | 'headLionfish';
export type Drink = 'whisky' | 'wine';

export interface Hat {
    shape:  'fedora' | 'cloche' | 'cap';
    colour: number;
    band?:  number;
}

export interface Guest {
    head:       Head;
    coat:       number;
    hat?:       Hat;
    hasPearls?: boolean;
    monocle?:   { x: number; y: number; z: number };
}

// The hands' colour, and how high a hat sits.
export const HEADS: Record<Head, { skin: number; hatY: number }> = {
    headGoldfish: { skin: 0xF29A3A, hatY: 0.38 },
    headParrot:   { skin: 0x3AB8A0, hatY: 0.38 },
    headCarp:     { skin: 0xB89A5A, hatY: 0.38 },
    headHumbug:   { skin: 0x4A4A56, hatY: 0.38 },
    headMackerel: { skin: 0x5A7A9A, hatY: 0.33 },
    headTuna:     { skin: 0x3E5278, hatY: 0.33 },
    headAngel:    { skin: 0xE8E2C0, hatY: 0.44 },
    headBetta:    { skin: 0x8A2A6A, hatY: 0.44 },
    headFlounder: { skin: 0x9A8A6A, hatY: 0.33 },
    headLionfish: { skin: 0xE8C8B0, hatY: 0.44 },
};

// A step lighter than the cloth is: the club is dim, and dark coats would all look black.
const COAT = {
    plum:     0xA03A58,
    charcoal: 0x545E70,
    teal:     0x46707E,
    tweed:    0x7A6248,
    navy:     0x3C5070,
    moss:     0x5E7A5E,
    black:    0x3E3E4A,
    violet:   0x564070,
    camel:    0xA8845A,
    wine:     0x8A2C3C,
    cream:    0xE8E0CC,
    white:    0xEFEADD,
    red:      0xB83444,
};

const fedora = (colour: number, band = 0xA8303F): Hat => ({ shape: 'fedora', colour, band });
const cloche = (colour: number, band = 0xF2E2B0): Hat => ({ shape: 'cloche', colour, band });
const cap    = (colour: number): Hat => ({ shape: 'cap', colour });

const CARPS_EYE     = { x: 0.1, y: 0.25, z: 0.21 };
const MACKERELS_EYE = { x: 0.1, y: 0.24, z: 0.245 };

// Chair by chair at the tables round the stage. The rest of the chairs are empty.
export const AUDIENCE: (Guest | null)[] = [
    { head: 'headGoldfish', coat: COAT.plum, hat: cloche(0xC23A4A), hasPearls: true },
    { head: 'headMackerel', coat: COAT.charcoal, hat: fedora(0x4A4E58) },
    null,
    { head: 'headAngel', coat: COAT.teal, hasPearls: true },
    { head: 'headCarp', coat: COAT.tweed, hat: cap(0x7A6A50), monocle: CARPS_EYE },
    { head: 'headHumbug', coat: COAT.navy },
    { head: 'headBetta', coat: COAT.violet, hat: cloche(0x4A3A66, 0xE8C43A) },
    { head: 'headTuna', coat: COAT.black, hat: fedora(0x7A7E86, 0x2C2C34) },
    { head: 'headFlounder', coat: COAT.moss },
    null,
    { head: 'headCarp', coat: COAT.charcoal, hat: fedora(0x4A4E58) },
    null,
    { head: 'headGoldfish', coat: COAT.camel, hat: cloche(0x4A7E9E), hasPearls: true },
    null,
    { head: 'headTuna', coat: COAT.wine, hat: fedora(0x4A5058, 0xC9A23A) },
    { head: 'headParrot', coat: COAT.cream },
    { head: 'headHumbug', coat: COAT.tweed, hat: cap(0x7A6A50) },
];

// Two by two, facing each other. The first booth is Doc Murk's.
export const BOOTHS: [Guest | null, Guest | null][] = [
    [null, null],
    [{ head: 'headMackerel', coat: COAT.camel, hat: cap(0x5A504A) }, { head: 'headParrot', coat: COAT.wine, hat: cloche(0x3A7A8E), hasPearls: true }],
    [{ head: 'headAngel', coat: COAT.black, hat: fedora(0x3A3A44) }, { head: 'headGoldfish', coat: COAT.teal, hasPearls: true }],
    [{ head: 'headFlounder', coat: COAT.charcoal }, null],
    [{ head: 'headMackerel', coat: COAT.navy, monocle: MACKERELS_EYE }, { head: 'headBetta', coat: COAT.plum, hat: cloche(0x7A3AA8) }],
];

export const AT_BAR: { stool: number; guest: Guest }[] = [
    { stool: 0, guest: { head: 'headMackerel', coat: COAT.tweed, hat: cap(0x5A504A) } },
    { stool: 1, guest: { head: 'headCarp', coat: COAT.violet, hat: fedora(0x6A5642) } },
    { stool: 4, guest: { head: 'headHumbug', coat: COAT.moss, hat: cap(0x4A5E4A) } },
];

export const TALKERS: Guest[] = [
    { head: 'headMackerel', coat: COAT.tweed, hat: fedora(0x4A5058, 0xC9A23A) },
    { head: 'headParrot', coat: COAT.plum, hat: cloche(0x3A7A8E), hasPearls: true },
];

export const COUPLES: Guest[] = [
    { head: 'headLionfish', coat: COAT.red, hasPearls: true },
    { head: 'headTuna', coat: COAT.white },
    { head: 'headGoldfish', coat: COAT.moss, hat: cloche(0x3E6A54, 0xE8C43A) },
    { head: 'headTuna', coat: COAT.charcoal, hat: fedora(0x4A5058) },
];
