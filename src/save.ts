import { SAVE_KEY, deviceStore, isStale, markStale, onSaveRequest } from './deviceSave';

export { SAVE_KEY, deviceStore, isStale, replaceSave, wipeSave } from './deviceSave';

import type { Mesh } from 'three';
import { cargoOf } from './cargo';
import { C1, repriceFish, SLED, TAKEOUT, type Counter } from './counters';
import { choice, readLook, setLook, type Choice } from './customize';
import { MODS, mods, type ModId } from './economy';
import { keepStage3 } from './flags';
import { front } from './front';
import { loadOffer, offer } from './offer';
import { filletsInProgress } from './fishing';
import { waiterPlates } from './garden';
import { placeGoods, saveGoods, type SavedGoods } from './ecs/marketSave';
import type { Holder } from './holder';
import { addBillValue, billValue, kindOf, newBill, newBowl, newBox, newCuredFish, newMushroom, newReadyRice, newRice, newFillet } from './items';
import { CELLAR_STAGE, beach, level, stage } from './layout';
import { player } from './player';
import { givePresents, PRESENT, presents, redrawPresentTile } from './presents';
import { addReview, reviews, WINDOW } from './rating';
import {
    fishTray, loadPlates, platePrice, register, repriceSushi, ricePot, STARTER_RICE, sushi, sushiStock, withChefs,
} from './restaurant';
import { field, fieldStack, riceWithPorter } from './rice';
import { BOSSES, CHIP, currentFight, nextBoss, owedPractice, PRACTICE, saveFight } from './fight';
import { loadCellar } from './ring';
import { marketFacts } from './runner';
import { season, SEASON_LEN, SEASONS, setSeason } from './season';
import { simulation } from './simulation';
import { goBelow } from './stage';
import { pile } from './stations';
import { learntLessons, loadLessons } from './tutorial';
import { applyUnlock, redrawTile, syncRingTiles, tiles, updStars } from './unlocks';
import { wallet } from './wallet';

const BASE_RADIUS_LIMIT       = 5;
const BASE_THRESHOLD_LIMIT    = 6;
const MIGRATE_THRESHOLD_LIMIT = 4;
const FACTOR_THRESHOLD_LIMIT  = 7;
const FILL_CASH_ITEMS_LENGTH  = 60;

// An unreadable save is copied here before starting over, so it can still be recovered by hand.
export const BACKUP_KEY = 'floe-market-backup';
const VERSION           = 7;

export interface SaveData {
    v:       number;
    // When it was written (ms since epoch).
    savedAt: number;
    money:   number;

    best:  number;
    // Upgrades: paid in so far, bought, and whether the star requirement was met.
    tiles: { id: string; paid: number; done: boolean; open: boolean }[];

    mods: Partial<Record<ModId, number>>;

    reviews: number[];

    pile:     number;
    back:     number;
    backRice: number;

    c1:  number;
    c1c: number;
    c2:  number;
    c2c: number;

    fish: number;
    rice: number;

    plates: number;

    cash: number;

    boxes: number;
    tcash: number;

    field: number;

    season:  number;
    seasonT: number;

    presents:    number;
    presentPaid: number;

    fugu: number;

    level: number;
    hands: Hands;
    ring:  unknown;

    till:  number | null;
    // How the player looks (customize.ts). Older saves have none, and keep the device's.
    look?: Choice;

    learnt: string[] | null;

    matkot?: number;
}
export type Hands = Record<'rice' | 'fish' | 'rrice' | 'cfish' | 'mush' | 'bowl' | 'mbowl', number>;
const HANDS: (keyof Hands)[] = ['rice', 'fish', 'rrice', 'cfish', 'mush', 'bowl', 'mbowl'];

function handsFrom(raw: unknown): Hands
{
    const record = (typeof raw === 'object' && raw ? raw : {}) as Record<string, unknown>;

    return Object.fromEntries(HANDS.map(factor => [factor, num(record[factor])])) as Hands;
}

const MARKET = ['pack', 'turret', 'roulette', 'runner', 'boots', 'sled', 'net'];

const LATER = ['runner2'];

