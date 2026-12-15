import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

it('fits one shared setting to both rows with the plate foot on the cedar mat', async () => {
  const g = await loadGame({ tiles: bought('sushi', 'seats') });
  const { plate, stool, placeSetting } = await import('../src/propsKitchen');
  const { pack } = await import('../src/kit');
  const { choose } = await import('../src/graphics');
  const bounds = (shape: ReturnType<typeof plate>) => {
    const geo = pack(shape.pieces);
    geo.computeBoundingBox();
    return geo.boundingBox!;
  };
  const seat = bounds(stool());
  expect(seat.min.y).toBeCloseTo(0, 5);
  expect(seat.max.y).toBeCloseTo(0.545, 5);
  for (const dish of [plate(0xF4F7FA, 0x2C4A6B), plate(0xF2C14E, 0xB8862A, 0xFFF6DB)]) {
    const box = bounds(dish);
    expect(box.max.x - box.min.x).toBeCloseTo(0.4, 5);
    expect(box.max.y - box.min.y).toBeCloseTo(0.035, 5);
    expect(bounds(placeSetting()).max.y).toBeCloseTo(0.02 + box.min.y, 5);
  }
  const { seats } = g.restaurant.sushi;
  expect(seats).toHaveLength(18);
  const settings = seats.map(s => {
    const group = g.render.scene.children.find(o => o.position.x === s.pos.x && o.position.z === s.pos.z && o.position.y === g.util.FY);
    const high = group!.children.find(o => o instanceof Mesh) as Mesh;
    // The mat is 75 cm in front of the stool, facing the belt from either side.
    const centre = high.localToWorld(g.util.V(0, 0.85, -0.75));
    expect(centre.x).toBeCloseTo(s.ledge.x);
    expect(centre.z).toBeCloseTo(s.ledge.z);
    expect(centre.y + 0.02).toBeCloseTo(s.ledge.y);
    return high;
  });
  expect(new Set(settings.map(m => m.geometry)).size).toBe(1);
  choose('low');
  expect(settings.every(m => !m.visible)).toBe(true);
});
