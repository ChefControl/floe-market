import type { Game } from '../src/ecs/game';
import type { Wallet } from '../src/ecs/money';
import type { CellarRules } from './cellarRules';
import { vi } from 'vitest';
import { resetDom } from './dom';
import { saveText, type SaveFixture } from './saves';
import { Standing } from './standing';

export * from './saves';

export async function overHall()
{
    const { camera } = await import('../src/render');
    const { RING }   = await import('../src/cellar');
    camera.position.set(RING.x, RING.y + 70, RING.z + 45);
    camera.lookAt(RING);
    camera.updateMatrixWorld();
}

export async function resizeTo(width: number, height: number)
{
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('innerHeight', height);
    Object.assign((await import('../src/viewSize')).viewSize, { w: width, h: height });
}

let rules: { next: () => number } | null = null;

// The rules of the game loaded last draw this number from now on.
export function rigLuck(value: number)
{
    rules!.next = () => value;
}

// They draw these numbers next, one each, and then go on as they were.
export function rigNext(...values: number[])
{
    const { next } = rules!;
    const left     = [...values];
    rules!.next = () => left.shift() ?? next();
}

export async function loadGame(save?: SaveFixture | string, opts: { main?: boolean } = {})
{
    vi.resetModules();
    resetDom();
    localStorage.clear();

    if (save)
    {
        localStorage.setItem('floe-market-v1', typeof save === 'string' ? save : saveText(save));
    }

    let frame: FrameRequestCallback | undefined;

    if (opts.main)
    {
        vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
        {
            frame = cb;

            return 1;
        });
        await import('../src/main');
    }

    const game       = await import('../src/game');
    const saveMod    = await import('../src/save');
    const playerMod  = await import('../src/player');
    const stations   = await import('../src/stations');
    const counters   = await import('../src/counters');
    const fishing    = await import('../src/fishing');
    const chefs      = await import('../src/chefs');
    const diners     = await import('../src/diners');
    const runner     = await import('../src/runner');
    const unlocks    = await import('../src/unlocks');
    const walletMod  = await import('../src/wallet');
    const ui         = await import('../src/ui');
    const input      = await import('../src/input');
    const render     = await import('../src/render');
    const items      = await import('../src/items');
    const util       = await import('../src/util');
    const rating     = await import('../src/rating');
    const rice       = await import('../src/rice');
    const restaurant = await import('../src/restaurant');
    const world      = await import('../src/world');
    const layout     = await import('../src/layout');
    const stage      = await import('../src/stage');
    const hall       = await import('../src/hall');
    const farm       = await import('../src/farm');
    const korki      = await import('../src/korki');
    const casino     = await import('../src/casino');
    const shop       = await import('../src/shop');
    const economy    = await import('../src/economy');
    const looks      = await import('../src/looks');
    const shed       = await import('../src/shed');

    if (!opts.main)
    {
        saveMod.load();
    }

    const { player } = playerMod;
    const { wallet } = walletMod;

    const run = (seconds: number, dt = 1 / 60) =>
    {
        for (let time = 0; time < seconds; time += dt)
        {
            game.tick(dt);
        }
    };

    // Advances until `cond` holds; fails the test if it doesn't within `maxSeconds`.
    const runUntil = (cond: () => boolean, maxSeconds = 30, dt = 1 / 60) =>
    {
        for (let time = 0; time < maxSeconds; time += dt)
        {
            if (cond())
            {
                return time;
            }

            game.tick(dt);
        }

        throw new Error(`condition not met within ${maxSeconds}s`);
    };

    const { simulation, luck } = await import('../src/simulation');
    rules = luck;
    const standing    = new Standing(simulation.player, playerMod.placePlayer);
    const placePlayer = (x: number, z: number) => standing.set(x, util.FY, z);

    const play = () =>
    {
        document.querySelector<HTMLButtonElement>('[id$="Ask"]:not([hidden]) .k-main')?.click();
        run(0.05);
    };

    const cashAt = (colors: { cash: { items: readonly import('three').Object3D[] } }) =>
        colors.cash.items.reduce((total, object) => total + items.billValue(object), 0);

    const press = (key: string, type: 'keydown' | 'keyup' = 'keydown') =>
    {
        const event = new KeyboardEvent(type, { key, cancelable: true });
        window.dispatchEvent(event);

        return event;
    };

    const rate = (stars: number) =>
    {
        for (let i = 0; i < rating.WINDOW; i++)
        {
            rating.addReview(stars);
        }
    };

    return {
        game, saveMod, stations, counters, fishing, chefs, diners, runner, unlocks, ui, input, render, items, util,
        rating, rice, restaurant, world, layout, stage, hall, farm, korki, casino, shop, economy, looks, shed,
        player, wallet: wallet as Wallet, simulation: simulation as Game, standing, frame: () => frame,
        run, runUntil, placePlayer, play, cashAt, press, rate,
    };
}

export function fillStall(fight: CellarRules, target?: number)
{
    const state = fight.currentFight();

    while (target === undefined || state.rush!.turned + state.stall.length < target)
    {
        if (!fight.toStall(false))
        {
            break;
        }
    }
}
