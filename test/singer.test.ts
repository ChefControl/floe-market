// The singer's look: worn over a Person in place of their own clothes, and taken off again.
import { type BufferGeometry, Mesh, type Object3D } from 'three';
import { expect, it } from 'vitest';
import { Person } from '../src/characters';
import { choose } from '../src/graphics';
import { G } from '../src/render';
import { singerLook } from '../src/singer';

it('swaps the parka for the singer and back, arms set wider for his build', () => {
  const person = new Person(0xFF6B4A);
  const before = person.body.children.length;
  const wear = singerLook(person);
  /** Their own body, head and hood (baked into the person, so read from what they're wearing). */
  const own = () => person.worn().filter(piece => ([G.body, G.hood, G.hoodBack, G.head] as BufferGeometry[]).includes(piece.geo));
  /** Their own arms (baked into them too). */
  const sleeves = () => person.worn().filter(piece => piece.bone === 1 || piece.bone === 2);
  const ownArms = sleeves().length;
  const all = [...person.body.children.slice(before), ...person.arms.flatMap(group => group.children.slice(1))];
  /** His High look is baked the new way (kit.ts), a byte per normal; the Low one is separate meshes, as it always was. */
  const baked = (object: Object3D) => object instanceof Mesh && object.geometry.attributes.normal?.array instanceof Int8Array;
  const look = all.filter(object => !baked(object)), high = all.filter(baked);
  expect(own()).toHaveLength(4);
  expect(look.length).toBeGreaterThan(10);
  expect(high.length).toBeGreaterThan(2);
  expect(all.some(object => object.visible)).toBe(false);
  choose('low');
  wear(true);
  expect(person.arms.map(group => group.position.x)).toEqual([-0.3 * 1.1, 0.3 * 1.1]);
  expect(own()).toHaveLength(0);
  expect(sleeves()).toHaveLength(0);
  expect(look.every(object => object.visible)).toBe(true);
  expect(high.some(object => object.visible)).toBe(false);
  // and on High, the rounder, more detailed look in his place, even while he's worn
  choose('high');
  expect(look.some(object => object.visible)).toBe(false);
  expect(high.every(object => object.visible)).toBe(true);
  wear(false);
  expect(person.arms.map(group => group.position.x)).toEqual([-0.3, 0.3]);
  expect(own()).toHaveLength(4);
  expect(sleeves()).toHaveLength(ownArms);
  expect(ownArms).toBeGreaterThan(4);
  expect(all.some(object => object.visible)).toBe(false);
});
