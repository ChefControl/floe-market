// The cooking game at the pot in the simulation alone, with nothing to draw it.
import { beforeEach, describe, expect, it } from 'vitest';
import { setFight } from '../../src/ecs/cellar';
import { LADDER_FOOT, POT, POT_PAD } from '../../src/ecs/cellarPlan';
import { cutNow, endPour, isAtPot, leaveShow, openShow, startCooking, startPour, starsOf, STEPS, stirRound, takeLadle, throwNow, totalStars } from '../../src/ecs/cooking';
import { CLEAN, GOOD, LINES } from '../../src/ecs/cookingPlan';
import { simmer, toKnife } from '../../src/ecs/cookingSteps';
import { blank } from '../../src/ecs/fightRecord';
import { createGame, type Game } from '../../src/ecs/game';
import { IDLE } from './idle';

const TICK = 1 / 60;

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
    game.places.stage.n = 3;
    game.places.level.down = true;
    setFight(game.cellar, blank());
    Object.assign(game.player, POT_PAD);
});

const show = () => game.cooking.show!;
const step = () => STEPS[show().i];

function tick(ticks = 1)
{
    for (let i = 0; i < ticks; i++)
    {
        game.tick(TICK, IDLE);
    }
}

function playUntil(isDone: () => boolean, act: () => void = () =>
{})
{
    for (let i = 0; i < 60 / TICK && !isDone(); i++)
    {
        act();
        tick();
    }

    expect(isDone()).toBe(true);
}

function begin()
{
    expect(openShow(game.cooking)).toBe(true);
    playUntil(() => show().phase === 'intro');
    startCooking(game.cooking);
}

// Cuts as each line comes under the knife.
function cutWell()
{
    playUntil(() => step() !== 'Cut', () =>
    {
        const { cut } = show();

        if (LINES.some((_, line) => cut.got[line] < 0 && Math.abs(toKnife(cut, line)) < 0.01))
        {
            cutNow(game.cooking);
        }
    });
}

const throwWell = () => playUntil(() => step() !== 'Throw', () => throwNow(game.cooking, POT));

function seasonWell()
{
    playUntil(() => step() !== 'Season', () =>
    {
        const { season } = show();

        if (season.levels[season.i] >= season.lines[season.i] - 0.01)
        {
            endPour(game.cooking);
        }
        else
        {
            startPour(game.cooking);
        }
    });
}

function stirWell()
{
    playUntil(() => show().phase === 'result', () =>
    {
        takeLadle(game.cooking, POT);
        stirRound(game.cooking, simmer(show().stir) * Math.PI * 3.2 * TICK);
    });
}

describe('the cooking game', () =>
{
    it('is played from start to end for its stars and its bonus, and no time goes by in the cellar meanwhile', () =>
    {
        expect(isAtPot(game.cooking)).toBe(true);
        const { fight } = game.cellar;
        const before    = fight.t;
        begin();
        cutWell();
        expect(starsOf(show(), 0)).toBe(3);
        throwWell();
        seasonWell();
        stirWell();
        expect(totalStars(show())).toBeGreaterThanOrEqual(11);
        expect(show().prize!.pct).toBeGreaterThan(0);
        expect(fight.bonus.t).toBeGreaterThan(0);
        expect(fight.show).toBe(null);
        expect(game.cellar.counts.shows).toBe(1);
        expect(fight.t).toBe(before);
        leaveShow(game.cooking);
        playUntil(() => !game.cooking.show);
        // not again while the bonus lasts
        expect(openShow(game.cooking)).toBe(false);
    });

    it('scores a cut by how near the line it comes down', () =>
    {
        // How far past each line they cut.
        const late = [0, CLEAN + 0.006, GOOD + 0.006, 0, 0];
        begin();
        playUntil(() => step() !== 'Cut', () =>
        {
            const { cut } = show();

            if (LINES.some((_, line) => cut.got[line] < 0 && toKnife(cut, line) <= -late[line]))
            {
                cutNow(game.cooking);
            }
        });
        expect(show().run.got[0]).toEqual([1, 0.6, 0.2, 1, 1]);
    });

    it('earns nothing from a step the player lets go by', () =>
    {
        begin();
        playUntil(() => step() !== 'Cut');
        expect(starsOf(show(), 0)).toBe(0);
        expect(show().run.got[0]).toEqual(LINES.map(() => 0));
    });

    it('lands what is in the air as they leave, and carries on from there', () =>
    {
        begin();
        cutWell();
        playUntil(() => show().toss.doing === 'fly', () => throwNow(game.cooking, POT));
        leaveShow(game.cooking);
        playUntil(() => !game.cooking.show);
        expect(game.cellar.fight.show).toMatchObject({ step: 1 });
        expect(game.cellar.fight.show!.got[1]).toEqual([1]);

        // and the same from a save
        setFight(game.cellar, structuredClone(game.cellar.fight));
        begin();
        expect(step()).toBe('Throw');
        expect(show().toss.i).toBe(1);
    });

    it('takes nothing from a hand on the wrong step, or from a spoon that is not in the soup', () =>
    {
        begin();
        expect(startPour(game.cooking)).toBe(false);
        expect(takeLadle(game.cooking, POT)).toBe(false);
        throwNow(game.cooking, POT);
        expect(show().run.got[1]).toEqual([]);
        cutWell();
        throwWell();
        seasonWell();
        playUntil(() => step() === 'Stir' && show().phase === 'play');
        expect(takeLadle(game.cooking, LADDER_FOOT)).toBe(false);
        tick(120);
        expect(show().stir.got).toEqual([0, 0]);
    });
});
