import { MeshLambertMaterial, type Object3D, PointLight } from 'three';
import { type Finished, meshesOf, type Solid } from '../models';

const BY_DAY = 0.12;
const PAPER  = 'Plain';

export const GLOW = { shoji: 0x4A3010, red: 0xB0250F, cream: 0xFFC46A, stone: 0xFFB050 };

// What lights up at dusk.
export const glowMats: Finished[] = [];

// Warm lights over the bar and the gate, off until dusk.
export const lamps = [lampAt(9), lampAt(17.5)];

function lampAt(z: number)
{
    const lamp = new PointLight(0xFFB46A, 0, 13, 1.4);
    lamp.position.set(0, 3.2, z);

    return lamp;
}

// Everything of paper in these parts shares one material, which glows in `colour`.
export function lightUp(parts: Object3D[], colour: number)
{
    const papers: Solid[] = [];

    for (const mesh of parts.flatMap(meshesOf))
    {
        if (mesh.material.name === PAPER)
        {
            papers.push(mesh);
        }
    }

    const glowing = glowingLike(papers[0]?.material as Finished | undefined, colour);

    for (const paper of papers)
    {
        paper.material = glowing;
    }
}

function glowingLike(paper: Finished | undefined, colour: number)
{
    const material = paper?.clone() ?? new MeshLambertMaterial();
    material.emissive.setHex(colour);
    material.emissiveMap = null;
    material.emissiveIntensity = BY_DAY;
    glowMats.push(material);

    return material;
}
