// Scenes in the cellar and the club, with Mr. Fugu, and the first lessons.
import { expect, it } from 'vitest';
import { CELLAR_SCENARIOS } from './cellarScenarios';
import { BELOW, unusedOf } from './mirror';
import { expectSameEveryWay, TIME_LIMIT } from './scene';
import { MORE_SCENES, SCENE_SCENARIOS } from './sceneScenarios';

const PLAYED = { ...CELLAR_SCENARIOS, ...SCENE_SCENARIOS, ...MORE_SCENES };

it.each(Object.keys(PLAYED))('%s plays as recorded, without graphics and on other graphics', async name =>
{
    await expectSameEveryWay(name, PLAYED[name]);
    expect.hasAssertions();
}, TIME_LIMIT);

// Goes by the scenes above, so it's the last one here.
it('gives every command of the player that belongs to these scenes', () => expect(unusedOf(BELOW)).toEqual([]));
