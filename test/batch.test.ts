// batch.ts `sync`: what's merged is looked at every frame, cheaply. What render.ts `place` walked shows, and has moved
// only if `place` worked out its world matrix since (`placed.movedAt`); only then are its 16 numbers compared. Anything that
// moves, hides, goes, changes shape or colour still drops out the same frame.
import { BoxGeometry, Group, Mesh, MeshLambertMaterial, type Object3D, PerspectiveCamera } from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { batchStill } from '../src/batch';
import { mat, scene } from '../src/render';

let now = 1000;
/** A frame drawn `s` seconds after the last: the scene placed, then merged (as renderer.render does). */
const frame = (scale2 = 0.05) => { now += scale2 * 1000; scene.updateMatrixWorld(); scene.onBeforeRender(null!, null!, null!, null!, null!, null!); };
/** Long enough for anything that's stood still to be merged (a second, and its turn of eight frames). */
const settle = () => { for (let i = 0; i < 40; i++) frame(); };
/** Long enough for what's been seen to move to be merged again (20 s). */
const resettle = () => { for (let i = 0; i < 20 / 0.05 + 20; i++) frame(); };
const merged = (object: Object3D) => object.layers.mask === 0;

beforeAll(() => batchStill(scene));
// (mocks are put back after each test, vite.config.ts)
beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => now); });
const made: Object3D[] = [];
afterEach(() => { for (const object of made.splice(0)) object.removeFromParent(); frame(); });

/** A group in the scene, far from anything else, with two boxes in it a step apart (one plain colour, one shared box). */
function stand(x = 1000) {
  const group = new Group(), box = new BoxGeometry(1, 1, 1);
  const mesh = new Mesh(box, mat(0xC3875D)), second = new Mesh(box, mat(0x8A5A3B));
  group.position.set(x, 0, 1000); second.position.x = 2;
  group.add(mesh, second); scene.add(group); made.push(group);
  settle();
  expect([merged(mesh), merged(second)]).toEqual([true, true]);
  return { g: group, a: mesh, b: second, box };
}
/** Counts reads of its world matrix's numbers (what the long compare reads). */
function readsOf(object: Object3D) {
  let count = 0;
  const elements2 = object.matrixWorld.elements;
  const recordRead = () => {count++;};
  object.matrixWorld.elements = new Proxy(elements2, { get: (matrix4Tuple, key, receiver) => { if (typeof key === 'string' && /^\d+$/.test(key)) recordRead(); return Reflect.get(matrix4Tuple, key, receiver); } });
  return () => count;
}

describe('looking at what is merged (batch.ts sync)', () => {
  it("doesn't compare what stands still, frame after frame", () => {
    const { a } = stand();
    const reads = readsOf(a);
    for (let i = 0; i < 20; i++) frame();
    expect(reads()).toBe(0);
    expect(merged(a)).toBe(true);
  });

  it('takes a false alarm (its matrix built again where it stands) for a compare, and keeps it merged', () => {
    const { a } = stand();
    const reads = readsOf(a);
    a.updateMatrix(); // three.js marks its world matrix to be worked out again: `place` does, and it's the same
    frame();
    expect(reads()).toBeGreaterThan(0);
    expect(merged(a)).toBe(true);
    const count = reads();
    frame();
    expect(reads()).toBe(count); // only the once
  });

  it('drops out the same frame it moves, turns or is resized', () => {
    for (const change of [(mesh: Mesh) => mesh.position.y = 0.5, (mesh: Mesh) => mesh.rotation.y = 0.3, (mesh: Mesh) => mesh.scale.set(1, 2, 1)]) {
      const { a, b } = stand();
      change(a);
      frame();
      expect([merged(a), merged(b)]).toEqual([false, true]);
    }
  });

  it('drops out the same frame what it is in moves, all of it', () => {
    const { g, a, b } = stand();
    g.position.z += 1;
    frame();
    expect([merged(a), merged(b)]).toEqual([false, false]);
  });

  it('drops out when moved and placed by three.js itself before the frame is drawn', () => {
    const { a } = stand();
    a.position.y = 1;
    a.updateMatrixWorld(true);
    frame();
    expect(merged(a)).toBe(false);
  });

  it('drops out the same frame it hides, what it is in hides, or it is taken away', () => {
    let scale2 = stand();
    scale2.a.visible = false;
    frame();
    expect([merged(scale2.a), merged(scale2.b)]).toEqual([false, true]);
    scale2 = stand();
    scale2.g.visible = false;
    frame();
    expect([merged(scale2.a), merged(scale2.b)]).toEqual([false, false]);
    scale2 = stand();
    scale2.g.remove(scale2.a);
    frame();
    expect([merged(scale2.a), merged(scale2.b)]).toEqual([false, true]);
  });

  it('drops out the same frame its colour, shape or material changes, but not for a change too small to show', () => {
    let scale2 = stand();
    const own = new MeshLambertMaterial({ color: 0x336699 });
    scale2.a.material = own; // (a change of material counts as a move)
    resettle();
    expect(merged(scale2.a)).toBe(true);
    own.color.setHex(0x336699);
    frame();
    expect(merged(scale2.a)).toBe(true);
    own.color.r += 1e-6; // (the same hex)
    frame();
    expect(merged(scale2.a)).toBe(true);
    own.color.setHex(0x336698);
    frame();
    expect(merged(scale2.a)).toBe(false);
    // a shape both share, edited: both drop out
    scale2 = stand();
    scale2.box.attributes.position.needsUpdate = true;
    frame();
    expect([merged(scale2.a), merged(scale2.b)]).toEqual([false, false]);
    scale2 = stand();
    scale2.a.material = mat(0x8A5A3B);
    frame();
    expect(merged(scale2.a)).toBe(false);
  });

  it('looks the long way at what `place` does not walk (in a camera), and still drops it out when it moves', () => {
    const cam = new PerspectiveCamera(), box = new Mesh(new BoxGeometry(), mat(0xC3875D));
    cam.position.set(1000, 0, 1000); cam.add(box); scene.add(cam); made.push(cam);
    settle();
    expect(merged(box)).toBe(true);
    const reads = readsOf(box);
    frame();
    expect(reads()).toBeGreaterThan(0);
    box.position.x = 1;
    cam.updateMatrixWorld(true);
    frame();
    expect(merged(box)).toBe(false);
  });

  it("looks the long way when the scene hasn't been placed since the last look", () => {
    const { a } = stand();
    const reads = readsOf(a);
    now += 50;
    scene.onBeforeRender(null!, null!, null!, null!, null!, null!);
    expect(reads()).toBeGreaterThan(0);
    // moved and placed by three.js itself in between: still seen
    a.position.y = 1;
    a.updateMatrixWorld(true);
    now += 50;
    scene.onBeforeRender(null!, null!, null!, null!, null!, null!);
    expect(merged(a)).toBe(false);
  });

  it('merges again what stood still after a move, and keeps it merged', () => {
    const { a } = stand();
    a.position.y = 0.5;
    frame();
    expect(merged(a)).toBe(false);
    resettle();
    expect(merged(a)).toBe(true);
    const reads = readsOf(a);
    frame();
    expect(reads()).toBe(0);
  });
});
