// Scenes in the cellar and the club, with Mr. Fugu, and the first lessons.
import { expect, it } from 'vitest';
import { CELLAR_SCENARIOS } from './cellarScenarios';
import { BELOW, unusedOf } from './mirror';
import { expectSameEveryWay, TIME_LIMIT } from './scene';
import { MORE_SCENES, SCENE_SCENARIOS } from './sceneScenarios';

const RECORDED = { ...CELLAR_SCENARIOS, ...SCENE_SCENARIOS };

it.each(Object.keys(RECORDED))('%s plays as recorded, without graphics and on other graphics', async name =>
{
    await expectSameEveryWay(name, RECORDED[name]);
    expect.hasAssertions();
}, TIME_LIMIT);

// Nothing to compare these with but each other.
it.each(Object.keys(MORE_SCENES))('%s plays the same without graphics and on other graphics', async name =>
{
    await expectSameEveryWay(name, MORE_SCENES[name]);
    expect.hasAssertions();
}, TIME_LIMIT);

// Goes by the scenes above, so it's the last one here.
it('gives every command of the player that belongs to these scenes', () => expect(unusedOf(BELOW)).toEqual([]));
