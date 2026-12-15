import { Mesh, type MeshLambertMaterial, Sprite, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

const HILL    = { x0: -37, x1: -24.95, z0: -6, z1: 12, y: 2.4 };
const  SPRING = { x: -29.6, z: 0.8 };
const  RX     = 1.85;
const  RZ     = 1.5;
const where   = (point: { m: { elements: number[] } }) => new Vector3(point.m.elements[12], point.m.elements[13], point.m.elements[14]);
const key     = (point: { m: { elements: number[] } }) => point.m.elements.map(element => element.toFixed(5)).join();

describe('the terrace spring', () =>
{
    it('stands on a hillside whose banks slope down and wander, flat round the pool', async () =>
    {
        await loadGame();
        const { hillHeight, hillside, wallSlab } = await import('../src/propsSpring');
        // as high as it was on top, and out to its east edge, where the wall holds it up over the top terrace
        expect(hillHeight(HILL, SPRING.x, SPRING.z)).toBeCloseTo(HILL.y, 6);
        expect(hillHeight(HILL, HILL.x1, SPRING.z)).toBeCloseTo(HILL.y, 6);
        // down to the ground past its feet: west, south and (a short way) north, at the shore
        expect(hillHeight(HILL, HILL.x0 - 2.5, 3)).toBe(0);
        expect(hillHeight(HILL, -30, HILL.z1 + 1.5)).toBe(0);
        expect(hillHeight(HILL, -30, HILL.z0 - 0.7)).toBe(0);
        // a bank only ever goes down, and it isn't a straight line along the hill: its middle is further out here than there
        let last = Infinity;

        for (let x = HILL.x0 + 1; x >= HILL.x0 - 2.5; x -= 0.1)
        {
            const height = hillHeight(HILL, x, 3);
            expect(height).toBeLessThanOrEqual(last + 1e-9);
            last = height;
        }

        const halfway = (z: number) =>
        {
            let x = HILL.x0 + 1;

            while (hillHeight(HILL, x, z) > HILL.y / 2)
            {
                x -= 0.02;
            }

            return x;
        };

        expect(Math.abs(halfway(0) - halfway(4))).toBeGreaterThan(0.2);

        // the ground: level round the pool, never quite flat elsewhere, just under the ground at its feet, and in patches
        const geometry = hillside({ hill: HILL, cx: 0, cz: 0, flat: { x: SPRING.x, z: SPRING.z, r: 2.6 } });
        const  point   = geometry.attributes.position;
        const  color2  = geometry.attributes.color;
        expect(color2.count).toBe(point.count);
        const shades = new Set<string>();
        let lowest   = Infinity;
        let  bumps   = 0;

        for (let i = 0; i < point.count; i++)
        {
            const y = point.getY(i);

            if (Math.hypot(point.getX(i) - SPRING.x, point.getZ(i) - SPRING.z) < 2.6)
            {
                expect(y).toBeCloseTo(HILL.y, 6);
            }
            else if (Math.abs(y - HILL.y) > 0.005 && y > HILL.y - 0.04)
            {
                bumps++;
            }

            expect(y).toBeLessThan(HILL.y + 0.04);
            lowest = Math.min(lowest, y);
            shades.add(color2.getX(i).toFixed(2));
        }

        expect(lowest).toBeCloseTo(-0.06, 6);
        expect(bumps).toBeGreaterThan(40);
        expect(shades.size).toBeGreaterThan(5);

        // Low's wall: one plain piece as high as the hill, running down with its banks at both ends
        const slab       = wallSlab({ z0: HILL.z0 - 0.4, z1: HILL.z1 + 0.95, zc: 0, thick: 0.25, callback: z => hillHeight(HILL, HILL.x1, z) });
        const  position2 = slab.attributes.position;
        expect(slab.index).toBeNull();
        let top    = 0;
        let  north = 0;
        let  south = 0;

        for (let i = 0; i < position2.count; i++)
        {
            top = Math.max(top, position2.getY(i));

            if (position2.getZ(i) < HILL.z0 - 0.3)
            {
                north = Math.max(north, position2.getY(i));
            }

            if (position2.getZ(i) > HILL.z1 + 0.9)
            {
                south = Math.max(south, position2.getY(i));
            }
        }

        expect(top).toBeCloseTo(HILL.y, 6);
        expect(north).toBeLessThan(0.4);
        expect(south).toBeLessThan(0.4);
    });

    it('has a pool with an uneven shore, boulders of all sizes, a dry-stone wall and a lantern, the same every visit', async () =>
    {
        await loadGame();
        const { dryWall, hillHeight, poolRocks, poolWater, rocks, shore, stoneLantern } = await import('../src/propsSpring');
        const { at, Build, dice }                                                       = await import('../src/kit');
        // the shore's never a clean oval
        const rs = Array.from({ length: 72 }, (_, i) => shore(i / 72 * Math.PI * 2));
        expect(Math.min(...rs)).toBeGreaterThan(0.8);
        expect(Math.max(...rs)).toBeLessThan(1.2);
        expect(Math.max(...rs) - Math.min(...rs)).toBeGreaterThan(0.15);
        // the water: deep in the middle, pale at its rim, which is the shore
        const geometry = poolWater({ rx: RX, rz: RZ, deep: 0x102030, mid: 0x405060, rim: 0xF0E0D0, callback: dice(1) });
        const  wp      = geometry.attributes.position;
        const  wc      = geometry.attributes.color;
        const  end     = wp.count - 1;
        expect([wc.getX(0), wc.getY(0), wc.getZ(0)].map(value => Math.round(value * 255))).toEqual([0x10, 0x20, 0x30]);
        expect([wc.getX(end), wc.getY(end), wc.getZ(end)].map(value => Math.round(value * 255))).toEqual([0xF0, 0xE0, 0xD0]);
        const x  = wp.getX(end) / RX;
        const  z = -wp.getY(end) / RZ;
        expect(Math.hypot(x, z)).toBeCloseTo(shore(Math.atan2(z, x)), 5);

        // the boulders: the same ones on the same dice, big and small, and none where the pipe leaves the pool (east)
        const first   = rocks();
        const  second = rocks();
        const  gap    = { a: 0, w: 0.16 };
        poolRocks({ into: first, rx: RX, rz: RZ, y: HILL.y, callback: dice(0x5915), gap });
        poolRocks({ into: second, rx: RX, rz: RZ, y: HILL.y, callback: dice(0x5915), gap });
        expect(second.rock.pieces.map(key)).toEqual(first.rock.pieces.map(key));
        // (a boulder has one cap of snow, over its middle)
        expect(first.snow.pieces.length).toBeGreaterThan(20);
        expect(first.snow.pieces.length).toBeLessThan(60);
        const sizes = first.snow.pieces.map(piece => Math.hypot(piece.m.elements[0], piece.m.elements[1], piece.m.elements[2]));
        expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(3);

        for (const piece of first.snow.pieces)
        {
            const vector = where(piece);
            expect(Math.abs(Math.atan2(vector.z / RZ, vector.x / RX))).toBeGreaterThan(gap.w);
        }

        const heightAt = (zz: number) => hillHeight(HILL, HILL.x1, zz);
        const  behind  = (zz: number) => zz > -3.15 && zz < 4.75 ? 1.0 : 0;
        const all      = new Build();
        const  cut     = new Build();
        const  grass   = new Build();
        dryWall({ build: all, green: grass, z0: HILL.z0 - 0.4, z1: HILL.z1 + 0.95, callback: heightAt, callback2: dice(0x5916) });
        dryWall({ build: cut, green: new Build(), z0: HILL.z0 - 0.4, z1: HILL.z1 + 0.95, callback: heightAt, callback2: dice(0x5916), hidden: behind });
        expect(all.pieces.length).toBeGreaterThan(200);
        expect(grass.empty).toBe(false);

        for (const point of all.pieces)
        {
            const vector2 = where(point);
            expect(vector2.y).toBeLessThanOrEqual(heightAt(vector2.z) + 0.12);
        }

        expect(cut.pieces.length).toBeLessThan(all.pieces.length - 20);
        const whole = new Set(all.pieces.map(key));
        const  kept = new Set(cut.pieces.map(key));

        for (const piece2 of cut.pieces)
        {
            expect(whole.has(key(piece2))).toBe(true);
        }

        for (const piece3 of all.pieces)
        {
            if (kept.has(key(piece3)))
            {
                continue;
            }

            const vector3 = where(piece3);
            expect(vector3.y).toBeLessThan(0.95);
            expect(behind(vector3.z)).toBe(1.0);
        }

        // the lantern: stone, with a box of paper panes for its light and a cap of snow for winter
        const stone  = new Build();
        const  panes = new Build();
        const  snow  = new Build();
        stoneLantern({ build: stone, glow: panes, matrix: at({ x: 0, y: 0, z: 0 }), snow });
        expect(stone.pieces.length).toBeGreaterThan(6);
        expect(panes.pieces.length).toBe(1);
        expect(snow.pieces.length).toBe(1);
    });

    it('steams, and glows from its lantern at dusk; Low has it plainer', async () =>
    {
        const game       = await loadGame({ tiles: bought('pack', 'turret', 'net', 'sushi', 'paddy') });
        const { choose } = await import('../src/graphics');
        const hill       = game.farm.farmPieces[4];
        const  lamp      = game.farm.springLamp;
        expect(game.layout.stage.n).toBe(2);
        expect(hill.visible).toBe(true);
        // the glow comes from over the lantern beside the pool, not from over the water
        expect(lamp.parent).toBe(game.render.scene);
        const off = Math.hypot(lamp.position.x - SPRING.x, lamp.position.z - SPRING.z);
        expect(off).toBeGreaterThan(2.2);
        expect(off).toBeLessThan(3.6);
        // its panes light up with it
        const lit: Mesh[]      = [];
        const  puffs: Sprite[] = [];
        hill.traverse(object =>
        {
            if (object instanceof Sprite)
            {
                puffs.push(object);
            }
            else if (object instanceof Mesh && (object.material as MeshLambertMaterial).emissive?.getHex() === 0xFFB46A)
            {
                lit.push(object);
            }
        });
        expect(lit.length).toBe(1);
        const panes = lit[0].material as MeshLambertMaterial;
        lamp.intensity = 0;
        game.farm.updFarm(1 / 60);
        expect(panes.emissiveIntensity).toBeCloseTo(0.12, 6);
        lamp.intensity = 9;
        game.farm.updFarm(1 / 60);
        expect(panes.emissiveIntensity).toBeCloseTo(1, 6);

        // the steam: fourteen thin wisps that rise from the water and never stray far or turn thick
        expect(puffs.length).toBe(14);
        const seen = new Set<string>();

        for (let i = 0; i < 300; i++)
        {
            game.farm.updFarm(1 / 30);

            for (const puff of puffs)
            {
                expect(puff.material.opacity).toBeLessThanOrEqual(0.34 * 1.5 + 1e-9);
                expect(puff.position.y).toBeGreaterThan(HILL.y);
                expect(puff.position.y).toBeLessThan(HILL.y + 3.7);
                expect(Math.hypot(puff.position.x + hill.position.x - SPRING.x, puff.position.z + hill.position.z - SPRING.z)).toBeLessThan(3);
            }

            if (!i)
            {
                for (const puff2 of puffs)
                {
                    seen.add(`${puff2.position.x.toFixed(2)},${puff2.position.z.toFixed(2)}`);
                }
            }
        }

        // (each from its own place on the water)
        expect(seen.size).toBe(14);

        // High and Low: one or the other shows; Low has the wall, the rocks, the pool, the pipe and the lantern, plain
        const low   = hill.children[0];
        const  high = lit[0].parent!;
        choose('high');
        expect([low.visible, high.visible]).toEqual([false, true]);
        choose('low');
        expect([low.visible, high.visible]).toEqual([true, false]);
        expect(low.children.filter(object => object instanceof Mesh).length).toBe(5);
        choose('high');
    });
});
