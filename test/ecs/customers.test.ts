// The customers and drivers in the simulation alone, with nothing to draw them.
import { beforeEach, expect, it } from 'vitest';
import type { CounterName } from '../../src/ecs/counterPlan';
import { closeCounters, type Counter } from '../../src/ecs/customers';
import { MOD, nextCost } from '../../src/ecs/economy';
import { HOUSE_PATH_Z } from '../../src/ecs/floorPlan';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, total } from '../../src/ecs/goods';
import { CAPACITY } from '../../src/ecs/marketPlan';
import { cashIn } from '../../src/ecs/money';
import { IDLE } from './idle';

const TICK    = 1 / 60;
const AT_HOME = { x: 0, z: 0 };
const NEVER   = Infinity;

let game: Game;
let seen: string[];

beforeEach(() =>
{
    game = createGame(() => 0.5);
    seen = [];
    Object.assign(game.trade.watch, {
        came:    () => seen.push('came'), paid:    () => seen.push('paid'), left:    (_: unknown, stars: number | null) => seen.push(`left ${stars}`), gone:    () => seen.push('gone'),
        honked:  () => seen.push('honk'), blasted: () => seen.push('blast'), shoved:  () => seen.push('shoved'),
    });
});

function run(seconds: number, { calm = false, player = AT_HOME }: { calm?: boolean; player?: { x: number; z: number } | null } = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        if (player)
        {
            Object.assign(game.player, player);
        }

        game.offer.isPlaying = calm;
        game.tick(TICK, IDLE);
    }
}

function open(name: CounterName, fish = CAPACITY.counter): Counter
{
    const { counters } = game.trade;

    for (const counter of Object.values(counters))
    {
        counter.till.open = counter === counters[name];
        counter.passT = NEVER;
    }

    for (let i = 0; i < fish; i++)
    {
        addGoods(counters[name].stock, { kind: 'fish' });
    }

    return counters[name];
}

it('a customer comes, is served all they want, pays for it, leaves five stars and goes home', () =>
{
    const counter = open('counter');
    run(1.1);
    const [customer] = counter.queue;
    expect(customer.want).toBe(2);
    counter.spawnT = NEVER;
    run(40);
    expect(seen).toEqual(['came', 'paid', 'left 5', 'gone']);
    expect(cashIn(counter.till.cash)).toBe(2 * counter.price);
    expect(game.reviews).toEqual([5]);
    expect([counter.queue, game.trade.leaving]).toEqual([[], []]);
    expect(customer.hands.isGone).toBe(true);
});

it('out of patience they pay for what they got and leave one star', () =>
{
    const counter = open('counter', 1);
    run(1.1);
    counter.spawnT = NEVER;
    run(counter.plan.patience + 20);
    expect(seen).toContain('left 1');
    expect(cashIn(counter.till.cash)).toBe(counter.price);
});

it('the queue grows no longer than it should, and longer with more marketing', () =>
{
    const counter = open('counter', 0);
    run(30);
    expect(counter.queue).toHaveLength(counter.plan.maxQueue);
    game.mods.marketing = 2;
    run(5);
    expect(counter.queue).toHaveLength(counter.plan.maxQueue + 2);
});

it('with all the marketing there is, fourteen of them queue round the corner, clear of the road', () =>
{
    const counter = open('counter', 0);
    game.mods.marketing = MOD.marketing.max!;
    expect(nextCost(game.mods, 'marketing')).toBeNull();
    run(38);
    expect(counter.queue).toHaveLength(14);
    expect(counter.queue.every(({ arrived }) => arrived)).toBe(true);
    expect(Math.max(...counter.queue.map(({ x }) => x))).toBeLessThan(8);
});

it.each(['counter', 'sled'] as const)('during a scene nobody new comes to the %s and nobody loses patience, but they keep coming up', name =>
{
    const counter = open(name, 0);
    run(1.1);
    const [customer] = counter.queue;
    const { x, z }   = customer;
    run(20, { calm: true });
    expect([counter.queue.length, customer.wait, customer.arrived]).toEqual([1, 0, true]);
    expect([customer.x, customer.z]).not.toEqual([x, z]);
});

it('closing the market sends everybody off with what they have, paid for and without a review', () =>
{
    const counter = open('counter', 1);
    run(9);
    const waiting = counter.queue.length;
    expect(total(counter.queue[0].hands)).toBe(1);
    closeCounters(game.trade);
    expect(counter.queue).toEqual([]);
    expect(game.trade.leaving).toHaveLength(waiting);
    run(1);
    expect(cashIn(counter.till.cash)).toBe(counter.price);
    expect(game.reviews).toEqual([]);
});

it('a driver held up honks, blasts, then gets out, shoves the player off the road and drives on', () =>
{
    const window = open('sled', 0);
    run(1.1);
    window.spawnT = NEVER;
    const [driver] = window.queue;
    Object.assign(game.player, { x: driver.x, z: HOUSE_PATH_Z });
    run(20, { player: null });
    expect(seen).toEqual(['came', 'honk', 'blast', 'blast', 'blast', 'shoved']);
    expect(Math.abs(game.player.x - driver.x)).toBeGreaterThan(1);
    expect([driver.out, driver.held, game.trade.shoving, driver.arrived]).toEqual([null, 0, null, true]);
});

it('a driver goes back to their sled when the player has already stepped off the road', () =>
{
    const window = open('sled', 0);
    run(1.1);
    window.spawnT = NEVER;
    const [driver] = window.queue;
    Object.assign(game.player, { x: driver.x, z: HOUSE_PATH_Z });

    run(12.5, { player: null });
    expect(driver.out).not.toBeNull();
    run(20);
    expect(seen).not.toContain('shoved');
    expect([driver.out, driver.arrived]).toEqual([null, true]);
});

it('a driver is held up until they are as good as at their place', () =>
{
    const window = open('sled', 0);
    run(1.1);
    window.spawnT = NEVER;
    const [driver] = window.queue;
    const { x }    = driver;
    const place    = HOUSE_PATH_Z + 1;
    window.plan = { ...window.plan, place: () => ({ x, z: place }) };

    const isHeldUp = (away: number) =>
    {
        Object.assign(driver, { x, z: place + away });
        Object.assign(game.player, { x, z: HOUSE_PATH_Z });
        run(TICK, { player: null });

        return driver.stopped;
    };

    expect([isHeldUp(0.08), isHeldUp(0.04)]).toEqual([true, false]);
});

it('a driver stops behind one who is held up, and nobody is held up by a player down in the cellar', () =>
{
    const window = open('sled', 0);
    run(11);
    const [first, second] = window.queue;
    Object.assign(first, { x: first.x, z: HOUSE_PATH_Z + 3 });
    Object.assign(second, { x: first.x, z: HOUSE_PATH_Z + 5.5 });
    run(1, { player: { x: first.x, z: HOUSE_PATH_Z } });
    expect([first.stopped, second.stopped, second.held]).toEqual([true, true, 0]);
    Object.assign(game.places.level, { down: true });
    run(0.1, { player: { x: first.x, z: HOUSE_PATH_Z } });
    expect([first.stopped, first.held]).toEqual([false, 0]);
});
