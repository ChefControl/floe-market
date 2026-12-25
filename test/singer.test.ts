// The singer's look: worn over a Person in place of their own clothes, and taken off again.
import { expect, it } from 'vitest';
import { Person } from '../src/characters';
import { choose } from '../src/graphics';
import { singerLook } from '../src/singer';
import { countOf } from './peopleShapes';

it("swaps the parka for the singer's whites and flowers, and back", () =>
{
    const person  = new Person(0xFF6B4A);
    const wear    = singerLook(person);
    const flowers = () => person.grips[1].children.map(bunch => bunch.visible);
    const clothes = () => [countOf(person, 'coat'), countOf(person, 'whites'), countOf(person, 'browsSad')];
    expect(clothes()).toEqual([1, 0, 0]);
    expect(flowers()).toEqual([false, false]);
    choose('low');
    wear(true);
    expect(clothes()).toEqual([0, 1, 1]);
    expect(flowers()).toEqual([true, false]);
    // and on High, the fuller bunch in its place, even while he's worn
    choose('high');
    expect(flowers()).toEqual([false, true]);
    wear(false);
    expect(clothes()).toEqual([1, 0, 0]);
    expect(flowers()).toEqual([false, false]);
});
