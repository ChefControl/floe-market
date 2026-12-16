// What the player does where they stand, each frame. How they got there is in src/ecs/player.ts.
import { binTip, mayPick, updBins } from './bin';
import { updBuy } from './buy';
import { scoop } from './chipPiles';
import { cellarTip, cellarWork } from './cellarHands';
import { animPerson } from './characters';
import { updLook } from './customize';
import { tryCatch } from './fishing';
import { coinsFx } from './fx';
import { fly } from './holder';
import type { Vector3 } from 'three';
import { DROP_REACH } from './ecs/marketPlan';
import { payPart, restHands, waitToPay, type Price } from './ecs/hands';
import { newBill } from './items';
import { boost } from './economy';
import { buyHeld } from './input';
import { updPileFull } from './needs';
import { level, onHarbor } from './layout';
import { drawPlayer, facePlayer, player } from './player';
import { givePresents, onPresentTile, PRESENT, redrawPresentTile } from './presents';
import { scene } from './render';
import { FISH_DROP, fishTray, RICE_DROP, sushi } from './restaurant';
import { field, harvestNear, PATCH_AT, ripeNear } from './rice';
import { save } from './save';
import { current } from './season';
import { coin, pay, pick, put, step } from './sfx';
import { PAD, pile } from './stations';
import { setTip, type TipContent } from './ui';
import { applyUnlock, locked, redrawTile, visibleTiles, type Tile } from './unlocks';
import { d2xz, FY, V, type XZ } from './util';
import { simulation } from './simulation';
import { wallet } from './wallet';

const FOOTSTEPS_THRESHOLD = 0.05;
const BILLS_SHOWN         = 0.5;

const { hands } = simulation;
const { did }   = hands;

interface Payable extends Price { x: number; y?: number; z: number }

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

    if (!sushi.built)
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
    else
    {
        catchFish(player.g.position, dt);
    }
}

// Catches fish on the pad.
function catchFish(point: Vector3, dt: number)
{
    player.tCatch -= dt;

    if (d2xz(point, PAD) >= PAD.r * PAD.r || player.tCatch > 0)
    {
        return;
    }

    const caught = tryCatch(() => V(point.x, FY + 0.85, point.z), 'player');

    if (caught)
    {
        player.tCatch = 0.7 / boost('training');
        facePlayer(Math.atan2(caught.g.position.x - point.x, caught.g.position.z - point.z));
    }
}

export function afterPickUp(dt: number)
{
    const point = player.g.position;

    for (let i = 0; i < did.picked; i++)
    {
        pick();
    }

    if (!level.down && field.built)
    {
        harvestRice(point, dt);
    }

    updPileFull(dt, !level.down && d2xz(point, PAD) < PAD.r * PAD.r);
}

// Arms full of fish nobody has room for make way for ripe rice.
function harvestRice(point: Vector3, dt: number)
{
    if (!fishTray.hasRoom() && player.back.count('fish') && ripeNear(point))
    {
        const mesh = player.back.takeKind('fish')!;

        if (pile.hasRoom())
        {
            pile.receive({ mesh, dur: 0.6, arc: 3 });
        }
        else
        {
            scene.remove(mesh);
        }
    }

    harvestNear({ point, arms: player.back, dt, take: mayPick({ inside: ripeNear(point) }) });
}

export function afterPutDown(dt: number)
{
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

export function updPlayer(dt: number)
{
    const point = player.g.position;

    const placePlayer = () =>
    {
        // unlock tiles (the ones on this level)
        let on: Tile | null = null;

        advanceGift();

        updLook(dt);
        player.g.rotation.y = player.h;
        animPerson({ person: player.g, moving: player.moving, dt, carrying: player.back.totalCount > 0 });
        footsteps();
        player.back.layout(player.h);

        function advanceGift()
        {
            for (const tile of visibleTiles())
            {
                if (Math.abs((tile.y ?? FY) - point.y) > 2)
                {
                    continue;
                }

                if (Math.abs(point.x - tile.x) < tile.half && Math.abs(point.z - tile.z) < tile.half)
                {
                    on = tile;
                    break;
                }
            }

            player.onTile = on;

            const gift = !on && !level.down && onPresentTile(point);

            const chooseSetTip = (): TipContent | null =>
            {
                if (on)
                {
                    return on.tip;
                }

                if (gift)
                {
                    return PRESENT.tip;
                }

                return binTip(point) ?? stationTip(point);
            };

            setTip(chooseSetTip());
            const forSale = !!on && !locked(on) && !on.done;
            updBuy({ onTile: forSale, dt, paid: forSale ? on!.paid / on!.cost : 0 });
            updBins(dt);

            if (gift)
            {
                payTile({ on:      PRESENT, dt, redraw:  redrawPresentTile, paidOff: () =>
                {
                    PRESENT.paid = 0;
                    givePresents();
                    save();
                } });
            }
            else if (forSale && buyHeld())
            {
                const tile2 = on!;
                payTile({ on:      tile2, dt, redraw:  () => redrawTile(tile2), paidOff: () =>
                {
                    applyUnlock({ id: tile2.id });
                    player.onTile = null;
                    setTip(null);
                    save();
                } });
            }
        }
    };

    placePlayer();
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

// Drains money into a tile while the player holds buy on it; `paidOff` runs when it's paid off.
function payTile({ on, dt, redraw, paidOff }: { on: Payable; dt: number; redraw: () => void; paidOff: () => void })
{
    let paidNow = false;
    waitToPay(hands, dt);

    while (payPart(hands, on, wallet))
    {
        paidNow = true;
        pay(on.paid / on.cost);
        flyBill(on);

        if (on.paid >= on.cost)
        {
            paidOff();
        }
    }

    restHands(hands, 'pay');

    if (paidNow && !on.done)
    {
        redraw();
    }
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
