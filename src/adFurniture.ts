import { type BufferGeometry, TorusGeometry } from 'three';
import { Build, quietly, rbox, shade, tube } from './kit';

const STAR_PATH_STEP_COUNT = 10;
const STEEL                = 0x8A98A4;
const BAND                 = quietly(() => new TorusGeometry(1, 0.08, 5, 24));

export function flagPegs({ at, offsetX, y, wall }: { at: [x: number, y: number][]; offsetX: number; y: number; wall: number })
{
    const build = new Build();

    for (const [x, top] of at)
    {
        for (const scale2 of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.022, height: 0.05, depth: 0.022, radius: 0.006 }), color: 0xC9A66B, x: x + scale2 * 0.12, y: top + 0.005, z: 0 });
        }
    }

    for (const scale3 of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.03, height: 0.14, depth: 0.1, radius: 0.01 }), color: shade(0x6B4A35, 1), x: scale3 * (wall - 0.015), y, z: 0 });
        build.add({ geo: tube({ top: 0.01, bottom: 0.01, height: wall - offsetX, sides: 6 }), color: STEEL, x: scale3 * (offsetX + wall) / 2, y, z: 0, rot: [0, 0, Math.PI / 2] });
        build.add({ geo: BAND, color: STEEL, x: scale3 * offsetX, y, z: 0, rot: [0, Math.PI / 2, 0], scale: 0.025 });
    }

    return build;
}

export function rippled<Item extends BufferGeometry>(point: Item, width: number)
{
    const pos = point.attributes.position;

    for (let i = 0; i < pos.count; i++)
    {
        const x      = pos.getX(i);
        const y      = pos.getY(i);
        const factor = (x + width / 2) / width;
        pos.setZ(i, Math.sin(factor * Math.PI * 1.6) * 0.022 * (0.4 + factor) + y * 0.04);
    }

    point.computeVertexNormals();

    return point;
}

export type Ctx = CanvasRenderingContext2D;
export const OUTLINE = '#1B2733';
export const TAU     = Math.PI * 2;

export function solid(context: Ctx, color: string, path: () => void)
{
    context.beginPath();
    path();
    context.fillStyle = color;
    context.fill();
    context.stroke();
}

export function flat(context: Ctx, color: string, path: () => void)
{
    context.beginPath();
    path();
    context.fillStyle = color;
    context.fill();
}

export const dot = ({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number }) =>
{
    context.moveTo(x + radius, y);
    context.arc(x, y, radius, 0, TAU);
};

export function starPath({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number })
{
    for (let i = 0; i < STAR_PATH_STEP_COUNT; i++)
    {
        const angle  = -Math.PI / 2 + i * Math.PI / 5;
        const factor = i % 2 ? radius * 0.45 : radius;

        if (i)
        {
            context.lineTo(x + Math.cos(angle) * factor, y + Math.sin(angle) * factor);
        }
        else
        {
            context.moveTo(x + Math.cos(angle) * factor, y + Math.sin(angle) * factor);
        }
    }

    context.closePath();
}
