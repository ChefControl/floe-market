// The lessons in the simulation alone: which one is up, and when it is learnt.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openCellar } from '../../src/ecs/cellar';
import { BIN_PADS, LADDER_FOOT } from '../../src/ecs/cellarPlan';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, total } from '../../src/ecs/goods';
import { isComplete, learn, learntNow, loadLessons, seeLesson } from '../../src/ecs/lessons';
import { COUNTER_DROP, PAD, PILE } from '../../src/ecs/marketPlan';
import { buyLevel, give } from '../../src/ecs/purchase';
import { upgradeOf } from '../../src/ecs/upgrades';
import { IDLE } from './idle';

const TICK   = 1 / 60;
const MARKET = ['fish', 'pick', 'sell', 'cash', 'buy', 'shop', 'harpoon'];

let game: Game;
let told: string[];

beforeEach(() =>
{
    game = createGame(() => 0.5);
    told = [];
    game.lessons.watch = { completed: stage => told.push(`completed ${stage}`), saving: ({ name }) => told.push(`saving for ${name}`) };
});

afterEach(() => game.stop());

const now = () => game.lessons.now?.id ?? null;

function run(seconds: number, input: Partial<typeof IDLE> = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { ...IDLE, ...input });
    }
}

function runUntil(isDone: () => boolean)
{
    for (let i = 0; i < 90 / TICK && !isDone(); i++)
    {
        game.tick(TICK, IDLE);
    }

    expect(isDone()).toBe(true);
}

const standAt = ({ x, z }: { x: number; z: number }) => Object.assign(game.player, { x, z });

describe('the lessons', () =>
{
    it('follow a new player round the market, from the first fish to the first upgrades', () =>
    {
        run(0.1);
        expect(now()).toBe('fish');
        standAt(PAD);
        runUntil(() => now() === 'pick');
        runUntil(() => total(game.stores.pile) >= 3);
        standAt(PILE);
        runUntil(() => now() === 'sell');
        standAt(COUNTER_DROP);
        runUntil(() => now() === 'cash');
        standAt(game.tills.counter.at);
        runUntil(() => learntNow(game.lessons).includes('cash'));
        expect(told).toEqual(['saving for Bigger arms']);
        expect(now()).toBe(null);
        game.wallet.money = 1000;
        run(0.1);
        expect(now()).toBe('buy');
        const pack = upgradeOf(game.upgrades, 'pack');
        pack.paid = pack.cost;
        give(game, pack);
        run(0.1);
        expect(now()).toBe('shop');
        buyLevel(game, 'fillets');
        run(0.1);
        expect(now()).toBe('harpoon');
        give(game, upgradeOf(game.upgrades, 'turret'));
        run(0.1);
        expect(learntNow(game.lessons)).toEqual(MARKET);
        expect(told.filter(line => line.startsWith('completed'))).toEqual(['completed 1']);
        expect(isComplete(game.lessons, 1)).toBe(true);
        expect(isComplete(game.lessons, 3)).toBe(false);
    });

    it('count as learnt what an older save has already done, and nothing it has not', () =>
    {
        loadLessons(game, null);
        expect(learntNow(game.lessons)).toEqual([]);
        upgradeOf(game.upgrades, 'pack').paid = 5;
        loadLessons(game, null);
        expect(learntNow(game.lessons)).toEqual(['fish', 'pick', 'sell', 'cash', 'buy', 'harpoon']);
    });

    it('keep to the ones there are, in their own order, whatever a save says', () =>
    {
        loadLessons(game, ['sell', 'nonsense', 'fish', 7, 'arrive']);
        expect(learntNow(game.lessons)).toEqual(['fish', 'sell', 'arrive']);
    });
});

describe("the cellar's lessons", () =>
{
    beforeEach(() =>
    {
        learn(game.lessons, MARKET);
        game.places.stage.n = 3;
        openCellar(game.cellar);
        Object.assign(game.player, LADDER_FOOT);
    });

    const below = { upstairs: false, away: true };

    it('wait till they are down there', () =>
    {
        game.places.level.down = false;
        run(0.1, below);
        expect(now()).toBe(null);
        game.places.level.down = true;
        run(0.1, below);
        expect(now()).toBe('arrive');
    });

    it('count a card as read only once they have moved and had it in view', () =>
    {
        game.places.level.down = true;
        run(0.1, below);
        seeLesson(game.lessons, game.player, 20);
        run(0.1, below);
        expect(now()).toBe('arrive');
        game.player.x += 1;
        seeLesson(game.lessons, game.player, 20);
        run(0.1, below);
        expect(now()).toBe('bins');
    });

    it('send them to the tray, the machine and the other tray as their hands fill', () =>
    {
        game.places.level.down = true;
        learn(game.lessons, ['arrive', 'bins']);
        run(0.1, below);
        const at = () => game.lessons.now!.at(game, game.lessons.progress)!;
        expect(at()).toMatchObject({ x: BIN_PADS.rice.x, z: BIN_PADS.rice.z });

        for (let i = 0; i < 4; i++)
        {
            addGoods({ world: game.world, stock: game.hands.arms, cargo: { kind: 'rice', value: 0 } });
        }

        expect(now()).toBe('prep');
        expect(at()).not.toMatchObject({ x: BIN_PADS.rice.x, z: BIN_PADS.rice.z });
    });
});
