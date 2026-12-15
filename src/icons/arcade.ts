import {
    type Ctx, type Drawing, BLUE, SKY, CREAM, DEEP_RED, GOLD, INK, NIGHT, PINK, RED, STEEL, TAU,
    bar, blob, box, dot, flat, heartPath, inside, line, oval, poly, solid,
} from './kit';

const COUNTERCLOCKWISE = true;

const LIME       = '#A3D94A';
const  DEEP_LIME = '#6FA83A';

const YELLOW  = '#F7D038';
const  ORANGE = '#F08A24';
const SHINE   = 'rgba(255,255,255,.4)';

const BLADE  = '#D9A877';
const  GRAIN = '#B9875A';

function skull(context: Ctx)
{
    for (const scale2 of [-1, 1])
    {
        context.save();
        context.translate(0, 20);
        context.rotate(scale2 * 0.42);
        blob(context, CREAM, () =>
        {
            box({ context, x: -34, y: -5, width: 68, height: 10, radius: 5 });
            dot({ context, x: -36, y: -5, radius: 7 });
            dot({ context, x: -36, y: 5, radius: 7 });
            dot({ context, x: 36, y: -5, radius: 7 });
            dot({ context, x: 36, y: 5, radius: 7 });
        });
        context.restore();
    }

    blob(context, CREAM, () =>
    {
        dot({ context, x: 0, y: -14, radius: 29 });
        box({ context, x: -17, y: 0, width: 34, height: 26, radius: 8 });
    });
    flat(context, SHINE, () => oval({ context, x: -15, y: -30, rx: 7, ry: 4.5, rot: -0.6 }));
    flat(context, NIGHT, () =>
    {
        oval({ context, x: -11, y: -12, rx: 9, ry: 10 });
        oval({ context, x: 11, y: -12, rx: 9, ry: 10 });
        poly(context, 0, 1, -4, 8, 4, 8);
    });
    flat(context, '#fff', () =>
    {
        dot({ context, x: -13, y: -15, radius: 3 });
        dot({ context, x: 9, y: -15, radius: 3 });
    });
    line({ context, color: INK, width: 3, path:  () =>
    {
        for (const x of [-7, 0, 7])
        {
            context.moveTo(x, 15);
            context.lineTo(x, 23);
        }
    } });
}

function biohazard(context: Ctx)
{
    const disc  = () => dot({ context, x: 0, y: 0, radius: 45 });
    const start = 1.3;
    const  cy   = 4;
    const at    = (factor: number, distance: number) => [Math.cos(factor) * distance, cy + Math.sin(factor) * distance];
    const arms  = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6];
    solid(context, GOLD, disc);
    inside(context, disc, () =>
    {
        flat(context, NIGHT, () =>
        {
            for (const arm of arms)
            {
                const [x, y] = at(arm, 11 * start);
                dot({ context, x, y, radius: 15 * start });
            }
        });
        line({ context, color: NIGHT, width: 3 * start, path: () => dot({ context, x: 0, y: cy, radius: 12.5 * start }) });
        flat(context, GOLD, () =>
        {
            for (const arm of arms)
            {
                const [x, y] = at(arm, 15.5 * start);
                dot({ context, x, y, radius: 10.5 * start });
            }
        });
        flat(context, GOLD, () => dot({ context, x: 0, y: cy, radius: 3.5 * start }));
        line({ context, color: GOLD, width: 1.6 * start, path:  () =>
        {
            for (const arm of arms)
            {
                const [x, y] = at(arm, 9 * start);
                context.moveTo(0, cy);
                context.lineTo(x, y);
            }
        } });
    });
    context.beginPath();
    disc();
    context.stroke();
}

function testTube(context: Ctx)
{
    context.save();
    context.translate(-6, 8);
    context.rotate(0.55);

    const tube = () =>
    {
        context.moveTo(-17, -30);
        context.lineTo(-17, 22);
        context.arc(0, 22, 17, Math.PI, 0, COUNTERCLOCKWISE);
        context.lineTo(17, -30);
        context.closePath();
    };

    solid(context, '#E3EEF3', tube);
    inside(context, tube, () =>
    {
        flat(context, LIME, () => context.rect(-20, -6, 40, 50));
        flat(context, DEEP_LIME, () => context.rect(-20, 18, 40, 30));
        flat(context, 'rgba(255,255,255,.6)', () =>
        {
            dot({ context, x: 5, y: 6, radius: 4 });
            dot({ context, x: -5, y: 24, radius: 3.5 });
        });
    });
    line({ context, color: 'rgba(255,255,255,.75)', width: 4.5, path:  () =>
    {
        context.moveTo(-9, -24);
        context.lineTo(-9, -12);
    } });
    context.beginPath();
    tube();
    context.stroke();
    solid(context, '#E3EEF3', () => box({ context, x: -22, y: -40, width: 44, height: 11, radius: 5 }));
    context.restore();
    solid(context, LIME, () => dot({ context, x: 26, y: -30, radius: 7.5 }));
    solid(context, LIME, () => dot({ context, x: 38, y: -42, radius: 5 }));
}

