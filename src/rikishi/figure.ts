import { type Box3, type BufferGeometry, Matrix4, type Object3D, Quaternion } from 'three';
import { copyOf, partOf } from '../models';
import { type Fit, type Hung, jointed } from '../models/jointed';
import type { RikishiModel } from '../rikishi';

// The models stand on the ground, and the body's own origin is there too, not at his hips.
const HIPS_UP = 0.57;

export interface Worn {
    model: string;
    // The parts that don't hang the same on everybody.
    hung:  Hung;
    // Changes the model before it's joined: his belt's colour, his weight.
    dye?(model: Object3D): void;
    fit?:  Fit;
}

const legParts = ({ legs: [right, left] }: RikishiModel): Hung => ({
    thighRight: right.hip, shinRight:  right.knee, footRight:  right.foot,
    thighLeft:  left.hip, shinLeft:   left.knee, footLeft:   left.foot,
});

// The wrestler as one mesh for each material, moved by his bones.
export function figureOf({ model: name, hung, dye, fit }: Worn, { home, bones }: { home: RikishiModel; bones: Set<Object3D> })
{
    const { hips, fringe, arms } = home;
    const everywhere: Hung       = { body: hips, fringe, ...legParts(home), armRight: arms[0].sh, armLeft: arms[1].sh, ...hung };
    const model                  = copyOf(name);
    dye?.(model);

    return jointed(model, everywhere, { home, fit: (shape, part) =>
    {
        const fitted = fit ? fit(shape, part) : shape;

        return part === 'body' ? fitted.translate(0, -HIPS_UP, 0) : turnedBack(fitted, everywhere[part], bones);
    } });
}

// Some of a creature's own bones are turned at rest, which is how its model was made.
function turnedBack(shape: BufferGeometry, bone: Object3D, bones: Set<Object3D>)
{
    const turn = new Quaternion();

    for (let object = bone; !bones.has(object); object = object.parent!)
    {
        turn.premultiply(object.quaternion);
    }

    return shape.applyMatrix4(new Matrix4().makeRotationFromQuaternion(turn.invert()));
}

// How much room the parts that hang on `bone` take up in the model, as it was made.
export function boxUnder(bone: Object3D, { model: name, hung }: Worn, box: Box3)
{
    const model = copyOf(name);
    box.makeEmpty();

    for (const [part, on] of Object.entries(hung))
    {
        if (isUnder(on, bone))
        {
            box.expandByObject(partOf(model, part));
        }
    }

    return box;
}

function isUnder(object: Object3D, bone: Object3D)
{
    let at: Object3D | null = object;

    while (at && at !== bone)
    {
        at = at.parent;
    }

    return !!at;
}
