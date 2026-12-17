// Scenes at the casino's tables, on the yacht and on the beach.
import { expect, it } from 'vitest';
import { BEACH_SCENARIOS } from './beachScenarios';
import { CASINO_SCENARIOS, MORE_CASINO } from './casinoScenarios';
import { AT_SEA, unusedOf } from './mirror';
import { expectSameEveryWay, TIME_LIMIT } from './scene';
import { YACHT_SCENARIOS } from './yachtScenarios';

const RECORDED = { ...CASINO_SCENARIOS, ...BEACH_SCENARIOS, ...YACHT_SCENARIOS };

it.each(Object.keys(RECORDED))('%s plays as recorded, without graphics and on other graphics', async name =>
{
    await expectSameEveryWay(name, RECORDED[name]);
    expect.hasAssertions();
}, TIME_LIMIT);

// Nothing to compare these with but each other.
it.each(Object.keys(MORE_CASINO))('%s plays the same without graphics and on other graphics', async name =>
{
    await expectSameEveryWay(name, MORE_CASINO[name]);
    expect.hasAssertions();
}, TIME_LIMIT);

// Goes by the scenes above, so it's the last one here.
it('gives every command of the player that belongs to these scenes', () => expect(unusedOf(AT_SEA)).toEqual([]));
