// Fishing in the simulation alone, with nothing to draw it.
import { beforeEach, expect, it } from 'vitest';
import { castLine, filletsComing, fishWithinReach, setUpHarpoon, setUpNet, type Fish } from '../../src/ecs/fishing';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, total } from '../../src/ecs/goods';
import { CAPACITY, HARPOON, PAD } from '../../src/ecs/marketPlan';
import { seeded } from '../setup';
import { IDLE } from './idle';

const TICK     = 1 / 60;
const FAR_AWAY = { x: 0, z: 0 };

let game: Game;

beforeEach(() =>
{
    game = createGame(seeded(5));
});

function run(seconds: number, { calm = false } = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.offer.isPlaying = calm;
        game.tick(TICK, IDLE);
    }
}

function fillPile(fillets: number)
{
    for (let i = 0; i < fillets; i++)
    {
        addGoods(game.stores.pile, { kind: 'fish' });
    }
}

// One fish near the pad, and the rest gone for good.
function leaveOneFish(): Fish
{
    const [fish, ...others] = game.fishing.fish;
    Object.assign(fish, { x: PAD.x, z: -9, state: 'swim' });

    for (const other of others)
    {
        Object.assign(other, { state: 'gone', back: Infinity });
    }

    return fish;
}

it('the player on the pad turns to the nearest fish, and it ends up as three fillets on the pile', () =>
{
    const fish = leaveOneFish();
    Object.assign(game.player, { x: PAD.x, z: PAD.z });
    run(TICK);
    expect([fish.state, filletsComing(game.fishing)]).toEqual(['hooked', 3]);
    expect(Math.abs(game.player.h)).toBeCloseTo(Math.PI, 2);
    run(2);
    expect([fish.state, game.stores.pile.landed.length, filletsComing(game.fishing)]).toEqual(['gone', 3, 0]);
    Object.assign(game.player, FAR_AWAY);
    run(3);
    expect(fish.state).not.toBe('gone');
});

it('when the harpoon and the player both want the last fish, the player gets it and the harpoon tries again soon', () =>
{
    const fish = leaveOneFish();
    Object.assign(game.player, { x: PAD.x, z: PAD.z });
    setUpHarpoon(game.fishing);
    game.fishing.harpoon!.t = 0;
    run(TICK);
    expect(game.fishing.hooks).toMatchObject([{ fish, by: 'player' }]);
    expect(game.fishing.harpoon).toEqual({ t: 0.5, next: null });
});

it('keeps room on the pile for what is still being cut', () =>
{
    Object.assign(game.player, FAR_AWAY);
    fillPile(CAPACITY.pile - 6);
    expect(castLine(game.fishing, PAD, 'player')).not.toBeNull();
    expect(castLine(game.fishing, PAD, 'turret')).not.toBeNull();
    expect(castLine(game.fishing, PAD, 'net')).toBeNull();
    run(4);
    expect(total(game.stores.pile)).toBe(CAPACITY.pile);
});

it('goes on cutting when the pile fills up under the knife', () =>
{
    castLine(game.fishing, PAD, 'player');
    run(1.1);
    expect(game.fishing.block.cuts).toBeGreaterThan(0);
    fillPile(CAPACITY.pile - total(game.stores.pile));
    run(1);
    expect([game.fishing.block.fish, filletsComing(game.fishing)]).toEqual([null, 0]);
    expect(total(game.stores.pile)).toBeGreaterThan(game.stores.pile.cap);
    expect(fishWithinReach(game.fishing, PAD)).toBeNull();
});

it('the harpoon and the net stop during a scene and while the player is away, but a fish in the air still lands', () =>
{
    setUpHarpoon(game.fishing);
    setUpNet(game.fishing);
    game.places.stage.n = 3;
    game.places.level.down = true;
    run(5);
    expect(filletsComing(game.fishing)).toBe(0);
    game.places.stage.n = 1;
    game.places.level.down = false;
    castLine(game.fishing, HARPOON, 'turret');
    run(5, { calm: true });
    expect([game.fishing.hooks.length, game.fishing.block.queue.length, game.fishing.block.fish]).toEqual([0, 1, null]);
    run(5);
    expect(total(game.stores.pile)).toBeGreaterThan(3);
});

it('crew training has the player cast more often', () =>
{
    const castsAfter = (training: number) =>
    {
        let casts = 0;
        game = createGame(seeded(5));
        game.mods.training = training;
        game.fishing.watch.caught = () => casts++;
        Object.assign(game.player, { x: PAD.x, z: PAD.z });
        run(4);

        return casts;
    };

    expect(castsAfter(8)).toBeGreaterThan(castsAfter(0) * 1.4);
});

it('crew training makes the rod, the harpoon and the knife faster', () =>
{
    const filletsAfter = (training: number) =>
    {
        game = createGame(seeded(5));
        game.mods.training = training;
        Object.assign(game.player, { x: PAD.x, z: PAD.z });
        setUpHarpoon(game.fishing);
        run(4);

        return total(game.stores.pile);
    };

    expect(filletsAfter(8)).toBeGreaterThan(filletsAfter(0) * 1.4);
});
