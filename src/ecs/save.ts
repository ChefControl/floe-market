// One game into a save, and back out of it. Both the browser and Node restore a game this way.
import { BOSSES, CHIP, PRACTICE } from './cellarNumbers';
import { nextBoss, owePractice, setFight, type Cellar } from './cellar';
import { fightFrom, saveFight } from './cellarSave';
import { resetClubWay } from './clubWay';
import { CELLAR_STAGE } from './floorPlan';
import { addGoods, lastIn, landedIn, roomIn, total, type CargoData } from './goods';
import { platePrice } from './kitchen';
import { learntNow, loadLessons } from './lessons';
import { CELLAR_GOODS, inCustomersHands, placeGoods, saveGoods, saveHands, saveMoney, type SavedGoods } from './marketSave';
import { addValue } from './money';
import { loadAnswer } from './offer';
import type { Parts } from './parts';
import { give, setPrices } from './purchase';
import { addReview } from './rating';
import { platesOut, unpaidMeals } from './restaurant';
import { VERSION, type SaveData } from './saveData';
import { setSeason } from './season';
import { startBelow } from './ladder';
import { matchCellar, openByRating } from './upgrades';
import type { Entity } from '../vendor/koota/index';

// However much a till holds, it's loaded as this many bills at most.
const MOST_BILLS = 60;

// ---------- saving ----------

// What only the host knows: the time, and how the player looks.
interface FromHost<Look> { savedAt: number; look: Look }

// (in the order saves have always had)
export function saveGame<Look>(parts: Parts, { savedAt, look }: FromHost<Look>)
{
    const { places, season, presents, restaurant, upgrades, offer } = parts;
    const goods                                                     = saveGoods(parts);
    const carried                                                   = saveHands(parts.hands, places);
    const cash                                                      = saveMoney(parts);

    return {
        v:           VERSION,
        savedAt,
        money:       cash.money,
        best:        cash.best,
        tiles:       upgrades.all.map(({ id, paid, done, open }) => ({ id, paid, done, open })),
        mods:        { ...parts.mods },
        reviews:     [...parts.reviews],
        pile:        goods.pile,
        back:        carried.back,
        backRice:    carried.backRice,
        c1:          goods.c1, c1c:         cash.c1c,
        c2:          goods.c2, c2c:         cash.c2c,
        fish:        goods.fish,
        rice:        goods.rice,
        plates:      platesOut(restaurant),
        cash:        cash.cash + unpaidMeals(restaurant),
        boxes:       boxesOut(parts),
        tcash:       cash.tcash,
        field:       goods.field,
        season:      season.i,
        seasonT:     Math.floor(season.t),
        fugu:        offer.answer,
        level:       places.level.down ? 1 : 0,
        hands:       carried.hands,
        ring:        places.stage.n === CELLAR_STAGE ? saveFight(parts.cellar.fight) : null,
        till:        parts.takings.till,
        presents:    presents.given,
        presentPaid: presents.tile.paid,
        look,
        learnt:      learntNow(parts.lessons),
        matkot:      places.beach.best,
    } satisfies SaveData & { look: Look };
}

// Boxes customers are holding but haven't paid for yet go back on the counter.
function boxesOut({ tills, stores, trade }: Parts)
{
    return tills.takeout.open ? total(stores.takeout) + inCustomersHands(trade.counters.takeout) : 0;
}

// ---------- loading ----------
export function restore(parts: Parts, saved: SaveData)
{
    restoreProgress(parts, saved);
    restorePurchases(parts, saved);
    fill(parts, parts.hands.arms, { pieces: saved.back, cargo: { kind: 'fish' } });
    fill(parts, parts.hands.arms, { pieces: saved.backRice, cargo: { kind: 'rice' } });

    if (parts.restaurant.open)
    {
        restoreRestaurant(parts, saved);
    }
    else
    {
        restoreMarket(parts, saved);
    }

    parts.takings.till = saved.till ?? 0;

    if (parts.places.stage.n === CELLAR_STAGE)
    {
        restoreCellar(parts, saved);
    }

    // (for a save from before the lessons, it goes by what it has done: now it's all in place)
    loadLessons(parts, saved.learnt);
}

function restoreProgress({ wallet, season, presents, reviews, offer, places }: Parts, saved: SaveData)
{
    wallet.money = saved.money;
    wallet.best = saved.best;
    setSeason(season, { index: saved.season, time: saved.seasonT, silent: true });
    presents.given = saved.presents;
    presents.tile.paid = saved.presentPaid;
    saved.reviews.forEach(stars => addReview(reviews, stars));
    loadAnswer(offer, saved.fugu);
    places.beach.best = saved.matkot;
}

// In the game's order, so the restaurant is open before anything's built in it.
function restorePurchases(parts: Parts, { tiles, mods }: SaveData)
{
    for (const upgrade of parts.upgrades.all)
    {
        const tile = tiles.find(({ id }) => id === upgrade.id);

        if (tile)
        {
            upgrade.paid = tile.paid;
            upgrade.open = tile.open;
        }

        if (tile?.done)
        {
            give(parts, upgrade, { silent: true });
        }
    }

    Object.assign(parts.mods, mods);
    setPrices(parts);
    openByRating(parts.upgrades, { silent: true });
}

