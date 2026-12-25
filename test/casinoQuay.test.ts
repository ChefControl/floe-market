import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, Texture, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { runSeasons } from '../src/ecs/season';
import { corners, meshes, SPRING, WINTER } from './scenery';

const BOARDS = Array.from({ length: 16 }, (_, i) => [`board${i}`, 'Wood']);
const PARTS  = [['body', 'Wood'], ['culvert', 'Plain'], ['sign', 'Plain'], ['signBack', 'Plain'], ['snow', 'Snow'], ['light', 'Lamp'], ['under', 'Wood'], ...BOARDS];

function quayModel()
{
    const scene = new Group();

    for (const [name, finish] of PARTS)
    {
        const part = new Mesh(new BoxGeometry(0.4, 0.4, 0.4), new MeshStandardMaterial({ name: finish, map: new Texture() }));
        part.name = name;
        scene.add(part);
    }

    return { scene };
}

async function builtQuay()
{
    vi.resetModules();
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => quayModel() as never);
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
    await (await import('../src/models')).loadModels();
    const { buildQuay } = await import('../src/casino/quay');

    return buildQuay();
}

const wordsOn = (quay: Object3D) => meshes(quay).filter(mesh => mesh.name === 'tickets');

describe('the casino\'s quay (casino/quay.ts)', () =>
{
    it('says TICKETS on both sides of the booth, toward the water and toward the land', async () =>
    {
        const quay = await builtQuay();
        quay.updateMatrixWorld(true);
        const [front, back] = wordsOn(quay);
        expect(front.getWorldDirection(new Vector3()).z).toBeCloseTo(-1);
        expect(back.getWorldDirection(new Vector3()).z).toBeCloseTo(1);
    });

    it('stands inside the box people walk round, booth and cargo', async () =>
    {
        const quay                          = await builtQuay();
        const { QUAY_CRATES, TICKET_BOOTH } = await import('../src/ecs/salonPlan');
        const near                          = ({ x, z }: { x: number; z: number }) => corners(quay).some(corner => Math.hypot(corner.x - x, corner.z - z) < 0.6);
        expect(near(QUAY_CRATES)).toBe(true);
        expect(near(TICKET_BOOTH)).toBe(true);
    });

    it('has snow on it in winter only', async () =>
    {
        const quay   = await builtQuay();
        const season = await import('../src/season');
        const hidden = () => meshes(quay).filter(mesh => !mesh.visible).length;
        const winter = hidden();

        season.setSeason({ index: SPRING, silent: true });
        runSeasons(season.season, season.BLEND);
        season.drawSeason(season.BLEND, { x: 0, z: 0 }, 1);
        // (the quay's, the bollards', the lamps', the booth's, the crates' and the barrels')
        expect(hidden() - winter).toBe(6);

        season.setSeason({ index: WINTER, silent: true });
        runSeasons(season.season, season.BLEND);
        season.drawSeason(season.BLEND, { x: 0, z: 0 }, 1);
        expect(hidden()).toBe(winter);
    });
});
