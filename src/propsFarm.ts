import { Build, rbox, shade } from './kit';
import { PALLET_BUILD_COUNT } from './farmBuildings';

export { rippleMaterial, rippleSheet, updRipples, stoneWall, steppingStone, bambooPipe, terraceStep, farmhouse, farmhouseSnow, wheelStand, waterWheel, dryingRack, kerb, pebbles, bridge, riceClump } from './farmBuildings';

export function pallet(width: number, distance: number)
{
    const build = new Build();
    const wood  = 0x8A5A3B;

    for (const scale2 of [-1, 0, 1])
    {
        build.add({ geo: rbox({ width, height: 0.035, depth: 0.09, radius: 0.012 }), color: shade(wood, 0.82), x: 0, y: 0.0175, z: scale2 * (distance / 2 - 0.045) });
    }

    for (let i = 0; i < PALLET_BUILD_COUNT; i++)
    {
        build.add({ geo: rbox({ width: 0.13, height: 0.025, depth: distance, radius: 0.01 }), color: wood, x: -width / 2 + 0.065 + i * (width - 0.13) / 4, y: 0.0475, z: 0 });
    }

    return build;
}

export type FarmIcon = 'sprig' | 'leaves' | 'fish' | 'spring';

export function farmIcon({ context, kind, x, y, scale: scale2 }: { context: CanvasRenderingContext2D; kind: FarmIcon; x: number; y: number; scale: number })
{
    context.save();
    context.translate(x, y);
    context.scale(scale2 / 64, scale2 / 64);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    ICONS[kind](context);
    context.restore();
}

function leaf({ context, len, width, fill, vein }: { context: CanvasRenderingContext2D; len: number; width: number; fill: string; vein: string })
{
    context.fillStyle = fill;
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(width, -len * 0.45, 0, -len);
    context.quadraticCurveTo(-width, -len * 0.45, 0, 0);
    context.fill();
    context.strokeStyle = vein;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -2);
    context.lineTo(0, -len * 0.85);
    context.stroke();
}

// each drawn in a 64 by 64 box round the origin
const ICONS: Record<FarmIcon, (context: CanvasRenderingContext2D) => void> = {

    sprig(context)
    {
        context.strokeStyle = '#3F7A34';
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(-14, 26);
        context.quadraticCurveTo(-6, 0, 12, -24);
        context.stroke();
        const at: [number, number, number][] = [[-11, 16, -1.1], [-7, 8, 0.7], [-2, -2, -0.9], [3, -9, 0.9], [9, -18, -0.5]];

        for (const [x, y, first] of at)
        {
            context.save();
            context.translate(x, y);
            context.rotate(first);
            leaf({ context, len: 20, width: 10, fill: '#5E9B3E', vein: '#3F7A34' });
            context.restore();
        }

        context.save();
        context.translate(12, -24);
        context.rotate(0.5);
        leaf({ context, len: 14, width: 7, fill: '#7DB84F', vein: '#3F7A34' });
        context.restore();
    },

    leaves(context)
    {
        context.save();
        context.translate(-6, 20);
        context.rotate(-0.6);
        leaf({ context, len: 40, width: 20, fill: '#E0812E', vein: '#9A4E1E' });
        context.restore();
        context.save();
        context.translate(8, 22);
        context.rotate(0.5);
        leaf({ context, len: 36, width: 18, fill: '#B8642C', vein: '#7A3A16' });
        context.restore();
        context.strokeStyle = '#7A3A16';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(-6, 20);
        context.lineTo(-9, 26);
        context.moveTo(8, 22);
        context.lineTo(10, 28);
        context.stroke();
    },

    fish(context)
    {
        drawBeginPath();

        function drawBeginPath()
        {
            context.fillStyle = '#355C9E';
            context.beginPath();
            context.moveTo(-14, 0);
            context.lineTo(-28, -12);
            context.lineTo(-28, 12);
            context.closePath();
            context.fill();
            context.beginPath();
            context.ellipse(4, 0, 22, 12, 0, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = '#E3EAF0';
            context.beginPath();
        }

        context.ellipse(6, 4, 17, 6, 0, 0, Math.PI);
        context.fill();
        context.fillStyle = '#F2C14E';
        context.beginPath();
        context.moveTo(-2, -11);
        context.lineTo(8, -20);
        context.lineTo(12, -11);
        context.closePath();
        context.fill();
        context.fillStyle = '#fff';
        context.beginPath();
        context.arc(17, -3, 3.5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#1B2733';
        context.beginPath();
        context.arc(18, -3, 1.8, 0, Math.PI * 2);
        context.fill();
    },

    spring(context)
    {
        context.strokeStyle = '#C0392B';
        context.lineWidth = 5;
        context.beginPath();
        context.ellipse(0, 10, 24, 14, 0, 0.15, Math.PI - 0.15);
        context.stroke();
        context.beginPath();
        context.moveTo(-24, 10);
        context.lineTo(-20, 10);
        context.moveTo(20, 10);
        context.lineTo(24, 10);
        context.stroke();

        for (const x of [-11, 0, 11])
        {
            context.beginPath();
            context.moveTo(x, 12);
            context.bezierCurveTo(x - 7, 4, x + 7, -4, x, -10);
            context.bezierCurveTo(x - 6, -15, x + 4, -20, x, -26);
            context.stroke();
        }
    },
};
