// The slate on the wall by the prep room, with what's come in chalked up.
import { MathUtils, Mesh, MeshLambertMaterial, PlaneGeometry } from 'three';
import { CELLAR_Y, PREP } from '../layout';
import { quietly } from '../kit';
import { copyOf } from '../models';
import { castNone, placed, still } from '../models/places';
import { canvasTex, MINCHO } from '../render';
import { writtenOn } from './writtenOn';

const SPOT       = { x: PREP.x0 - 0.3, y: CELLAR_Y + 1.18, z: 2.6 };
const FACE       = { width: 0.9, height: 0.56 };
const LEANS_BACK = MathUtils.degToRad(16.26);

const TALLIES     = [{ name: '米', count: 7 }, { name: '魚', count: 5 }, { name: '茸', count: 3 }];
const NAMES_RIGHT = 62;
const FIRST_MARK  = 80;
const FIVE_WIDE   = 64;
const FIFTH       = 4;

export function tallyBoard()
{
    return quietly(() =>
    {
        const model = placed(copyOf('tallyBoard'), SPOT);
        const words = writtenOn(model, chalk());

        return castNone(still([model]).add(words));
    });
}

function chalk()
{
    const { tex } = canvasTex(256, 160, (context, width, height) =>
    {
        context.fillStyle = '#23302A';
        context.fillRect(0, 0, width, height);
        const row = height / TALLIES.length;
        drawLines(context, { width, height, row });

        for (const [i, { name, count }] of TALLIES.entries())
        {
            const y = row * (i + 0.5);
            drawName(context, name, y + 2);
            drawMarks(context, count, y);
        }
    });
    const words = new Mesh(new PlaneGeometry(FACE.width, FACE.height), new MeshLambertMaterial({ map: tex }));
    words.rotation.set(-LEANS_BACK, Math.PI / 2, 0, 'YXZ');

    return words;
}

function drawLines(context: CanvasRenderingContext2D, { width, height, row }: { width: number; height: number; row: number })
{
    context.strokeStyle = 'rgba(236,232,220,.55)';
    context.lineWidth = 3;

    for (const y of [row, row * 2])
    {
        drawLine(context, [10, y, width - 10, y]);
    }

    drawLine(context, [NAMES_RIGHT, 10, NAMES_RIGHT, height - 10]);
}

function drawName(context: CanvasRenderingContext2D, name: string, y: number)
{
    context.fillStyle = 'rgba(240,236,226,.85)';
    context.font = `800 36px ${MINCHO}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(name, 32, y);
}

// Four strokes, and the fifth across them.
function drawMarks(context: CanvasRenderingContext2D, count: number, y: number)
{
    context.strokeStyle = 'rgba(240,236,226,.75)';

    for (let i = 0; i < count; i++)
    {
        const five = i % 5;
        const x    = FIRST_MARK + Math.floor(i / 5) * FIVE_WIDE + five * 11;
        drawLine(context, five === FIFTH ? [x - 50, y + 12, x + 6, y - 12] : [x, y - 14, x, y + 14]);
    }
}

function drawLine(context: CanvasRenderingContext2D, [fromX, fromY, toX, toY]: [number, number, number, number])
{
    context.beginPath();
    context.moveTo(fromX, fromY);
    context.lineTo(toX, toY);
    context.stroke();
}