const STAGE2       = ['paddy', 'farmer', 'seats', 'chef', 'tables', 'plot2', 'runner3', 'chef3', 'tables2', 'plot3', 'kiosk', 'porter', 'premium', 'dohyo'];
const STAGE2_RAISE = 10;
const OLD_SUSHI    = ['sushi', 'seats', 'chef', 'premium'];

const OLD_PLATE = 12;

const num = (value: unknown) => Math.max(0, Math.floor(Number(value))) || 0;

export function migrate(raw: unknown): SaveData
{
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    {
        throw new Error('not a save');
    }

    const record             = raw as Record<string, unknown>;
    const entries: unknown[] = Array.isArray(record.tiles) ? record.tiles : [];
    const records            = entries
        .filter((entrie): entrie is Record<string, unknown> => typeof entrie === 'object' && entrie !== null);
    const listed                                    = records.map(record2 => ({ id: String(record2.id), paid: num(record2.paid), done: record2.done === true, open: record2.open === true }));
    const done                                      = (id: string) => listed.some(time => time.id === id && time.done);
    const gifts                                     = done('sushi') && MARKET.every(done) ? LATER.filter(id => !done(id)) : [];
    const tileList                                  = [...listed.filter(time => !gifts.includes(time.id)), ...gifts.map(id => ({ id, paid: 0, done: true, open: true }))];
    const saved                                     = (typeof record.mods === 'object' && record.mods ? record.mods : {}) as Record<string, unknown>;
    const modLevels: Partial<Record<ModId, number>> = {};
    // test builds had the price upgrades as tiles with levels
    const tileLevel = (id: string) => num(records.find(record2 => record2.id === id)?.level);
    saved.fillets ??= tileLevel('steak');
    saved.specials ??= tileLevel('menu');

    for (const mod of MODS)
    {
        if (num(saved[mod.id]))
        {
            modLevels[mod.id] = Math.min(num(saved[mod.id]), mod.max ?? Infinity);
        }
    }

    const collectFilter = () =>
    {
        const result = [];

        for (const radius of (Array.isArray(record.reviews) ? record.reviews : []).map(Number))
        {
            if (radius >= 1 && radius <= BASE_RADIUS_LIMIT)
            {
                result.push(radius);
            }
        }

        return result;
    };

    return finishRecord();

    function finishRecord()
    {
        const base = {
            v:           VERSION,
            savedAt:     num(record.savedAt),
            reviews:     collectFilter().map(Math.round).slice(-WINDOW),
            pile:        num(record.pile), back:        num(record.back), mods:        modLevels,
            // saves from before the seasons start in winter, the way the game always looked
            season:      num(record.season) % SEASONS.length, seasonT:     Math.min(num(record.seasonT), SEASON_LEN - 1),
            fugu:        Math.min(num(record.fugu), 2),
            // (v5's ring was the first design's, the stable and the book: it starts over as fight night's)
            level:       Math.min(num(record.level), 1), hands:       handsFrom(record.hands ?? { bowl: record.backBowls }), ring:        num(record.v) >= BASE_THRESHOLD_LIMIT ? record.ring : null,
            presents:    num(record.presents), presentPaid: Math.min(num(record.presentPaid), PRESENT.cost - 1),
            look:        readLook(record.look) ?? undefined,
            learnt:      Array.isArray(record.learnt) ? record.learnt.map(String) : null,
            matkot:      num(record.matkot),
            till:        record.till == null ? null : num(record.till),
        };

        if (num(record.v) >= MIGRATE_THRESHOLD_LIMIT)
        {
            const factor = num(record.v) < FACTOR_THRESHOLD_LIMIT && done('sushi') && !done('dohyo') ? STAGE2_RAISE : 1;

            return {
                ...base, money:    num(record.money) * factor, best:     Math.max(num(record.best), num(record.money)) * factor,
                tiles:    factor === 1 ? tileList : tileList.map(time => (STAGE2.includes(time.id) && !time.done ? { ...time, paid: time.paid * factor } : time)), backRice: num(record.backRice),
                c1:       num(record.c1), c1c:      num(record.c1c), c2:       num(record.c2), c2c:      num(record.c2c),
                fish:     num(record.fish), rice:     num(record.rice), plates:   num(record.plates), cash:     num(record.cash) * factor,
                boxes:    num(record.boxes), tcash:    num(record.tcash) * factor, field:    num(record.field),
            };
        }

        const oldSushi = (time: { id: string }) => OLD_SUSHI.includes(time.id);
        const factor2  = num(record.k);
        const kp       = num(record.kp);
        const rc       = num(record.rc);
        const empty    = { backRice: 0, c1: 0, c1c: 0, c2: 0, c2c: 0, fish: 0, rice: 0, plates: 0, cash: 0, boxes: 0, tcash: 0, field: 0 };

        if (done('sushi') && MARKET.every(done))
        {
            const collectReduce = () =>
            {
                const selected = tileList.filter(time => oldSushi(time) && !time.done);

                return selected.reduce((total, time) => total + time.paid, 0);
            };

            const money = num(record.money) + collectReduce();

            return {
                ...base, ...empty, money, best:   money,
                tiles:  tileList.filter(time => !oldSushi(time) || time.done),
                fish:   factor2 + num(record.c1) + num(record.c2), rice:   STARTER_RICE, plates: kp, cash:   rc + num(record.c1c) + num(record.c2c),
            };
        }

        const collectReduce2 = () =>
        {
            const selected = tileList.filter(oldSushi);

            return selected.reduce((total, time) => total + time.paid, 0);
        };

        const money = num(record.money) + collectReduce2() + rc + kp * OLD_PLATE;

        return {
            ...base, ...empty, money, best:  money,
            tiles: tileList.filter(time => !oldSushi(time)),
            pile:  base.pile + factor2,
            c1:    num(record.c1), c1c:   num(record.c1c), c2:    num(record.c2), c2c:   num(record.c2c),
        };
    }
}

