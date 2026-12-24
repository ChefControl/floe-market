import { Group, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { standing } from './dockPlaces';
import { write } from './marketAds';
import { type OldLook, replaceLooks } from './oldLooks';
import { canvasTex, type Draw, FONT } from './render';
import { BILLBOARD_WORDS, POSTER_WORDS } from './signWords';

const INK    = '#23384A';
const YELLOW = '#FFD24A';

const BOARD = { width: 1.24, height: 0.6, x: 0.66, y: 2.34, z: 0.156 };

const PAPER = { width: 0.4, height: 0.2, up: 0.164, front: 0.018 };
// Where each poster hangs on the model, and how far it leans.
const POSTERS = [
    { x: -0.6, y: 0.33, lean: 3, color: '#FFFFFF' },
    { x: 0, y: 0.33, lean: -2, color: INK },
    { x: 0.6, y: 0.33, lean: 4, color: '#FFF4E6' },
];

export function dressSigns()
{
    replaceLooks('billboard', putUpBillboard);
    replaceLooks('adPosters', putUpPosters);
}

function putUpBillboard(look: OldLook)
{
    standing('billboard', look);
    const words = wordsOn(BOARD, 512, drawBoard);
    words.position.set(BOARD.x, BOARD.y, BOARD.z);
    look.parent.add(words);
}

function drawBoard(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.lineJoin = 'round';
    writeOutlined({ context, text: BILLBOARD_WORDS.name, x: width / 2, y: height * 0.32, size: 92, color: '#FFFFFF' });
    writeOutlined({ context, text: BILLBOARD_WORDS.line, x: width / 2, y: height * 0.76, size: 64, color: YELLOW });
}

function writeOutlined(words: Parameters<typeof write>[0])
{
    const { context, text, x, y, size } = words;
    context.font = `800 ${size}px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = size / 6;
    context.strokeStyle = INK;
    context.strokeText(text, x, y);
    write(words);
}

function putUpPosters(look: OldLook)
{
    standing('adPosters', look);

    for (const spot of look.spots ?? [])
    {
        const words = new Group();
        words.position.set(spot.x, spot.y, spot.z);
        words.add(...POSTERS.map(posterWords));
        look.parent.add(words);
    }
}

function posterWords({ x, y, lean, color }: typeof POSTERS[number], i: number): Object3D
{
    const poster = new Group();
    const words  = wordsOn(PAPER, 256, (context, width, height) =>
    {
        const [first, second] = POSTER_WORDS[i];
        write({ context, text: first, x: width / 2, y: height * 0.29, size: 54, color });
        write({ context, text: second, x: width / 2, y: height * 0.73, size: 54, color });
    });
    words.position.set(0, PAPER.up, PAPER.front);
    poster.position.set(x, y, 0);
    poster.rotation.z = lean * Math.PI / 180;
    poster.add(words);

    return poster;
}

function wordsOn({ width, height }: { width: number; height: number }, pixels: number, draw: Draw)
{
    const { tex } = canvasTex(pixels, Math.round(pixels * height / width), draw);

    return new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ map: tex, transparent: true }));
}
