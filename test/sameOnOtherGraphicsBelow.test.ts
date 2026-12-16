// The cellar's scenes, apart from the others so neither file holds too many games at once.
import { expect, it } from 'vitest';
import { CELLAR_SCENARIOS } from './parity/cellarScenarios';
import { expectSameOnOtherGraphics, TIME_LIMIT } from './parity/otherGraphics';
import { MORE_SCENES, SCENE_SCENARIOS } from './parity/sceneScenarios';

const PLAYED = { ...CELLAR_SCENARIOS, ...SCENE_SCENARIOS, ...MORE_SCENES };

it.each(Object.keys(PLAYED))('%s goes the same way on other graphics', async name =>
{
    await expectSameOnOtherGraphics(PLAYED[name]);
    expect.hasAssertions();
}, TIME_LIMIT);
