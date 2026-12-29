import { BufferAttribute, type BufferGeometry, Color, type Material, type Object3D } from 'three';
import { type Finished, meshesOf } from '../models';
import type { RikishiModel } from '../rikishi';
import type { Worn } from './figure';
import { itemOf } from './weight';

const MODEL      = 'sumoWrestler';
const CLOTH      = 'Cloth';
const MADE_AT_KG = 170;
const FULL       = 255;
const CHANNELS   = 3;

// The champion's face, and everybody else's.
export type Head = 'head' | 'headRival';

// His is one soft roll, theirs is all muscle.
const CHEST: Record<Head, string> = { head: 'chest', headRival: 'chestRival' };

export interface Man { belt: number; kg: number; head: Head }

const BELT  = new Set(['belt', 'fringe', 'wrapRight', 'wrapLeft']);
const FLESH = new Set(['body', 'belt', 'belly', 'chest', 'chestRival', 'thighRight', 'thighLeft', 'wrapRight', 'wrapLeft']);

export function wornByMan({ hips, bellyAt, chestAt, neck, arms: [right, left], legs, item }: RikishiModel, { belt, head }: Man): Worn
{
    const wide   = item / itemOf(MADE_AT_KG);
    const colour = new Color(belt);
    const white  = new Color(0xFFFFFF);

    return {
        model: MODEL,
        hung:  {
            belt:          hips, belly:         bellyAt, [CHEST[head]]: chestAt, [head]:        neck,
            forearmRight:  right.el, forearmLeft:   left.el, wrapRight:     legs[0].hip, wrapLeft:      legs[1].hip,
        },
        dye,
        fit: (shape, part) =>
        {
            if (FLESH.has(part))
            {
                shape.scale(wide, 1, wide);
            }

            return coloured(shape, BELT.has(part) ? colour : white);
        },
    };
}

const dyed = new Map<Material, Material>();

// The belt is white in the picture, and has its colour in its corners. A glow wouldn't take that colour, so cloth has none.
function dye(model: Object3D)
{
    for (const mesh of meshesOf(model))
    {
        const material = dyed.get(mesh.material) ?? withCorners(mesh.material as Finished);
        dyed.set(mesh.material, material);
        mesh.material = material;
    }
}

function withCorners(material: Finished)
{
    const copy = material.clone();
    copy.vertexColors = true;

    if (copy.name === CLOTH)
    {
        copy.emissive.setScalar(0);
    }

    return copy;
}

function coloured(shape: BufferGeometry, { r: red, g: green, b: blue }: Color)
{
    const { count } = shape.attributes.position;
    const colours   = new Uint8Array(count * CHANNELS);
    const corner    = [red * FULL, green * FULL, blue * FULL];

    for (let i = 0; i < count; i++)
    {
        colours.set(corner, i * CHANNELS);
    }

    return shape.setAttribute('color', new BufferAttribute(colours, CHANNELS, true));
}
