import { BoxGeometry, type Material, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Solid } from '../src/models';
import { evening, lightOn, noShine, setShine, shineMesh } from '../src/shine';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';
import { meshes } from './scenery';

const shines = (root: Parameters<typeof meshes>[0]) => meshes(root).filter(mesh => mesh.name === 'shine');

function crate(): Solid
{
    const box = new Mesh<BoxGeometry, Material>(new BoxGeometry(1, 1, 1), new MeshLambertMaterial());
    box.updateMatrixWorld(true);

    return box;
}

describe('painted lamplight (shine.ts)', () =>
{
    it('falls only on the sides that face the lamp', () =>
    {
        const shine = noShine();
        lightOn(shine, [crate()], { at: new Vector3(0, 2, 0), reach: new Vector3(4, 4, 4), power: 1 });
        const heights = shine.places.filter((_, i) => i % 3 === 1);
        expect(heights).toHaveLength(6);
        expect(new Set(heights)).toEqual(new Set([0.5]));
    });

    it('falls on nothing past its reach', () =>
    {
        const shine = noShine();
        lightOn(shine, [crate()], { at: new Vector3(0, 2, 0), reach: new Vector3(1, 1, 1), power: 1 });
        expect(shine.places).toHaveLength(0);
    });

    it('is gone by day, on in the evening and strongest at night', () =>
    {
        const mesh = shineMesh(noShine());
        setShine(0, 0);
        expect(mesh.visible).toBe(false);
        setShine(1, 0);
        const dusk = evening.value;
        expect(mesh.visible).toBe(true);
        setShine(1, 1);
        expect(evening.value).toBeGreaterThan(dusk);
    });
});

describe('the casino in the evening (shine/casino.ts, shine/quay.ts)', () =>
{
    it('lights the quay with one mesh, and the yacht with two that sail along with her', async () =>
    {
        const game            = await loadGame({ tiles: bought('roulette') });
        const [quay, , yacht] = game.casino.casinoPieces();
        expect(shines(quay)).toHaveLength(1);
        expect(shines(yacht)).toHaveLength(2);
    });
});

describe('the front stall\'s lanterns (shine/stallLight.ts)', () =>
{
    const litWith = async (...tiles: string[]) =>
    {
        await loadGame({ tiles: bought(...tiles) });
        const { isStallLit } = await import('../src/shine/stallLight');

        return isStallLit.value;
    };

    it('light the ground at the market, and nothing once Floe Sushi has opened', async () =>
    {
        expect(await litWith()).toBe(1);
        expect(await litWith(...MARKET, 'sushi', ...FLOE_SUSHI)).toBe(0);
    });
});
