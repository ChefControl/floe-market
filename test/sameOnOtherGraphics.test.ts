// The same player and the same luck, drawn in another way: less detail, other looks and slower animations.
import { expect, it } from 'vitest';
import { BEACH_SCENARIOS } from './parity/beachScenarios';
import { CASINO_SCENARIOS, MORE_CASINO } from './parity/casinoScenarios';
import { expectSameOnOtherGraphics, TIME_LIMIT } from './parity/otherGraphics';
import { SCENARIOS } from './parity/scenarios';
import { YACHT_SCENARIOS } from './parity/yachtScenarios';

const PLAYED = { ...SCENARIOS, ...CASINO_SCENARIOS, ...MORE_CASINO, ...BEACH_SCENARIOS, ...YACHT_SCENARIOS };

it.each(Object.keys(PLAYED))('%s goes the same way on other graphics', async name =>
{
    await expectSameOnOtherGraphics(PLAYED[name]);
    expect.hasAssertions();
}, TIME_LIMIT);
