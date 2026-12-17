// Each boss against the kitchen a player has by then: the ladder in docs/balance.md.
import { describe, expect, it } from 'vitest';
import { ringGong } from '../../src/ecs/bout';
import { playCellar } from '../../src/ecs/cellarDay';
import { tendPot } from '../../src/ecs/cellarKitchen';
import { BONUS_S, BONUS_TIERS, BOSSES } from '../../src/ecs/cellarNumbers';
import { forecastNight } from '../../src/ecs/forecast';
import { toBeat } from '../../src/ecs/rush';
import { kitchenFor, OPEN_FOR, type Kitchen } from '../reports/kitchens';

const STEP    = 0.05;
const LONGEST = 200;

const [{ pct: PERFECT }] = BONUS_TIERS;

// The rush itself, with the player at the pot all through it. The forecast is only ever the worse of this and helping the crew.
function turnedAtThePot(kitchen: Kitchen, bonus: number)
{
    const { cellar } = kitchenFor(kitchen);
    const { fight }  = cellar;
    fight.bonus = { pct: bonus, t: BONUS_S };
    expect(ringGong(cellar)).toBe(true);

    for (let time = 0; time < LONGEST && !fight.rush!.done; time += STEP)
    {
        playCellar(cellar, STEP);
        tendPot(cellar, fight, STEP);
    }

    expect(fight.rush!.done).toBe(true);

    return fight.rush!.turned;
}

const turnedBy = (kitchen: Kitchen, bonus = 0) => forecastNight(kitchenFor(kitchen).cellar, { bonus })!.turned;

describe('with everything bought that is open for him', () =>
{
    it.each(BOSSES.map((boss, i) => ({ boss, kitchen: OPEN_FOR[i] })))('$boss.name is beaten without the cooking show, and turns them all with a perfect one', ({ boss, kitchen }) =>
    {
        expect(turnedBy(kitchen)).toBeGreaterThanOrEqual(toBeat(boss));
        expect(turnedBy(kitchen, PERFECT)).toBe(boss.crowd);
    });
});

describe('with only the kitchen the boss before him was beaten with', () =>
{
    it.each(BOSSES.slice(1).map((boss, i) => ({ boss, kitchen: { ...OPEN_FOR[i], beaten: i + 1 } })))('$boss.name is out of reach, even with a perfect show', ({ boss, kitchen }) =>
    {
        expect(turnedBy(kitchen, PERFECT)).toBeLessThan(toBeat(boss));
        expect(turnedAtThePot(kitchen, PERFECT)).toBeLessThan(toBeat(boss));
    });
});
