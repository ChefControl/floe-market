// Stand-ins for the Blender models, which tests don't have (docs/graphics.md, Models made in Blender).
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { vi } from 'vitest';
import type { ModelList } from '../src/models/lists/list';

const WHEELS = ['wheelFrontLeft', 'wheelFrontRight', 'wheelBackLeft', 'wheelBackRight'];
const PARTS  = [...WHEELS, 'skis', 'body', 'log', 'lashing', 'span', 'snow', 'shaft', 'head', 'screen', 'tree', 'low'];

export function model()
{
    const scene = new Group();

    for (const name of PARTS)
    {
        const part = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: 'Wood', map: new Texture() }));
        part.name = name;
        scene.add(part);
    }

    return { scene };
}

// The lists the game loads, with these as well. Every model has all the parts above, each a box in one painted finish.
export async function withModels(extra: Partial<ModelList> = {})
{
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => model() as never);
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async url => Object.assign(new Texture(), { name: url }) as never);
    const { street } = await import('../src/models/lists/street');
    street.models.push(...extra.models ?? []);
    street.paints.push(...extra.paints ?? []);
    street.repeating.push(...extra.repeating ?? []);
    const models = await import('../src/models');
    await models.loadModels();

    return models;
}
