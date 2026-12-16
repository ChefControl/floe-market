// Going from one stage to the next: what closes, what opens, and when, while the show plays.
import type { Spot } from './marketPlan';
import type { Obstacles } from './obstacles';
import { closeCounters } from './customers';
import { addSeats } from './diners';
import { plantPatch } from './farm';
import { CELLAR_STAGE, setLevel } from './floorPlan';
import { moveGoods, placeIn, removeGoods, roomIn, tossIn, type Toss } from './goods';
import { hireChef } from './kitchen';
import { openCellar } from './cellar';
import { resetClubWay } from './clubWay';
import { LADDER_FOOT } from './cellarPlan';
import { earn } from './money';
import type { Parts } from './parts';
import { BAR, BAR_OUT, DESK, FIRST_SEATS, KITCHEN, ROOM_TO_PASS, seatAtBar } from './restaurantPlan';
import type { ShowName } from './stageShow';
import { KORKI_PAD, KORKI_STATUE } from './upgradePlan';
import { upgradeOf } from './upgrades';

// Rice delivered with the restaurant, so the first plates can be made before there's money for more.
export const STARTER_RICE = 6;

// Seconds into the show: the old market makes way for the new deck, and the player is taken down the ladder.
export const SWAP_AT    = 1.4;
export const GO_DOWN_AT = 1.7;
export const LET_GO_AT  = 5.6;

// How much faster it all goes for players who prefer less motion.
const HURRY = 3;

const HAND_OVER_AT = 1.0;

const FISH_OVER: Toss  = { duration: 0.6, height: 1.6 };
const BILLS_OVER: Toss = { duration: 0.7, height: 1.6 };

interface Cue { at: number; run: (parts: Parts) => void }

export const SHOWS: Record<ShowName, { ends: number; cues: Cue[] }> = {
    restaurant: { ends: 6.6, cues: [{ at: HAND_OVER_AT, run: handOver }, { at: SWAP_AT, run: moveKorki }] },
    ring:       { ends: 6.2, cues: [{ at: GO_DOWN_AT, run: goDown }, { at: LET_GO_AT, run: letGo }] },
    buyout:     { ends: 6.2, cues: [] },
};

// Loading a save leaves the show out, and goes straight to how it ends.
interface How { silent: boolean }

function start({ show }: Parts, name: ShowName)
{
    show.now = { name, t: 0, cues: 0, tillBack: 0 };

    return show.now;
}

export function moveShow(parts: Parts, hurry: () => boolean, dt: number)
{
    const { show } = parts;
    const { now }  = show;

    if (!now)
    {
        return;
    }

    const { ends, cues } = SHOWS[now.name];
    now.t += hurry() ? dt * HURRY : dt;

    while (now.cues < cues.length && now.t >= cues[now.cues].at)
    {
        cues[now.cues++].run(parts);
    }

    if (now.t >= ends)
    {
        show.now = null;
    }
}

// ---------- the market becomes a restaurant ----------
export function openRestaurant(parts: Parts, { silent }: How)
{
    const { places, trade, farm, restaurant, tills } = parts;
    places.stage.n = 2;
    closeCounters(trade);
    restaurant.open = true;
    tills.register.open = true;
    standFurniture(parts);
    addSeats(restaurant, FIRST_SEATS.map(seatAtBar));
    hireChef(restaurant);
    plantPatch(farm);

    if (silent)
    {
        handOver(parts);
        moveKorki(parts);
    }
    else
    {
        deliverRice(parts);
        start(parts, 'restaurant');
    }
}

function standFurniture({ obstacles }: Parts)
{
    obstacles.sushiBar = { x0: BAR.x - BAR.L, x1: BAR.x + BAR.L, z: BAR.z, radius: BAR_OUT + ROOM_TO_PASS };
    obstacles.boxes.kitchen = [KITCHEN, DESK].map(({ x, z, w, d }) => ({ x, z, hx: w / 2 + ROOM_TO_PASS, hz: d / 2 + ROOM_TO_PASS }));
}

function deliverRice({ stores }: Parts)
{
    for (let i = 0; i < STARTER_RICE; i++)
    {
        tossIn(stores.ricePot, { kind: 'rice' }, { duration: 1.2 + i * 0.1, height: 0.5 });
    }
}

// What was left on the market's counters, and in their tills.
function handOver({ stores, tills }: Parts)
{
    for (const goods of [...stores.counter.landed, ...stores.sled.landed])
    {
        moveGoods(goods, roomIn(stores.fishTray) > 0 ? stores.fishTray : stores.pile, FISH_OVER);
    }

    for (const bill of [...tills.counter.cash.landed, ...tills.sled.cash.landed])
    {
        moveGoods(bill, tills.register.cash, BILLS_OVER);
    }
}

function moveKorki({ upgrades, obstacles }: Parts)
{
    const korki = upgradeOf(upgrades, 'korki');
    Object.assign(korki, KORKI_PAD.garden);

    if (korki.done)
    {
        standKorki(obstacles, KORKI_STATUE.garden);
    }
}

// He's in nobody's way in the market.
export function standKorki({ boxes }: Obstacles, { x, z }: Spot)
{
    boxes.statue = [{ x, z, hx: 1.25, hz: 0.8, stage: 2 }];
}

// ---------- down to the ring ----------
export function buyIntoRing(parts: Parts, { silent }: How)
{
    const { places, takings, wallet, player } = parts;
    places.stage.n = CELLAR_STAGE;

    if (silent)
    {
        return;
    }

    openCellar(parts.cellar);
    resetClubWay(parts);
    // what stage 2 made stays upstairs in the till: the ring is played from no chips (it comes back at the buyout)
    takings.till += wallet.money;
    wallet.money = 0;
    player.holds.add('stage');
    player.moving = false;
    start(parts, 'ring');
}

function goDown(parts: Parts)
{
    emptyArms(parts);
    Object.assign(parts.player, LADDER_FOOT, { h: 0 });
    setLevel(parts.places, { down: true });
    parts.ladder.armed = false;
}

function letGo({ player }: Parts)
{
    player.holds.delete('stage');
}

// What's in their arms stays on the dock.
export function emptyArms({ hands, stores }: Parts)
{
    for (const goods of hands.arms.landed.slice())
    {
        const store = goods.cargo.kind === 'rice' ? stores.fieldStack : stores.pile;

        if (roomIn(store) > 0)
        {
            placeIn(goods, store);
        }
        else
        {
            removeGoods(goods);
        }
    }
}

// ---------- Mr. Fugu goes ----------
export function buyOutFugu(parts: Parts, { silent }: How)
{
    const { takings, wallet, cellar } = parts;
    const { till }                    = takings;
    takings.boughtOut = true;
    cellar.fight.boughtOut = true;

    if (till)
    {
        earn(wallet, till);
        takings.till = 0;
    }

    if (!silent)
    {
        start(parts, 'buyout').tillBack = till;
    }
}
