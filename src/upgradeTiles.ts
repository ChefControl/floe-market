// Draws the upgrades' tiles on the floor, and says what's new. What's for sale is decided in src/ecs/upgrades.ts.
import { decal, drawTile, type Decal } from './decals';
import { currentFight, practiceDue } from './fight';
import { MAX_MACHINES, type MenuRoom } from './ecs/cellarPlan';
import type { UnlockId } from './ecs/upgradePlan';
import * as rules from './ecs/upgrades';
import type { Upgrade } from './ecs/upgrades';
import { CELLAR_STAGE, stage, type StageN } from './layout';
import { offer } from './offerState';
import { pointAt } from './pointers';
import { rating } from './rating';
import { chime } from './sfx';
import { simulation } from './simulation';
import { showStage, toast, type TipContent } from './ui';
import { chips, FY, price } from './util';

export type { UnlockId } from './ecs/upgradePlan';
export type Tile = Upgrade;

const { upgrades } = simulation;

Object.assign(upgrades.cellar, {
    beaten: () => currentFight().beaten, practiceDue, offerTaken: () => offer.answer === 2,
});

interface TileView {
    d:   Decal;
    // What the tip shows while the player stands on the tile.
    tip: TipContent;
}

export const tiles: Tile[] = upgrades.all;

export const locked = rules.isLocked;

export function tipOf(tile: Tile): TipContent
{
    if (locked(tile))
    {
        return { name: tile.name, desc: `Needs a ★${tile.stars!.toFixed(1)} rating (now ★${rating().toFixed(1)}) · ${price(tile.cost)}` };
    }

    if (tile.line)
    {
        return { name: tile.name, desc: `${tile.desc} (${currentFight().lines[tile.line].n} of ${MAX_MACHINES}) · ${chips({ dollars: tile.cost, up: true })}` };
    }

    return tile.stage === CELLAR_STAGE ? { name: tile.name, desc: `${tile.desc} · ${chips({ dollars: tile.cost, up: true })}` } : tile;
}

const views = new Map(tiles.map(tile => [tile, draw(tile)]));

function draw(tile: Tile): TileView
{
    const paper = decal(tile.half * 2, (context, width, height) => drawTile({ context, width, height, progress: tile }));
    paper.mesh.position.set(tile.x, (tile.y ?? FY) + 0.012, tile.z);
    paper.mesh.visible = false;

    return { d: paper, tip: tipOf(tile) };
}

export const viewOf = (tile: Tile) => views.get(tile)!;

export function refreshTip(tile: Tile)
{
    viewOf(tile).tip = tipOf(tile);
}

export function redrawTile(tile: Tile)
{
    const { d: paper } = viewOf(tile);
    drawTile({ context: paper.ctx, width: 256, height: 256, progress: { ...tile, chips: tile.stage === CELLAR_STAGE } });
    paper.tex.needsUpdate = true;
}

export function drawTiles()
{
    for (const [tile, { d: { mesh } }] of views)
    {
        mesh.visible = upgrades.lying.includes(tile);
        mesh.position.set(tile.x, (tile.y ?? FY) + 0.012, tile.z);
    }
}

// Tiles drawn before the web font loaded fall back to a system font; redraw once it's ready.
document.fonts?.ready?.then(() => tiles.forEach(redrawTile)).catch(() =>
{});

export const isDone     = (id: UnlockId) => rules.isDone(upgrades, id);
export const goal       = (stageN: StageN) => rules.goalOf(upgrades, stageN);
export const stageBuilt = (stageN: StageN) => rules.isBuilt(upgrades, stageN);
export const offered    = (tile: Tile) => rules.isOffered(upgrades, tile);
export const onOffer    = () => [...upgrades.known ?? []];
export const menuOffer  = () => rules.menuOffer(upgrades);
export const menuTiles  = (room: MenuRoom) => rules.menuUpgrades(upgrades, room);

export function visibleTiles(quiet = false)
{
    rules.lookForSale(upgrades, { quiet });
    drawTiles();

    return upgrades.lying;
}

// The menus the player has looked at since something new came on sale in them (till then, an arrow points at it).
export const menuSeen = new Set<MenuRoom>();

upgrades.watch.offered = (fresh, { quiet }) =>
{
    for (const tile of fresh)
    {
        if (tile.menu)
        {
            const room = tile.menu;
            menuSeen.delete(room);
            pointAt({ x: tile.x, y: tile.y ?? FY, z: tile.z }, tile.icon, () => !tile.done && !menuSeen.has(room) && offered(tile));
        }
        else
        {
            pointAt({ x: tile.x, y: tile.y ?? FY, z: tile.z }, tile.icon, () => upgrades.lying.includes(tile));
        }
    }

    // the gold tile has its own message ("Floe Sushi is ready to open")
    const collectMap = () =>
    {
        const result = [];

        for (const tile2 of fresh.filter(tile2 => !tile2.gold))
        {
            result.push(tile2.name);
        }

        return result;
    };

    const named = collectMap();

    if (named.length && !quiet)
    {
        toast(named.length === 1 ? `New upgrade: ${named[0]}` : `New upgrades: ${named.join(', ')}`);
        chime();
    }
};

export function stageProgress()
{
    const { done, total } = rules.progressOf(upgrades);

    return done / total;
}

export function showProgress()
{
    const { done, total } = rules.progressOf(upgrades);
    showStage(stage.n, done, total);
}

showProgress();
