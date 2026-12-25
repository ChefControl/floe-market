import { Mesh, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';
import { corners, loadWith, meshes, named, STAGE2, SUMMER, WINTER } from './scenery';

describe('the backdrop', () =>
{
    it('stands well past where anyone walks, casts no shadow and takes few draws', async () =>
    {
        const game         = await loadGame();
        const { backdrop } = await import('../src/backdrop');
        game.run(0.1); // (the gulls take their places)
        expect(named(game, 'backdrop').parent).toBe(game.render.scene);

        // the hills and the mountains: a ring round the land side, nowhere nearer than 40 m to the market
        for (const part of [backdrop.hills, backdrop.peaks, backdrop.pines])
        {
            const collectMap = () =>
            {
                const result = [];

                for (const vector of corners(part).filter(vector => vector.y > 0.3))
                {
                    result.push(Math.hypot(vector.x, vector.z - 8));
                }

                return result;
            };

            const near = Math.min(...collectMap());
            expect(near).toBeGreaterThan(part === backdrop.pines ? 34 : 40);
        }

        // the village: east of her house and its trees
        expect(Math.min(...corners(backdrop.town).map(vector => vector.x))).toBeGreaterThan(24);
        // nothing of it over the dock, the restaurant's plot, the terraces or the beach
        const { walkable, keepOnFloor } = game.layout;

        for (const vector of corners(named(game, 'backdrop')).filter(vector2 => vector2.y < 300 && vector2.y > 0.05))
        {
            const other = { x: vector.x, z: vector.z };
            keepOnFloor(other, walkable());
            expect(Math.hypot(other.x - vector.x, other.z - vector.z)).toBeGreaterThan(1);
        }

        const all = meshes(named(game, 'backdrop'));
        expect(all.length).toBeLessThanOrEqual(15);
        expect(all.every(mesh => !mesh.castShadow && !mesh.receiveShadow)).toBe(true);

        // and none of it is in a ray's way (the wardrobe's camera looks for what's between it and the player)
        for (const mesh of all)
        {
            const hits: never[] = [];
            mesh.raycast(null as never, hits);
            expect(hits).toEqual([]);
        }
    });

    it('is the same every visit', async () =>
    {
        const sum = async () =>
        {
            const game = await loadGame();

            return corners(named(game, 'backdrop')).reduce((total, vector) => total + vector.x * 3 + vector.y * 5 + vector.z * 7, 0);
        };

        expect(await sum()).toBe(await sum());
    });
});

describe('the roads', () =>
{
    it('carry on past their ends, round a bend and onto the road behind the hills', async () =>
    {
        const game        = await loadGame();
        const { world }   = game;
        const { roadOn }  = await import('../src/backdrop');
        const ons: Mesh[] = [];
        game.render.scene.traverse(object =>
        {
            if (object.name === 'roadOn')
            {
                ons.push(object as Mesh);
            }
        });
        expect(ons.length).toBe(2);
        // each hangs on its own road: stage 1's shows, stage 2's waits with its road
        expect(ons.map(mesh => mesh.parent!.visible)).toEqual([true, false]);
        expect(ons[0].parent).toBe(world.stage1Only.road);

        for (const [i, x] of [world.ROAD1_X, world.ROAD2_X].entries())
        {
            const at = corners(ons[i]);

            // from the road's own ends, 65 m out north and south
            for (const scale2 of [-1, 1])
            {
                expect(at.some(vector => Math.abs(vector.x - x) < 1.4 && Math.abs(vector.z - scale2 * 65) < 0.01)).toBe(true);
            }

            // east, to behind the hills
            expect(Math.max(...at.map(vector => vector.x))).toBeGreaterThan(35);
            // and the wear on the road itself keeps off the crossing to her house
            const worn = at.filter(vector => Math.abs(vector.y - 0.0075) < 1e-4);
            expect(worn.length).toBeGreaterThan(20);
            expect(worn.every(vector => Math.abs(vector.x - x) < 1.0 && (vector.z < 2.5 || vector.z > 10.5))).toBe(true);
        }

        // the same every time it's built
        const again = roadOn(world.ROAD1_X);
        expect([...again.geometry.attributes.position.array]).toEqual([...ons[0].geometry.attributes.position.array]);
        const hits: never[] = [];
        again.raycast(null as never, hits);
        expect(hits).toEqual([]);
    });
});

describe('the beach\'s edges', () =>
{
    const load = async (season: number, other: 'low' | 'high' = 'high') =>
    {
        const game  = await loadWith(other, { tiles: STAGE2, season });
        const beach = await import('../src/beach');
        game.run(0.1);

        return { g: game, beach, edge: named(game, 'beachEdge') };
    };

    it('are cut to a wandering line, with soft sand, wet sand and grass over it', async () =>
    {
        const { g, beach, edge } = await load(SUMMER);
        const { BEACH, BAY }     = g.layout;
        expect(edge.parent).toBe(beach.beachScene()!.g);
        const [soft, wet, grass] = edge.children as Mesh[];
        // the beach's own sand, both versions, is cut where there's less of it
        const sandy = meshes(beach.beachScene()!.g).filter(mesh => (mesh.material as MeshLambertMaterial).alphaMap);
        expect(sandy.length).toBe(2);
        expect(sandy.every(mesh => (mesh.material as MeshLambertMaterial).alphaTest > 0.5)).toBe(true);
        // its straight strip of wet sand has given way to the lapping one
        const strips = meshes(beach.beachScene()!.g).filter(mesh => (mesh.geometry as unknown as { parameters?: { width: number } }).parameters?.width === 0.6);
        expect(strips.map(mesh => mesh.visible)).toEqual([false]);
        expect(wet.visible).toBe(true);
        // the soft sand runs from the water to short of the road's kerb, and on up the coast past the beach's north end
        const at = corners(soft);
        expect(Math.min(...at.map(vector => vector.x))).toBeCloseTo(BAY.x1, 1);
        expect(Math.max(...at.map(vector => vector.x))).toBeLessThan(g.world.ROAD2_X - g.world.ROAD_HALF);
        expect(Math.min(...at.map(vector => vector.z))).toBeLessThan(BEACH.z0 - 30);
        expect(Math.max(...at.map(vector => vector.z))).toBeLessThanOrEqual(BEACH.z1);
        // flat, and out of any ray's way
        expect(at.every(vector => Math.abs(vector.y - 0.0035) < 1e-6)).toBe(true);
        expect(corners(grass).length).toBeGreaterThan(100);

        for (const mesh of [soft, wet, grass])
        {
            const hits: never[] = [];
            mesh.raycast(null as never, hits);
            expect(hits).toEqual([]);
        }

        // drawn before anything else see-through, so a pad or a shadow on the sand is drawn over it
        expect(soft.renderOrder).toBeLessThan(wet.renderOrder);
        expect(wet.renderOrder).toBeLessThan(0);
    });

    it('take the beach\'s look on each setting, and go under the snow in winter', async () =>
    {
        const summer     = await load(SUMMER);
        const { choose } = await import('../src/graphics');
        const soft       = summer.edge.children[0] as Mesh;
        const mat        = soft.material as MeshLambertMaterial;
        expect(mat.map).toBeTruthy();
        choose('low');
        expect([mat.map, mat.color.getHex()]).toEqual([null, (await import('../src/palette')).C.sand]);
        choose('high');
        expect(mat.map).toBeTruthy();
        expect([soft.visible, mat.opacity]).toEqual([true, 1]);

        const winter        = await load(WINTER);
        const [snowed, wet] = winter.edge.children as Mesh[];
        expect([snowed.visible, wet.visible]).toEqual([false, false]);
    });
});
