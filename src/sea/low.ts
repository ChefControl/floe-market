// The sea on Low: one still picture, deep at its top, shallow at the shore, with a few brush marks.
import { Color } from 'three';
import { jitter } from '../kit';

const MARKS = 46;
const SIDES = [-1, 0, 1];

export interface SeaPaint { shallow: string; middle: string; deep: string; mark: string; shade: string }

// A paint, as the shader writes it.
export function glsl(paint: string)
{
    const { r: red, g: green, b: blue } = new Color(paint);

    return `vec3(${red.toFixed(3)}, ${green.toFixed(3)}, ${blue.toFixed(3)})`;
}

export function paintLowSea(context: CanvasRenderingContext2D, sheet: { width: number; height: number; paint: SeaPaint })
{
    paintDepth(context, sheet);
    paintMarks(context, sheet);
}

function paintDepth(context: CanvasRenderingContext2D, { width, height, paint }: { width: number; height: number; paint: SeaPaint })
{
    const depth = context.createLinearGradient(0, height, 0, 0);
    depth.addColorStop(0, paint.shallow);
    depth.addColorStop(0.14, paint.middle);
    depth.addColorStop(0.45, paint.deep);
    depth.addColorStop(1, paint.deep);
    context.fillStyle = depth;
    context.fillRect(0, 0, width, height);
}

function paintMarks(context: CanvasRenderingContext2D, { width, height, paint }: { width: number; height: number; paint: SeaPaint })
{
    context.lineCap = 'round';

    for (let i = 0; i < MARKS; i++)
    {
        const x    = jitter(0, width);
        const y    = height * (0.08 + 0.86 * (i + jitter(0, 1)) / MARKS);
        const half = jitter(12, 40);

        // (drawn again over the sides it crosses, so the picture meets itself)
        for (const side of SIDES)
        {
            brush(context, { x: x + side * width, y: y + 5, half, thick: half / 5, color: paint.shade });
            brush(context, { x: x + side * width, y, half, thick: half / 8, color: paint.mark });
        }
    }

    context.globalAlpha = 1;
}

function brush(context: CanvasRenderingContext2D, { x, y, half, thick, color }: { x: number; y: number; half: number; thick: number; color: string })
{
    context.globalAlpha = 0.5;
    context.strokeStyle = color;
    context.lineWidth = thick;
    context.beginPath();
    context.moveTo(x - half, y);
    context.quadraticCurveTo(x, y - half * 0.35, x + half, y);
    context.stroke();
}
