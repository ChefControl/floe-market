// Scenes in the market and the restaurant, the stage changes and the ring.
import { expect, it } from 'vitest';
import { expectSameEveryWay, TIME_LIMIT } from './scene';
import { SCENARIOS } from './scenarios';

const PLAYED = { ...SCENARIOS };

it.each(Object.keys(PLAYED))('%s plays as recorded, without graphics and on other graphics', async name =>
{
    await expectSameEveryWay(name, PLAYED[name]);
    expect.hasAssertions();
}, TIME_LIMIT);
