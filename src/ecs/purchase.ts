// Buying: paying for what lies underfoot or stands on a menu, and what each upgrade does to the game.
import { isReading } from './resultCard';
import { shopUnder } from './shopPlan';
import { shutStall } from './restroom';
import { blackjackBoxes, harborBoxes, rouletteBoxes, salonBoxes, slotBoxes } from './salonPlan';
import { moor, setSail } from './casinoBoat';
import type { Cellar } from './cellar';
import { hire } from './cellarCrew';
import { addMachine, upgradeLine } from './cellarKitchen';
import type { Role } from './cellarNumbers';
import type { Ing } from './cellarPlan';
import { addSeats } from './diners';
import { MOD, nextCost, priced, boostOf, type ModId } from './economy';
import { hireFarmer, plantTerrace } from './farm';
import { setUpHarpoon, setUpNet } from './fishing';
import { payPart, restHands, waitToPay, type Price } from './hands';
import { hireChef, sushiBoost } from './kitchen';
import type { Parts } from './parts';
import { hirePorter } from './porter';
import { givePresent, isOnTile } from './presents';
import { gardenBoxes, MORE_SEATS, seatAtBar, seatsInRow } from './restaurantPlan';
import { hireRunner } from './runners';
import { buyIntoRing, buyOutFugu, openRestaurant, standKorki } from './stageChange';
import { KORKI_STATUE, type UnlockId } from './upgradePlan';
import { standOnTile, isLocked, isModOffered, isModOpen, isOffered, lookForSale, matchCellar, type Upgrade } from './upgrades';
import { hireWaiter } from './waiters';

const BIGGER_ARMS = 14;
const IN_BOOTS    = 5.8;

// Loading a save gives them what they had, without the shows and the gifts that come with buying it.
interface How { silent: boolean }

// What an upgrade changes.
const EFFECTS: Partial<Record<UnlockId, (parts: Parts, how: How) => void>> = {
    pack: ({ hands }) =>
    {
        hands.arms.cap = BIGGER_ARMS;
    },
    boots: ({ player }) =>
    {
        player.speed = IN_BOOTS;
    },
    sled: ({ tills }) =>
    {
        tills.sled.open = true;
    },
    turret:  ({ fishing }) => setUpHarpoon(fishing),
    net:     ({ fishing }) => setUpNet(fishing),
    runner:  ({ crew }) => hireRunner(crew),
    runner2: ({ crew }) => hireRunner(crew),
    runner3: ({ crew }) => hireRunner(crew),
    sushi:   openRestaurant,
    paddy:   ({ farm }) => plantTerrace(farm, 0),
    plot2:   ({ farm }) => plantTerrace(farm, 1),
    plot3:   ({ farm }) => plantTerrace(farm, 2),
    farmer:  ({ farm }) => hireFarmer(farm),
    porter:  ({ farm }) => hirePorter(farm),
    seats:   ({ restaurant }) => addSeats(restaurant, MORE_SEATS.map(seatAtBar)),
    chef:    ({ restaurant }) => hireChef(restaurant),
    chef3:   ({ restaurant }) => hireChef(restaurant),
    tables:  parts => setTables(parts, 0),
    tables2: parts => setTables(parts, 1),
    // the kiosk eats into the rice, so the fertilizer shed opens with it
    kiosk:   ({ tills, places }) =>
    {
        tills.takeout.open = true;
        places.kioskBooth.open = true;
        places.shedYard.open = true;
    },
    premium: parts =>
    {
        parts.restaurant.premium = true;
        setPrices(parts);
    },
    roulette: ({ casino, obstacles }, { silent }) =>
    {
        Object.assign(obstacles.boxes, { roulette: rouletteBoxes(), salon: salonBoxes(), harbor: harborBoxes() });
        shutStall(obstacles);
        (silent ? moor : setSail)(casino);
        casino.roulette.seat.open = true;
    },
    blackjack: ({ casino, obstacles: { boxes } }) =>
    {
        boxes.blackjack = blackjackBoxes();
        casino.blackjack.seat.open = true;
    },
    slots: ({ casino, obstacles: { boxes } }) =>
    {
        boxes.slots = slotBoxes();
        casino.slots.seat.open = true;
    },
    korki:     ({ obstacles, places: { stage } }) => standKorki(obstacles, stage.n === 1 ? KORKI_STATUE.market : KORKI_STATUE.garden),
    dohyo:     buyIntoRing,
    buyout:    buyOutFugu,
    washer:    hireBelow('washer'),
    salter:    hireBelow('salter'),
    picker:    hireBelow('picker'),
    cook:      hireBelow('cook'),
    attendant: hireBelow('attendant'),
    steam:     betterLine('rice'),
    smoke:     betterLine('fish'),
    shelves:   betterLine('mush'),
    tier1:     biggerHall(1),
    tier2:     biggerHall(2),
    tier3:     biggerHall(3),
    slide:     below(({ fight }) =>
    {
        fight.slide = true;
    }),
    fastslide: below(({ fight }) =>
    {
        fight.fast = true;
    }),
    mama: below(({ fight }) =>
    {
        fight.mama = true;
    }),
    hall: below(({ fight }) =>
    {
        fight.hall = true;
    }),
};

