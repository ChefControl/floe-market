// What the player does where they stand, each frame. How they got there is in src/ecs/player.ts.
import { binTip, mayPick, updBins } from './bin';
import { updBuy } from './buy';
import { scoop } from './chipPiles';
import { cellarTip, cellarWork } from './cellarHands';
import { animPerson } from './characters';
import { COUNTERS } from './counters';
import { updLook } from './customize';
import { tryCatch } from './fishing';
import { coinsFx } from './fx';
import { fly, type Holder } from './holder';
import type { Vector3 } from 'three';
import type { Kind } from './ecs/goods';
import { FIELD_STACK } from './ecs/marketPlan';
import { billValue, newBill } from './items';
import { boost } from './economy';
import { buyHeld } from './input';
import { updPileFull } from './needs';
import { level, onHarbor } from './layout';
import { drawPlayer, facePlayer, player } from './player';
import { givePresents, onPresentTile, PRESENT, redrawPresentTile } from './presents';
import { scene } from './render';
import { DROP_R, FISH_DROP, fishTray, register, REGISTER, RICE_DROP, ricePot, sushi } from './restaurant';
import { field, fieldStack, harvestNear, PATCH_AT, ripeNear } from './rice';
import { save } from './save';
import { current } from './season';
import { coin, pay, pick, put, step } from './sfx';
import { PAD, PILE, pile } from './stations';
import { setTip, type TipContent } from './ui';
import { applyUnlock, locked, redrawTile, visibleTiles, type Tile } from './unlocks';
import { d2xz, FY, V, type XZ } from './util';
import { addMoney, wallet } from './wallet';

const FOOTSTEPS_THRESHOLD            = 0.05;
const PAY_INTO_MATH_RANDOM_THRESHOLD = 0.5;

interface Payable { x: number; y?: number; z: number; cost: number; paid: number; done?: boolean }
interface Drop { pos: XZ; r: number; stock: Holder; kind: Kind }

const CHEF_DROPS: Drop[] = [
    { pos: FISH_DROP, r: DROP_R, stock: fishTray, kind: 'fish' },
    { pos: RICE_DROP, r: DROP_R, stock: ricePot, kind: 'rice' },
];

// (down in the cellar, the player's work is cellarHands.ts's)
const drops = (): Drop[] =>
{
    const collectMap = (): Drop[] =>
    {
        const result = [];

        for (const counter of COUNTERS.filter(counter => counter.enabled && counter.dropPos))
        {
            result.push(({ pos: counter.dropPos!, r: 1.0, stock: counter.stock, kind: 'fish' as const }));
        }

        return result;
    };

    if (level.down)
    {
        return [];
    }

    return sushi.built ? CHEF_DROPS : collectMap();
};

