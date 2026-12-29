import { Group, type Material } from 'three';
import { copyOf, type Finished, meshesOf } from '../models';
import { type Hung, jointed } from '../models/jointed';

const RIBBONS  = 8;
const RING     = 0.22;
const HANGS_AT = -0.02;
const SEEN_BY  = 0.88;

// The jellyfish who sings, with a bone for her bell and one for each ribbon.
export function jellyfish()
{
    const home       = new Group();
    const bell       = new Group();
    const ribbons    = Array.from({ length: RIBBONS }, (_, i) => ribbonAt(i / RIBBONS * Math.PI * 2));
    const hung: Hung = {};
    home.add(bell, ...ribbons);

    for (const [i, ribbon] of ribbons.entries())
    {
        hung[`ribbon${i + 1}`] = ribbon;
    }

    // Last, so the ribbons behind show through it.
    hung.bell = bell;

    for (const mesh of meshesOf(jointed(copyOf('jellySinger'), hung, { home })))
    {
        const isGlowing = (mesh.material as Finished).name === 'Lamp';
        mesh.castShadow = isGlowing;

        if (isGlowing)
        {
            mesh.material = seenThrough(mesh.material);
        }
    }

    return { g: home, bell, ribbons };
}

function ribbonAt(angle: number)
{
    const ribbon = new Group();
    ribbon.position.set(Math.sin(angle) * RING, HANGS_AT, Math.cos(angle) * RING);

    return ribbon;
}

function seenThrough(material: Material)
{
    const copy = material.clone();
    copy.transparent = true;
    copy.opacity = SEEN_BY;

    return copy;
}
