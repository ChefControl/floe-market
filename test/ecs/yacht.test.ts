// The yacht's waiter and its restroom in the simulation alone, with nothing to draw them.
import { beforeEach, describe, expect, it } from 'vitest';
import { buyGlass, GLASS_S, glassPrice } from '../../src/ecs/champagne';
import { SHIP, UPPER } from '../../src/ecs/floorPlan';
import { createGame, type Game } from '../../src/ecs/game';
import type { Spot } from '../../src/ecs/marketPlan';
import { CRY, startCry } from '../../src/ecs/restroom';
import { give } from '../../src/ecs/purchase';
import { upgradeOf } from '../../src/ecs/upgrades';
import { BEAT, CRY_PAD, SHAME_PAD, SIT, STALL } from '../../src/ecs/yachtPlan';
import { IDLE } from './idle';

const TICK  = 1 / 60;
const PURSE = 1000;

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
    Object.assign(game.places.casinoBoat, { open: true, docked: true });
    game.wallet.money = PURSE;
});

const waiter = () => game.casino.champagne.waiter;

function run(seconds: number, steer: Spot | null = null)
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { ...IDLE, steer: () => steer });
    }
}

function standAt({ x, z }: Spot)
{
    Object.assign(game.player, { x: SHIP.x + x, y: UPPER, z: SHIP.z + z });
    run(0.1);
}

const meetWaiter = () => standAt({ x: waiter().x + 0.3, z: BEAT.z - 0.5 });

function drink()
{
    buyGlass(game.casino);
    run(GLASS_S + 0.2);
}

describe('the waiter', () =>
{
    it('walks his beat from end to end, with a rest at each', () =>
    {
        const seen = { least: Infinity, most: -Infinity, rests: 0 };

        for (let i = 0; i < 40; i++)
        {
            run(0.5);
            seen.least = Math.min(seen.least, waiter().x);
            seen.most = Math.max(seen.most, waiter().x);
            seen.rests += waiter().isWalking ? 0 : 1;
        }

        expect(seen.least).toBeCloseTo(BEAT.x0, 0);
        expect(seen.most).toBe(BEAT.x1);
        expect(seen.rests).toBeGreaterThan(5);
    });

    it('stops and offers a glass to whoever comes near, unless they turn him down', () =>
    {
        run(2);
        meetWaiter();
        expect(game.casino.champagne.isOffering).toBe(true);
        const { x } = waiter();
        run(1);
        expect(waiter().x).toBe(x);
        game.casino.champagne.watch.card = () => false;
        run(1);
        expect(waiter().x).not.toBe(x);
    });

    it('leaves them be at the restroom door and by the wall', () =>
    {
        for (const pad of [CRY_PAD, SHAME_PAD])
        {
            standAt(pad);
            waiter().x = Math.min(BEAT.x1, pad.x);
            run(0.1);
            expect(game.casino.champagne.isOffering).toBe(false);
        }
    });

    it('sells one glass at a time, and only for the price', () =>
    {
        run(2);
        buyGlass(game.casino);
        expect(game.wallet.money).toBe(PURSE);
        meetWaiter();
        const price = glassPrice(game.casino);
        buyGlass(game.casino);
        buyGlass(game.casino);
        expect(game.wallet.money).toBe(PURSE - price);
        run(GLASS_S + 0.2);
        game.wallet.money = price - 1;
        buyGlass(game.casino);
        expect(game.wallet.money).toBe(price - 1);
        expect(game.casino.champagne.glass).toBe(null);
    });

    it('makes them tipsy with the third glass in a row, not with one they walked away from', () =>
    {
        run(2);
        meetWaiter();
        drink();
        drink();
        expect(game.player.tipsy.left).toBe(0);
        expect(game.casino.champagne.isOneMore).toBe(true);
        buyGlass(game.casino);
        run(1);
        standAt({ x: waiter().x, z: -1.5 });
        expect(game.casino.champagne.glass).toBe(null);
        expect(game.player.tipsy.left).toBe(0);
        meetWaiter();
        drink();
        expect(game.player.tipsy.left).toBeGreaterThan(4);
    });
});

describe('the restroom', () =>
{
    const { x: PAD_X, z: PAD_Z } = CRY_PAD;

    it('has its door shut: nobody walks in', () =>
    {
        give(game, upgradeOf(game.upgrades, 'roulette'), { silent: true });
        standAt(CRY_PAD);
        run(2, { x: 1, z: 0 });
        expect(game.player.x).toBeLessThan(SHIP.x + STALL.x0 - 0.2);
    });

    it('is only for somebody who has lost', () =>
    {
        standAt(CRY_PAD);
        startCry(game);
        expect(game.casino.restroom.isCrying).toBe(false);
    });

    it('takes them in, sits them down, and lets them out with nothing left to cry about', () =>
    {
        game.casino.account.losses.down = 75;
        standAt(CRY_PAD);
        startCry(game);
        expect(game.casino.restroom).toMatchObject({ isCrying: true, lost: 75 });
        expect(game.obstacles.boxes.restroom).toEqual([]);
        run(CRY.shut + 1);
        expect(game.player.x).toBeCloseTo(SHIP.x + SIT.x);
        expect(game.player.y).toBeCloseTo(UPPER + SIT.rise);
        expect([...game.player.holds]).toEqual(['cry']);
        // half way out, they're still between the seat and the pad
        run((CRY.up + CRY.out) / 2 - CRY.shut - 1);
        const isAwayFrom = ({ x, z }: Spot) => Math.hypot(game.player.x - SHIP.x - x, game.player.z - SHIP.z - z) > 0.4;
        expect([isAwayFrom(CRY_PAD), isAwayFrom(SIT)]).toEqual([true, true]);
        run(CRY.done - (CRY.up + CRY.out) / 2 + 0.5);
        expect(game.casino.restroom.isCrying).toBe(false);
        expect(game.casino.account.losses.down).toBe(0);
        expect(game.player.holds.size).toBe(0);
        expect(game.player.x).toBeCloseTo(SHIP.x + PAD_X);
        expect(game.player.z).toBeCloseTo(SHIP.z + PAD_Z);
        expect(game.obstacles.boxes.restroom).toHaveLength(1);
    });

    it('lets them out early when they try to walk, but not on their way in', () =>
    {
        game.casino.account.losses.down = 75;
        standAt(CRY_PAD);
        startCry(game);
        run(1, { x: -1, z: 0 });
        expect(game.casino.restroom.t).toBeCloseTo(1, 1);
        run(2);
        run(TICK * 2, { x: -1, z: 0 });
        expect(game.casino.restroom.t).toBeGreaterThan(CRY.sobbed);
    });
});
