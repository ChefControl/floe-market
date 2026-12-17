// Each boss against the kitchen a player has by then: the ladder in docs/balance.md.
import { describe, expect, it } from 'vitest';
import { BONUS_TIERS, BOSSES } from '../../src/ecs/cellarNumbers';
import { forecastNight } from '../../src/ecs/forecast';
import { toBeat } from '../../src/ecs/rush';
import { kitchenFor, OPEN_FOR, type Kitchen } from '../reports/kitchens';

const [{ pct: PERFECT }] = BONUS_TIERS;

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
    });
});
