import type { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';
import { AUTUMN, loadWith, meshes, named, SPRING, STAGE2, SUMMER, WINTER } from './scenery';

describe('the far pines and the village', () =>
{
    it("has snow on the village's roofs in winter only", async () =>
    {
        const game         = await loadGame({ tiles: STAGE2, season: WINTER });
        const { backdrop } = await import('../src/backdrop');
        const scale        = await import('../src/season');
        const hidden       = () => meshes(backdrop.town).filter(mesh => !mesh.visible).length;
        expect(hidden()).toBe(0);

        for (const index of [SPRING, SUMMER, AUTUMN])
        {
            scale.setSeason({ index });
            game.run(scale.BLEND);
            expect(hidden()).toBe(1);
        }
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
