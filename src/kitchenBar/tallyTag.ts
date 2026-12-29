// The board hung on the pot's rim, saying how many bowls are in it.
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { HEARTH } from '../ecs/cellarPlan';
import { apart, dice } from '../kit';
import { copyOf, type Finished, meshesOf } from '../models';
import { castNone } from '../models/places';
import { ctx2d, FONT } from '../render';

const FIELD      = { width: 0.56, height: 0.25 };
const DOTS       = { width: 216, height: 96 };
const IN_FRONT   = 0.002;
const LEANS_BACK = 0.25;

export function tallyTag()
{
    return apart(() =>
    {
        const canvas = document.createElement('canvas');
        canvas.width = DOTS.width;
        canvas.height = DOTS.height;
        const picture = new CanvasTexture(canvas);
        const words   = new Mesh(new PlaneGeometry(FIELD.width, FIELD.height), new MeshBasicMaterial({ map: picture, transparent: true }));
        words.position.z = IN_FRONT;

        const tag = new Group().add(castNone(unlit(copyOf('potTally'))), words);
        tag.name = 'potTally';
        tag.position.set(0, HEARTH.h + 0.46, 1);
        tag.rotation.x = -LEANS_BACK;

        return { tag, write: (count: number) => writeCount(picture, count) };
    }, dice(0x7A6));
}

// The fire burns right in front of it, and would wash it out.
function unlit(model: Group)
{
    for (const mesh of meshesOf(model))
    {
        mesh.material = new MeshBasicMaterial({ map: (mesh.material as Finished).map });
        mesh.receiveShadow = false;
    }

    return model;
}

function writeCount(picture: CanvasTexture<HTMLCanvasElement>, count: number)
{
    const context = ctx2d(picture.image);
    context.clearRect(0, 0, DOTS.width, DOTS.height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#FFF4DF';
    context.font = '800 46px ' + FONT;
    context.fillText('🍲', 70, 50);
    context.font = '900 50px ' + FONT;
    context.fillText(String(count), 140, 52);
    picture.needsUpdate = true;
}
