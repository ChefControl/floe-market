// Stand-ins for models with parts of their own names, for what's put together from one model.
import { BoxGeometry, type BufferGeometry, Mesh, MeshStandardMaterial, Texture, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { vi } from 'vitest';
import { model } from './madeUpModels';

export const boxes = (...names: string[]) => Object.fromEntries(names.map(name => [name, new BoxGeometry(1, 1, 1)]));

// Every model has these parts too, each in a paint that shines and glows.
export async function withParts(parts: Record<string, BufferGeometry>)
{
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async url => Object.assign(new Texture(), { name: url }) as never);
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () =>
    {
        const { scene } = model();

        for (const [name, geometry] of Object.entries(parts))
        {
            const part = new Mesh(geometry, new MeshStandardMaterial({ name: 'Metal', map: new Texture() }));
            part.name = name;
            scene.add(part);
        }

        return { scene } as never;
    });
    const models = await import('../src/models');
    await models.loadModels();

    return models;
}
