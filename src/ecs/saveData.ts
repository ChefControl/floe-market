// What a save holds, and what saves from older versions of the game are worth in this one.
import { MODS, type ModId } from './economy';
import { WINDOW } from './rating';
import { CELLAR_GOODS, type Carried } from './marketSave';
import { GIFT_COST } from './presents';
import { SEASON_LEN, SEASONS } from './season';
import { STARTER_RICE } from './stageChange';

export const VERSION = 7;

// The versions that brought the new restaurant, the ring as it is now, and ten times the money in stage 2.
const NEW_RESTAURANT = 4;
const FIGHT_NIGHT    = 6;
const RAISED         = 7;
const RAISE          = 10;

const MOST_STARS = 5;
const OLD_PLATE  = 12;

const MARKET    = ['pack', 'turret', 'roulette', 'runner', 'boots', 'sled', 'net'];
const LATER     = ['runner2'];
const STAGE2    = ['paddy', 'farmer', 'seats', 'chef', 'tables', 'plot2', 'runner3', 'chef3', 'tables2', 'plot3', 'kiosk', 'porter', 'premium', 'dohyo'];
const OLD_SUSHI = ['sushi', 'seats', 'chef', 'premium'];

export interface SavedTile { id: string; paid: number; done: boolean; open: boolean }

export interface SaveData {
    v:           number;
    // When it was written (ms since epoch).
    savedAt:     number;
    money:       number;
    best:        number;
    // Upgrades: paid in so far, bought, and whether the star requirement was met.
    tiles:       SavedTile[];
    mods:        Partial<Record<ModId, number>>;
    reviews:     number[];
    pile:        number;
    back:        number;
    backRice:    number;
    c1:          number;
    c1c:         number;
    c2:          number;
    c2c:         number;
    fish:        number;
    rice:        number;
    plates:      number;
    cash:        number;
    boxes:       number;
    tcash:       number;
    field:       number;
    season:      number;
    seasonT:     number;
    presents:    number;
    presentPaid: number;
    fugu:        number;
    level:       number;
    hands:       Carried;
    ring:        unknown;
    till:        number | null;
    learnt:      string[] | null;
    matkot:      number;
}

type Raw = Record<string, unknown>;

const count    = (value: unknown) => Math.max(0, Math.floor(Number(value))) || 0;
const recordOf = (value: unknown) => (typeof value === 'object' && value ? value : {}) as Raw;
const listOf   = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export function migrate(raw: unknown): SaveData
{
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    {
        throw new Error('not a save');
    }

    const old   = raw as Raw;
    const tiles = tilesFrom(old);

    if (count(old.v) >= NEW_RESTAURANT)
    {
        return { ...basics(old), ...goodsFrom(old), ...raised(old, tiles) };
    }

    return isMarketDone(tiles) ? keepOldRestaurant(old, tiles) : refundOldRestaurant(old, tiles);
}

// ---------- what every version has ----------
function basics(old: Raw)
{
    return {
        v:           VERSION,
        savedAt:     count(old.savedAt),
        mods:        levelsFrom(old),
        reviews:     reviewsFrom(old),
        pile:        count(old.pile),
        back:        count(old.back),
        // saves from before the seasons start in winter, the way the game always looked
        season:      count(old.season) % SEASONS.length,
        seasonT:     Math.min(count(old.seasonT), SEASON_LEN - 1),
        presents:    count(old.presents),
        presentPaid: Math.min(count(old.presentPaid), GIFT_COST - 1),
        fugu:        Math.min(count(old.fugu), 2),
        level:       Math.min(count(old.level), 1),
        hands:       handsFrom(old.hands ?? { bowl: old.backBowls }),
        // (v5's ring was the first design's, the stable and the book: it starts over as fight night's)
        ring:        count(old.v) >= FIGHT_NIGHT ? old.ring : null,
        till:        old.till == null ? null : count(old.till),
        learnt:      Array.isArray(old.learnt) ? old.learnt.map(String) : null,
        matkot:      count(old.matkot),
    };
}

const handsFrom = (raw: unknown) => Object.fromEntries(CELLAR_GOODS.map(kind => [kind, count(recordOf(raw)[kind])])) as Carried;

function reviewsFrom(old: Raw)
{
    const reviews: number[] = [];

    for (const stars of listOf(old.reviews).map(Number))
    {
        if (stars >= 1 && stars <= MOST_STARS)
        {
            reviews.push(Math.round(stars));
        }
    }

    return reviews.slice(-WINDOW);
}

