// Mr. Fugu's offer in the simulation alone: when he knocks, when he comes up, and what becomes of each answer.
import { beforeEach, describe, expect, it } from 'vitest';
import { HATCH_AT } from '../../src/ecs/floorPlan';
import { createGame, type Game } from '../../src/ecs/game';
import { answerOffer, GOES, isTaken, loadAnswer, putOffOffer, STAND_AT } from '../../src/ecs/offer';
import { give } from '../../src/ecs/purchase';
import { upgradeOf } from '../../src/ecs/upgrades';
import { bought } from '../saves';
import { IDLE } from './idle';
import { Playing, RESTAURANT } from './playing';

const TICK = 1 / 60;
const FAR  = { x: HATCH_AT.x - 6, z: HATCH_AT.z };

let game: Game;
let told: string[];

beforeEach(() =>
{
    game = createGame(() => 0.5);
    told = [];
    game.offer.watch = { called: () => told.push('called'), comes: how => told.push(how), gone: () => told.push('gone') };
    game.places.stage.n = 2;
});

function run(seconds: number, input: Partial<typeof IDLE> = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { ...IDLE, ...input });
    }
}

const walkTo = (spot: { x: number; z: number }) => Object.assign(game.player, spot);

function buildRestaurant()
{
    for (const upgrade of game.upgrades.all)
    {
        if (upgrade.stage <= 2 && !upgrade.gold && !upgrade.always)
        {
            give(game, upgrade, { silent: true });
        }
    }
}

function meetHim()
{
    buildRestaurant();
    walkTo(FAR);
    run(0.1);
    walkTo(HATCH_AT);
    run(0.1);
}

function tell(answer: 1 | 2)
{
    run(STAND_AT);
    answerOffer(game.offer, answer);
    run(GOES.deal + TICK);
}

describe("Mr. Fugu's offer", () =>
{
    it('waits for the restaurant to be built, then for the player to come near, and holds them', () =>
    {
        walkTo(HATCH_AT);
        run(0.2);
        expect(told).toEqual([]);
        meetHim();
        expect(told).toEqual(['called', 'first']);
        expect(game.offer.isPlaying).toBe(true);
        expect(game.player.holds.size).toBe(1);
    });

    it('does not come up while something else has their attention', () =>
    {
        buildRestaurant();
        walkTo(FAR);
        run(0.1);
        walkTo(HATCH_AT);
        run(0.5, { listening: () => false });
        expect(told).toEqual(['called']);
        run(0.1);
        expect(told).toEqual(['called', 'first']);
    });

    it('comes up again after a no, once they have walked off and stand right on the hatch', () =>
    {
        meetHim();
        tell(1);
        expect(told).toEqual(['called', 'first', 'gone']);
        expect(game.player.holds.size).toBe(0);
        run(2);
        walkTo(FAR);
        run(0.1);
        walkTo(HATCH_AT);
        run(0.5);
        expect(told).toHaveLength(3);
        run(0.5);
        expect(told).toEqual(['called', 'first', 'gone', 'again']);
    });

    it('stays made: a deal is not undone by a later no, and opens what it was for', () =>
    {
        expect(game.upgrades.offerTaken()).toBe(false);
        meetHim();
        run(STAND_AT);
        answerOffer(game.offer, 2);
        answerOffer(game.offer, 1);
        run(GOES.deal);
        expect(isTaken(game.offer)).toBe(true);
        expect(game.upgrades.offerTaken()).toBe(true);
        walkTo(FAR);
        run(0.1);
        walkTo(HATCH_AT);
        run(3);
        expect(told).toEqual(['called', 'first', 'gone']);
    });

    it('keeps knocking when he is told not now, and hears nothing while he is not up', () =>
    {
        answerOffer(game.offer, 2);
        expect(game.offer.answer).toBe(0);
        meetHim();
        answerOffer(game.offer, 2); // still on his way up
        expect(game.offer.answer).toBe(0);
        run(STAND_AT);
        putOffOffer(game.offer);
        run(GOES.later + TICK);
        expect([game.offer.isPlaying, game.offer.isWaiting, game.offer.answer]).toEqual([false, true, 0]);
    });

    it('a buy-in paid before he has gone starts the next stage, and the player can walk once he has', () =>
    {
        meetHim();
        run(STAND_AT);
        answerOffer(game.offer, 2);
        give(game, upgradeOf(game.upgrades, 'dohyo'));
        const { holds } = game.player;
        run(TICK);
        expect([holds.has('offer'), holds.has('stage')]).toEqual([true, true]);
        run(GOES.deal + TICK);
        // at once, though the stage is still changing round them
        expect([holds.size, game.show.now !== null || game.places.level.down]).toEqual([0, true]);
        run(6);
        expect(holds.size).toBe(0);
    });

    it('holds the world up only until he has gone', () =>
    {
        meetHim();
        tell(2);
        const { t: time } = game.season;
        run(1);
        expect(game.season.t).toBeGreaterThan(time);
    });

    it('a deal is still made in a game opened again: he stays away, and the way down is for sale', () =>
    {
        const play = new Playing({ tiles: bought(...RESTAURANT), fugu: 2 });
        play.stand(FAR);
        play.run(0.1);
        play.stand(HATCH_AT);
        play.run(3);
        expect([play.game.player.holds.size, play.forSale().includes('dohyo')]).toEqual([0, true]);
        const { x, z } = play.tile('dohyo');
        expect(Math.hypot(x - HATCH_AT.x, z - HATCH_AT.z)).toBeLessThan(3.5);
    });

    it('never comes in a game with no stage 3 to offer', () =>
    {
        game.offer.isOpen = false;
        meetHim();
        run(3);
        expect(told).toEqual([]);
    });

    it('reads any number a save has as one of the three answers', () =>
    {
        for (const [saved, answer] of [[-3, 0], [0, 0], [1, 1], [1.9, 1], [2, 2], [7, 2]])
        {
            loadAnswer(game.offer, saved);
            expect(game.offer.answer).toBe(answer);
        }
    });
});
