import { type Material, MeshBasicMaterial } from 'three';
import { copyOf, type Finished, meshesOf, partOf } from '../models';
import { written } from '../models/words';
import { canvasTex, type Draw } from '../render';

const WIDTH  = 256;
const HEIGHT = 346;
const GOLD   = '#E8C46A';
const PEN    = '"Snell Roundhand","Brush Script MT","Segoe Script",cursive';

// Mr. Fugu's, seen up close in the dark, so nothing on it waits for a lamp.
export function matchbook()
{
    const book = copyOf('fuguMatchbook');
    written(partOf(book, 'frontWords'), ink(front));
    written(partOf(book, 'backWords'), ink(back));

    for (const mesh of meshesOf(book))
    {
        mesh.material = lit(mesh.material);
    }

    return book;
}

const lit = (material: Material) => material instanceof MeshBasicMaterial ? material : new MeshBasicMaterial({ map: (material as Finished).map });

// Drawn just in front of the cover it lies on, or it would blink through it from across the room.
const ink = (draw: Draw) => new MeshBasicMaterial({ map: canvasTex(WIDTH, HEIGHT, draw).tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

function front(context: CanvasRenderingContext2D, width: number)
{
    context.fillStyle = GOLD;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '700 30px Georgia,"Times New Roman",serif';
    context.fillText('THE', width / 2, 70);
    context.fillText('UNDERTOW', width / 2, 104);
    context.font = '700 15px Georgia,serif';
    context.fillText('MEMBERS ONLY', width / 2, 268);
}

function back(context: CanvasRenderingContext2D, width: number)
{
    // Seen from below, so its left and right are the other way round.
    context.translate(width, 0);
    context.scale(-1, 1);
    context.fillStyle = '#F4E6C8';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `italic 600 30px ${PEN}`;
    context.fillText('Knock twice.', width / 2, 92);
    context.fillText('Show this.', width / 2, 146);
    context.font = `italic 600 40px ${PEN}`;
    context.fillText('— F.', width / 2 + 40, 214);
}
