import type { Group, Mesh, Object3D } from 'three';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { castLine, FLIGHT, REACH } from '../src/ecs/fishing';
import { bought, loadGame } from './helpers';

function ring(geometry2: Mesh['geometry'], i: number)
{
    const point  = geometry2.attributes.position;
    const vector = new Vector3();

    for (let j = 0; j < 5; j++)
    {
        vector.add(new Vector3(point.getX(i * 5 + j), point.getY(i * 5 + j), point.getZ(i * 5 + j)));
    }

    return vector.multiplyScalar(1 / 5);
}

describe('a rope', () =>
{
    it('runs from end to end, hanging in the middle by as much as it is given', async () =>
    {
        await loadGame();
        const { lay, ropeGeometry, sagOf } = await import('../src/rope');
        const geometry2                    = ropeGeometry(0.02);
        lay({ geometry: geometry2, from: new Vector3(0, 1, 0), to: new Vector3(4, 1, 2), hang: { sag: 0.5 } });
        expect(ring(geometry2, 0).distanceTo(new Vector3(0, 1, 0))).toBeLessThan(1e-6);
        expect(ring(geometry2, 14).distanceTo(new Vector3(4, 1, 2))).toBeLessThan(1e-6);
        expect(ring(geometry2, 7).y).toBeCloseTo(0.5, 5);
        // every ring is as thick as the rope
        const point = geometry2.attributes.position;
        const mid   = ring(geometry2, 7);
        expect(new Vector3(point.getX(35), point.getY(35), point.getZ(35)).distanceTo(mid)).toBeCloseTo(0.02, 5);
        // taut with no slack, and deeper the more of it there is
        expect(sagOf(4, 0)).toBe(0);
        expect(sagOf(4, 0.5)).toBeGreaterThan(sagOf(4, 0.1));
    });

    it('never hangs under its floor, and swings off its line with a wave', async () =>
    {
        await loadGame();
        const { lay, ropeGeometry } = await import('../src/rope');
        const geometry2             = ropeGeometry(0.02, 0xE3C26B);
        lay({ geometry: geometry2, from: new Vector3(0, 1, 0), to: new Vector3(6, 1, 0), hang: { sag: 3, floor: () => 0.3 } });

        for (let i = 1; i < 14; i++)
        {
            expect(ring(geometry2, i).y).toBeGreaterThanOrEqual(0.3 - 1e-6);
        }

        lay({ geometry: geometry2, from: new Vector3(0, 1, 0), to: new Vector3(6, 1, 0), hang: { wave: 0.2, phase: -Math.PI / 2 } });
        expect(Math.abs(ring(geometry2, 7).z)).toBeCloseTo(0.2, 5);
        // painted in two shades for its strands
        expect(geometry2.attributes.color.count).toBe(75);
    });
});

describe('the auto harpoon', () =>
{

    function gun(game2: Awaited<ReturnType<typeof loadGame>>)
    {
        const root = game2.render.scene.children.find(object => Math.abs(object.position.x + 6.9) < 1e-6 && Math.abs(object.position.z + 5.9) < 1e-6) as Group;
        const head = root.children.find(object => object.rotation.order === 'YXZ') as Group;
        const dart = root.children.find(object => object.userData.noBatch) as Group;

        const away = () =>
        {
            head.updateMatrix();

            return dart.position.distanceTo(new Vector3(0, 0.04, 0.77).applyMatrix4(head.matrix));
        };

        return { head, away };
    }

    const ropes = (game2: Awaited<ReturnType<typeof loadGame>>) =>
        game2.render.scene.children.filter((object: Object3D) => (object as Mesh).isMesh && (object as Mesh).geometry.userData.r);

    it('sends its harpoon out on a rope to the fish, and has it home before it fires again', async () =>
    {
        for (const training of [0, 8])
        {
            const game2 = await loadGame({ tiles: bought('pack', 'turret') });
            game2.simulation.mods.training = training;
            game2.stations.pile.cap = 9999;
            const { away } = gun(game2);
            let shots      = 0;
            let was        = 0;
            let far        = 0;
            let roped      = 0;

            for (let i = 0; i < 60 * 12; i++)
            {
                game2.game.tick(1 / 60);
                const now = game2.fishing.filletsInProgress();

                if (now > was)
                {
                    // a new shot: the harpoon's in the barrel to be fired
                    expect(away()).toBeLessThan(1e-3);
                    shots++;
                }

                was = now;
                far = Math.max(far, away());
                const out = ropes(game2);
                expect(out.length).toBeLessThanOrEqual(1);

                if (out.length && out[0].visible)
                {
                    roped++;
                }
            }

            expect(shots).toBeGreaterThan(3);
            expect(far).toBeGreaterThan(1); // it went out to the fish
            expect(roped).toBeGreaterThan(shots * 10);
        }
    });

    it('kicks back as it fires, and comes to rest again', async () =>
    {
        const game2    = await loadGame({ tiles: bought('pack', 'turret') });
        const { head } = gun(game2);
        game2.runUntil(() => game2.fishing.filletsInProgress() > 0, 5);
        // the head has slid back from its pivot along its aim
        expect(Math.hypot(head.position.x, head.position.z)).toBeGreaterThan(0.05);
        game2.run(1.5);
        expect(Math.hypot(head.position.x, head.position.z)).toBeLessThan(0.01);
    });
});

describe('a caught fish', () =>
{
    it('turns once through the air, lands lying flat on the block, and settles', async () =>
    {
        const game2 = await loadGame();
        const fish  = game2.fishing.viewOf(castLine(game2.simulation.fishing, { x: -4.5, z: -5.2 }, 'player')!);
        game2.run(REACH + FLIGHT * 0.5);
        expect(Math.abs(fish.g.rotation.z)).toBeGreaterThan(1); // head over tail, halfway
        game2.runUntil(() => fish.g.position.distanceTo(game2.stations.chopTop) < 1e-6 && fish.g.rotation.z === 0, 1);
        expect(fish.g.rotation.x).toBe(0);
        expect(fish.g.rotation.y).toBe(0);
        expect(fish.g.scale.y).toBeLessThan(1); // flattened by the landing
        game2.run(0.3);
        expect(fish.g.scale.toArray()).toEqual([1, 1, 1]);
    });

    it('goes under the cleaver, which is still over the last cut as the fish is gone, and only then goes home', async () =>
    {
        const game2                 = await loadGame();
        const { BLADE_HOME, blade } = game2.stations;
        castLine(game2.simulation.fishing, { x: -4.5, z: -5.2 }, 'player');
        game2.runUntil(() => game2.simulation.fishing.block.fish !== null, 2);
        game2.runUntil(() => game2.simulation.fishing.block.fish === null, 2);
        expect(blade.position.x).toBeCloseTo(game2.stations.chopTop.x + 0.36, 5);
        game2.run(1 / 60);
        expect(blade.position.x).toBe(BLADE_HOME.x);
    });

    it("is on the block as soon as it ever was, and the player's line is gone by then", async () =>
    {
        const game2 = await loadGame();
        const fish  = game2.fishing.viewOf(castLine(game2.simulation.fishing, { x: -4.5, z: -5.2 }, 'player')!);
        const time  = game2.runUntil(() => fish.g.position.distanceTo(game2.stations.chopTop) < 1e-6, 2);
        expect(time).toBeGreaterThan(0.8);
        expect(time).toBeLessThan(0.86);
        expect(game2.render.scene.children.filter((object: Object3D) => (object as Mesh).isMesh && (object as Mesh).geometry.userData.r)).toHaveLength(0);
    });
});
