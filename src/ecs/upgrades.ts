// What's for sale: which upgrades wait for a rating, another upgrade or a boss, and which lie on the floor now.
import { BOSSES, CHIP, machineCost, TIERS, type Role } from './cellarNumbers';
import { MAX_MACHINES, type Ing, type MenuRoom } from './cellarPlan';
import { CELLAR_STAGE, FY, type Places, type StageN } from './floorPlan';
import { MOD, type ModId, type Mods } from './economy';
import { ratingOf } from './rating';
import { isChanging, type StageShow } from './stageShow';
import { UPGRADES, type UnlockId, type UpgradePlan } from './upgradePlan';

const GOLD_TILE  = 2.6;
const TILE       = 2.0;
const ON_FLOOR   = 2;
const SAME_FLOOR = 2;

// How many levels of a cellar upgrade each boss beaten opens.
const LEVELS_A_BOSS = 2;

export interface Upgrade extends UpgradePlan {
    paid: number;
    done: boolean;
    // Its stars have been reached.
    open: boolean;
    half: number;
}

// What the cellar and Mr. Fugu's offer answer, until they've moved here too.
export interface CellarNews {
    beaten:      () => number;
    practiceDue: () => boolean;
    offerTaken:  () => boolean;
}

// What has been built down in the cellar.
export interface CellarBuilt {
    lines: Record<Ing, { n: number; up: number }>;
    hires: Partial<Record<Role, boolean>>;
    slide: boolean;
    fast:  boolean;
    mama:  boolean;
    hall:  boolean;
    tier:  number;
}

export interface UpgradeWatch {
    // Things that weren't for sale the last time anybody looked.
    offered?:  (fresh: Upgrade[], { quiet }: { quiet: boolean }) => void;
    opened?:   (upgrade: Upgrade, { silent }: { silent: boolean }) => void;
    rated?:    () => void;
    paidPart?: (price: { cost: number; paid: number; x: number; y?: number; z: number }) => void;
    bought?:   (upgrade: Upgrade, { silent }: { silent: boolean }) => void;
    // An upgrade on the floor has been paid off, and everything that comes with it is done.
    settled?:  () => void;
}

export interface Upgrades {
    places:  Places;
    reviews: number[];
    show:    StageShow;
    all:     Upgrade[];
    lying:   Upgrade[];
    // The one the player is standing on.
    under:   Upgrade | null;
    // All that was for sale at the last look. Null before the first.
    known:   Set<Upgrade> | null;
    stars:   number;
    cellar:  CellarNews;
    watch:   UpgradeWatch;
}

export function newUpgrades({ places, reviews, show }: Pick<Upgrades, 'places' | 'reviews' | 'show'>): Upgrades
{
    return {
        places, reviews, show, all:    UPGRADES.map(startOf), lying:  [], under:  null, known:  null, stars:  -1,
        cellar: { beaten: () => 0, practiceDue: () => false, offerTaken: () => false }, watch:  {},
    };
}

function startOf(plan: UpgradePlan): Upgrade
{
    const size = plan.size ?? (plan.gold ? GOLD_TILE : TILE);

    return { ...plan, paid: 0, done: false, open: false, half: size / 2 };
}

export const upgradeOf = ({ all }: Upgrades, id: UnlockId) => all.find(upgrade => upgrade.id === id)!;
export const isDone    = (upgrades: Upgrades, id: UnlockId) => upgradeOf(upgrades, id).done;
export const isLocked  = ({ stars, open }: Upgrade) => !!stars && !open;

// ---------- a stage ----------
export const goalOf  = ({ all }: Upgrades, stage: StageN) => all.filter(upgrade => upgrade.stage === stage && !upgrade.always && !upgrade.gold);
export const isBuilt = (upgrades: Upgrades, stage: StageN) => goalOf(upgrades, stage).every(({ done }) => done);

// How much of this stage is done, and of how much: upgrades, or bosses in the cellar.
export function progressOf(upgrades: Upgrades)
{
    const { n: stage } = upgrades.places.stage;

    if (stage === CELLAR_STAGE)
    {
        return { done: upgrades.cellar.beaten(), total: BOSSES.length };
    }

    const goal = goalOf(upgrades, stage);

    return { done: goal.filter(({ done }) => done).length, total: goal.length };
}

// ---------- what's for sale ----------
export function isOffered(upgrades: Upgrades, upgrade: Upgrade)
{
    if (isChanging(upgrades.show) || upgrade.stage !== upgrades.places.stage.n)
    {
        return false;
    }

    if (upgrade.stage === CELLAR_STAGE)
    {
        return isOfferedBelow(upgrades, upgrade);
    }

    return upgrade.gold ? isGoldOffered(upgrades, upgrade) : hasNeeds(upgrades, upgrade);
}

const hasNeeds = (upgrades: Upgrades, { needs }: Upgrade) => !needs || isDone(upgrades, needs);

// Once the bosses that reveal them are beaten, the buyout too.
function isOfferedBelow(upgrades: Upgrades, upgrade: Upgrade)
{
    const { beaten, practiceDue } = upgrades.cellar;

    return beaten() >= (upgrade.beat ?? 0) && (!upgrade.spar || !practiceDue()) && hasNeeds(upgrades, upgrade);
}

// Once their stage is built. Stage 2's only once Mr. Fugu's offer has been taken.
function isGoldOffered(upgrades: Upgrades, { stage }: Upgrade)
{
    return isBuilt(upgrades, stage) && (stage !== 2 || upgrades.cellar.offerTaken());
}

