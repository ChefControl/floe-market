import { Box3, Mesh, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Person } from '../src/characters';
import { loadGame } from './helpers';
import { colourOf, countOf, wearing, withPeople } from './peopleShapes';

const characters = () => import('../src/characters');

describe('people', () =>
{
    it('have a face, and hands and shoes on their arms and legs', async () =>
    {
        const game       = await loadGame({ season: 1 });
        const { Person } = await characters();

        for (const look of ['parka', 'fancy', 'chef', 'waiter'] as const)
        {
            const person = new Person(0x5B8DEF, look);
            expect(countOf(person, 'shoe')).toBe(2);
            expect(countOf(person, 'hand')).toBe(2);
            expect(colourOf(person, 'hand')).toBe(person.style.skin);
            expect(person.worn().filter(piece => piece.part.startsWith('eyes'))).toHaveLength(1);
            expect(person.worn().filter(piece => piece.part.startsWith('mouth'))).toHaveLength(1);
        }

        const farmer = new Person(0x7A9E3B, 'farmer');
        expect(countOf(farmer, 'boot')).toBe(2); // wellies, all year
        expect(colourOf(farmer, 'trouser')).toBe(colourOf(farmer, 'overalls'));
        game.run(0.1);
    });

    it('dresses each of them for their job', async () =>
    {
        await loadGame();
        const { Person } = await characters();
        const parts      = (look: Person['look']) => new Set(new Person(0x5B8DEF, look).worn().map(piece => piece.part));
        expect(parts('parka')).toContain('coat');
        expect(parts('fancy')).toContain('lapels');
        expect(parts('chef')).toContain('toquePuff');
        expect(parts('waiter')).toContain('apron');
        expect(parts('farmer')).toContain('farmerHat');
        expect(parts('hooligan')).toContain('stripe');
    });

    it('walks with both feet on the ground, the body dipping and leaning into the stride', async () =>
    {
        const game                   = await loadGame();
        const { Person, animPerson } = await characters();
        const person                 = new Person(0x5B8DEF);
        game.render.scene.add(person);
        const foot = new Vector3();
        let lowest = Infinity;
        let dipped = 0;

        for (let i = 0; i < 60; i++)
        {
            animPerson({ person, moving: true, dt: 1 / 60, carrying: false });
            person.updateMatrixWorld(true);
            const ys = person.legs.map(group => group.localToWorld(foot.set(0, -0.3, 0)).y);
            lowest = Math.min(lowest, ...ys);
            expect(Math.abs(Math.min(...ys))).toBeLessThan(0.012); // one foot or the other is always down
            dipped = Math.min(dipped, person.body.position.y);
        }

        expect(lowest).toBeGreaterThan(-0.02);
        expect(dipped).toBeLessThan(-0.04);
        expect(person.body.rotation.x).toBeGreaterThan(0.04);
        animPerson({ person, moving: false, dt: 1, carrying: false });
        expect(person.body.position.y).toBeCloseTo(0);
    });

    it('breathes standing still, out of step with the person next to them', async () =>
    {
        await loadGame();
        const { Person, animPerson } = await characters();
        const person                 = new Person(0x5B8DEF);
        const second                 = new Person(0x5B8DEF);
        const seen                   = new Set<string>();

        for (let i = 0; i < 90; i++)
        {
            animPerson({ person, moving: false, dt: 1 / 60, carrying: false });
            animPerson({ person: second, moving: false, dt: 1 / 60, carrying: false });
            seen.add(person.body.scale.y.toFixed(3));

            if (i === 45)
            {
                expect(person.body.scale.y).not.toBeCloseTo(second.body.scale.y, 4);
            }
        }

        expect(seen.size).toBeGreaterThan(10);
    });

    it("never touches the game's luck, however many people it dresses or the seasons change them", async () =>
    {
        await loadGame();
        const { Person }    = await characters();
        const { crowd }     = await import('../src/wardrobe');
        const { setSeason } = await import('../src/season');
        const { makeSled }  = await characters();
        const sled          = makeSled(0x7A6FF0, 0x5B8DEF);
        (await import('../src/render')).scene.add(sled);
        const random = vi.spyOn(Math, 'random');
        random.mockClear(); // (the tests' seeded luck is a spy already, with the game's loading on it)
        const person = new Person(0x5B8DEF, 'parka', crowd());
        new Person(0xF4F6F8, 'chef');
        new Person(0x22303C, 'fancy', crowd());
        person.restyle(0xFF6B4A, crowd());
        person.headband(0xF7D038);
        const chef = new Person(0xF4F6F8, 'chef');
        chef.toque({ level: 3 });
        chef.standStill();
        chef.toque({ level: 1 });
        person.sew('patchFront', 0x5E4E3C);
        person.baked();
        setSeason({ index: 2 });
        expect(random).not.toHaveBeenCalled();
        expect(Math.random).toBe(random); // and puts the game's own back
    });

    it('lets go of the clothes nobody is wearing any more, so a long game does not fill a phone', async () =>
    {
        const game                  = await loadGame();
        const { Person, bakesKept } = await characters();
        const { crowd }             = await import('../src/wardrobe');
        game.run(6); // a sweep, to start from what's worn now
        const start   = bakesKept();
        const crowdOf = Array.from({ length: 20 }, () => new Person(0x5B8DEF, 'parka', crowd()));
        game.render.scene.add(...crowdOf);
        // (one each: someone who moves is drawn as one)
        expect(bakesKept()).toBeGreaterThan(start + 15);
        game.run(6);
        const worn = bakesKept();
        expect(worn).toBeGreaterThan(start + 15); // still worn
        game.render.scene.remove(...crowdOf);
        game.run(6);
        expect(bakesKept()).toBeLessThan(worn - 15);
        // and someone who comes back is drawn as before
        game.render.scene.add(crowdOf[0]);
        expect(crowdOf[0].worn().length).toBeGreaterThan(10);
    });

    it('packs each person small: a byte for each colour and normal, and two for each place in the picture', async () =>
    {
        await loadGame();
        const { Person } = await characters();
        const person     = new Person(0x5B8DEF);
        const shell      = person.body.children.find(object => object instanceof Mesh && object.castShadow && object.geometry.attributes.position) as Mesh;
        const first      = shell.geometry.attributes;
        expect(first.uv.array).toBeInstanceOf(Uint16Array);
        expect(first.color.array).toBeInstanceOf(Uint8Array);
        expect(first.normal.array).toBeInstanceOf(Int8Array);
        expect([first.color.normalized, first.normal.normalized, first.uv.normalized]).toEqual([true, true, true]);
    });

    const jointOf = (person: Person) => person.body.children.find((object): object is SkinnedMesh => object instanceof SkinnedMesh && object.visible)!;

    it('draws someone who moves in one mesh, each corner hung from the body, an arm or a leg, swung by its pivot', async () =>
    {
        const game                   = await loadGame();
        const { Person, animPerson } = await characters();
        await withPeople();
        const person = new Person(0x5B8DEF);
        game.render.scene.add(person);
        const j    = jointOf(person);
        const geo  = j.geometry;
        const bone = geo.attributes.skinIndex;
        const pos  = geo.attributes.position;
        expect(geo.attributes.skinWeight.normalized).toBe(true);
        const used = new Set<number>();

        for (let i = 0; i < bone.count; i++)
        {
            used.add(bone.getX(i));
        }

        expect([...used].sort()).toEqual([0, 1, 2, 3, 4]);

        // the hands hang from the arms and the shoes from the legs, each kept in its own pivot's space
        expect(new Set(wearing(person, 'mitt').map(piece => piece.bone))).toEqual(new Set([1, 2]));
        expect(new Set(wearing(person, 'boot').map(piece => piece.bone))).toEqual(new Set([3, 4]));
        // walking: a corner of the left arm is where its pivot puts it now
        animPerson({ person, moving: true, dt: 0.1, carrying: false });
        game.render.scene.updateMatrixWorld();
        j.skeleton.update();
        const i    = Array.from({ length: bone.count }, (_, factor) => factor).find(factor => bone.getX(factor) === 1)!;
        const want = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(person.arms[0].matrix);
        const got  = j.getVertexPosition(i, new Vector3());
        expect(got.distanceTo(want)).toBeLessThan(1e-5);
        expect(got.distanceTo(new Vector3().fromBufferAttribute(pos, i))).toBeGreaterThan(0.05);
        game.render.scene.remove(person);
    });

    it('sends where their arms and legs are to the graphics chip only when one has moved, and lets it go once they have', async () =>
    {
        const game                   = await loadGame();
        const { Person, animPerson } = await characters();
        const person                 = new Person(0x5B8DEF);
        game.render.scene.add(person);
        const j   = jointOf(person);
        const tex = j.skeleton.boneTexture!;

        const frame = (moving: boolean) =>
        {
            animPerson({ person, moving, dt: 1 / 60, carrying: false });
            game.render.scene.updateMatrixWorld();
            j.skeleton.update();
        };

        frame(false);
        const version2 = tex.version;

        // standing and breathing: the body rises and falls, the arms and legs hang as they were
        for (let i = 0; i < 30; i++)
        {
            frame(false);
        }

        expect(tex.version).toBe(version2);
        frame(true);
        expect(tex.version).toBeGreaterThan(version2);
        // gone home: the sweep lets the graphics chip's copy go (sent again if they come back)
        const gone = vi.fn();
        tex.addEventListener('dispose', gone);
        game.render.scene.remove(person);
        game.run(6);
        expect(gone).toHaveBeenCalledOnce();
        expect(j.skeleton.boneTexture).toBe(tex);
    });

    it('casts their shadow from the same mesh: the pieces that cast one, and on Low in the cellar only the body\'s', async () =>
    {
        await loadGame();
        const { Person } = await characters();
        await withPeople();
        const person = new Person(0x5B8DEF, 'hooligan');
        const j      = jointOf(person);
        const geo    = j.geometry;

        const count = (callback: (piece: ReturnType<Person['worn']>[number]) => boolean) =>
        {
            const selected = person.worn().filter(callback);

            return selected.reduce((total, piece) => total + piece.geo.index!.count, 0);
        };

        const shadow = () =>
        {
            j.onBeforeShadow(null!, null!, null!, null!, geo, null!, null!);
            const radius = [geo.drawRange.start, geo.drawRange.count];
            j.onAfterShadow(null!, null!, null!, null!, geo, null!, null!);

            return radius;
        };

        const limb  = (width: { bone: number }) => width.bone >= 1 && width.bone <= 4;
        const off   = count(piece => !piece.o.castShadow && !limb(piece));
        const limbs = count(limb);
        expect(off).toBeGreaterThan(0);
        expect(shadow()).toEqual([off, Infinity]);
        expect([geo.drawRange.start, geo.drawRange.count]).toEqual([0, Infinity]);
        expect(geo.index!.count - off).toBe(count(piece => piece.o.castShadow || limb(piece)));
        person.limbShadows = false;
        expect(shadow()).toEqual([off + limbs, Infinity]);
    });

    it('wears a toque and a headband in the same mesh: the toque grows and the headband pops in by what they hang from', async () =>
    {
        const game       = await loadGame();
        const { Person } = await characters();
        await withPeople();
        const chef = new Person(0xF4F6F8, 'chef');
        game.render.scene.add(chef);
        const j   = jointOf(chef);
        const was = j.geometry;
        const top = () => new Box3().setFromObject(chef).max.y;
        expect(chef.body.children.filter(object => object instanceof Mesh && object.visible)).toEqual([j]);
        const low = top();
        chef.toque({ level: 2 });
        expect(j.geometry).toBe(was); // nothing baked again
        chef.updateMatrixWorld(true);
        expect(top() - low).toBeGreaterThan(0.1);
        expect(top() - low).toBeLessThan(0.13);
        expect(j.customDepthMaterial).toBeDefined();
        chef.headband(0xC0392B);
        expect(chef.bandOn).toBe(0xC0392B);
        expect(chef.worn().filter(piece => piece.bone === 7 && piece.c === 0xC0392B)).toHaveLength(1);
        chef.band!.scale.setScalar(0.01); // (popping in, pop.ts)
        expect(j.geometry.attributes.skinIndex.array).toContain(7);
        chef.headband(null);
        expect(chef.bandOn).toBeNull();
        expect(chef.band!.visible).toBe(false);
        expect(chef.worn().some(piece => piece.bone === 7)).toBe(false);
        game.render.scene.remove(chef);
    });

    it("casts no shadow from the toque's band on Low in the cellar, but does from its puff", async () =>
    {
        await loadGame();
        const { Person } = await characters();
        await withPeople();
        const chef  = new Person(0xF4F6F8, 'chef');
        const joint = jointOf(chef);

        const corners = (callback: (piece: ReturnType<Person['worn']>[number]) => boolean) =>
        {
            const selected = chef.worn().filter(callback);

            return selected.reduce((total, piece) => total + piece.geo.index!.count, 0);
        };

        chef.limbShadows = false;
        joint.onBeforeShadow(null!, null!, null!, null!, joint.geometry, null!, null!);
        const from = joint.geometry.drawRange.start;
        joint.onAfterShadow(null!, null!, null!, null!, joint.geometry, null!, null!);
        expect(from - joint.geometry.userData.casts).toBe(corners(piece => piece.bone >= 1 && piece.bone <= 5));
    });

    it('keeps what was sewn on through a change of clothes', async () =>
    {
        await loadGame();
        const { Person } = await characters();
        const cook       = new Person(0xF4F6F8);
        cook.sew('collar', 0x7B5AA8);
        expect(colourOf(cook, 'collar')).toBe(0x7B5AA8);
        cook.restyle(0x5B8DEF, cook.style);
        expect(countOf(cook, 'collar')).toBe(1);
    });

    it('holds things in the hand of either side, wherever the arm is', async () =>
    {
        await loadGame();
        const { Person } = await characters();
        const person     = new Person(0x5B8DEF);
        expect(person.grips.map(grip => grip.parent)).toEqual(person.arms);
        expect(person.grips.map(grip => Math.sign(grip.position.x))).toEqual([-1, 1]);
    });

    it('wears a headband round the head under a hood, and wider over a woolly hat', async () =>
    {
        await loadGame({ season: 0 });
        const { Person }    = await characters();
        const { setSeason } = await import('../src/season');
        const person        = new Person(0x5B8DEF);
        person.season = null;
        person.headband(0x2EC4B6);
        const band = () => wearing(person, 'headband').map(piece => piece.o.scale.x > 1);
        expect(countOf(person, 'hood')).toBe(1);
        expect(band()).toEqual([false]);
        setSeason({ index: 3 });
        person.wear();
        expect(band()).toEqual([true]);
        setSeason({ index: 2 });
        person.wear();
        expect(band()).toEqual([false]);
    });

    it('boxes someone drawn as one where they stand: an arm held out reaches further', async () =>
    {
        const game       = await loadGame();
        const { Person } = await characters();
        await withPeople();
        const person = new Person(0x5B8DEF);
        game.render.scene.add(person);
        game.render.scene.updateMatrixWorld();
        const box  = () => new Box3().setFromObject(person);
        const down = box();
        expect(down.max.y).toBeGreaterThan(1.1);
        expect(down.min.y).toBeLessThan(0.05);
        person.arms[0].rotation.z = -1.5; // (the left arm, out to the side)
        person.updateMatrixWorld(true);
        expect(box().min.x).toBeLessThan(down.min.x - 0.15);
        game.render.scene.remove(person);
    });
});
