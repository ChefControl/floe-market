import {
    Box3, BoxGeometry, type BufferGeometry, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Mesh, MeshLambertMaterial,
    type Object3D, Shape, ShapeGeometry, SphereGeometry,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { loadGame } from './helpers';
import { STAGE2 } from './scenery';

const shown = (object: Object3D) =>
{
    for (let point: Object3D | null = object; point; point = point.parent)
    {
        if (!point.visible)
        {
            return false;
        }
    }

    return true;
};

const packed = (geometry2: BufferGeometry) => geometry2.attributes.normal?.array instanceof Int8Array;

function seeded(seed: number)
{
    return () =>
    {
        seed = seed + 0x6D2B79F5 | 0;
        let time = Math.imul(seed ^ seed >>> 15, 1 | seed);
        time = time + Math.imul(time ^ time >>> 7, 61 | time) ^ time;

        return ((time ^ time >>> 14) >>> 0) / 4294967296;
    };
}

async function loadWith(other: 'potato' | 'low' | 'high')
{
    const get = Storage.prototype.getItem;
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string)
    {
        return key === 'floe-market-graphics' ? other : get.call(this, key);
    });
    const game = await loadGame();
    spy.mockRestore();

    return game;
}

describe('eye candy', () =>
{
    it('shows more on High than on Low, and has no scenery left that is drawn in code', async () =>
    {
        const game       = await loadGame({ tiles: STAGE2 });
        const { Person } = await import('../src/characters');
        const { choose } = await import('../src/graphics');

        const inPerson = (object: Object3D) =>
        {
            for (let point: Object3D | null = object; point; point = point.parent)
            {
                if (point instanceof Person)
                {
                    return true;
                }
            }

            return false;
        };

        const scenery = () =>
        {
            const found: Mesh[] = [];
            game.render.scene.traverse(object =>
            {
                if (object instanceof Mesh && !inPerson(object) && shown(object))
                {
                    found.push(object);
                }
            });

            return found;
        };

        const inCode = () => scenery().filter(({ geometry }) => packed(geometry));

        const high = scenery();
        expect(inCode()).toHaveLength(0);
        choose('low');
        const low = new Set(scenery());
        expect(inCode()).toHaveLength(0);
        expect(high.some(mesh => !low.has(mesh))).toBe(true);
        choose('high');
        expect(scenery()).toHaveLength(high.length);
    });

    it("builds the scenery off the game's luck: the same luck is left whichever graphics the device has", async () =>
    {
        await loadWith('high');
        const high = [Math.random(), Math.random()];
        // same seed again (setup.ts), then Low
        vi.spyOn(Math, 'random').mockImplementation(seeded(1));
        await loadWith('low');
        expect([Math.random(), Math.random()]).toEqual(high);
        // and Potato, which never builds High
        vi.spyOn(Math, 'random').mockImplementation(seeded(1));
        await loadWith('potato');
        expect([Math.random(), Math.random()]).toEqual(high);
    });

    it('draws on Potato exactly what Low draws, but for the far pines and the clouds', async () =>
    {

        const drawn = (scene: Object3D, less: Object3D[] = []) =>
        {
            const out: string[] = [];
            scene.updateMatrixWorld(true);
            scene.traverse(object =>
            {
                if (!(object instanceof Mesh) || !shown(object))
                {
                    return;
                }

                for (let up: Object3D | null = object; up; up = up.parent)
                {
                    if (less.includes(up))
                    {
                        return;
                    }
                }

                out.push(`${object.geometry.attributes.position?.count} ${object.matrixWorld.elements.map(element => element.toFixed(3))}`);
            });

            return out.sort();
        };

        vi.spyOn(Math, 'random').mockImplementation(seeded(1));
        const lowGame = await loadWith('low');
        const far     = (await import('../src/backdrop')).backdrop;
        // (Potato leaves these out, backdrop.ts: most of the backdrop's triangles)
        const low = drawn(lowGame.render.scene, [far.pines, far.clouds]);
        expect(drawn(lowGame.render.scene).length - low.length).toBe(far.pines.children.length + far.clouds.children.length);
        vi.spyOn(Math, 'random').mockImplementation(seeded(1));
        const potato = drawn((await loadWith('potato')).render.scene);
        expect(potato.length).toBeGreaterThan(100);
        expect(potato).toEqual(low);
    });

    it("copies the shapes it bakes without building a spare one first, taking the luck three.js' own copy took", async () =>
    {
        const { copyGeo } = await import('../src/render');

        const draws = (callback: () => unknown) =>
        {
            const luck = Math.random;
            let count2 = 0;

            Math.random = () =>
            {
                count2++;

                return luck();
            };

            try
            {
                callback();
            }
            finally
            {
                Math.random = luck;
            }

            return count2;
        };

        // clone() would build a 32-sided cylinder first, then copy this one over it
        expect(copyGeo(new CylinderGeometry(1, 1, 1, 8))).not.toBeInstanceOf(CylinderGeometry);
        const shape  = new Shape().moveTo(0, 0).lineTo(1, 0).lineTo(0, 1);
        const shapes = [new CylinderGeometry(1, 1, 1, 8), new SphereGeometry(1, 7, 5), new ShapeGeometry(shape), new ExtrudeGeometry(shape)];

        for (const geo of shapes)
        {
            // one name each, and a Shape's geometry a second, for the shape its clone() makes first
            expect(draws(() => copyGeo(geo))).toBe(draws(() => geo.clone()));
            const copy = copyGeo(geo);
            const x    = geo.attributes.position.getX(0);
            expect(copy.attributes.position.array).toEqual(geo.attributes.position.array);
            expect(copy.index?.array).toEqual(geo.index?.array);
            copy.translate(5, 0, 0); // a copy: moving it leaves the shape alone
            expect(geo.attributes.position.getX(0)).toBe(x);
        }
    });

    it('rolls the sea and rocks the floes on High, with the flat sea and its foam on Low', async () =>
    {
        const game         = await loadGame();
        const { choose }   = await import('../src/graphics');
        const seas: Mesh[] = [];
        game.render.scene.traverse(object =>
        {
            if (object instanceof Mesh && (object.material as { customProgramCacheKey?: () => string }).customProgramCacheKey?.() === 'sea')
            {
                seas.push(object);
            }
        });

        expect(seas).toHaveLength(3);
        expect(seas.every(shown)).toBe(true);
        const box = new Box3();

        for (const sea of seas)
        {
            box.union(new Box3().setFromObject(sea));
        }

        expect(box.min.x).toBeLessThan(-90);
        expect(box.min.z).toBeLessThan(-62);

        const { seaGeometry } = await import('../src/sea');
        const geo             = seaGeometry(9, 5.4);
        const point           = geo.attributes.position;

        for (let i = 0; i < point.count; i++)
        {
            const x = point.getX(i);
            const y = point.getY(i);
            expect(Math.abs(x) <= 4.5001 && Math.abs(y) <= 2.7001).toBe(true);

            if (Math.abs(Math.abs(x) - 4.5) < 1e-3)
            {
                expect((y + 2.7) / 0.9).toBeCloseTo(Math.round((y + 2.7) / 0.9), 5);
            }

            if (Math.abs(Math.abs(y) - 2.7) < 1e-3)
            {
                expect((x + 4.5) / 0.9).toBeCloseTo(Math.round((x + 4.5) / 0.9), 5);
            }
        }

        choose('low');
        expect(seas.some(shown)).toBe(false);
        game.run(1); // and the floes still bob
    });

    it('lightens the renderer on Low: a smaller shadow map with hard edges', async () =>
    {
        const game       = await loadGame();
        const { choose } = await import('../src/graphics');
        const { sun }    = game.render;
        expect([sun.shadow.mapSize.x, sun.shadow.radius]).toEqual([1024, 3]);
        choose('low');
        expect([sun.shadow.mapSize.x, sun.shadow.radius]).toEqual([512, 1]);
        game.render.shadowSize.px = 2048; // stage 2's wider shadows
        game.render.fitRenderer();
        expect(sun.shadow.mapSize.x).toBe(1024);
        choose('high');
        expect(sun.shadow.mapSize.x).toBe(2048);
    });

    it('sets off effects on High only, each kind drawn at once, gone when they settle', async () =>
    {
        const game       = await loadGame();
        const { choose } = await import('../src/graphics');
        const fx         = await import('../src/fx');
        const { V }      = game.util;

        const bits = () =>
        {
            let count2 = 0;
            game.render.scene.traverse(object =>
            {
                if (object instanceof InstancedMesh && object.name === 'fx')
                {
                    count2 += object.count;
                }
            });

            return count2;
        };

        const before = game.render.scene.children.length;
        fx.splashFx({ x: -2, z: -9 });
        fx.chipsFx(V(0.5, 1, -5.6));
        fx.coinsFx(V(0, 1, 0));
        fx.glint(V(3, 0.6, 7));
        fx.unlockFx({ x: 0, z: 2 });
        fx.chimney(V(26, 3, 6));
        fx.steamer(V(0, 1, 0), () => true);
        game.run(0.1);
        expect(bits()).toBeGreaterThan(40);
        expect(game.render.scene.children.length).toBe(before); // nothing new made while playing
        fx.coinsFx(V(0, 1, 0));
        game.run(4);
        // only the chimneys' and the pot's puffs now: a few seconds' worth each (smoke every ~0.2 s, steam every ~0.3 s)
        const steady = bits();
        expect(steady).toBeGreaterThan(0);
        expect(steady).toBeLessThan(60);
        choose('low');
        game.run(0.1);
        fx.splashFx({ x: -2, z: -9 });
        game.run(0.1);
        expect(bits()).toBe(0);
    });

    it('bakes shapes small, switches High and Low, and fades seasonal layers in and out', async () =>
    {
        await loadGame();
        const kit                   = await import('../src/kit');
        const { choose }            = await import('../src/graphics');
        const { setSeason, season } = await import('../src/season');
        const build                 = new kit.Build()
            .add({ geo: kit.rbox({ width: 1, height: 0.2, depth: 0.5 }), color: 0xC3875D, x: 0, y: 0, z: 0 })
            .add({ geo: new SphereGeometry(1, 4, 3).toNonIndexed(), color: 0xFFFFFF, x: 1, y: 0, z: 0, rot: [0, 1, 0], scale: 0.5 })
            .add({ geo: kit.K.ball, color: 0xFFFFFF, x: 0, y: 0.2, z: 0, rot: null, scale: 0.01 });
        const mesh2 = build.mesh();
        const geo   = mesh2.geometry;
        expect(packed(geo)).toBe(true);
        expect(geo.attributes.color.array).toBeInstanceOf(Uint8Array);
        expect(geo.attributes.uv).toBeUndefined();
        // the bevelled box: 6 faces, 12 edge strips and 8 corners, 44 triangles; the unindexed ball gets an index of its own
        expect(kit.rbox({ width: 1, height: 0.2, depth: 0.5 }).index!.count).toBe(44 * 3);
        const ball = new SphereGeometry(1, 4, 3).toNonIndexed().attributes.position.count;
        const own  = kit.rbox({ width: 1, height: 0.2, depth: 0.5 }).index!.count + ball + kit.K.ball.index!.count;
        // its shadow comes after it, drawn only in the shadow pass: the box plain, the ball as it was, the speck left out
        expect([geo.drawRange.start, geo.drawRange.count, geo.index!.count]).toEqual([0, own, own + 36 + ball]);
        (mesh2.onBeforeShadow as () => void)();
        expect(geo.drawRange.start).toBe(own);
        (mesh2.onAfterShadow as () => void)();
        expect([geo.drawRange.start, geo.drawRange.count]).toEqual([0, own]);
        expect(build.mesh({ cast: false }).geometry.index!.count).toBe(own);
        expect(kit.rbox({ width: 1, height: 0.2, depth: 0.5 })).toBe(kit.rbox({ width: 1, height: 0.2, depth: 0.5 })); // shared by size
        expect(kit.shade(0x808080, 0.5)).toBe(0x404040);
        expect(kit.mix(0x000000, 0xFFFFFF, 0.5)).toBe(0x808080);
        const luck = Math.random;
        expect(kit.quietly(() => Math.random === luck)).toBe(false);
        expect(Math.random).toBe(luck);
        const low  = new Mesh();
        const high = new Mesh();
        kit.detail(low, high);
        expect([low.visible, high.visible]).toEqual([false, true]);
        choose('low');
        expect([low.visible, high.visible]).toEqual([true, false]);
        choose('high');
        const snow = kit.seasonLayer(new Mesh(new SphereGeometry(), new MeshLambertMaterial()), [1, 0, 0, 0]);
        setSeason({ index: 0, time: 0, silent: true });
        expect(snow.visible).toBe(true);
        setSeason({ index: 1 }); // spring comes: the snow thaws over a few seconds
        expect([snow.visible, season.k]).toEqual([true, 0]);
        setSeason({ index: 1, time: 0, silent: true });
        expect(snow.visible).toBe(false);
    });

    it('draws what stands still merged, a call for many, and lets anything that moves, hides or goes drop out at once', async () =>
    {
        await loadGame();
        const { batchInfo, batchStill } = await import('../src/batch');
        const { mat, scene }            = await import('../src/render');
        const { Person }                = await import('../src/characters');
        let now                         = 1000;
        vi.spyOn(performance, 'now').mockImplementation(() => now);

        const frame = (scale = 0.05) =>
        {
            now += scale * 1000;
            scene.updateMatrixWorld();
            scene.onBeforeRender(null!, null!, null!, null!, null!, null!);
        };

        batchStill(scene);
        const box  = new BoxGeometry(1, 1, 1);
        const lamp = new MeshLambertMaterial({ color: 0xFFEEAA, emissive: 0x332200 });
        // three plain colours and a lamp, side by side in one patch of the map, and someone standing there
        const parts = [mat(0xC3875D), mat(0x8A5A3B), mat(0xC3875D), lamp].map((material2, i) =>
        {
            const mesh2 = new Mesh(box, material2);
            mesh2.position.set(1000 + i * 2, 0, 1000);
            scene.add(mesh2);

            return mesh2;
        });
        const person = new Person(0x4A90D9);
        person.position.set(1000, 0, 1003);
        scene.add(person);

        const merged = () => (scene.getObjectByName('batches')!.children as Mesh[]).filter(mesh2 =>
        {
            mesh2.geometry.computeBoundingBox();

            return mesh2.geometry.boundingBox!.min.x > 990;
        });
        const paint  = () => merged().filter(mesh2 => mesh2.geometry.attributes.color);
        const before = batchInfo().rebuilds;
        frame();
        expect(merged()).toHaveLength(0);

        for (let i = 0; i < 16; i++)
        {
            frame();
        }

        expect(merged()).toHaveLength(0);

        for (let i = 0; i < 24; i++)
        {
            frame();
        }

        // the plain colours in one mesh, painted; the lamp (it glows) in its own; the person not at all
        expect(merged()).toHaveLength(2);
        expect(parts.map(point => point.layers.mask)).toEqual([0, 0, 0, 0]);
        expect(person.body.children.every(object => object.layers.mask === 1)).toBe(true);
        expect(paint()[0].geometry.attributes.position.count).toBe(3 * box.attributes.position.count);
        // one moves: it's drawn by itself at once, and the rest merged without it
        parts[1].position.y = 0.5;
        frame();
        expect(parts[1].layers.mask).toBe(1);
        expect(paint()[0].geometry.attributes.position.count).toBe(2 * box.attributes.position.count);
        // one hides, one's taken away
        parts[0].visible = false;
        scene.remove(parts[2]);
        frame();
        expect([parts[0].layers.mask, parts[2].layers.mask]).toEqual([1, 1]);
        expect(paint()).toHaveLength(0);
        expect(batchInfo().rebuilds).toBeGreaterThan(before);

        for (const person2 of [...parts, person])
        {
            scene.remove(person2);
        }

        frame();
    });
});