// Test builds had the price upgrades as tiles with levels.
function levelsFrom(old: Raw)
{
    const saved                                  = recordOf(old.mods);
    const tiles                                  = listOf(old.tiles).map(recordOf);
    const levelOf                                = (id: string) => tiles.find(tile => tile.id === id)?.level;
    const levels: Partial<Record<ModId, number>> = {};
    const all: Raw                               = { ...saved, fillets: saved.fillets ?? levelOf('steak'), specials: saved.specials ?? levelOf('menu') };

    for (const { id, max = Infinity } of MODS)
    {
        if (count(all[id]))
        {
            levels[id] = Math.min(count(all[id]), max);
        }
    }

    return levels;
}

// A finished market from before it had a second runner gets one.
function tilesFrom(old: Raw)
{
    const tiles: SavedTile[] = [];

    for (const tile of listOf(old.tiles))
    {
        if (typeof tile === 'object' && tile !== null)
        {
            const { id, paid, done, open } = tile as Raw;
            tiles.push({ id: String(id), paid: count(paid), done: done === true, open: open === true });
        }
    }

    const gifts = isMarketDone(tiles) ? LATER.filter(id => !isDone(tiles, id)) : [];

    return [...tiles.filter(({ id }) => !gifts.includes(id)), ...gifts.map(id => ({ id, paid: 0, done: true, open: true }))];
}

const isDone       = (tiles: SavedTile[], id: string) => tiles.some(tile => tile.id === id && tile.done);
const isMarketDone = (tiles: SavedTile[]) => isDone(tiles, 'sushi') && MARKET.every(id => isDone(tiles, id));

// ---------- since the new restaurant ----------
function goodsFrom(old: Raw)
{
    return {
        backRice: count(old.backRice), c1:       count(old.c1), c1c:      count(old.c1c), c2:       count(old.c2), c2c:      count(old.c2c),
        fish:     count(old.fish), rice:     count(old.rice), plates:   count(old.plates), boxes:    count(old.boxes), field:    count(old.field),
    };
}

// In the middle of stage 2 from before its prices went up, their money goes up with them.
function raised(old: Raw, tiles: SavedTile[])
{
    const factor = count(old.v) < RAISED && isDone(tiles, 'sushi') && !isDone(tiles, 'dohyo') ? RAISE : 1;

    return {
        money: count(old.money) * factor,
        best:  Math.max(count(old.best), count(old.money)) * factor,
        cash:  count(old.cash) * factor,
        tcash: count(old.tcash) * factor,
        tiles: tiles.map(tile => (STAGE2.includes(tile.id) && !tile.done ? { ...tile, paid: tile.paid * factor } : tile)),
    };
}

// ---------- from before the new restaurant ----------
const NOTHING = { backRice: 0, c1: 0, c1c: 0, c2: 0, c2c: 0, fish: 0, rice: 0, plates: 0, cash: 0, boxes: 0, tcash: 0, field: 0 };

const isOldSushi = ({ id }: SavedTile) => OLD_SUSHI.includes(id);

function paidInto(tiles: SavedTile[])
{
    let total = 0;

    for (const { paid } of tiles)
    {
        total += paid;
    }

    return total;
}

// They had the whole market, and go straight to stage 2. What was paid towards the rest of it comes back.
function keepOldRestaurant(old: Raw, tiles: SavedTile[]): SaveData
{
    const money = count(old.money) + paidInto(tiles.filter(tile => isOldSushi(tile) && !tile.done));

    return {
        ...basics(old), ...NOTHING, money, best:   money,
        tiles:  tiles.filter(tile => !isOldSushi(tile) || tile.done),
        fish:   count(old.k) + count(old.c1) + count(old.c2), rice:   STARTER_RICE, plates: count(old.kp),
        cash:   count(old.rc) + count(old.c1c) + count(old.c2c),
    };
}

// Everybody else stays in the market, with all of it paid back: what they'd paid, its cash and its plates.
function refundOldRestaurant(old: Raw, tiles: SavedTile[]): SaveData
{
    const money = count(old.money) + paidInto(tiles.filter(isOldSushi)) + count(old.rc) + count(old.kp) * OLD_PLATE;

    return {
        ...basics(old), ...NOTHING, money, best:  money,
        tiles: tiles.filter(tile => !isOldSushi(tile)),
        pile:  count(old.pile) + count(old.k),
        c1:    count(old.c1), c1c:   count(old.c1c), c2:    count(old.c2), c2c:   count(old.c2c),
    };
}