// ---------- goods and cash ----------
function fill({ world }: Parts, stock: Entity, { pieces, cargo }: { pieces: number; cargo: CargoData })
{
    const count = Math.min(pieces, roomIn(stock));

    for (let i = 0; i < count; i++)
    {
        addGoods({ world, stock, cargo: { ...cargo } });
    }
}

// In bills of `unit` each. The last one is worth whatever's left.
function fillTill({ world }: Parts, cash: Entity, { unit, sum }: { unit: number; sum: number })
{
    let left = sum;

    while (left > 0 && landedIn(cash) < MOST_BILLS)
    {
        const value = Math.min(unit, left);
        addGoods({ world, stock: cash, cargo: { kind: 'bill', value } });
        left -= value;
    }

    const top = lastIn(cash);

    if (left > 0 && top !== null)
    {
        addValue(top, left);
    }
}

// Plates that don't fit on the belt go back to being fish and rice.
function restoreRestaurant(parts: Parts, saved: SaveData)
{
    const { restaurant, stores, tills, trade: { counters: { takeout } } } = parts;
    const { slots }                                                       = restaurant.belt;
    const value                                                           = platePrice(restaurant);
    const extra                                                           = Math.max(0, saved.plates - slots.length);

    for (const slot of slots.slice(0, saved.plates))
    {
        fill(parts, slot, { pieces: 1, cargo: { kind: 'plate', value } });
    }

    layOut(parts, { ...saved, fish: saved.fish + extra, rice: saved.rice + extra });
    fillTill(parts, tills.register.cash, { unit: value, sum: saved.cash });
    fill(parts, stores.takeout, { pieces: saved.boxes, cargo: { kind: 'box', value: takeout.price } });
    fillTill(parts, tills.takeout.cash, { unit: takeout.price, sum: saved.tcash });
}

// Cash from a window that isn't there goes to the player.
function restoreMarket(parts: Parts, saved: SaveData)
{
    const { wallet, tills, trade: { counters: { counter, sled } } } = parts;
    layOut(parts, saved);
    fillTill(parts, tills.counter.cash, { unit: counter.price, sum: saved.c1c });

    if (tills.sled.open)
    {
        fillTill(parts, tills.sled.cash, { unit: sled.price, sum: saved.c2c });
    }
    else
    {
        wallet.money += saved.c2c;
    }

    wallet.money += saved.tcash;
}

function layOut(parts: Parts, saved: SavedGoods)
{
    const { stores } = parts;
    const placing    = placeGoods(parts, saved);

    for (const name of ['fishTray', 'pile', 'counter', 'sled', 'ricePot', 'fieldStack'] as const)
    {
        const isRice = name === 'ricePot' || name === 'fieldStack';
        fill(parts, stores[name], { pieces: placing[name], cargo: { kind: isRice ? 'rice' : 'fish' } });
    }
}

// ---------- down in the cellar ----------
function restoreCellar(parts: Parts, saved: SaveData)
{
    const { cellar, upgrades, takings, hands } = parts;
    setFight(cellar, fightFrom(saved.ring));
    takings.boughtOut = cellar.fight.boughtOut;
    resetClubWay(parts);
    owePractice(cellar.fight, { won: !!saved.learnt?.includes('gong') });

    for (const upgrade of upgrades.all)
    {
        if (upgrade.stage === CELLAR_STAGE && !upgrade.gold)
        {
            matchCellar(upgrade, cellar.fight);
        }
    }

    for (const name of CELLAR_GOODS)
    {
        fill(parts, hands.arms, { pieces: saved.hands[name], cargo: cargoBelow(name) });
    }

    if (saved.level)
    {
        startBelow(parts);
    }

    if (saved.till === null && !cellar.fight.boughtOut)
    {
        tillWhatCameDown(parts);
    }
}

function cargoBelow(name: typeof CELLAR_GOODS[number]): CargoData
{
    if (name === 'bowl' || name === 'mbowl')
    {
        return { kind: 'bowl', mush: name === 'mbowl' };
    }

    return { kind: name };
}

// A save from before the till came down with all its money: what it can't have won down there goes into it.
function tillWhatCameDown({ wallet, takings, cellar }: Parts)
{
    const keep = (prizesWon(cellar) + (nextBoss(cellar.fight)?.prize ?? 0)) * CHIP;

    if (wallet.money > keep)
    {
        takings.till = wallet.money - keep;
        wallet.money = keep;
    }
}

function prizesWon({ fight: { practice, beaten } }: Cellar)
{
    let won = practice ? 0 : PRACTICE.prize;

    for (const { prize } of BOSSES.slice(0, beaten))
    {
        won += prize;
    }

    return won;
}