// The cellar's own: in a save, what was built there comes back with the cellar itself.
function below(build: (cellar: Cellar) => void)
{
    return ({ cellar }: Parts, { silent }: How) =>
    {
        if (!silent)
        {
            build(cellar);
        }
    };
}

function hireBelow(role: Role)
{
    return below(({ fight }) => hire(fight, role));
}

function betterLine(ing: Ing)
{
    return below(({ fight }) => upgradeLine(fight, ing));
}

function biggerHall(tier: number)
{
    return below(({ fight }) =>
    {
        fight.tier = Math.max(fight.tier, tier);
    });
}

// Another rack, barrel or bed. It's for sale again till there's no room for more.
function buyMachine({ cellar: { fight } }: Parts, upgrade: Upgrade)
{
    addMachine(fight, upgrade.line!);
    matchCellar(upgrade, fight);
}

function setTables({ restaurant, obstacles }: Parts, row: number)
{
    addSeats(restaurant, seatsInRow(row));
    hireWaiter(restaurant, row);
    obstacles.boxes.garden = gardenBoxes(row + 1);
}

export function setPrices({ trade, mods, restaurant }: Parts)
{
    const { counter, sled, takeout } = trade.counters;
    counter.price = priced(counter.plan.price, boostOf(mods, 'fillets'));
    sled.price = priced(sled.plan.price, boostOf(mods, 'fillets'));
    takeout.price = priced(takeout.plan.price, sushiBoost(restaurant));
}

export function give(parts: Parts, upgrade: Upgrade, how: How = { silent: false })
{
    const { lying, watch } = parts.upgrades;
    upgrade.done = true;
    parts.upgrades.lying = lying.filter(other => other !== upgrade);
    EFFECTS[upgrade.id]?.(parts, how);

    if (upgrade.line && !how.silent)
    {
        buyMachine(parts, upgrade);
    }

    watch.bought?.(upgrade, how);
}

export function buyFromMenu(parts: Parts, upgrade: Upgrade)
{
    const { wallet, upgrades } = parts;

    if (!upgrade.menu || shopUnder(parts)?.stage !== upgrade.stage || upgrade.done || !isOffered(upgrades, upgrade) || wallet.money < upgrade.cost)
    {
        return false;
    }

    wallet.money -= upgrade.cost;
    give(parts, upgrade);

    return true;
}

function isSoldHere(parts: Parts, id: ModId)
{
    const { stage, shed = false } = MOD[id];
    const shop                    = shopUnder(parts);

    return !!shop && shop.stage === stage && shop.shed === shed;
}

// One more level of something sold at the upgrade squares.
export function buyLevel(parts: Parts, id: ModId)
{
    const { wallet, mods, upgrades } = parts;
    const cost                       = nextCost(mods, id);

    if (cost === null || !isSoldHere(parts, id) || wallet.money < cost || !isModOffered(upgrades, id) || !isModOpen(upgrades, mods, id))
    {
        return false;
    }

    wallet.money -= cost;
    mods[id]++;
    setPrices(parts);

    return true;
}

// ---------- on the floor ----------
export function lookUnderfoot({ upgrades, presents, places, player, cellar }: Parts)
{
    // (a fight's card says itself what's new)
    lookForSale(upgrades, { quiet: isReading(cellar) });
    standOnTile(upgrades, player);
    presents.under = !upgrades.under && !places.level.down && isOnTile(presents, player);
}

export const canPay = (upgrade: Upgrade | null) => !!upgrade && !isLocked(upgrade) && !upgrade.done;

// Presents pay for themselves underfoot. An upgrade is only paid for while they hold Buy.
export function payUnderfoot(parts: Parts, buying: () => boolean, dt: number)
{
    const { upgrades, presents } = parts;
    const { under }              = upgrades;

    if (presents.under)
    {
        payFor(parts, { price: presents.tile, paidOff: () => givePresent(parts) }, dt);
    }
    else if (under && canPay(under) && buying())
    {
        payFor(parts, {
            price:   under, paidOff: () =>
            {
                give(parts, under);
                upgrades.under = null;
                upgrades.watch.settled?.();
            },
        }, dt);
    }
}

function payFor({ hands, wallet, upgrades }: Parts, { price, paidOff }: { price: Price & { x: number; y?: number; z: number }; paidOff: () => void }, dt: number)
{
    waitToPay(hands, dt);

    while (payPart(hands, price, wallet))
    {
        upgrades.watch.paidPart?.(price);

        if (price.paid >= price.cost)
        {
            paidOff();
        }
    }

    restHands(hands, 'pay');
}
