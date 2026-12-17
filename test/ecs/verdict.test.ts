// The player's chances at the gong, in a word.
import { expect, it } from 'vitest';
import { BOSSES } from '../../src/ecs/cellarNumbers';
import { verdict } from '../../src/ecs/verdict';

const [boss]   = BOSSES;
const turning  = (turned: number) => ({ turned });
const wordsFor = (turned: number[], crowd: number) => turned.map(fans => verdict({ boss, forecast: turning(fans), crowd }));

it('your chances go by how many the forecast turns of the more than half that beats him', () =>
{
    // a crowd of 220: 111 beat him
    expect(wordsFor([134, 133, 111], 220)).toEqual(['win', 'likelywin', 'likelywin']);
    expect(wordsFor([110, 95, 94, 67, 66, 0], 220)).toEqual(['maybe', 'maybe', 'likelylose', 'likelylose', 'lose', 'lose']);
    // 66 of them kept home: 78 of 154 beat him
    expect(wordsFor([78], 154)).toEqual(['likelywin']);
    // all of them is a sure win, however few
    expect(wordsFor([2], 2)).toEqual(['win']);
});

it('with time to cook it goes by the bonus: maybe if a good pot wins, likely lost if only a perfect one does', () =>
{
    const word = (plain: number, hearty: number, perfect: number) =>
        verdict({ boss, forecast: turning(plain), crowd: 220, cooked: { hearty: turning(hearty), perfect: turning(perfect) } });

    expect([word(134, 140, 150), word(111, 130, 140)]).toEqual(['win', 'likelywin']);
    expect([word(100, 111, 125), word(100, 110, 111), word(100, 105, 110)]).toEqual(['maybe', 'likelylose', 'lose']);
});
