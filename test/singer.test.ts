// The singer's look: worn over a Person in place of their own clothes, and taken off again.
import type { Object3D } from 'three';
import { expect, it } from 'vitest';
import { countOf } from './peopleShapes';
import { boxes, withParts } from './madeUpParts';

const last = ({ children }: Object3D) => children[children.length - 1];

async function dressed()
{
    await withParts(boxes('sleeveLeft', 'sleeveRight'));
    const { Person }     = await import('../src/characters');
    const { singerLook } = await import('../src/singer');
    const person         = new Person(0xFF6B4A);
    const before         = person.body.children.length;
    const wear           = singerLook(person);
    const outfit         = [
        person.body.children[before], last(person.arms[0]), last(person.arms[1]), person.grips[1].children[0],
    ];

    return { person, wear, outfit, shown: () => outfit.map(piece => piece.visible) };
}

const NOTHING_ON = [false, false, false, false];
const ALL_ON     = [true, true, true, true];

it("swaps the parka for the singer's outfit and flowers, and back", async () =>
{
    const { person, wear, outfit, shown } = await dressed();
    const { choose }                      = await import('../src/graphics');
    const clothes                         = () => ['coat', 'browsSad', 'whites', 'sleeve', 'toqueBand', 'hand'].map(part => countOf(person, part));
    expect(clothes()).toEqual([1, 0, 0, 2, 0, 0]);
    expect(outfit.slice(1, 3).map(sleeve => sleeve.name)).toEqual(['sleeveLeft', 'sleeveRight']);
    expect(shown()).toEqual(NOTHING_ON);
    choose('low');
    wear(true);
    // only the face, hands, trousers and shoes are the person's: the rest is the outfit's
    expect(clothes()).toEqual([0, 1, 0, 0, 0, 2]);
    expect(shown()).toEqual(ALL_ON);
    choose('high');
    expect(shown()).toEqual(ALL_ON);
    wear(false);
    expect(clothes()).toEqual([1, 0, 0, 2, 0, 0]);
    expect(shown()).toEqual(NOTHING_ON);
});

it('fits a slimmer build, also when that changes between two songs', async () =>
{
    const { person, wear, outfit: [clothes] } = await dressed();
    wear(true);
    expect(clothes.scale.toArray()).toEqual([1, 1, 1]);
    person.restyle(person.color, { ...person.style, woman: true });
    wear(true);
    expect(clothes.scale.x).toBeCloseTo(0.92, 5);
    expect([clothes.scale.y, clothes.scale.z]).toEqual([1, clothes.scale.x]);
});
