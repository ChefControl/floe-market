// Who stands behind whom at the counters: never twins, and seldom in purple.
import { describe, expect, it } from 'vitest';
import type { CustomerView } from '../src/counters';
import { colourBehind, PARKAS, PURPLES } from '../src/parkas';
import { crowd, crowdStyle, isSameHat, type Style } from '../src/wardrobe';
import { bought, loadGame, MARKET } from './helpers';

const ROLLS = 1000;
const HATS  = ['winter', 'spring', 'summer', 'fall'] as const;
const DYES  = ['winterC', 'springC', 'fallC'] as const;

const rolls   = Array.from({ length: ROLLS }, (_, i) => i / ROLLS);
const behind  = (front?: number) => rolls.map(roll => colourBehind(front, roll));
const countOf = (colours: number[], wanted: number[]) => colours.filter(colour => wanted.includes(colour)).length;
const sameHat = (style: Style, front: Style) => [...HATS.filter(season => isSameHat(style[season], front[season])), ...DYES.filter(dye => style[dye] === front[dye])];

describe('the colour a newcomer gets', () =>
{
    it('is any but the one in front, and never the other purple behind a purple', () =>
    {
        expect(new Set(behind())).toEqual(new Set(PARKAS));

        for (const front of PARKAS)
        {
            const same = PURPLES.includes(front) ? PURPLES : [front];
            expect(new Set(behind(front))).toEqual(new Set(PARKAS.filter(colour => !same.includes(colour))));
        }
    });

    it('is purple half as often as any other colour, whoever is in front', () =>
    {
        const [yellow, green] = PARKAS.filter(colour => !PURPLES.includes(colour));

        for (const front of [undefined, yellow])
        {
            const colours = behind(front);
            expect(countOf(colours, PURPLES) / countOf(colours, [green])).toBeCloseTo(0.5, 1);
        }
    });
});

describe('the hat a newcomer gets', () =>
{
    it('is never the one in front of them, nor its colour, in any season, and all of them still turn up', () =>
    {
        const line = [crowd()];

        for (let i = 0; i < ROLLS; i++)
        {
            line.push(crowd(line[i]));
            expect(sameHat(line[i + 1], line[i])).toEqual([]);
        }

        const worn = (season: typeof HATS[number]) => new Set(line.map(style => style[season]));
        expect(HATS.map(worn)).toEqual([
            new Set(['hood', 'bobble', 'earmuffs', 'trapper']), new Set(['cap', 'band', 'bare']), new Set(['shades', 'sunhat', 'straw']), new Set(['bobble', 'beret', 'flatcap']),
        ]);
    });

    it('takes both straw hats for one, and bare heads for no hat at all', () =>
    {
        expect(isSameHat('straw', 'sunhat')).toBe(true);
        expect(isSameHat('bare', 'bare')).toBe(false);
        expect(isSameHat('shades', 'shades')).toBe(false);
    });

    it('leaves the rest of them as it was', () =>
    {
        const front = crowdStyle(1);

        for (let count = 2; count < ROLLS; count++)
        {
            const { height, eyes, mouth, shoes, skin } = crowdStyle(count);
            expect(crowdStyle(count, front)).toMatchObject({ height, eyes, mouth, shoes, skin });
        }
    });
});

const FULL_LINE = 6;
const TICK      = 0.05;

const TIME_LIMIT = 60_000;

function expectNoTwins(line: CustomerView[])
{
    for (const [i, { driver, g: group, paint }] of line.entries())
    {
        const wearer = driver ?? group as NonNullable<typeof driver>;
        const front  = line[i - 1];

        if (front)
        {
            const ahead = front.driver ?? front.g as typeof wearer;
            expect(wearer.color).not.toBe(ahead.color);
            expect(sameHat(wearer.style, ahead.style)).toEqual([]);
            expect(paint === undefined || paint !== front.paint).toBe(true);
        }
    }
}

it('at the stall and on the road nobody looks like the one in front', async () =>
{
    const game         = await loadGame({ tiles: bought(...MARKET) });
    const { C1, SLED } = game.counters;

    for (let i = 0; i < FULL_LINE; i++)
    {
        C1.trading.spawnT = SLED.trading.spawnT = 0;
        game.run(TICK);
    }

    const [people, sleds] = [C1, SLED].map(({ trading }) => trading.queue.map(game.counters.viewOf));
    expect(people).toHaveLength(C1.trading.plan.maxQueue);
    expect(sleds).toHaveLength(SLED.trading.plan.maxQueue);
    expect(sleds.every(({ paint }) => paint !== undefined)).toBe(true);
    expectNoTwins(people);
    expectNoTwins(sleds);
}, TIME_LIMIT);
