// Stand-ins as big as the models the cellar's walls and rocks are made of, for measuring how they're put together.
import { BoxGeometry, type BufferGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { vi } from 'vitest';

type Corner = [x: number, y: number, z: number];

const LOW     = 1.18;
const LINTEL  = 2.1;
const TALL    = 6.4;
const MODELS  = '../src/models';
const IN_PATH = /(\w+)\.glb$/;

const block = (from: Corner, to: Corner) => new BoxGeometry(...sizeOf(from, to)).translate(...middleOf(from, to));
const rock  = (from: Corner, to: Corner) => new SphereGeometry(0.5, 8, 6).scale(...sizeOf(from, to)).translate(...middleOf(from, to));
const stone = (width: number, height: number) => block([-width / 2, -0.16, 0], [width / 2, height, 0.36]);

const sizeOf   = (from: Corner, to: Corner): Corner => [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
const middleOf = (from: Corner, to: Corner): Corner => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];

const SHAPES: Record<string, () => Record<string, BufferGeometry>> = {
    timberWall: () => ({
        bay:    block([-1.5, 0, -1.25], [1.5, TALL, -0.05]),
        single: block([-0.5, 0, -1.25], [0.5, TALL, -0.05]),
        over:   block([-0.65, LINTEL, -1.25], [0.65, TALL, -0.1]),
    }),
    plankWall: () => ({
        panel:      block([-0.9, 0, -0.1], [0.9, LOW, 0.1]),
        panelShort: block([-0.3, 0, -0.1], [0.3, LOW, 0.1]),
        post:       block([-0.1, 0, -0.1], [0.1, LOW, 0.1]),
    }),
    doorFrame:       () => ({ body: block([-1.05, 0, -0.13], [1.05, LINTEL, 0.13]) }),
    fanTunnel:       () => ({ body: block([-0.85, 0, -0.13], [0.85, LINTEL, 0.05]) }),
    stoneWall:       () => ({ body: block([-4.85, 0, -0.22], [4.85, LOW, 0.27]) }),
    officeWall:      () => ({ body: block([-3.95, 0, -1.25], [3.95, TALL, 0.17]) }),
    hiddenStallDoor: () => ({
        body:      block([-0.68, 0, -0.1], [0.68, 1.88, 0.17]),
        leaf:      block([-1.2, 0, -0.09], [0.02, 1.79, 0.08]),
        slotCover: block([-0.21, -0.08, -0.01], [0.21, 0.08, 0.01]),
    }),
    rockKerb:    () => ({ short: stone(0.56, 0.07), midA: stone(0.7, 0.057), midB: stone(0.7, 0.066), longA: stone(0.84, 0.07), longB: stone(0.84, 0.054) }),
    cellarCrags: () => ({
        boulderA: rock([-0.35, -0.15, -0.28], [0.35, 0.42, 0.28]),
        boulderB: rock([-0.3, -0.15, -0.26], [0.3, 0.36, 0.26]),
        boulderC: rock([-0.4, -0.15, -0.3], [0.4, 0.34, 0.3]),
        cragA:    rock([-1.15, -0.35, -1.05], [1.15, 0.95, 1.05]),
        cragB:    rock([-1.3, -0.35, -1.1], [1.3, 0.7, 1.1]),
        cragC:    rock([-0.85, -0.35, -0.8], [0.85, 1.1, 0.8]),
    }),
};

// Call it before the game's loaded: the cellar's put together as it loads.
export function withCellarShapes()
{
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockRejectedValue(new Error('No pictures here'));
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async path => ({ scene: standIn(path) }) as never);
    vi.doMock(MODELS, async importOriginal =>
    {
        const models = await importOriginal<typeof import('../src/models')>();
        await models.loadModels();

        return models;
    });
}

export function withoutCellarShapes()
{
    vi.doUnmock(MODELS);
    vi.restoreAllMocks();
}

function standIn(path: string)
{
    const name   = IN_PATH.exec(path)?.[1] ?? '';
    const shapes = SHAPES[name];

    if (!shapes)
    {
        throw new Error(`No stand-in for ${path}`);
    }

    const scene = new Group();

    for (const [part, geometry] of Object.entries(shapes()))
    {
        const mesh = new Mesh(geometry, new MeshStandardMaterial({ name: 'Wood' }));
        mesh.name = part;
        scene.add(mesh);
    }

    return scene;
}
