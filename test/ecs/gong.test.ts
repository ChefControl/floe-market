// The gong, its coin, the bins and the little rooms in the simulation alone, with nothing to draw them.
import { beforeEach, describe, expect, it } from 'vitest';
import { BIN_SPOTS, binNear, throwAway } from '../../src/ecs/bins';
import { setFight } from '../../src/ecs/cellar';
import { GONG, GONG_PAD } from '../../src/ecs/cellarPlan';
import { CLOSE } from '../../src/ecs/closeness';
import { blank } from '../../src/ecs/fightRecord';
import { CELLAR_Y, DEN, LOO, type StageN } from '../../src/ecs/floorPlan';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods } from '../../src/ecs/goods';
import { putCoinAway, READY, SAYS, strikeGong } from '../../src/ecs/gong';
import { IDLE } from './idle';

const TICK = 1 / 60;

let game: Game;

function goBelow(eddie: { boss: number; cut: number; caught: boolean })
{
    game.places.stage.n = 3;
    game.places.level.down = true;
    const fight = { ...blank(), beaten: 2, practice: false, sparred: true };
    Object.assign(fight.den, { book: true, way: true, door: true, eddie, met: { eddie: true, harry: true, tommy: true } });
    setFight(game.cellar, fight);
    Object.assign(game.player, { x: GONG_PAD.x, y: CELLAR_Y, z: GONG_PAD.z });
}

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

function run(seconds: number, { isBuying = false } = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { ...IDLE, buying: () => isBuying });
    }
}

const FIXED   = { boss: 2, cut: 3, caught: false };
const NOTHING = { boss: -1, cut: 0, caught: false };

describe('the gong', () =>
{
    it('calls the boss in, and knocks the player back a step', () =>
    {
        goBelow(NOTHING);
        expect(strikeGong(game, { isHurried: false })).toBe(true);
        expect(game.gong.coin).toBe(null);
        run(0.5);
        expect(game.player.z).toBeCloseTo(GONG_PAD.z + 0.3);
        expect(Math.abs(game.player.h)).toBeCloseTo(Math.PI);
        expect(GONG.z).toBeLessThan(game.player.z);
        expect(strikeGong(game, { isHurried: false })).toBe(false);
    });

    it('knocks nobody back who strikes it from further off', () =>
    {
        goBelow(NOTHING);
        Object.assign(game.player, { x: GONG_PAD.x + 2, z: GONG_PAD.z + 1 });
        const { x, z } = game.player;
        strikeGong(game, { isHurried: false });
        expect(game.gong.knock).toBe(null);
        expect(game.player).toMatchObject({ x, z });
    });

    it('tosses a coin over a fix, which stays up till it has been read', () =>
    {
        goBelow(FIXED);
        strikeGong(game, { isHurried: false });
        expect([...game.player.holds]).toEqual(['coin']);
        run(1);
        run(0.2, { isBuying: true });
        putCoinAway(game);
        expect(game.gong.coin).not.toBe(null);
        run(READY);
        expect(game.gong.coin).not.toBe(null);
        run(0.1, { isBuying: true });
        expect(game.gong.coin).toBe(null);
        expect(game.player.holds.size).toBe(0);
    });

    it('has it land at once for a player who prefers less motion', () =>
    {
        goBelow(FIXED);
        strikeGong(game, { isHurried: true });
        expect(game.gong.coin!.t).toBe(SAYS);
        run(READY - SAYS + 0.1);
        putCoinAway(game);
        expect(game.gong.coin).toBe(null);
    });
});

describe('the bins', () =>
{
    it('are there from their own stage on, on their own floor', () =>
    {
        const market = BIN_SPOTS[0];
        const below  = BIN_SPOTS[BIN_SPOTS.length - 1];
        const at     = (stage: StageN, { down }: { down: boolean }) => ({ ...game.places, stage: { n: stage }, level: { down } });
        expect(binNear(at(1, { down: false }), market)).toBe(market);
        expect(binNear(at(3, { down: true }), market)).toBe(null);
        expect(binNear(at(3, { down: false }), below)).toBe(null);
        expect(binNear(at(3, { down: true }), below)).toBe(below);
    });

    it('take everything, and nothing is picked up again till the player steps away', () =>
    {
        const { hands } = game;
        addGoods(hands.arms, { kind: 'fish' });
        addGoods(hands.arms, { kind: 'rice' });
        throwAway(game);
        expect(hands.arms.landed.length).toBe(2); // nowhere near one
        const [bin] = BIN_SPOTS;
        Object.assign(game.player, { x: bin.x, z: bin.z });
        throwAway(game);
        expect(hands.arms.landed.length).toBe(0);
        expect(hands.tossed).toBe(true);
        Object.assign(game.player, { x: 0, z: 0 });
        run(0.1);
        expect(hands.tossed).toBe(false);
    });
});

describe('the little rooms', () =>
{
    const inTheMiddle = ({ x0, x1, z0, z1 }: typeof LOO) => ({ x: (x0 + x1) / 2, y: CELLAR_Y, z: (z0 + z1) / 2 });

    it('shorten the steps taken in them', () =>
    {
        goBelow(NOTHING);
        game.places.found.den = true;

        for (const [room, stride] of [[LOO, CLOSE.restroom], [DEN, CLOSE.club]] as const)
        {
            Object.assign(game.player, inTheMiddle(room));
            run(4);
            expect(game.player.stride).toBe(stride);
        }

        Object.assign(game.player, { x: GONG_PAD.x, z: GONG_PAD.z });
        run(4);
        expect(game.player.stride).toBe(1);
    });
});
