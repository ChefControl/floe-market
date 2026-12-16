import type { Mesh, Vector3 } from 'three';
import { cargoOf } from '../../src/cargo';
import type { Counter } from '../../src/counters';
import type { Holder } from '../../src/holder';
import { nearestFish as nearest } from '../../src/ecs/fishing';
import { landedIn } from '../../src/ecs/goods';
import type { Chef } from '../../src/ecs/kitchen';
import type { loadGame } from '../helpers';

const SAVE_KEY = 'floe-market-v1';

export type Game = Awaited<ReturnType<typeof loadGame>>;

interface Walking { g: { position: Vector3 }; h: number }

export async function gameReader(game: Game, luck: { draws: number })
{
    const { currentFight } = await import('../../src/fight');
    const { waiters }      = await import('../../src/garden');

    return {
        now: () => ({
            draws:      luck.draws,
            money:      [game.wallet.money, game.wallet.inFlight, game.wallet.best],
            stage:      [game.layout.stage.n, game.layout.level.down],
            player:     [...place(game.player), game.player.held, goods(game.player.back)],
            runners:    game.runner.runners.map(runner => [...runner.g.position.toArray(), runner.pose.h, runner.job.state, runner.job.bags, runner.job.t, runner.job.wait, goods(runner.back)]),
            farm:       farm(game),
            fishing:    [game.fishing.filletsInProgress(), nearestFish(game)],
            stocks:     [game.stations.pile, game.restaurant.fishTray, game.restaurant.ricePot, game.restaurant.servingPass, game.restaurant.register].map(goods),
            counters:   game.counters.COUNTERS.map(counter),
            restaurant: restaurant(game),
            waiters:    waiters.map(waiter => [...waiter.g.position.toArray(), waiter.waiter.h, waiter.waiter.state, goods(waiter.tray)]),
            cellar:     currentFight(),
        }),
        saved: () => savedGame(game),
    };
}

function place(walker: Walking)
{
    return [...walker.g.position.toArray(), walker.h];
}

function goods(holder: Holder)
{
    return { landed: holder.items.map(nameOf), flying: holder.inbound.map(nameOf) };
}

function nameOf(mesh: Mesh): unknown
{
    const { kind, value, mush } = cargoOf(mesh);

    if (mush)
    {
        return [kind, value, mush];
    }

    return kind === 'plate' || kind === 'bill' ? value : kind;
}

function nearestFish(game: Game)
{
    const fish = nearest(game.simulation.fishing, game.stations.PAD);

    return fish && game.fishing.viewOf(fish).g.position.toArray();
}

function farm(game: Game)
{
    const farmer = game.rice.riceFarmer();
    const porter = game.rice.ricePorter();

    return {
        stack:  goods(game.rice.fieldStack),
        crops:  game.simulation.farm.cells.map(cell => [cell.grow, cell.taken]),
        farmer: farmer && [...farmer.g.position.toArray(), farmer.worker.h, farmer.worker.state, farmer.worker.t],
        porter: porter && [...porter.g.position.toArray(), porter.worker.h, porter.worker.state, porter.worker.t, porter.worker.wait, goods(porter.back)],
    };
}

function counter(shop: Counter)
{
    return {
        stock:     goods(shop.stock),
        cash:      goods(shop.cash),
        timers:    [shop.trading.spawnT, shop.trading.passT, shop.trading.serveT],
        customers: shop.trading.queue.map(customer => [customer.x, 0, customer.z, customer.h, customer.want, customer.got, customer.wait, customer.held]),
    };
}

function restaurant(game: Game)
{
    const { restaurant: floor } = game.simulation;

    return {
        belt:   [floor.belt.offset, floor.belt.t, game.restaurant.beltSlots.map(slot => slot.totalCount > 0)],
        chefs:  floor.chefs.map(chef => [chef.state, chef.t, tossedTo(chef)]),
        diners: floor.diners.map(diner => [...game.diners.viewOf(diner).g.position.toArray(), diner.h, diner.state, diner.want, diner.bill, diner.wait, diner.coming, landedIn(diner.table) - (diner.state === 'eat' ? 1 : 0)]),
    };
}

const onBoard = new Map<Chef, number>();

// How many things have landed for what they're making, or had for the last one.
function tossedTo(chef: Chef)
{
    if (chef.state === 'fetch' || chef.state === 'slice')
    {
        onBoard.set(chef, landedIn(chef.board));
    }

    return onBoard.get(chef) ?? 0;
}

function savedGame(game: Game): unknown
{
    game.saveMod.save();

    return { ...JSON.parse(localStorage.getItem(SAVE_KEY)!), savedAt: 0 };
}
