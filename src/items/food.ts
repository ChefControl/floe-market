import { type BufferGeometry, Group, type Material, type Mesh, type Object3D } from 'three';
import { dice, quietly } from '../kit';
import { copyIn, copyOf, joined, partOf, pieceOf } from '../models';

export interface Look { geo: BufferGeometry; mat: Material }

const BESIDE                 = 0.05;
const HALF_RICE_BALL         = 0.045;
const HALF_FILLET            = 0.04;
const HALF_BOWL              = 0.05;
export const MUSHROOM_MIDDLE = 0.04;

export const FOOD = quietly(() => ({
    plate:      partIn(copyIn('nigiriSet', 'white'), 'plate'),
    goldPlate:  partIn(copyOf('nigiriSet'), 'plate'),
    sushi:      twoSalmon(),
    fineSushi:  threePieces(),
    box:        partIn(copyOf('takeoutBox'), 'body'),
    goldBox:    partIn(copyIn('takeoutBox', 'gold'), 'body'),
    riceBall:   lowered(partIn(copyOf('riceBall'), 'body'), HALF_RICE_BALL),
    cured:      lowered(partIn(copyOf('curedFish'), 'body'), HALF_FILLET),
    plainCured: lowered(partIn(copyOf('curedFish'), 'low'), HALF_FILLET),
    mushroom:   lowered(partIn(copyOf('mushroom'), 'body'), MUSHROOM_MIDDLE),
    sack:       partIn(copyOf('riceSack'), 'body'),
    plainSack:  partIn(copyOf('riceSack'), 'low'),
    fishBowl:   bowl('fishBowl'),
    mushBowl:   bowl('mushBowl'),
    mamaBowl:   together([pieceOf('stewBowl', 'mamaBowl')]),
    pinkChip:   partIn(copyOf('fuguChipPile'), 'body'),
    goldChip:   partIn(copyIn('fuguChipPile', 'gold'), 'body'),
}), dice(0xF00D));

function partIn(model: Object3D, part: string)
{
    return together([partOf(model, part)]);
}

// Each is one shape in one material, so all of a kind are drawn in one go (docs/graphics.md, pooled).
function together(parts: Object3D[]): Look
{
    const [{ geometry, material }] = joined(new Group().add(...parts)).children as Mesh[];

    return { geo: geometry, mat: material as Material };
}

function twoSalmon()
{
    const left  = partOf(copyOf('nigiriSet'), 'salmon');
    const right = partOf(copyOf('nigiriSet'), 'salmon');
    left.position.x = -BESIDE;
    right.position.x = BESIDE;
    right.rotation.y = Math.PI;

    return together([left, right]);
}

function threePieces()
{
    const set = copyOf('nigiriSet');

    return together([partOf(set, 'tunaLeft'), partOf(set, 'salmon'), partOf(set, 'tunaRight')]);
}

// (the ledge and the arms hold these by their middle, and the models stand on their bottoms)
function lowered({ geo, mat }: Look, by: number): Look
{
    return { geo: geo.translate(0, -by, 0), mat };
}

// (stacked and carried by its middle too)
function bowl(part: string)
{
    const { geo, mat } = together([pieceOf('stewBowl', part)]);

    return { geo: geo.translate(0, -HALF_BOWL, 0), mat };
}