const STATION_TIPS: { pos: XZ; r: number; tip: TipContent }[] = [
    { pos: PATCH_AT, r: 1.6, tip: { name: 'Rice', desc: 'Wade through gold, ripe rice to harvest it, then carry it to the 🍚 pad at the kitchen line' } },
    { pos: FISH_DROP, r: DROP_R, tip: { name: 'Fish for the chefs', desc: 'Drop fish slices here' } },
    { pos: RICE_DROP, r: DROP_R, tip: { name: 'Rice for the chefs', desc: 'Drop bags of rice here' } },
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

// Where cash piles up. A closed counter's cash stays collectable until it's all picked up.
function cashSpots()
{
    // (down in the cellar, chips pile up apart: chipPiles.ts)
    if (level.down)
    {
        return [];
    }

    const collectMap2 = () =>
    {
        const result = [];

        for (const counter of COUNTERS.filter(counter => counter.enabled || counter.cash.totalCount))
        {
            result.push(({ pos: counter.cashPos as XZ, cash: counter.cash }));
        }

        return result;
    };

    const scale = collectMap2();

    if (sushi.built)
    {
        scale.push({ pos: REGISTER, cash: register });
    }

    return scale;
}

export function updPlayer(dt: number)
{
    drawPlayer();
    const point = player.g.position;

    advanceOnFloor();

    const placePlayer = () =>
    {
        for (const scale of cashSpots())
        {
            if (d2xz(point, scale.pos) >= 1.5 * 1.5)
            {
                continue;
            }

            player.tCash -= dt;

            while (player.tCash <= 0 && scale.cash.items.length)
            {
                player.tCash += 0.025;
                const mesh   = scale.cash.take()!;
                const value2 = billValue(mesh);
                wallet.inFlight += value2;
                fly({ object: mesh, toFn:   () => V(point.x, point.y + 0.75, point.z), dur:    0.22, arc:    0.6, done:   () =>
                {
                    scene.remove(mesh);
                    wallet.inFlight -= value2;
                    addMoney(value2);
                    coin();
                    coinsFx(V(point.x, point.y + 1.1, point.z));
                } });
            }

            if (player.tCash < 0)
            {
                player.tCash = 0;
            }
        }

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
                payInto({ on:      PRESENT, dt, redraw:  redrawPresentTile, paidOff: () =>
                {
                    PRESENT.paid = 0;
                    givePresents();
                    save();
                } });
            }
            else if (forSale && buyHeld())
            {
                const tile2 = on!;
                payInto({ on:      tile2, dt, redraw:  () => redrawTile(tile2), paidOff: () =>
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

    function advanceOnFloor()
    {
        if (level.down)
        {
            cellarWork(point, dt);
        }
        else
        {
            upstairsWork(point, dt);
        }

        updPileFull(dt, !level.down && d2xz(point, PAD) < PAD.r * PAD.r);

        // drop fish at the counters, or fish and rice off for the chefs
        player.tDrop -= dt;

        for (const drop of drops())
        {
            if (d2xz(point, drop.pos) >= drop.r * drop.r)
            {
                continue;
            }

            while (player.tDrop <= 0 && drop.stock.hasRoom() && player.back.count(drop.kind))
            {
                player.tDrop += 0.06;
                drop.stock.receive({ mesh: player.back.takeKind(drop.kind)!, dur: 0.25, arc: 0.8 });
                put();
            }
        }

        if (player.tDrop < 0)
        {
            player.tDrop = 0;
        }

        if (level.down)
        {
            scoop(point, dt);
        }
    }
}

function upstairsWork(vector: Vector3, dt: number)
{
    // catch fish on the pad
    const onPad = d2xz(vector, PAD) < PAD.r * PAD.r;
    player.tCatch -= dt;

    if (onPad && player.tCatch <= 0)
    {
        const fish2 = tryCatch(() => V(vector.x, FY + 0.85, vector.z), 'player');

        if (fish2)
        {
            player.tCatch = 0.7 / boost('training');
            facePlayer(Math.atan2(fish2.g.position.x - vector.x, fish2.g.position.z - vector.z));
        }
    }

    // pick up fish slices
    player.tPick -= dt;

    applyPlayer();

    if (field.built)
    {
        if (!fishTray.hasRoom() && player.back.count('fish') && ripeNear(vector))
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

        harvestNear({ point: vector, arms: player.back, dt, take: mayPick({ inside: ripeNear(vector) }) });
    }

    function applyPlayer()
    {
        if (mayPick({ inside: d2xz(vector, PILE) < 1.45 * 1.45 }))
        {
            while (player.tPick <= 0 && player.back.hasRoom() && pile.items.length)
            {
                player.tPick += 0.06;
                player.back.receive({ mesh: pile.take()!, dur: 0.22, arc: 0.7 });
                pick();
            }
        }

        // take bags off the farmer's stack on the path
        if (mayPick({ inside: field.built && d2xz(vector, FIELD_STACK) < 0.9 * 0.9 }))
        {
            while (player.tPick <= 0 && player.back.hasRoom() && fieldStack.items.length)
            {
                player.tPick += 0.06;
                player.back.receive({ mesh: fieldStack.take()!, dur: 0.22, arc: 0.7 });
                pick();
            }
        }

        if (player.tPick < 0)
        {
            player.tPick = 0;
        }
    }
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
function payInto({ on, dt, redraw, paidOff }: { on: Payable; dt: number; redraw: () => void; paidOff: () => void })
{
    const point = player.g.position;
    player.tPay -= dt;
    let paidNow = false;

    addCost();

    if (player.tPay < 0)
    {
        player.tPay = 0;
    }

    if (paidNow && !on.done)
    {
        redraw();
    }

    function addCost()
    {
        while (wallet.money > 0 && player.tPay <= 0 && !on.done)
        {
            player.tPay += 0.03;
            paidNow = true;
            const chunk = Math.min(Math.max(1, Math.ceil(on.cost / 45)), wallet.money, on.cost - on.paid);
            wallet.money -= chunk;
            on.paid += chunk;
            pay(on.paid / on.cost);

            if (Math.random() < PAY_INTO_MATH_RANDOM_THRESHOLD)
            {
                const mesh = newBill(0);
                mesh.position.set(point.x, point.y + 0.75, point.z);
                scene.add(mesh);
                fly({ object: mesh, toFn: () => V(on.x, (on.y ?? FY) + 0.05, on.z), dur: 0.22, arc: 0.6, done: () => scene.remove(mesh) });
            }

            if (on.paid >= on.cost)
            {
                paidOff();
            }
        }
    }
}
