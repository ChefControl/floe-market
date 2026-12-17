// Scenes at the casino's tables, on the yacht and on the beach.
import { expect, it } from 'vitest';
import { BEACH_SCENARIOS } from './beachScenarios';
import { CASINO_SCENARIOS, MORE_CASINO } from './casinoScenarios';
import { AT_SEA, unusedOf } from './mirror';
import { expectSameEveryWay, TIME_LIMIT } from './scene';
import { YACHT_SCENARIOS } from './yachtScenarios';

const PLAYED = { ...CASINO_SCENARIOS, ...MORE_CASINO, ...BEACH_SCENARIOS, ...YACHT_SCENARIOS };

it.each(Object.keys(PLAYED))('%s plays as recorded, without graphics and on other graphics', async name =>
{
    await expectSameEveryWay(name, PLAYED[name]);
    expect.hasAssertions();
}, TIME_LIMIT);

// Goes by the scenes above, so it's the last one here.
it('gives every command of the player that belongs to these scenes', () => expect(unusedOf(AT_SEA)).toEqual([]));
