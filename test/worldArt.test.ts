import { readFileSync } from 'node:fs';
import { Box3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it, vi } from 'vitest';
import { loadGame } from './helpers';

it('fits the pail beside the bench without changing the scenery after it', async () => {
  const bytes = readFileSync('src/models/market.glb');
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
  const pail = (await import('../src/visualPacks')).readParts(scene).get('headBucket');
  expect(pail?.find(p => p.slot === 'blueEnamel')?.c).toBe(0x338FBB);
  expect(pail?.find(p => p.slot === 'honeyGrip')?.c).toBe(0xF3BD7F);
  const measure = async (packed: boolean) => {
    vi.resetModules();
    const packs = await import('../src/visualPacks');
    if (packed) vi.spyOn(packs, 'visualPart').mockReturnValue(pail);
    const { headBucket } = await import('../src/propsMachines');
    const { quietly, jitter } = await import('../src/kit');
    const bounds = new Box3().setFromObject(quietly(() => headBucket().mesh()));
    return { bounds, next: jitter(0, 1) };
  };
  const tin = await measure(false), enamel = await measure(true);
  expect(enamel.next).toBe(tin.next);
  expect(enamel.bounds.min.y).toBeCloseTo(0);
  expect(enamel.bounds.max.x).toBeLessThan(0.98 - 1.4 / 2);
  expect(enamel.bounds.max.y).toBeGreaterThan(tin.bounds.max.y);
  expect(enamel.bounds.max.y).toBeLessThan(0.78);
});

it('keeps the belly against the board during the landing squash and resets it on respawn', async () => {
  const g = await loadGame();
  const { choose } = await import('../src/graphics');
  const f = g.fishing.tryCatch(() => g.util.V(-4.5, 1, -5.2), 'player')!;
  const top = g.stations.chopTop;
  g.runUntil(() => f.g.position.distanceTo(top) < 1e-6, 1);
  for (let i = 0; i < 17; i++) {
    const centre = f.body.getWorldPosition(g.util.V(0, 0, 0));
    expect(centre.y - 0.2 * f.g.scale.y).toBeCloseTo(g.util.FY + 0.78);
    expect(f.tail.position.y).toBe(f.body.position.y);
    expect(f.wake.visible).toBe(false);
    g.game.tick(1 / 60);
  }
  choose('low');
  g.game.tick(1 / 60);
  expect(f.body.position.y).toBe(0);
  choose('high');
  g.runUntil(() => f.state === 'swim', 4);
  expect(f.body.position.y).toBe(0);
  expect(f.tail.position.y).toBe(0);
});
