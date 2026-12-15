import { readFileSync, readdirSync } from 'node:fs';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('preserves indexed geometry, named dyes and sRGB paint, rejecting malformed collections', async () => {
  const { readParts } = await import('../src/visualPacks');
  const root = new Group(), jacket = new Group();
  root.add(jacket);
  expect(() => readParts(root)).toThrow('Invalid collection');
  jacket.name = 'jacket';
  expect(() => readParts(root)).toThrow('Empty part');
  const geo = new BoxGeometry();
  jacket.add(new Mesh(geo, new MeshStandardMaterial({ name: 'trim', color: 0x8ab1ed })));
  expect(readParts(root).get('jacket')).toEqual([{ geo, slot: 'trim', c: 0x8ab1ed }]);
  root.add(jacket.clone());
  expect(() => readParts(root)).toThrow('Invalid collection');
  geo.deleteAttribute('normal');
  expect(() => readParts(root)).toThrow('Invalid geometry');
});

it('loads every shipped pack without spending the game’s random numbers', async () => {
  const files = readdirSync('src/models').filter(f => f.endsWith('.glb'));
  const fetcher = vi.fn(async (url: string) => {
    const file = files.find(f => url.includes(f))!;
    return new Response(new Uint8Array(readFileSync('src/models/' + file)));
  });
  vi.stubGlobal('fetch', fetcher);
  const { loadVisualPacks, visualPart } = await import('../src/visualPacks');
  await import('three/addons/loaders/GLTFLoader.js');
  const luck = Math.random, count = vi.mocked(luck).mock.calls.length;
  await loadVisualPacks();
  expect(Math.random).toBe(luck);
  expect(vi.mocked(luck).mock.calls.length).toBe(count);
  expect(fetcher).toHaveBeenCalledTimes(files.length);
  expect((await import('../src/dockModels')).dockModels?.parka.length).toBeGreaterThan(0);
  for (const file of files.filter(f => f !== 'dock.glb')) {
    const data = readFileSync('src/models/' + file);
    const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
    for (const node of gltf.nodes) {
      expect(visualPart(file.slice(0, -4) as Parameters<typeof visualPart>[0], node.name)?.length, file + '/' + node.name).toBeGreaterThan(0);
    }
  }
});

it.each([404, 200])('keeps fallback artwork on HTTP %i with an invalid body', async status => {
  vi.stubGlobal('fetch', async () => new Response('bad model', { status }));
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { loadVisualPacks, visualPart } = await import('../src/visualPacks');
  const luck = Math.random;
  await loadVisualPacks();
  expect(Math.random).toBe(luck);
  expect(warn).toHaveBeenCalled();
  expect((await import('../src/dockModels')).dockModels).toBeUndefined();
  expect(visualPart('market', 'pail')).toBeUndefined();
});

it('skips model downloads on a fresh Potato boot', async () => {
  localStorage.setItem('floe-market-graphics', 'potato');
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  await (await import('../src/visualPacks')).loadVisualPacks();
  expect(fetcher).not.toHaveBeenCalled();
});
