// The lessons in the simulation alone: which one is up, and when it is learnt.
import { beforeEach, describe, expect, it } from 'vitest';
import { openCellar } from '../../src/ecs/cellar';
import { COUNTER_CAP, MACH, POT_CAP, STALL_CAP } from '../../src/ecs/cellarNumbers';
import { BIN_PADS, GONG_PAD, LADDER_FOOT } from '../../src/ecs/cellarPlan';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, total } from '../../src/ecs/goods';
import { prepStep } from '../../src/ecs/lessonFacts';
import { isComplete, learn, learntNow, loadLessons } from '../../src/ecs/lessons';
import { COUNTER_DROP, MARKET_SQUARE, PAD, PILE } from '../../src/ecs/marketPlan';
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
        Object.assign(game.player, MARKET_SQUARE);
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

    it('are all known by a game that is in the restaurant already, with nothing to celebrate', () =>
    {
        game.places.stage.n = 2;
        loadLessons(game, null);
        run(0.1);
        expect([now(), isComplete(game.lessons, 1), told]).toEqual([null, true, []]);
    });

    it('go on from where an older save has got to', () =>
    {
        give(game, upgradeOf(game.upgrades, 'pack'));
        game.wallet.money = 100;
        loadLessons(game, ['fish', 'pick', 'sell', 'cash', 'buy']);
        expect(learntNow(game.lessons)).toEqual(['fish', 'pick', 'sell', 'cash', 'buy']);
        run(0.1);
        expect(now()).toBe('shop');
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

    it('wait till they are down there', () =>
    {
        game.places.level.down = false;
        run(0.1);
        expect(now()).toBe(null);
        game.places.level.down = true;
        run(0.1);
        expect(now()).toBe('arrive');
    });

    it('count a card as read only once they have moved and had it in view', () =>
    {
        game.places.level.down = true;
        run(20);
        expect(now()).toBe('arrive');
        game.player.x -= 1; // (away from the ladder)
        run(20, { sees: () => false });
        expect(now()).toBe('arrive');
        run(10);
        expect(now()).toBe('bins');
    });

    it('send them to the tray, the machine and the other tray as their hands fill', () =>
    {
        game.places.level.down = true;
        learn(game.lessons, ['arrive', 'bins']);
        run(0.1);
        const at = () => game.lessons.now!.at(game, game.lessons.progress)!;
        expect(at()).toMatchObject({ x: BIN_PADS.rice.x, z: BIN_PADS.rice.z });

        for (let i = 0; i < 4; i++)
        {
            addGoods(game.hands.arms, { kind: 'rice', value: 0 });
        }

        expect(now()).toBe('prep');
        expect(at()).not.toMatchObject({ x: BIN_PADS.rice.x, z: BIN_PADS.rice.z });
    });

    it('say how long the next one will be, once all they need is in the machines', () =>
    {
        const { fight } = game.cellar;
        fight.pantry.rice = 4;
        fight.lines.fish.m[0].items = [0.75, 0.5, 0.25, 0];
        expect(prepStep(game)).toMatchObject({ task: 'wait', ing: 'fish', seconds: 0.25 * MACH.fish[0].time });
    });

    it('send them to the gong once the next fight would be won, and not before', () =>
    {
        const { fight } = game.cellar;
        game.places.level.down = true;
        learn(game.lessons, ['arrive', 'bins', 'prep', 'pot', 'bowls', 'fed', 'cook']);
        fight.quiet = false;
        run(0.1);
        const at = () => game.lessons.now!.at(game, game.lessons.progress)!;
        expect(now()).toBe('gong');
        expect(at()).not.toMatchObject({ x: GONG_PAD.x, z: GONG_PAD.z });
        Object.assign(fight, { pot: Array(POT_CAP).fill(false), counter: Array(COUNTER_CAP).fill(false), stall: Array(STALL_CAP).fill(false) });
        run(1.1);
        expect(at()).toMatchObject({ x: GONG_PAD.x, z: GONG_PAD.z });
    });
});
