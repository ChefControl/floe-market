import { BufferAttribute, BufferGeometry, Color, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { copyOf, partOf, type Solid } from '../models';
import type { Look, Mood } from '../moods';
import type { Kind } from './kinds';

const MODEL = 'fanClothes';
const FULL  = 255;
const WHITE = 0xFFFFFF;
const BODY  = 0;
const LIMBS = { armLeft: 1, armRight: 2, legLeft: 3, legRight: 4 };

const FAN_MOODS: Mood[] = ['happy', 'excited', 'sad', 'bored', 'angry'];

// As the paint shader knows it: 0 is the fan's own face.
export const numberOf = (look: Look) => (look === 'own' ? 0 : FAN_MOODS.indexOf(look) + 1);

interface Piece {
    part:       string;
    limb:       number;
    colour:     number;
    inFanWear?: boolean;
    // Shown only in this mood.
    mood?:      Mood;
}

// Everything one fan wears as one shape: the paint shader colours it (swarm/paint.ts) and turns its arms and legs.
export function shapeOfFan(kind: Kind)
{
    const model  = copyOf(MODEL);
    const pieces = [...bodyOf(kind), ...facesOf(kind), ...armsOf(kind), ...LEGS];

    return { shape: mergeGeometries(pieces.map(piece => shapeOf(model, piece))), material: clothOf(model, kind) };
}

const LEGS: Piece[] = [
    { part: 'legLeft', limb: LIMBS.legLeft, colour: WHITE },
    { part: 'legRight', limb: LIMBS.legRight, colour: WHITE },
];

function bodyOf({ head, outfit }: Kind): Piece[]
{
    const pieces = [{ part: head, limb: BODY, colour: WHITE }, { part: outfit, limb: BODY, colour: WHITE, inFanWear: true }];

    if (outfit === 'suit')
    {
        pieces.push({ part: 'suitShirt', limb: BODY, colour: WHITE });
    }

    return pieces;
}

function facesOf({ faces }: Kind): Piece[]
{
    if (!faces)
    {
        return [];
    }

    return FAN_MOODS.map(mood => ({ part: faces + mood[0].toUpperCase() + mood.slice(1), limb: BODY, colour: WHITE, mood }));
}

function armsOf(kind: Kind)
{
    return [...armOf(kind, 'Left', LIMBS.armLeft), ...armOf(kind, 'Right', LIMBS.armRight)];
}

function armOf({ outfit, hands, skin }: Kind, side: 'Left' | 'Right', limb: number): Piece[]
{
    const pieces = [{ part: `sleeve${side}`, limb, colour: WHITE, inFanWear: true }, { part: hands + side, limb, colour: skin }];

    if (outfit === 'tracksuit')
    {
        pieces.push({ part: `stripe${side}`, limb, colour: WHITE });
    }

    return pieces;
}

const clothOf = (model: Object3D, { outfit }: Kind) => (partOf(model, outfit) as Solid).material;

function shapeOf(model: Object3D, { part, limb, colour, inFanWear = false, mood }: Piece)
{
    const { geometry, position } = partOf(model, part) as Solid;
    const { x, y, z }            = position;
    const shape                  = new BufferGeometry().copy(geometry).translate(x, y, z);
    const { count }              = shape.attributes.position;
    const isOnHead               = !!mood || part.startsWith('head');
    const { r, g, b }            = new Color(colour);

    shape.setAttribute('color', new BufferAttribute(repeated([r * FULL, g * FULL, b * FULL, inFanWear ? FULL : 0], count, Uint8Array), 4, true));
    shape.setAttribute('hinge', new BufferAttribute(repeated([limb, y, mood ? numberOf(mood) : 0, isOnHead ? 1 : 0], count, Float32Array), 4));

    return shape;
}

function repeated<Values extends Uint8Array | Float32Array>(values: number[], count: number, Kept: new (length: number) => Values)
{
    const all = new Kept(values.length * count);

    for (let i = 0; i < all.length; i++)
    {
        all[i] = values[i % values.length];
    }

    return all;
}
