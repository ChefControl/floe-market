import { Group, Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { standing } from '../models/places';
import { quietly } from '../kit';
import { canvasTex, type Draw, FONT, write } from '../render';

const INK    = '#23384A';
const YELLOW = '#FFD24A';

const BOARD = { width: 1.24, height: 0.6, x: 0.66, y: 2.34, z: 0.156 };

const PAPER = { width: 0.4, height: 0.2, up: 0.164, front: 0.018 };
// Where each poster hangs on the model, and how far it leans.
const POSTERS = [
    { x: -0.6, y: 0.33, lean: 3, color: '#FFFFFF', words: ['FRESH', 'FISH'] },
    { x: 0, y: 0.33, lean: -2, color: INK, words: ['OPEN', 'DAILY'] },
    { x: 0.6, y: 0.33, lean: 4, color: '#FFF4E6', words: ['FLOE', 'MARKET'] },
];

export function billboardModel()
{
    const board = standing('billboard');
    const words = wordsOn(BOARD, 512, drawBoard);
    words.position.set(BOARD.x, BOARD.y, BOARD.z);
    board.add(words);

    return board;
}

function drawBoard(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.lineJoin = 'round';
    writeOutlined({ context, text: 'Floe Market', x: width / 2, y: height * 0.32, size: 92, color: '#FFFFFF' });
    writeOutlined({ context, text: 'Fresh off the ice!', x: width / 2, y: height * 0.76, size: 64, color: YELLOW });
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

export function posterModels()
{
    const posters = standing('adPosters');
    posters.add(...POSTERS.map(posterWords));

    return posters;
}

function posterWords({ x, y, lean, color, words: [first, second] }: typeof POSTERS[number])
{
    const poster = quietly(() => new Group());
    const words  = wordsOn(PAPER, 256, (context, width, height) =>
    {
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

    return quietly(() => new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ map: tex, transparent: true })));
}
