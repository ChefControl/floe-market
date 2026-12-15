import { type InstancedMesh, Matrix4, Mesh, type MeshLambertMaterial, type Object3D, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

type Game = Awaited<ReturnType<typeof loadGame>>;
const STAGE2  = bought(...MARKET, 'sushi', ...FLOE_SUSHI);
const WINTER  = 0;
const  SPRING = 1;
const  SUMMER = 2;
const  AUTUMN = 3;

const meshes = (object: Object3D) =>
{
    const all: Mesh[] = [];
    object.traverse(object2 =>
    {
        if (object2 instanceof Mesh)
        {
            all.push(object2);
        }
    });

    return all;
};

function corners(object: Object3D)
{
    const out: Vector3[] = [];
    const  at            = new Matrix4();
    object.updateWorldMatrix(true, true);

    for (const mesh of meshes(object))
    {
        const point   = mesh.geometry.attributes.position;
        const  copies = (mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh).count : 1;

        for (let index = 0; index < copies; index++)
        {
            if ((mesh as InstancedMesh).isInstancedMesh)
            {
                (mesh as InstancedMesh).getMatrixAt(index, at);
            }
            else
            {
                at.identity();
            }

            at.premultiply(mesh.matrixWorld);

            for (let i = 0; i < point.count; i++)
            {
                out.push(new Vector3().fromBufferAttribute(point, i).applyMatrix4(at));
            }
        }
    }

    return out;
}

const named = (game: Game, name: string) => game.render.scene.getObjectByName(name)!;

async function loadWith(other: 'potato' | 'low' | 'high', save?: Parameters<typeof loadGame>[0])
{
    const get = Storage.prototype.getItem;
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string)
    {
        return key === 'floe-market-graphics' ? other : get.call(this, key);
    });
    const game = await loadGame(save);
    spy.mockRestore();

    return game;
}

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

    it('keeps its sky and clouds round the camera, in the sky\'s own colour', async () =>
    {
        const game         = await loadGame();
        const { backdrop } = await import('../src/backdrop');
        const cam          = new PerspectiveCamera();
        cam.position.set(30, 20, -10);
        const dome    = backdrop.sky.children[0] as Mesh;
        const  clouds = backdrop.clouds.children[0] as Mesh;

        for (const mesh of [dome, clouds])
        {
            mesh.onBeforeRender(null as never, game.render.scene, cam, mesh.geometry, mesh.material as MeshLambertMaterial, null as never);
            expect(new Vector3().setFromMatrixPosition(mesh.matrixWorld)).toEqual(cam.position);
        }

        expect((dome.material as MeshLambertMaterial).color.getHex()).toBe((game.render.scene.background as { getHex(): number }).getHex());
        // (where they're kept is high over the world, so that down in the cellar they're hidden with the rest of it)
        expect(Math.min(dome.position.y, clouds.position.y)).toBeGreaterThan(300);
    });

    it('has sailboats in summer only, and icebergs when the floes are out', async () =>
    {
        const { FLOE_SIZE } = await import('../src/season');

        for (const season of [WINTER, SPRING, SUMMER, AUTUMN])
        {
            await loadGame({ tiles: STAGE2, season });
            const { backdrop } = await import('../src/backdrop');
            expect(backdrop.boats.children[0].visible).toBe(season === SUMMER);
            expect(backdrop.bergs.visible).toBe(FLOE_SIZE[season] > 0);
            // snow on the village's roofs in winter
            const snow = meshes(backdrop.town).filter(mesh => !mesh.visible);
            expect(snow.length).toBe(season === WINTER ? 0 : 1);
        }
    });

    it('loses its clouds and gulls at night, and gets them back', async () =>
    {
        const game         = await loadGame();
        const { backdrop } = await import('../src/backdrop');
        const clouds       = backdrop.clouds.children[0] as Mesh;
        expect([clouds.visible, backdrop.gulls.visible]).toEqual([true, true]);
        game.stage.setNight(1);
        expect([clouds.visible, backdrop.gulls.visible]).toEqual([false, false]);
        expect((clouds.material as MeshLambertMaterial).opacity).toBe(0);
        game.stage.setNight(0);
        expect([clouds.visible, backdrop.gulls.visible]).toEqual([true, true]);
    });

    it('has gulls wheeling over the bay, clear of the yacht', async () =>
    {
        const game         = await loadGame();
        const { backdrop } = await import('../src/backdrop');
        const gulls        = backdrop.gulls.children[0] as InstancedMesh;
        const where        = () => [...Array(gulls.count)].map((_, i) =>
        {
            const matrix = new Matrix4();
            gulls.getMatrixAt(i, matrix);

            return new Vector3().setFromMatrixPosition(matrix);
        });
        game.run(0.5);
        const before = where();
        game.run(2);
        const after = where();
        expect(gulls.count).toBe(4);
        after.forEach((vector, i) =>
        {
            expect(vector.distanceTo(before[i])).toBeGreaterThan(0.5);
            // over the sea, north of the dock, high over the yacht's upper deck
            expect(vector.z).toBeLessThan(-12);
            expect(vector.y).toBeGreaterThan(7);
        });
    });

    it('leaves the far pines, the clouds and the beach grass out on Potato', async () =>
    {
    // a load that starts on Potato never builds them
        const point = await loadWith('potato', { tiles: STAGE2, season: SUMMER });
        point.run(0.1);
        let { backdrop } = await import('../src/backdrop');
        expect([backdrop.pines.children.length, backdrop.clouds.children.length]).toEqual([0, 0]);
        expect((named(point, 'beachEdge').children[2] as Mesh).geometry.attributes.position.count).toBe(0);
        point.stage.setNight(1);

        const game = await loadWith('high', { tiles: STAGE2, season: SUMMER });
        game.run(0.1);
        ({ backdrop } = await import('../src/backdrop'));
        const { choose } = await import('../src/graphics');
        const grass      = named(game, 'beachEdge').children[2];
        expect(backdrop.pines.children.length).toBe(2);

        for (const [other, shown] of [['high', true], ['potato', false], ['low', true]] as const)
        {
            choose(other);
            expect([backdrop.pines.visible, backdrop.clouds.visible, grass.visible]).toEqual([shown, shown, shown]);
        }
    });
});

describe('the roads', () =>
{
    it('carry on past their ends, round a bend and onto the road behind the hills', async () =>
    {
        const game        = await loadGame();
        const { world }   = game;
        const  { roadOn } = await import('../src/backdrop');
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

    it('have the lighthouse and its island out in the sea, clear of them', async () =>
    {
        const game    = await loadGame();
        const horizon = named(game, 'horizon');
        const tower   = horizon.children.find(object => object.type === 'Group')!;
        // (the coast runs north at BAY.x1, and stage 1's road a step inside it)
        expect(tower.position.x).toBeLessThan(game.layout.BAY.x1 - 5);
        const rocks = horizon.children.filter(object => object instanceof Mesh && object.geometry.type === 'ConeGeometry') as Mesh[];

        for (const rock of rocks)
        {
            expect(rock.position.x + Math.max(rock.scale.x, rock.scale.z) * (rock.geometry as unknown as { parameters: { radius: number } }).parameters.radius).toBeLessThan(game.layout.BAY.x1);
        }

        // and the open sea round them has ripples on it
        const sheet = horizon.children.find(object => object instanceof Mesh && object.geometry.attributes.uv) as Mesh;
        expect((sheet.material as MeshLambertMaterial).map).toBeTruthy();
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
        const  mat       = soft.material as MeshLambertMaterial;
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
