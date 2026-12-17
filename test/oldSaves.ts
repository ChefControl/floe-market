// A save of every kind the game has ever written, and some damaged ones.
import { bought, FLOE_SUSHI, MARKET, RING_DONE } from './helpers';

const RESTAURANT = [...MARKET, 'sushi', ...FLOE_SUSHI];
const LEARNT     = ['fish', 'pick', 'sell', 'cash', 'buy', 'shop', 'harpoon', 'arrive', 'bins'];

export const OLD_SAVES: Record<string, unknown> = {
    'from the very first version':         { money: 3, c1: 2, tiles: [{ id: 'sled', paid: 220, done: true }] },
    'with the old restaurant, half built': {
        v:     3, money: 3, pile:  4, c1:    2, c1c:   5, c2:    1, c2c:   6, k:     3, kp:    2, rc:    10,
        tiles: [...bought('pack', 'runner'), { id: 'sushi', paid: 1200, done: true }, { id: 'seats', paid: 300, done: false }],
    },
    'with the old restaurant and the whole market': {
        v:       3, money:   100, pile:    4, back:    2, c1:      5, c2:      3, c1c:     12, c2c:     18, reviews: [5, 5], lever:   'sushi', k:       6, kp:      7, rc:      24,
        tiles:   [...bought(...MARKET), { id: 'sushi', paid: 1200, done: true, open: true }, { id: 'seats', paid: 900, done: true }, { id: 'chef', paid: 300, done: false }],
    },
    'with the price upgrades as tiles':    { v: 4, money: 800, tiles: [...bought('pack', 'turret'), { id: 'steak', level: 3 }, { id: 'menu', level: 2 }], mods: { crew: 99 }, reviews: [5, '4', 9, null, 3] },
    "with the ring's first design":        { v: 5, money: 2_000_000, tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 7, ring: { names: ['Big Al'], kg: [150] } },
    "from before stage 2's money went up": {
        v:      6, money:  4000, best:   9000, cash:   300, tcash:  70, boxes:  2, fish:   5, rice:   4, plates: 3, field:  6,
        tiles:  [...bought(...MARKET, 'runner3', 'sushi', 'paddy'), { id: 'farmer', paid: 1200, done: false }],
    },
    'in the middle of the market': {
        v:       7, money:   350, best:    900, tiles:   [...bought('pack', 'turret', 'runner'), { id: 'sled', paid: 40, done: false, open: true }], mods:    { fillets: 2, marketing: 1 },
        pile:    9, back:    5, c1:      7, c1c:     64, c2:      3, c2c:     18, tcash:   9, season:  1, seasonT: 120, reviews: [5, 4, 4, 5, 3], learnt:  LEARNT.slice(0, 5),
    },
    'with more of everything than there is room for': {
        v:           7, money:       10, tiles:       bought(...RESTAURANT), pile:        900, back:        90, backRice:    9, fish:        200, rice:        200, plates:      80, cash:        999_999, boxes:       90, tcash:       500_000, field:       300, c1:          400, c1c:         9999,
        season:      9, seasonT:     1e9, presents:    12, presentPaid: 500,
    },
    'with fields to come and the kiosk closed':             { v: 7, money: 5000, tiles: bought(...MARKET, 'sushi'), fish: 12, rice: 80, field: 20, tcash: 70, boxes: 3, plates: 32, mods: { specials: 2, promo: 3 } },
    'with everything built, and Mr. Fugu turned down':      { v: 7, money: 60_000, tiles: bought(...RESTAURANT), fugu: 1, season: 3, seasonT: 10, presents: 2, presentPaid: 40, matkot: 9, reviews: Array(25).fill(5), learnt: LEARNT },
    'new to the cellar, before there was a practice fight': { v: 7, money: 900_000, tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 1, ring: { quiet: true }, learnt: [] },
    'down in the cellar, with hands full':                  {
        v:      7, money:  900_000, tiles:  bought(...RESTAURANT, 'dohyo'), fugu:   2, level:  1, till:   1234, hands:  { rice: 2, rrice: 1, cfish: 1, mush: 1, bowl: 1, mbowl: 2 }, mods:   { bowls: 2, street: 1 },
        ring:   { beaten: 2, tier: 1, hires: { washer: true, cook: true }, pantry: { rice: 9, fish: 5 }, counter: [true, false], stall: Array(12).fill(false), den: { book: true, way: true, door: true, loan: { owed: 90, total: 125 } }, piles: { bar: 40, mama: 3 } },
        learnt: LEARNT,
    },
    'up on the dock, from before there was a till': { v: 7, money: 5_000_000, tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 0, back: 3, backBowls: 2, ring: { beaten: 3, tier: 2, earned: [10, 20] } },
    'with Mr. Fugu bought out':                     { v: 7, money: 12_000_000, tiles: bought(...RESTAURANT, 'dohyo', 'buyout'), fugu: 2, level: 0, till: 0, ring: RING_DONE, back: 4, cash: 900 },
    'full of nonsense':                             {
        v:        7, money:    '12', best:     'x', tiles:    [null, 5, { id: 'nothing', done: true }, { id: 'pack', paid: -4, done: 'yes' }, { id: 'boots', paid: 12.7, open: true }], mods:     'none', reviews:  'bad',
        pile:     -3, back:     'two', season:   -1, seasonT:  NaN, look:     { hat: 'none' }, learnt:   'all', fugu:     99, level:    -2, hands:    7, ring:     'round', till:     'x', matkot:   -5, presents: '3',
    },
};