function isAlwaysOffered(upgrades: Upgrades, upgrade: Upgrade)
{
    const { stage, casinoBoat } = upgrades.places;

    return !!upgrade.always && !isChanging(upgrades.show) && hasNeeds(upgrades, upgrade) && (!!upgrade.everywhere || upgrade.stage === stage.n) && (upgrade.needs !== 'roulette' || casinoBoat.docked);
}

export const menuOffer = (upgrades: Upgrades) => upgrades.all.filter(upgrade => upgrade.menu && !upgrade.done && isOffered(upgrades, upgrade));

export const menuUpgrades = ({ all }: Upgrades, room: MenuRoom) => all.filter(({ menu }) => menu === room);

// Looks round for what lies on the floor now: the stage's next two, and the ones that show whatever comes first.
export function lookForSale(upgrades: Upgrades, { quiet = false }: { quiet?: boolean } = {})
{
    const next = nextTwo(upgrades);

    upgrades.lying = upgrades.all.filter(upgrade => !upgrade.done && !upgrade.menu
      && (isAlwaysOffered(upgrades, upgrade) || ((!!upgrade.shown || upgrade.stage === CELLAR_STAGE) && isOffered(upgrades, upgrade)) || next.includes(upgrade)));
    noteNews(upgrades, quiet ? { quiet: true } : { quiet: false });

    return upgrades.lying;
}

const nextTwo = (upgrades: Upgrades) => upgrades.all.filter(upgrade => !upgrade.done && !upgrade.always && !upgrade.shown && upgrade.stage !== CELLAR_STAGE && isOffered(upgrades, upgrade)).slice(0, ON_FLOOR);

// What's on the rooms' menus counts as news too.
function noteNews(upgrades: Upgrades, how: { quiet: boolean })
{
    const { known, watch } = upgrades;
    const forSale          = [...upgrades.lying, ...menuOffer(upgrades)];
    upgrades.known = new Set(forSale);

    if (known)
    {
        watch.offered?.(forSale.filter(upgrade => !known.has(upgrade)), how);
    }
}

export function standOnTile(upgrades: Upgrades, { x, y, z }: { x: number; y: number; z: number })
{
    upgrades.under = upgrades.lying.find(tile => Math.abs((tile.y ?? FY) - y) <= SAME_FLOOR && Math.abs(x - tile.x) < tile.half && Math.abs(z - tile.z) < tile.half) ?? null;
}

// Puts what waited for this rating on sale.
export function openByRating(upgrades: Upgrades, { silent = false }: { silent?: boolean } = {})
{
    const stars = ratingOf(upgrades.reviews);

    if (stars === upgrades.stars)
    {
        return;
    }

    upgrades.stars = stars;

    for (const upgrade of upgrades.all)
    {
        if (isLocked(upgrade) && stars >= upgrade.stars!)
        {
            upgrade.open = true;
            upgrades.watch.opened?.(upgrade, { silent });
        }
    }

    upgrades.watch.rated?.();
}

// ---------- levels ----------
export const isModOffered = (upgrades: Upgrades, id: ModId) => (!MOD[id].shed || upgrades.places.shedYard.open) && (!MOD[id].needs || isDone(upgrades, MOD[id].needs));

// The fights in the way of things down in the cellar: 0 is none, 1 the practice fight, 2 the first boss.
export function gateOf({ spar, beat }: Upgrade)
{
    if (spar)
    {
        return 1;
    }

    return beat ? beat + 1 : 0;
}

export const levelGate = (level: number) => Math.ceil(level / LEVELS_A_BOSS) + 1;

export function isGateOpen({ cellar }: Upgrades, gate: number)
{
    if (gate === 0)
    {
        return true;
    }

    return gate === 1 ? !cellar.practiceDue() : cellar.beaten() >= gate - 1;
}

export const isModOpen = (upgrades: Upgrades, mods: Mods, id: ModId) => MOD[id].stage !== CELLAR_STAGE || isGateOpen(upgrades, levelGate(mods[id] + 1));

// ---------- down in the cellar ----------
const BUILT: Partial<Record<UnlockId, (built: CellarBuilt) => boolean>> = {
    washer:    ({ hires }) => !!hires.washer,
    salter:    ({ hires }) => !!hires.salter,
    picker:    ({ hires }) => !!hires.picker,
    cook:      ({ hires }) => !!hires.cook,
    attendant: ({ hires }) => !!hires.attendant,
    steam:     ({ lines }) => lines.rice.up === 1,
    smoke:     ({ lines }) => lines.fish.up === 1,
    shelves:   ({ lines }) => lines.mush.up === 1,
    slide:     ({ slide }) => slide,
    fastslide: ({ fast }) => fast,
    mama:      ({ mama }) => mama,
    hall:      ({ hall }) => hall,
    tier1:     ({ tier }) => tier >= 1,
    tier2:     ({ tier }) => tier >= 2,
    tier3:     ({ tier }) => tier >= TIERS.length - 1,
};

// Sets a cellar upgrade by what has been built there. Another machine costs more each time, till there's no room.
export function matchCellar(upgrade: Upgrade, built: CellarBuilt)
{
    if (!upgrade.line)
    {
        upgrade.done = BUILT[upgrade.id]?.(built) ?? upgrade.done;

        return;
    }

    const { n: owned } = built.lines[upgrade.line];
    upgrade.done = owned >= MAX_MACHINES;

    if (!upgrade.done)
    {
        priceNext(upgrade, machineCost(upgrade.line, owned) * CHIP);
    }

    if (upgrade.done || upgrade.paid >= upgrade.cost)
    {
        upgrade.paid = 0;
    }
}

function priceNext(upgrade: Upgrade, cost: number)
{
    if (cost !== upgrade.cost)
    {
        upgrade.cost = cost;
        upgrade.paid = Math.min(upgrade.paid, cost - 1);
    }
}
