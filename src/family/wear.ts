import type { Object3D } from 'three';
import { Hood } from '../familyModels';
import { quietly } from '../kit';
import { copyOf, type Finished, meshesOf, partOf } from '../models';
import { type Hung, jointed } from '../models/jointed';

const REACH = 1.5;
// Too small for anyone to miss their shadow.
const SLIGHT = ['Eye', 'Lamp'];

export const wearing = (name: string) => quietly(() => wear(new Hood(), name));

// Dresses a Hood in a model made in Blender. `moving` are the bones of the parts that turn on their own.
export function wear(hood: Hood, name: string, moving: Hung = { head: hood.head })
{
    const model = copyOf(name);
    const seat  = hood.body.position.y;

    if (!model.userData.isEmpty)
    {
        placeBones(hood, model, moving);
    }

    const whole = jointed(model, { body: hood.body, ...moving }, {
        home:  hood,
        reach: REACH,
        fit:   (shape, part) => part === 'body' ? shape.translate(0, -seat, 0) : shape,
    });

    for (const mesh of meshesOf(whole))
    {
        mesh.castShadow = !SLIGHT.includes((mesh.material as Finished).name);
    }

    return hood;
}

// Each bone goes where its part turns, whatever other bones it hangs on.
function placeBones(hood: Hood, model: Object3D, moving: Hung)
{
    for (const [name, bone] of Object.entries(moving))
    {
        bone.position.copy(partOf(model, name).position);

        for (let parent = bone.parent!; parent !== hood; parent = parent.parent!)
        {
            bone.position.sub(parent.position);
        }
    }
}