let lastSeen: string | null = null;

// Asks the browser not to evict our storage when space runs low. Some browsers ask the player.
let askedPersist = false;

function requestPersistentStorage()
{
    askedPersist = true;
    const storage2 = navigator.storage;

    if (storage2?.persisted && storage2.persist)
    {
        storage2.persisted().then(point => point || storage2.persist()).catch(() =>
        {});
    }
}

// ---------- save / load ----------
const cashSum = (cash: Holder) => cash.all().reduce((total, mesh) => total + billValue(mesh), 0);

const withCustomers = (counter: Counter) => counter.queue.reduce((total, customer) => total + customer.hands.totalCount, 0);

const savedGoods = () => saveGoods({
    crew:      simulation.crew,
    facts:     marketFacts(),
    elsewhere: {
        beingCut: filletsInProgress(), withPorter: riceWithPorter(), atCounter: withCustomers(C1), atSledWindow: withCustomers(SLED), ...withChefs(),
    },
});

// Down in the cellar, everything carried is the cellar's: raw rice and fish from its bins too.
function carriedBelow(carried: Mesh[])
{
    const hands = Object.fromEntries(HANDS.map(factor => [factor, 0])) as Hands;

    for (const mesh of level.down ? carried : [])
    {
        const { kind, mush } = cargoOf(mesh);
        const name           = kind === 'bowl' && mush ? 'mbowl' : kind;

        if (name in hands)
        {
            hands[name as keyof Hands]++;
        }
    }

    return hands;
}

