import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it, vi } from 'vitest';
import wardrobe from '../src/models/wardrobe.glb?url&inline';
import { loadGame } from './helpers';

it('fits the exported wardrobe to both builds and keeps the old outfit if a sleeve is missing', async () => {
  // Boot reads linear GLB paint before render.ts switches off Three's colour conversion.
  const { readParts } = await import('../src/visualPacks');
  const bytes = Uint8Array.from(atob(wardrobe.split(',')[1]), x => x.charCodeAt(0));
  const parts = readParts((await new GLTFLoader().parseAsync(bytes.buffer, '')).scene);
  await loadGame({ season: 1 });
  const packs = await import('../src/visualPacks');
  const { Person, animPerson, LIMBS, allYear } = await import('../src/characters');
  const { plain } = await import('../src/wardrobe');
  const { choose } = await import('../src/graphics');
  vi.spyOn(packs, 'visualPart').mockImplementation((pack, name) => pack === 'wardrobe' ? parts.get(name) : undefined);
  expect(parts.get('springCap')!.find(v => v.slot === 'navy')?.c).toBe(0x18304A);
  expect(parts.get('springJacket')!.find(v => v.slot === 'brass')?.c).toBe(0xFFB639);
  const cap = parts.get('springCap')!.find(v => v.slot === 'cap')!.geo;
  for (const woman of [false, true]) {
    const st = { ...plain(0), woman, height: woman ? 0.96 : 1, glasses: 0x6B3A1E };
    const p = new Person(0xFF6B4A, 'parka', st);
    expect(p.inOutfit).toBe(true);
    expect(p.scale.x).toBe(st.height);
    expect(p.worn().find(v => v.geo === cap)?.c).toBe(st.springC);
    expect(p.worn().filter(v => v.geo === LIMBS.shoe)).toHaveLength(2);
    expect(p.worn().some(v => v.c === st.glasses)).toBe(true);
    animPerson(p, false, 0, true);
    p.updateMatrixWorld(true);
    for (const i of [0, 1]) {
      const hand = p.worn().find(v => v.bone === i + 1 && v.c === st.skin)!;
      hand.geo.computeBoundingBox();
      const box = hand.geo.boundingBox!.clone().applyMatrix4(p.arms[i].matrixWorld);
      // The bottom fillet is 38 cm across, centred 42 cm ahead at a height of 50 cm.
      expect(box.distanceToPoint(new Vector3(i ? 0.12 : -0.12, 0.5, 0.31))).toBeLessThan(0.02);
    }
    p.restyle(p.color, { ...st, cut: 'long', spring: 'bare' });
    expect(p.worn().some(v => v.geo === cap)).toBe(false);
    p.season = 'summer';
    p.wear();
    expect(p.worn().some(v => v.geo === parts.get('summerShades')![0].geo)).toBe(true);
    expect(p.worn().filter(v => v.geo === parts.get('summerShorts')![0].geo).map(v => v.bone)).toEqual([3, 4]);
    expect(p.worn().some(v => v.c === st.glasses)).toBe(false);
    p.season = 'fall';
    p.wear();
    expect(p.worn().some(v => v.geo === parts.get('knitHat')![0].geo)).toBe(true);
    expect(p.worn().some(v => v.c === st.scarfC)).toBe(true);
    expect(p.worn().some(v => v.c === st.glasses)).toBe(true);
    p.season = 'winter';
    for (const [winter, part] of [['bobble', 'knitHat'], ['earmuffs', 'earmuffs'], ['trapper', 'trapperHat']] as const) {
      p.restyle(p.color, { ...st, winter });
      expect(p.worn().some(v => v.geo === parts.get(part)![0].geo)).toBe(true);
      expect(p.worn().some(v => v.c === st.glasses)).toBe(true);
      expect(p.worn().filter(v => v.geo === LIMBS.boot)).toHaveLength(2);
      expect(p.scale.x).toBe(st.height);
    }
    p.riseFromSeat(0);
    expect(p.scale.x).toBeCloseTo(0.85 * st.height);
    expect(allYear(p).inOutfit).toBe(false);
  }
  for (const [role, detail] of [['farmer', 'farmHat'], ['waiter', 'serverKnot'], ['chef', 'chefKnot']] as const) {
    const p = new Person(0x3FA37C, role);
    expect(p.worn().some(v => v.geo === parts.get(detail)![0].geo)).toBe(true);
    expect(p.worn().filter(v => v.geo === LIMBS.hand && v.c === p.style.skin)).toHaveLength(2);
  }
  choose('low');
  expect(new Person(0).inOutfit).toBe(false);
  choose('high');
  parts.delete('springSleeveR');
  const fallback = new Person(0);
  expect(fallback.inOutfit).toBe(false);
  expect(fallback.worn().filter(v => v.geo === LIMBS.sleeve)).toHaveLength(2);
});
