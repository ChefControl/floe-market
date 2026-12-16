// What the player does where they stand, each frame. How they got there is in src/ecs/player.ts.
import { binTip, updBins } from './bin';
import { updBuy } from './buy';
import { scoop } from './chipPiles';
import { cellarTip, cellarWork } from './cellarHands';
import { animPerson } from './characters';
import { updLook } from './customize';
import { coinsFx } from './fx';
import { fly } from './holder';
import { isOnPad } from './ecs/fishing';
import { DROP_REACH } from './ecs/marketPlan';
import { canPay } from './ecs/purchase';
import { newBill } from './items';
import { updPileFull } from './needs';
import { level, onHarbor } from './layout';
import { drawPlayer, player } from './player';
import { PRESENT_TIP, redrawPresentTile, showPresents } from './presents';
import { scene } from './render';
import { FISH_DROP, RICE_DROP } from './restaurant';
import { PATCH_AT } from './rice';
import { save } from './save';
import { current } from './season';
import { coin, pay, pick, put, step } from './sfx';
import { setTip, type TipContent } from './ui';
import { drawTiles, redrawTile, viewOf } from './upgradeTiles';
import { d2xz, FY, V, type XZ } from './util';
import { simulation } from './simulation';

const FOOTSTEPS_THRESHOLD = 0.05;
const BILLS_SHOWN         = 0.5;

const { hands, upgrades, presents } = simulation;
const { did }                       = hands;

interface Payable { cost: number; paid: number; x: number; y?: number; z: number }

const STATION_TIPS: { pos: XZ; r: number; tip: TipContent }[] = [
    { pos: PATCH_AT, r: 1.6, tip: { name: 'Rice', desc: 'Wade through gold, ripe rice to harvest it, then carry it to the 🍚 pad at the kitchen line' } },
    { pos: FISH_DROP, r: DROP_REACH, tip: { name: 'Fish for the chefs', desc: 'Drop fish slices here' } },
    { pos: RICE_DROP, r: DROP_REACH, tip: { name: 'Rice for the chefs', desc: 'Drop bags of rice here' } },
];

function stationTip(point: XZ): TipContent | null
{
    if (level.down)
    {
        return cellarTip(point);
    }

    if (!simulation.restaurant.open)
    {
        return null;
    }

    return STATION_TIPS.find(scale => d2xz(point, scale.pos) < scale.r * scale.r)?.tip ?? null;
}

// Their work before the simulation's hands do theirs.
export function beforeHands(dt: number)
{
    drawPlayer();

    if (level.down)
    {
        cellarWork(player.g.position, dt);
    }
}

export function afterPickUp()
{
    for (let i = 0; i < did.picked; i++)
    {
        pick();
    }
}

export function afterPutDown(dt: number)
{
    updPileFull(dt, !level.down && isOnPad(player.g.position));

    for (let i = 0; i < did.put; i++)
    {
        put();
    }

    if (level.down)
    {
        scoop(player.g.position, dt);
    }
}

export function soundPocket()
{
    const { x, y, z } = player.g.position;

    for (let i = 0; i < did.pocketed; i++)
    {
        coin();
        coinsFx(V(x, y + 1.1, z));
    }
}

// What the tip and the Buy button say about what's underfoot.
export function beforePaying(dt: number)
{
    const { under } = upgrades;
    const forSale   = canPay(under);
    setTip(tipHere());
    updBuy({ onTile: forSale, dt, paid: forSale ? under!.paid / under!.cost : 0 });
    updBins(dt);
}

function tipHere(): TipContent | null
{
    if (upgrades.under)
    {
        return viewOf(upgrades.under).tip;
    }

    if (presents.under)
    {
        return PRESENT_TIP;
    }

    return binTip(player.g.position) ?? stationTip(player.g.position);
}

// The tile they've paid into this frame, to draw again with more of it filled.
let paidInto: Payable | null = null;

upgrades.watch.paidPart = on =>
{
    paidInto = on;
    pay(on.paid / on.cost);
    flyBill(on);
};

presents.watch.given = () =>
{
    showPresents();
    save();
};

upgrades.watch.settled = () =>
{
    setTip(null);
    save();
};

function drawPaid()
{
    if (paidInto === presents.tile)
    {
        redrawPresentTile();
    }

    for (const tile of upgrades.lying)
    {
        if (tile === paidInto)
        {
            redrawTile(tile);
        }
    }

    paidInto = null;
}

export function updPlayer(dt: number)
{
    drawPaid();
    drawTiles();
    updLook(dt);
    player.g.rotation.y = player.h;
    animPerson({ person: player.g, moving: player.moving, dt, carrying: player.back.totalCount > 0 });
    footsteps();
    player.back.layout(player.h);
}

let stepsTaken = 0;

function footsteps()
{
    const count2 = player.moving ? Math.floor(player.g.phase / Math.PI) : 0;

    // boards (and the harbor's), or the cellar's packed earth (which sounds much the same), or the ground in its season
    if (count2 > stepsTaken)
    {
        step(level.down || Math.abs(player.g.position.y - FY) < FOOTSTEPS_THRESHOLD || onHarbor(player.g.position) ? 'wood' : current());
    }

    stepsTaken = count2;
}

function flyBill(on: Payable)
{
    if (Math.random() >= BILLS_SHOWN)
    {
        return;
    }

    const { x, y, z } = player.g.position;
    const mesh        = newBill(0);
    mesh.position.set(x, y + 0.75, z);
    scene.add(mesh);
    fly({ object: mesh, toFn: () => V(on.x, (on.y ?? FY) + 0.05, on.z), dur: 0.22, arc: 0.6, done: () => scene.remove(mesh) });
}
