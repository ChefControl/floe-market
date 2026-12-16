// What buying an upgrade builds and says. What it changes is decided in src/ecs/purchase.ts.
import type { Object3D } from 'three';
import { enableBlackjack } from './blackjackTable';
import { enableCasino } from './casino';
import { showVenue } from './cellar';
import { showChef } from './chefs';
import { showSled, showTakeout } from './counters';
import { MAX_MACHINES } from './ecs/cellarPlan';
import { buyFromMenu as buyFrom, give } from './ecs/purchase';
import { matchCellar, openByRating, upgradeOf } from './ecs/upgrades';
import { currentFight, HIRES, type Role } from './fight';
import { showBuilt, type Built } from './ring';
import { showHarpoon } from './fishing';
import { unlockFx } from './fx';
import { showTables } from './garden';
import { showKiosk } from './hall';
import { enableKorki } from './korki';
import { CELLAR_STAGE } from './layout';
import { buildNet, buildTurret } from './machines';
import { player } from './player';
import { popIn } from './pop';
import { showMoreSeats } from './restaurant';
import { showFarmer, showNewRice, showPorter } from './rice';
import { showRunner } from './runner';
import { chime, unlock } from './sfx';
import { openShed } from './shed';
import { simulation } from './simulation';
import { enableSlots } from './slotMachine';
import { spotlight } from './spotlight';
import { showBuyout, showRestaurant, showRing } from './stageScenes';
import { toast } from './ui';
import { drawTiles, goal, redrawTile, refreshTip, showProgress, tiles, type Tile, type UnlockId } from './upgradeTiles';
import { FY } from './util';

export * from './upgradeTiles';

const { upgrades } = simulation;

// `silent` while a save loads: it's all just there, with no show.
interface How { silent: boolean }

const BUILDS: Partial<Record<UnlockId, (how: How) => Object3D[]>> = {
    turret: () =>
    {
        const turret = buildTurret();
        showHarpoon(turret);

        return [turret.g];
    },
    roulette:  enableCasino,
    blackjack: () => [enableBlackjack()],
    slots:     () => [enableSlots()],
    runner:    () => [showRunner().g],
    runner2:   () => [showRunner().g],
    runner3:   () => [showRunner().g],
    sled:      showSled,
    net:       () => [buildNet()],
    sushi:     showRestaurant,
    paddy:     showNewRice,
    plot2:     showNewRice,
    plot3:     showNewRice,
    farmer:    () => [showFarmer()],
    porter:    () => [showPorter()],
    seats:     showMoreSeats,
    chef:      () => [showChef()],
    chef3:     () => [showChef()],
    kiosk:     () => [...showKiosk(), ...showTakeout()],
    tables:    () => showTables(0),
    tables2:   () => showTables(1),
    korki:     () => [enableKorki()],
    dohyo:     showRing,
    buyout:    showBuyout,
};

// What opens along with it, off to the side: the spotlight stays on what they bought.
const COMES_WITH: Partial<Record<UnlockId, (how: How) => Object3D[]>> = { kiosk: openShed };

const NEWS: Partial<Record<UnlockId, string>> = {
    kiosk:  'New: the Fertilizer shed, by the water wheel',
    runner: 'New at the Upgrade square: Crew training',
};

upgrades.watch.bought = (tile, how) =>
{
    drawTiles();

    // (the cellar's own: loading a save, the cellar's state comes back by itself, ring.ts's loadCellar)
    if (tile.stage === CELLAR_STAGE && !tile.gold)
    {
        if (how.silent)
        {
            return;
        }

        showUnlockBelow(tile);

        if (!tile.done)
        {
            return;
        }
    }

    const built = build(tile, how);
    showProgress();

    if (!how.silent && !tile.gold)
    {
        celebrate(tile, built);
    }
};

function build(tile: Tile, how: How)
{
    const built = BUILDS[tile.id]?.(how) ?? [];
    growIn(built, how);
    growIn(COMES_WITH[tile.id]?.(how) ?? [], how);

    return built;
}

function growIn(built: Object3D[], { silent }: How)
{
    if (!silent)
    {
        built.forEach(popIn);
    }
}

function celebrate(tile: Tile, built: Object3D[])
{
    const news = NEWS[tile.id];
    toast(tile.id === 'roulette' ? 'Ticket bought: Lady Luck sails in' : tile.name + ' unlocked');

    if (news)
    {
        toast(news);
    }

    unlock();
    unlockFx(tile, 1.1, (tile.y ?? FY) + 0.05);

    if (tile.id !== 'roulette' && tile.stage !== CELLAR_STAGE)
    {
        spotlight(built.length ? built : [player.g]);
    }

    if (!tile.always && goal(tile.stage).every(({ done }) => done))
    {
        toast(tile.stage === 1 ? 'Floe Sushi is ready to open' : 'Floe Sushi is fully built');
    }
}

upgrades.watch.opened = (tile, { silent }) =>
{
    redrawTile(tile);

    if (!silent && upgrades.lying.includes(tile))
    {
        toast(`★${tile.stars!.toFixed(1)} reached: ${tile.name} for sale`);
        chime();
    }
};

upgrades.watch.rated = () => tiles.forEach(refreshTip);

export const applyUnlock = ({ id, silent = false }: { id: UnlockId; silent?: boolean }) => give(simulation, upgradeOf(upgrades, id), { silent });
export const buyFromMenu = (tile: Tile) => buyFrom(simulation, tile);
export const updStars    = (how?: How) => openByRating(upgrades, how);

const ROLES: string[] = Object.keys(HIRES);
const BETTER_LINES    = { steam: 'rice', smoke: 'fish', shelves: 'mush' } as const;

function showUnlockBelow(tile: Tile)
{
    const { id, line } = tile;

    if (line)
    {
        redrawRingTile(tile);
        toast(`${tile.name.replace('Another', 'A new')}: ${currentFight().lines[line].n} of ${MAX_MACHINES}`);
        unlock();
    }

    if (id === 'tier1' || id === 'tier2' || id === 'tier3')
    {
        showVenue(currentFight().tier);
    }

    const built = builtBy(tile);

    if (built)
    {
        showBuilt(built);
    }
}

function builtBy({ id, line }: Tile): Built | null
{
    if (line)
    {
        return { line };
    }

    if (ROLES.includes(id))
    {
        return { role: id as Role };
    }

    if (id in BETTER_LINES)
    {
        return { line: BETTER_LINES[id as keyof typeof BETTER_LINES], all: true };
    }

    if (id === 'slide' || id === 'fastslide')
    {
        return { slide: true };
    }

    return id.startsWith('tier') ? { tier: currentFight().tier } : null;
}

function syncRingTile(tile: Tile)
{
    matchCellar(tile, currentFight());
    redrawRingTile(tile);
}

function redrawRingTile(tile: Tile)
{
    refreshTip(tile);
    redrawTile(tile);
}

export function syncRingTiles()
{
    for (const tile of tiles)
    {
        if (tile.stage === CELLAR_STAGE && !tile.gold)
        {
            syncRingTile(tile);
        }
    }

    showProgress();
}