export function save()
{
    if (isStale())
    {
        return;
    }

    if (deviceStore.read() !== lastSeen)
    {
        markStale();

        return;
    }

    const ss      = sushiStock();
    const carried = player.back.all();
    const kinds   = (key2: string) => carried.filter(mesh => kindOf(mesh) === key2);
    drawRice();

    if (!askedPersist && (tiles.some(tile => tile.paid > 0) || presents.n > 0))
    {
        requestPersistentStorage();
    }

    function drawRice()
    {
        const rice  = level.down ? 0 : kinds('rice').length;
        const back  = level.down ? 0 : carried.length - rice;
        const goods = savedGoods();
        // In stage 2, anything still on the closed stage 1 counters belongs to the restaurant.
        const cashLeft       = sushi.built ? cashSum(C1.cash) + cashSum(SLED.cash) : 0;
        const data: SaveData = {
            v:           VERSION,
            savedAt:     Date.now(),
            money:       wallet.money + wallet.inFlight,
            best:        Math.max(wallet.best, wallet.money + wallet.inFlight),
            tiles:       tiles.map(tile => ({ id: tile.id, paid: tile.paid, done: tile.done, open: tile.open })),
            mods:        { ...mods },
            reviews:     [...reviews],
            pile:        goods.pile,
            back,
            backRice:    rice,
            c1:          goods.c1, c1c:         C1.enabled ? cashSum(C1.cash) : 0,
            c2:          goods.c2, c2c:         SLED.enabled ? cashSum(SLED.cash) : 0,
            fish:        goods.fish,
            rice:        goods.rice,
            plates:      ss.plates + waiterPlates(),
            cash:        ss.cash + cashLeft,
            // Boxes customers are holding but haven't paid for yet go back on the counter.
            boxes:       TAKEOUT.enabled ? TAKEOUT.stock.totalCount + withCustomers(TAKEOUT) : 0,
            tcash:       cashSum(TAKEOUT.cash),
            field:       goods.field,
            season:      season.i,
            seasonT:     Math.floor(season.t),
            fugu:        offer.answer,
            level:       level.down ? 1 : 0,
            hands:       carriedBelow(carried),
            ring:        stage.n === CELLAR_STAGE ? saveFight() : null,
            till:        front.till,
            presents:    presents.n,
            presentPaid: PRESENT.paid,
            look:        { ...choice },
            learnt:      learntLessons(),
            matkot:      beach.best,
        };
        const raw = JSON.stringify(data);

        if (deviceStore.write(raw))
        {
            lastSeen = raw;
        }
    }
}

function layOutGoods(saved: SavedGoods)
{
    const placing = placeGoods({ stores: simulation.stores, saved, facts: { ...marketFacts(), fieldBuilt: field.built } });
    fill(fishTray, placing.fishTray, newFillet);
    fill(pile, placing.pile, newFillet);
    fill(C1.stock, placing.counter, newFillet);
    fill(SLED.stock, placing.sled, newFillet);
    fill(ricePot, placing.ricePot, newRice);
    fill(fieldStack, placing.fieldStack, newRice);
}

function fillCash(cash: Holder, unit: number, sum: number)
{
    let left = sum;

    while (left > 0 && cash.items.length < FILL_CASH_ITEMS_LENGTH)
    {
        const value = Math.min(unit, left);
        cash.put(newBill(value));
        left -= value;
    }

    if (left > 0 && cash.items.length)
    {
        addBillValue(cash.items[cash.items.length - 1], left);
    }
}

const fill = (holder: Holder, count: number, make: () => import('three').Mesh) =>
{
    const factor = Math.min(count, holder.cap - holder.totalCount);

    for (let i = 0; i < factor; i++)
    {
        holder.put(make());
    }
};