function magnet(context: Ctx)
{
    context.save();
    context.translate(-2, -2);
    context.rotate(-0.55);
    context.lineCap = 'butt';
    bar({ context, color: RED, width: 22, path:  () =>
    {
        context.moveTo(-24, 22);
        context.lineTo(-24, -4);
        context.arc(0, -4, 24, Math.PI, 0);
        context.lineTo(24, 22);
    } });
    context.lineCap = 'round';
    line({ context, color: 'rgba(255,255,255,.4)', width: 4, path: () => context.arc(0, -4, 28, Math.PI * 1.1, Math.PI * 1.45) });
    solid(context, STEEL, () =>
    {
        box({ context, x: -35, y: 20, width: 22, height: 16, radius: 3 });
        box({ context, x: 13, y: 20, width: 22, height: 16, radius: 3 });
    });
    context.restore();
}

function notes(context: Ctx)
{
    const shape = () =>
    {
        oval({ context, x: -24, y: 28, rx: 14, ry: 10.5, rot: -0.35 });
        oval({ context, x: 22, y: 18, rx: 14, ry: 10.5, rot: -0.35 });
        context.rect(-17, -30, 7, 56);
        context.rect(29, -40, 7, 56);
        poly(context, -17, -32, 36, -44, 36, -28, -17, -16);
    };

    blob(context, SKY, shape);
    flat(context, SHINE, () =>
    {
        oval({ context, x: -28, y: 24, rx: 5, ry: 3, rot: -0.35 });
        oval({ context, x: 18, y: 14, rx: 5, ry: 3, rot: -0.35 });
    });
}

function sparkle({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number })
{
    const factor = radius * 0.28;
    context.moveTo(x, y - radius);
    context.quadraticCurveTo(x + factor, y - factor, x + radius, y);
    context.quadraticCurveTo(x + factor, y + factor, x, y + radius);
    context.quadraticCurveTo(x - factor, y + factor, x - radius, y);
    context.quadraticCurveTo(x - factor, y - factor, x, y - radius);
    context.closePath();
}

function glowHeart(context: Ctx)
{
    context.save();
    context.translate(-2, 4);
    solid(context, '#F9B8C6', () => heartPath(context));
    context.save();
    context.translate(0, 1);
    context.scale(0.66, 0.66);
    solid(context, PINK, () => heartPath(context));
    flat(context, SHINE, () => oval({ context, x: -26, y: -22, rx: 9, ry: 6, rot: -0.7 }));
    context.restore();
    context.restore();
    solid(context, CREAM, () => sparkle({ context, x: 33, y: -32, radius: 14 }));
}

function reefFish(context: Ctx)
{
    solid(context, ORANGE, () => poly(context, -20, 0, -46, -24, -38, 0, -46, 24));
    solid(context, ORANGE, () =>
    {
        context.moveTo(-16, -20);
        context.quadraticCurveTo(-2, -46, 22, -22);
        context.closePath();
    });
    solid(context, ORANGE, () =>
    {
        context.moveTo(-10, 22);
        context.quadraticCurveTo(0, 40, 14, 24);
        context.closePath();
    });

    const body = () =>
    {
        context.moveTo(44, 0);
        context.ellipse(6, 0, 38, 28, 0, 0, TAU);
    };

    solid(context, YELLOW, body);
    inside(context, body, () => flat(context, BLUE, () =>
    {
        context.rect(-12, -30, 10, 60);
        context.rect(13, -30, 8, 60);
    }));
    context.beginPath();
    body();
    context.stroke();
    solid(context, '#fff', () => dot({ context, x: 29, y: -6, radius: 6.5 }));
    flat(context, INK, () => dot({ context, x: 31, y: -6, radius: 3.2 }));
}

function matkot(context: Ctx)
{
    const paddle = ({ x, y, first, radius, face, rim, grain }: { x: number; y: number; first: number; radius: number; face: string; rim: string; grain: boolean }) =>
    {
        context.save();
        context.translate(x, y);
        context.rotate(first);
        solid(context, BLADE, () => box({ context, x: -7, y: radius - 4, width: 14, height: 22, radius: 2 }));
        const disc = () => dot({ context, x: 0, y: 0, radius });
        solid(context, face, disc);

        if (grain)
        {
            inside(context, disc, () => line({ context, color: rim, width: 2.5, path:  () =>
            {
                for (const gx of [-12, -2, 9, 18])
                {
                    context.moveTo(gx, -radius);
                    context.lineTo(gx, radius);
                }
            } }));
        }

        line({ context, color: rim, width: 3, path: () => dot({ context, x: 0, y: 0, radius: radius - 5 }) });
        context.beginPath();
        disc();
        context.stroke();
        context.restore();
    };

    paddle({ x: -17, y: -13, first: 0.35, radius: 23, face: RED, rim: DEEP_RED, grain: false });
    paddle({ x: 12, y: 2, first: -0.35, radius: 25, face: BLADE, rim: GRAIN, grain: true });
    solid(context, GOLD, () => dot({ context, x: 35, y: -35, radius: 8 }));
}

export const ARCADE: Record<string, Drawing> = {
    '☠': skull, '☣': biohazard, '🧪': testTube, '🧲': magnet,
    '🎵': notes, '💗': glowHeart, '🐠': reefFish, '🏓': matkot,
};
