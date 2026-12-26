import { Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { inFrontOf } from '../models/places';
import { canvasTex, write } from '../render';

interface Words {
    text:   string;
    colour: string;
    // In metres, the letters too.
    width:  number;
    height: number;
    size:   number;
    // How many dots across.
    sharp:  number;
}

// Bright in the dark too, as on a lit sign.
export const signWords = (part: Object3D, words: Words) => inFrontOf(part, onPlane(words, new MeshBasicMaterial({ map: picture(words), transparent: true, depthWrite: false })));

export const clothWords = (part: Object3D, words: Words) => inFrontOf(part, onPlane(words, new MeshLambertMaterial({ map: picture(words), transparent: true, depthWrite: false })));

const onPlane = ({ width, height }: Words, ink: MeshBasicMaterial | MeshLambertMaterial) => new Mesh(new PlaneGeometry(width, height), ink);

function picture({ text, colour, width, height, size, sharp }: Words)
{
    const dots = sharp / width;

    return canvasTex(sharp, Math.round(height * dots), (context, across, down) =>
    {
        const letters = Math.round(size * dots);
        write({ context, text, x: across / 2, y: down / 2 + letters / 16, size: letters, color: colour });
    }).tex;
}