// Restores saved progress; returns false when starting fresh.
export function load()
{
    const raw = deviceStore.read();
    lastSeen = raw;
    let saveData: SaveData | null = null;

    if (raw !== null)
    {
        try
        {
            saveData = migrate(JSON.parse(raw));
        }
        catch
        {
            deviceStore.write(raw, BACKUP_KEY);
        }
    }

    if (!saveData)
    {
        tiles.forEach(redrawTile);

        return false;
    }

    wallet.money = saveData.money;
    wallet.best = saveData.best;

    const applySaveData2 = () =>
    {
        if (saveData.look)
        {
            setLook(saveData.look);
        }

        setSeason({ index: saveData.season, time: saveData.seasonT, silent: true });
        givePresents({ count: saveData.presents, silent: true });
        PRESENT.paid = saveData.presentPaid;
        redrawPresentTile();
        saveData.reviews.forEach(addReview);

        // In the game's order, so the stage-up is in place before stage 2's upgrades.
        const restoreTiles = () =>
        {
            for (const tile of tiles)
            {
                const object = saveData.tiles.find(x => x.id === tile.id);

                if (!object)
                {
                    continue;
                }

                tile.paid = object.paid;
                tile.open = object.open;

                if (object.done)
                {
                    applyUnlock({ id: tile.id, silent: true });
                }
            }

            Object.assign(mods, saveData.mods);
            repriceFish();
            repriceSushi();
            updStars({ silent: true });
            tiles.forEach(redrawTile);
            fill(player.back, saveData.back, newFillet);
            fill(player.back, saveData.backRice, newRice);

            const applySaveData = () =>
            {
                if (sushi.built)
                {
                    const extraPlates = loadPlates(saveData.plates);
                    layOutGoods({ ...saveData, fish: saveData.fish + extraPlates, rice: saveData.rice + extraPlates });
                    fillCash(register, platePrice(), saveData.cash);
                    fill(TAKEOUT.stock, saveData.boxes, () => newBox({ value: TAKEOUT.price, premium: sushi.premium }));
                    fillCash(TAKEOUT.cash, TAKEOUT.price, saveData.tcash);
                }
                else
                {
                    layOutGoods(saveData);
                    fillCash(C1.cash, C1.price, saveData.c1c);

                    if (SLED.enabled)
                    {
                        fillCash(SLED.cash, SLED.price, saveData.c2c);
                    }
                    else
                    {
                        wallet.money += saveData.c2c;
                    }

                    wallet.money += saveData.tcash;
                }

                // (a game that's met Mr. Fugu keeps stage 3 open on this device, flag or no flag: flags.ts)
                if (saveData.fugu)
                {
                    keepStage3();
                }
            };

            applySaveData();

            loadOffer(saveData.fugu);
            front.till = saveData.till ?? 0;
        };

        restoreTiles();

        if (stage.n === CELLAR_STAGE)
        {
            loadRing(saveData);
        }
    };

    applySaveData2();

    if (saveData.till === null && stage.n === CELLAR_STAGE && !currentFight().boughtOut)
    {
        tillWhatCameDown();
    }

    // the tutorial: this player's lessons, or for a save from before it, what it has done (now it's all in place)
    loadLessons(saveData.learnt);
    beach.best = saveData.matkot ?? 0;

    return true;
}

function tillWhatCameDown()
{
    const won  = (currentFight().practice ? 0 : PRACTICE.prize) + BOSSES.slice(0, currentFight().beaten).reduce((total, boss) => total + boss.prize, 0);
    const keep = (won + (nextBoss()?.prize ?? 0)) * CHIP;

    if (wallet.money <= keep)
    {
        return;
    }

    front.till = wallet.money - keep;
    wallet.money = keep;
}

function loadRing(saveData: SaveData)
{
    loadCellar(saveData.ring);

    owedPractice({ won: !!saveData.learnt?.includes('gong') });
    syncRingTiles();
    const hands2                                              = saveData.hands;
    const makers: [keyof Hands, () => import('three').Mesh][] = [
        ['rice', newRice], ['fish', newFillet], ['rrice', newReadyRice], ['cfish', newCuredFish], ['mush', newMushroom],
        ['bowl', () => newBowl({ mush: false })], ['mbowl', () => newBowl({ mush: true })],
    ];

    for (const [factor, make] of makers)
    {
        fill(player.back, hands2[factor], make);
    }

    if (saveData.level)
    {
        goBelow();
    }
}

export function startAutosave()
{
    setInterval(save, 2500);
    document.addEventListener('visibilitychange', () =>
    {
        if (document.hidden)
        {
            save();
        }
    });
    // pagehide is the reliable "leaving" signal on iOS; beforeunload covers older desktop browsers.
    window.addEventListener('pagehide', save);
    window.addEventListener('beforeunload', save);
    window.addEventListener('storage', storageEvent =>
    {
        if ((storageEvent.key === SAVE_KEY || storageEvent.key === null) && storageEvent.newValue !== lastSeen)
        {
            markStale();
        }
    });
    document.querySelector('#stale button')?.addEventListener('click', () => location.reload());

    save();
}

onSaveRequest(save);
