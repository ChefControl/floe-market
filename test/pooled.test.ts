import { Box3, BoxGeometry, Group, type InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, type Object3D, Plane, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { loadGame } from './helpers';

// Out of the way of the game's own things: only instances past here are the test's.
const FAR = 900;

async function setUp({ merging = false }: { merging?: boolean } = {})
{
    const game                        = await loadGame();
    const { drawPooled, poolsNow }    = await import('../src/pooled');
    const { scene, camera, renderer } = game.render;

    if (merging)
    {
        (await import('../src/batch')).batchStill(scene);
    }

    drawPooled(scene);

    const frame = () =>
    {
        scene.updateMatrixWorld();
        scene.onBeforeRender(renderer, scene, camera, null!, null!, null!);
    };

    const placesOf = (mesh2: Mesh) =>
    {
        const point = poolsNow().find(point2 => point2.geo === mesh2.geometry && point2.mat === mesh2.material && point2.cast === mesh2.castShadow && point2.recv === mesh2.receiveShadow);

        return point ? instances(point.mesh).filter(vector => vector.x > FAR - 50) : [];
    };

    return { g: game, scene, frame, placesOf, poolsNow };
}

function instances(mesh: InstancedMesh)
{
    const out: Vector3[] = [];
    const matrix         = new Matrix4();

    for (let i = 0; i < mesh.count; i++)
    {
        mesh.getMatrixAt(i, matrix);
        out.push(new Vector3().setFromMatrixPosition(matrix));
    }

    return out;
}

const at = (object: Object3D) =>
{
    object.updateWorldMatrix(true, false);

    return new Vector3().setFromMatrixPosition(object.matrixWorld);
};

const meshesIn = (object: Object3D) =>
{
    const out: Mesh[] = [];
    object.traverse(object2 =>
    {
        if ((object2 as Mesh).isMesh)
        {
            out.push(object2 as Mesh);
        }
    });

    return out;
};

// Something of several parts, one of which moves by itself.
async function pooledFish()
{
    const { pooled } = await import('../src/pooled');
    const part       = () => new Mesh(new BoxGeometry(), new MeshLambertMaterial());
    const body       = part();
    const tail       = new Group().add(part());
    tail.position.x = -0.6;

    return { g: pooled(new Group().add(body, tail, part(), part())), body, tail };
}

describe('pooled drawing', () =>
{
    it('draws every item of a kind in one call, where each one is, and none of them by itself', async () =>
    {
        const { g, scene, frame, placesOf, poolsNow }           = await setUp();
        const { newPlate, newBox, newBowl, newFillet, newBill } = g.items;
        const things                                            = [newPlate({ value: 10, premium: false }), newPlate({ value: 10, premium: false }), newPlate({ value: 20, premium: true }), newBox({ value: 30, premium: false }), newBowl({ mush: true }), newFillet(), newBill(5)];
        things.forEach((mesh2, i) =>
        {
            mesh2.position.set(FAR + i, 1, 0);
            mesh2.rotation.y = i * 0.3;
            scene.add(mesh2);
        });
        frame();

        for (const thing of things)
        {
            for (const mesh2 of meshesIn(thing))
            {
                expect(mesh2.layers.mask).toBe(0); // not drawn itself
                const mine = placesOf(mesh2).filter(vector => vector.distanceTo(at(mesh2)) < 1e-4);
                expect(mine).toHaveLength(1);
            }
        }

        // the two plain plates share their plate's call and their nigiri's
        const [first, second] = things;
        expect(placesOf(first)).toHaveLength(2);
        expect(placesOf(first.children[0] as Mesh)).toHaveLength(2);

        const plate = poolsNow().find(point => point.geo === (second).geometry && point.mat === (second).material)!;
        expect(plate.mesh.material).not.toBe(plate.mat);
        expect(plate.mesh.material).toBeInstanceOf(MeshLambertMaterial);
        expect((plate.mesh.material as MeshLambertMaterial).color.getHex()).toBe((plate.mat as MeshLambertMaterial).color.getHex());
        expect([plate.mesh.castShadow, plate.mesh.receiveShadow]).toEqual([true, true]);
        const matrix = new Matrix4();
        const i      = instances(plate.mesh).findIndex(vector => vector.distanceTo(at(second)) < 1e-4);
        plate.mesh.getMatrixAt(i, matrix);
        matrix.elements.forEach((element, index) => expect(element).toBeCloseTo(second.matrixWorld.elements[index], 5));
        // it's never culled as a whole, has no bounds to work out (levelCull.ts never hides it for them), and rays pass
        expect(plate.mesh.frustumCulled).toBe(false);
        expect(new Box3().setFromObject(scene.getObjectByName('pooled')!).isEmpty()).toBe(true);
        // and none of it takes part in the merging of what stands still (batch.ts)
        expect(things.every(mesh3 => mesh3.userData.noBatch)).toBe(true);
    });

    it('follows them as they move, hide, fly and go, and as the graphics change', async () =>
    {
        const { g, scene, frame, placesOf } = await setUp();
        const { drawGoods, Holder }         = await import('../src/holder');
        const { moveFlights }               = await import('../src/ecs/goods');
        const { addStock, simulation }      = await import('../src/simulation');
        const fly                           = (dt: number) => drawGoods(moveFlights(simulation.air, dt));
        const { choose }                    = await import('../src/graphics');
        const plate                         = g.items.newPlate({ value: 10, premium: false });
        const nigiri                        = plate.children[0] as Mesh;
        plate.position.set(FAR, 1, 0);
        scene.add(plate);
        frame();
        expect(placesOf(plate)).toHaveLength(1);
        plate.position.x = FAR + 5;
        frame();
        expect(placesOf(plate)[0].x).toBeCloseTo(FAR + 5);
        // hidden, its nigiri hidden, the group it's in hidden, taken away and put back
        plate.visible = false;
        frame();
        expect([placesOf(plate), placesOf(nigiri)].map(vector => vector.length)).toEqual([0, 0]);
        plate.visible = true;
        nigiri.visible = false;
        frame();
        expect([placesOf(plate), placesOf(nigiri)].map(vector => vector.length)).toEqual([1, 0]);
        nigiri.visible = true;
        const box = new Group();
        scene.add(box);
        box.add(plate);
        box.visible = false;
        frame();
        expect(placesOf(plate)).toHaveLength(0);
        box.visible = true;
        frame();
        expect(placesOf(plate)).toHaveLength(1);
        box.remove(plate);
        frame();
        expect(placesOf(plate)).toHaveLength(0);
        const loose = new Group();
        loose.add(plate);
        frame(); // in a group that isn't in the scene
        expect(placesOf(plate)).toHaveLength(0);
        // flying into a stack: where it is in the air
        const stack = new Holder(i => new Vector3(FAR + 10, 1 + i * 0.05, 0), addStock(5));
        loose.remove(plate);
        plate.position.set(FAR, 1, 0);
        stack.receive({ mesh: plate, dur: 1, arc: 2 });
        fly(0.5);
        frame();
        expect(placesOf(plate)[0].x).toBeCloseTo(at(plate).x);
        expect(placesOf(plate)[0].y).toBeGreaterThan(1.5);
        fly(1);
        frame();
        expect(placesOf(plate)[0].x).toBeCloseTo(FAR + 10);
        // High's shape and Low's (items.ts looks): drawn in whichever there is
        const sack = g.items.newRice();
        sack.position.set(FAR + 20, 1, 0);
        scene.add(sack);
        frame();
        const high = sack.geometry;
        choose('low');
        frame();
        expect(sack.geometry).not.toBe(high);
        expect(placesOf(sack)).toHaveLength(1);
        choose('high');
        frame();
        expect(sack.geometry).toBe(high);
        expect(placesOf(sack)).toHaveLength(1);
    });

    it("lets go of a piece taken out (a plate's sushi, eaten), and pools one put in", async () =>
    {
        const { g, scene, frame, placesOf } = await setUp();
        const { renderer, camera }          = g.render;
        const plate                         = g.items.newPlate({ value: 10, premium: false });
        const nigiri                        = plate.children[0] as Mesh;
        const other                         = g.items.newPlate({ value: 10, premium: false });
        plate.position.set(FAR, 1, 0);
        other.position.set(FAR + 2, 1, 0);
        scene.add(plate, other);
        frame();
        expect(placesOf(nigiri)).toHaveLength(2);
        // eaten (restaurant.ts finishPlate): the plate's left, and its sushi isn't drawn where it was
        plate.clear();
        frame();
        expect(placesOf(plate)).toHaveLength(2);
        expect(placesOf(nigiri).map(vector => vector.x)).toEqual([expect.closeTo(FAR + 2)]);
        // (and not when the frame's drawn again without the scene placed first: looked at the long way)
        scene.onBeforeRender(renderer, scene, camera, null!, null!, null!);
        expect(placesOf(nigiri)).toHaveLength(1);
        // put down by itself, it draws itself
        expect(nigiri.layers.mask).toBe(1);
        nigiri.position.set(FAR + 4, 1, 0);
        scene.add(nigiri);
        frame();
        expect([nigiri.layers.mask, placesOf(nigiri).length]).toEqual([1, 1]);
        // put on the other plate, it's pooled with that one's
        nigiri.position.set(0, 0.1, 0);
        other.add(nigiri);
        frame();
        expect([nigiri.layers.mask, placesOf(nigiri).length]).toEqual([0, 2]);
        expect(placesOf(nigiri).some(vector => vector.distanceTo(at(nigiri)) < 1e-4)).toBe(true);
        // and onto the first again, straight from the other: drawn once, on it
        nigiri.position.set(0, 0.1, 0);
        plate.add(nigiri);
        frame();
        expect(nigiri.layers.mask).toBe(0);
        expect(placesOf(nigiri).filter(vector => vector.distanceTo(at(nigiri)) < 1e-4)).toHaveLength(1);
        // a mesh put in later is pooled, and let go of when it's taken out; something pooled itself put in is drawn once
        const extra = new Mesh(new BoxGeometry(), new MeshLambertMaterial());
        plate.add(extra);
        frame();
        expect([extra.layers.mask, placesOf(extra).length]).toEqual([0, 1]);
        plate.remove(extra);
        frame();
        expect([extra.layers.mask, placesOf(extra).length]).toEqual([1, 0]);
        const chip = g.items.newChip(true);
        plate.add(chip);
        frame();
        expect([chip.layers.mask, placesOf(chip).length]).toEqual([0, 1]);
        // a whole part taken out (a fish's tail): every mesh in it let go of
        const fish = await pooledFish();
        fish.g.position.set(FAR + 6, 1, 0);
        scene.add(fish.g);
        frame();
        const tail = fish.tail.children[0] as Mesh;
        fish.g.remove(fish.tail);
        frame();
        expect([tail.layers.mask, placesOf(tail).length]).toEqual([1, 0]);
    });

    it('draws a piece moved from one to another once, whichever was changed first, on the layers it had', async () =>
    {
        const { g, scene, frame, placesOf } = await setUp();
        const first                         = g.items.newPlate({ value: 10, premium: false });
        const second                        = g.items.newPlate({ value: 10, premium: false });
        const nigiri                        = first.children[0] as Mesh;
        first.position.set(FAR, 1, 0);
        second.position.set(FAR + 2, 1, 0);
        scene.add(first, second);
        frame();
        // b changed first, then the nigiri moved from a to b
        const extra = new Mesh(new BoxGeometry(), new MeshLambertMaterial());
        extra.layers.enable(3);
        nigiri.position.x = 0.3;
        second.add(extra);
        second.add(nigiri);
        frame();
        expect(nigiri.layers.mask).toBe(0);
        expect(placesOf(nigiri).filter(vector => vector.distanceTo(at(nigiri)) < 1e-4)).toHaveLength(1);
        expect(placesOf(nigiri)).toHaveLength(2);
        // taken out, it's back on the layers it had when first pooled
        second.remove(extra);
        frame();
        expect(extra.layers.mask).toBe(1 | 1 << 3);
        // into one that's been let go of (in a group thrown away, and put back): it draws itself, as that one does
        const carrier = new Group();
        scene.add(carrier);
        carrier.add(second);
        frame();
        scene.remove(carrier);

        for (let i = 0; i < 600; i++)
        {
            frame();
        }

        scene.add(carrier);
        frame();
        expect(second.layers.mask).toBe(1);
        const back = g.items.newPlate({ value: 10, premium: false }).children[0] as Mesh;
        first.add(back);
        frame();
        expect(back.layers.mask).toBe(0);
        back.position.x = -0.3;
        second.add(extra);
        second.add(back);
        frame();
        expect([back.layers.mask, placesOf(back).filter(vector => vector.distanceTo(at(back)) < 1e-4).length]).toEqual([1, 0]);
    });

    it('draws a piece by itself while it draws its own way, and back in its pool after', async () =>
    {
        const { g, scene, frame, placesOf } = await setUp();
        const fish                          = await pooledFish();
        fish.g.position.set(FAR, 1, 0);
        scene.add(fish.g);
        frame();

        // a pool each
        for (const mesh2 of meshesIn(fish.g))
        {
            expect([mesh2.layers.mask, placesOf(mesh2).length]).toEqual([0, 1]);
        }

        // the tail wiggles: its pool has it turned
        fish.tail.rotation.y = 0.4;
        frame();
        const tail = fish.tail.children[0] as Mesh;
        expect(placesOf(tail)[0].distanceTo(at(tail))).toBeLessThan(1e-4);
        // on the chopping block, cut with a clipping plane (fishing.ts): drawn by itself
        const was = fish.body.material;
        const cut = (was).clone();
        cut.clippingPlanes = [new Plane(new Vector3(1, 0, 0), 0)];
        fish.body.material = cut;
        frame();
        expect([fish.body.layers.mask, placesOf(fish.body).length]).toEqual([1, 0]);
        fish.body.material = was;
        frame();
        expect(fish.body.layers.mask).toBe(0);
        // see-through, or turned inside out
        const bowl = g.items.newBowl({ mush: false });
        bowl.position.set(FAR + 2, 1, 0);
        scene.add(bowl);
        const clear = (bowl.material as MeshLambertMaterial).clone();
        clear.transparent = true;
        clear.opacity = 0.5;
        const solid = bowl.material;
        bowl.material = clear;
        frame();
        expect(bowl.layers.mask).toBe(1);
        bowl.material = solid;
        bowl.scale.x = -1;
        frame();
        expect(bowl.layers.mask).toBe(1);
        bowl.scale.x = 1;
        frame();
        expect(bowl.layers.mask).toBe(0);
    });

    it('sends up only the places that changed, and nothing when nothing moved', async () =>
    {
        const { g, scene, frame, placesOf, poolsNow } = await setUp();
        const bowls                                   = [0, 1, 2].map(i =>
        {
            const second = g.items.newBowl({ mush: false });
            second.position.set(FAR + i, 1, 0);
            scene.add(second);

            return second;
        });
        frame();
        frame();
        const pool  = poolsNow().find(point => point.geo === bowls[0].geometry && point.mat === bowls[0].material)!.mesh;
        const first = pool.instanceMatrix;

        const sent = () => first.clearUpdateRanges();
        sent();
        const version2 = first.version;
        frame();
        frame();
        expect(first.version).toBe(version2);
        expect(first.updateRanges).toHaveLength(0);
        // one moved: just its place, where it is now
        bowls[1].position.y = 2;
        frame();
        expect(first.version).toBe(version2 + 1);
        const factor = instances(pool).findIndex(vector => vector.distanceTo(at(bowls[1])) < 1e-4);
        expect(first.updateRanges).toEqual([{ start: factor * 16, count: 16 }]);
        sent();
        frame();
        expect(first.version).toBe(version2 + 1);
        // two moved over two frames, not sent between: one range over both
        bowls[0].position.y = 2;
        frame();
        bowls[2].position.y = 2;
        frame();
        const ks = [0, 2].map(i => instances(pool).findIndex(vector => vector.distanceTo(at(bowls[i])) < 1e-4)).sort((x, y) => x - y);
        expect(first.updateRanges).toEqual([{ start: ks[0] * 16, count: (ks[1] - ks[0] + 1) * 16 }]);
        sent();
        // one hidden: those after it move up a place, and are sent
        const k0 = instances(pool).findIndex(vector => vector.distanceTo(at(bowls[0])) < 1e-4);
        bowls[0].visible = false;
        frame();
        expect(placesOf(bowls[1])).toHaveLength(2);
        expect(first.updateRanges).toEqual([{ start: k0 * 16, count: 32 }]);
        // drawn again without the scene placed first (no marks to go by): every place sent, to be safe
        sent();
        bowls[0].visible = true;
        frame();
        sent();
        scene.onBeforeRender(g.render.renderer, scene, g.render.camera, null!, null!, null!);
        expect(first.updateRanges).toEqual([{ start: 0, count: pool.count * 16 }]);
        expect(placesOf(bowls[0]).length).toBe(3);
    });

    it('keeps every place right where it sends nothing: grown, through Low and back, emptied and filled', async () =>
    {
        const { g, scene, frame, poolsNow } = await setUp();
        const { choose }                    = await import('../src/graphics');

        const right = (things: Object3D[]) =>
        {
            for (const mesh2 of things.flatMap(meshesIn))
            {
                if (mesh2.layers.mask)
                {
                    continue;
                }

                const point     = poolsNow().find(point2 => point2.geo === mesh2.geometry && point2.mat === mesh2.material && point2.cast === mesh2.castShadow && point2.recv === mesh2.receiveShadow)!;
                const elements2 = mesh2.matrixWorld.elements;
                const mm        = new Matrix4();
                const found     = Array.from({ length: point.mesh.count }, (_, i) => i).some(i =>
                {
                    point.mesh.getMatrixAt(i, mm);

                    return mm.elements.every((x, j) => Math.abs(x - elements2[j]) < 1e-3); // (sent as 32-bit numbers)
                });
                expect(found).toBe(true);
            }
        };

        const chips = Array.from({ length: 20 }, (_, i) =>
        {
            const mesh2 = g.items.newChip(false);
            mesh2.position.set(FAR + i * 0.3, 1, 0);
            scene.add(mesh2);

            return mesh2;
        });
        const plates = [0, 1].map(i =>
        {
            const point = g.items.newPlate({ value: 10, premium: i > 0 });
            point.position.set(FAR + i, 2, 0);
            scene.add(point);

            return point;
        });
        const sack = g.items.newRice();
        sack.position.set(FAR + 3, 2, 0);
        scene.add(sack);
        frame();
        frame();
        right([...chips, ...plates, sack]);
        choose('low');
        frame();
        right([...plates, sack]);
        choose('high');
        frame();
        right([...plates, sack]);
        choose('low');
        frame();
        frame();
        right([...plates, sack]);
        choose('high');
        frame();
        chips.forEach(mesh2 =>
        {
            mesh2.visible = false;
        });
        frame();
        chips.forEach(mesh2 =>
        {
            mesh2.visible = true;
        });
        frame();
        frame();
        right(chips);
        // turned inside out by what it's in: its nigiri too
        const nigiri = plates[0].children[0] as Mesh;
        plates[0].scale.x = -1;
        frame();
        expect([plates[0].layers.mask, nigiri.layers.mask]).toEqual([1, 1]);
        plates[0].scale.x = 1;
        frame();
        frame();
        expect([plates[0].layers.mask, nigiri.layers.mask]).toEqual([0, 0]);
        right([...chips, ...plates, sack]);
    });

    it("looks up a piece's pool again only when what it's drawn with changes", async () =>
    {
        const { g, scene, frame } = await setUp();
        const { lookups }         = await import('../src/pooled');
        const plate               = g.items.newPlate({ value: 10, premium: false });
        plate.position.set(FAR, 1, 0);
        scene.add(plate);
        frame();
        const count2 = lookups.n;
        plate.position.x = FAR + 1;
        frame();
        frame();
        expect(lookups.n).toBe(count2);
        plate.castShadow = !plate.castShadow;
        frame();
        expect(lookups.n).toBe(count2 + 1);
        plate.material = (plate.material as MeshLambertMaterial).clone();
        frame();
        expect(lookups.n).toBe(count2 + 2);
        // turned inside out and back: no look up, but drawn by itself meanwhile
        plate.scale.x = -1;
        frame();
        expect([plate.layers.mask, lookups.n]).toEqual([1, count2 + 2]);
        plate.scale.x = 1;
        frame();
        expect([plate.layers.mask, lookups.n]).toEqual([0, count2 + 2]);
    });

    it('makes room as more come, all of them drawn', async () =>
    {
        const { g, scene, frame, placesOf } = await setUp();
        const chips                         = Array.from({ length: 70 }, (_, i) =>
        {
            const mesh2 = g.items.newChip(true);
            mesh2.position.set(FAR + (i % 10) * 0.3, 1 + Math.floor(i / 10) * 0.03, 0);
            scene.add(mesh2);

            return mesh2;
        });
        frame();
        expect(placesOf(chips[0])).toHaveLength(70);
        chips.slice(0, 30).forEach(mesh2 => scene.remove(mesh2));
        frame();
        // (the same pool: the 40 left, and none where those taken away were)
        const left = placesOf(chips[69]);
        expect(left).toHaveLength(40);
        expect(chips.slice(0, 30).some(mesh2 => left.some(vector => vector.distanceTo(mesh2.position) < 1e-4))).toBe(false);
    });

    it('lets go of what was in a group thrown away, and it draws itself if that group comes back', async () =>
    {
        const { g, scene, frame, placesOf } = await setUp();
        const carrier                       = new Group();
        scene.add(carrier);
        const bowl = g.items.newBowl({ mush: false });
        bowl.position.set(FAR, 1, 0);
        carrier.add(bowl);
        frame();
        expect([bowl.layers.mask, placesOf(bowl).length]).toEqual([0, 1]);
        scene.remove(carrier); // (the bowl itself hears nothing)

        for (let i = 0; i < 600; i++)
        {
            frame();
        }

        expect(bowl.layers.mask).toBe(1);
        scene.add(carrier);
        frame();
        expect([bowl.layers.mask, placesOf(bowl).length]).toEqual([1, 0]);
        // put somewhere itself, it's pooled again
        scene.add(bowl);
        frame();
        expect([bowl.layers.mask, placesOf(bowl).length]).toEqual([0, 1]);
    });

    it('gives every rice ball, sack, box and plate of a kind one shape and one material', async () =>
    {
        const { g: { items } } = await setUp();
        const fine             = { value: 5, premium: true };
        const plain            = { value: 5, premium: false };
        const kinds            = [items.newReadyRice, items.newRice, () => items.newBox(fine), () => items.newBox(plain), () => items.newPlate(fine), () => items.newPlate(plain)];
        const seen             = new Set();

        for (const make of kinds)
        {
            const [first, second] = [meshesIn(make()), meshesIn(make())];
            expect(first).toHaveLength(second.length);
            first.forEach((mesh2, i) =>
            {
                expect(mesh2.geometry).toBe(second[i].geometry);
                expect(mesh2.material).toBe(second[i].material);
                seen.add(mesh2.geometry);
            });
        }

        // a rice ball, a sack and two boxes of one piece each, and two plates with their sushi
        expect(seen.size).toBe(8);
    });

    it("takes nothing from the game's luck, and nothing new goes into the scene while playing", async () =>
    {
        const { g, scene, frame } = await setUp();
        const things              = [g.items.newPlate({ value: 10, premium: true }), g.items.newBox({ value: 5, premium: true }), g.items.newRice(), g.items.newMushroom(), g.items.newReadyRice(), g.items.newCuredFish()];
        things.forEach((mesh2, i) =>
        {
            mesh2.position.set(FAR + i, 1, 0);
            scene.add(mesh2);
        });
        const kids = scene.children.length;
        let draws  = 0;
        const luck = Math.random;
        vi.spyOn(Math, 'random').mockImplementation(() =>
        {
            draws++;

            return luck();
        });
        frame();
        frame();
        vi.mocked(Math.random).mockRestore();
        expect(draws).toBe(0);
        expect(scene.children.length).toBe(kids); // (the pools are in one group, put in at the start)
    });

    it('leaves what it draws out of the merging, standing still or not', async () =>
    {
        let now = 1000;
        vi.spyOn(performance, 'now').mockImplementation(() => now);
        const { g, scene, frame } = await setUp({ merging: true });
        const bowls               = [g.items.newBowl({ mush: false }), g.items.newBowl({ mush: true })];
        bowls.forEach((second, i) =>
        {
            second.position.set(FAR + i, 1, 0);
            scene.add(second);
        });

        for (let i = 0; i < 60; i++)
        {
            now += 50;
            frame();
        }

        const merged = (scene.getObjectByName('batches')!.children as Mesh[]).filter(mesh2 =>
        {
            mesh2.geometry.computeBoundingBox();

            return mesh2.geometry.boundingBox!.max.x > FAR - 50;
        });
        expect(merged).toHaveLength(0);
        expect(bowls.flatMap(meshesIn).every(mesh2 => mesh2.layers.mask === 0)).toBe(true);
    });
});
