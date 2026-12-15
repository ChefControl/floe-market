import {
    type Ctx, type Drawing, CREAM, DEEP_GOLD, DEEP_RED, GOLD, PINK, RED, SKIN, TAU,
    bar, blob, box, dot, flat, heartPath, inside, line, oval, poly, solid,
} from './kit';

const SUN_STEP_COUNT     = 8;
const BLOSSOM_STEP_COUNT = 5;
const PATH_STEP_COUNT    = 5;
const PATH_STEP_COUNT_2  = 6;

const COUNTERCLOCKWISE = true;

const ORANGE       = '#F08A3C';
const  DEEP_ORANGE = '#D9622B';
const  ICE         = '#BFE8F7';
const  BLOSSOM     = '#F9B4C6';
const  PETAL_BASE  = '#F38BA6';
const  SKIN_LINE   = '#C98E62';

function starPath({ context, x, y, count, radius, ri, a0 = -Math.PI / 2 }: { context: Ctx; x: number; y: number; count: number; radius: number; ri: number; a0?: number })
{
    for (let i = 0; i < count * 2; i++)
    {
        const angle   = a0 + (i * Math.PI) / count;
        const  factor = i % 2 ? ri : radius;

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

// ---------- the seasons ----------

function sun(context: Ctx)
{
    solid(context, GOLD, () =>
    {
        for (let i = 0; i < SUN_STEP_COUNT; i++)
        {
            const angle   = (i * TAU) / 8;
            const  sine   = Math.sin(angle);
            const  cosine = Math.cos(angle);
            context.moveTo(cosine * 46, sine * 46);
            context.lineTo(cosine * 30 - sine * 10, sine * 30 + cosine * 10);
            context.lineTo(cosine * 30 + sine * 10, sine * 30 - cosine * 10);
            context.closePath();
        }
    });
    solid(context, GOLD, () => dot({ context, x: 0, y: 0, radius: 28 }));
    flat(context, 'rgba(255,255,255,.45)', () => oval({ context, x: -10, y: -11, rx: 9, ry: 6, rot: -0.7 }));
}

function blossom(context: Ctx)
{
    context.translate(0, 3);
    context.rotate(-0.12);

    const petal = () =>
    {
        context.moveTo(0, -4);
        context.bezierCurveTo(-16, -10, -27, -30, -15, -42);
        context.quadraticCurveTo(-7, -48, 0, -38);
        context.quadraticCurveTo(7, -48, 15, -42);
        context.bezierCurveTo(27, -30, 16, -10, 0, -4);
        context.closePath();
    };

    for (let i = 0; i < BLOSSOM_STEP_COUNT; i++)
    {
        context.save();
        context.rotate((i * TAU) / 5);
        solid(context, BLOSSOM, petal);
        inside(context, petal, () => flat(context, PETAL_BASE, () => oval({ context, x: 0, y: -8, rx: 9, ry: 14 })));
        context.beginPath();
        petal();
        context.stroke();
        context.restore();
    }

    solid(context, PINK, () => dot({ context, x: 0, y: 0, radius: 12 }));
    line({ context, color: DEEP_RED, width: 3, path:  () =>
    {
        for (let i = 0; i < PATH_STEP_COUNT; i++)
        {
            const angle = -Math.PI / 2 + ((i + 0.5) * TAU) / 5;
            context.moveTo(Math.cos(angle) * 6, Math.sin(angle) * 6);
            context.lineTo(Math.cos(angle) * 19, Math.sin(angle) * 19);
        }
    } });
    flat(context, DEEP_GOLD, () =>
    {
        for (let i = 0; i < BLOSSOM_STEP_COUNT; i++)
        {
            const angle = -Math.PI / 2 + ((i + 0.5) * TAU) / 5;
            dot({ context, x: Math.cos(angle) * 19, y: Math.sin(angle) * 19, radius: 4 });
        }
    });
    flat(context, DEEP_RED, () => dot({ context, x: 0, y: 0, radius: 5 }));
    flat(context, 'rgba(255,255,255,.45)', () => oval({ context, x: -9, y: -30, rx: 4, ry: 7, rot: -0.5 }));
}

function autumnLeaf({ context, color, vein, x, y, first, len, width }: { context: Ctx; color: string; vein: string; x: number; y: number; first: number; len: number; width: number })
{
    context.save();
    context.translate(x, y);
    context.rotate(first);
    bar({ context, color: vein, width: 4, path:  () =>
    {
        context.moveTo(-10, 0);
        context.lineTo(4, 0);
    } });
    solid(context, color, () =>
    {
        context.moveTo(0, 0);
        context.bezierCurveTo(len * 0.2, -width, len * 0.75, -width, len, 0);
        context.bezierCurveTo(len * 0.75, width, len * 0.2, width, 0, 0);
    });
    line({ context, color: vein, width: 3, path:  () =>
    {
        context.moveTo(len * 0.1, 0);
        context.lineTo(len * 0.85, 0);

        for (const time of [0.3, 0.55])
        {
            context.moveTo(len * time, 0);
            context.lineTo(len * (time + 0.15), -width * 0.42);
            context.moveTo(len * time, 0);
            context.lineTo(len * (time + 0.15), width * 0.42);
        }
    } });
    context.restore();
}

function fallenLeaves(context: Ctx)
{
    autumnLeaf({ context, color: RED, vein: DEEP_RED, x: -36, y: 28, first: -0.12, len: 80, width: 26 });
    autumnLeaf({ context, color: ORANGE, vein: DEEP_ORANGE, x: -36, y: 28, first: -0.88, len: 86, width: 26 });
}

function snowflake(context: Ctx)
{
    bar({ context, color: ICE, width: 7, path:  () =>
    {
        for (let i = 0; i < PATH_STEP_COUNT_2; i++)
        {
            const angle = -Math.PI / 2 + (i * TAU) / 6;
            const at    = (radius: number, da = 0) => [Math.cos(angle + da) * radius, Math.sin(angle + da) * radius];
            context.moveTo(0, 0);
            context.lineTo(...(at(39) as [number, number]));
            const [bx, by] = at(22);

            for (const scale of [-1, 1])
            {
                const [tx, ty] = [bx + Math.cos(angle + scale * 0.9) * 14, by + Math.sin(angle + scale * 0.9) * 14];
                context.moveTo(bx, by);
                context.lineTo(tx, ty);
            }
        }
    } });
    solid(context, ICE, () => starPath({ context, x: 0, y: 0, count: 6, radius: 11, ri: 9 }));
}

// ---------- weather and light ----------

function moon(context: Ctx)
{
    context.save();
    context.translate(6, 2);
    // the big circle, less a smaller one bitten out of its upper right
    const right    = 42;
    const  cx      = 18;
    const  cy      = -15;
    const  radius  = 35;
    const distance = Math.hypot(cx, cy);
    const  ux      = cx / distance;
    const  uy      = cy / distance;
    const first    = (right * right - radius * radius + distance * distance) / (2 * distance);
    const  root    = Math.sqrt(right * right - first * first);
    const p1       = [first * ux - root * uy, first * uy + root * ux];
    const  p2      = [first * ux + root * uy, first * uy - root * ux];

    const crescent = () =>
    {
        context.moveTo(p1[0], p1[1]);
        context.arc(0, 0, right, Math.atan2(p1[1], p1[0]), Math.atan2(p2[1], p2[0]));
        context.arc(cx, cy, radius, Math.atan2(p2[1] - cy, p2[0] - cx), Math.atan2(p1[1] - cy, p1[0] - cx), COUNTERCLOCKWISE);
        context.closePath();
    };

    solid(context, GOLD, crescent);
    flat(context, 'rgba(255,255,255,.4)', () => oval({ context, x: -30, y: -6, rx: 5, ry: 13, rot: 0.25 }));
    solid(context, GOLD, () => starPath({ context, x: 20, y: -18, count: 5, radius: 13, ri: 5.5 }));
    context.restore();
}

function flame(context: Ctx)
{
    solid(context, ORANGE, () =>
    {
        context.moveTo(0, 46);
        context.bezierCurveTo(-24, 46, -38, 30, -36, 8);
        context.bezierCurveTo(-35, -6, -27, -14, -24, -28);
        context.bezierCurveTo(-14, -20, -12, -14, -11, -8);
        context.bezierCurveTo(-8, -24, 0, -36, 6, -46);
        context.bezierCurveTo(24, -30, 37, -12, 37, 10);
        context.bezierCurveTo(37, 32, 22, 46, 0, 46);
        context.closePath();
    });
    solid(context, GOLD, () =>
    {
        context.moveTo(0, 40);
        context.bezierCurveTo(-14, 40, -21, 30, -19, 18);
        context.bezierCurveTo(-17, 6, -6, 0, -2, -14);
        context.bezierCurveTo(10, -2, 20, 8, 20, 20);
        context.bezierCurveTo(20, 32, 12, 40, 0, 40);
        context.closePath();
    });
    flat(context, 'rgba(255,255,255,.35)', () => oval({ context, x: -24, y: 10, rx: 5, ry: 11, rot: 0.2 }));
}

function bolt(context: Ctx)
{
    solid(context, GOLD, () => poly(context, 4, -46, 32, -46, 14, -12, 34, -12, -16, 46, -4, 2, -28, 2));
    flat(context, 'rgba(255,255,255,.45)', () => poly(context, 9, -40, 22, -40, 6, -10, -1, -10));
}

// ---------- marks ----------

function exclaim(context: Ctx)
{
    solid(context, RED, () =>
    {
        context.moveTo(-15, -32);
        context.arc(0, -32, 15, Math.PI, TAU);
        context.lineTo(7, 14);
        context.arc(0, 14, 7, 0, Math.PI);
        context.closePath();
    });
    solid(context, RED, () => dot({ context, x: 0, y: 36, radius: 10 }));
    flat(context, 'rgba(255,255,255,.4)', () => oval({ context, x: -6, y: -32, rx: 4, ry: 9, rot: 0.1 }));
}

function burst(context: Ctx)
{
    const ring = (radius: number[], factor: number) =>
    {
        radius.forEach((value, i) =>
        {
            const angle = -Math.PI / 2 + (i * Math.PI) / (radius.length / 2);
            const x     = Math.cos(angle) * value * factor;
            const  y    = Math.sin(angle) * value * factor;

            if (i)
            {
                context.lineTo(x, y);
            }
            else
            {
                context.moveTo(x, y);
            }
        });
        context.closePath();
    };

    // points and dips round the burst, irregular on purpose but always the same
    const radius = [46, 24, 40, 22, 46, 25, 36, 22, 45, 24, 38, 21, 46, 25, 37, 22];
    solid(context, RED, () => ring(radius, 1));
    solid(context, GOLD, () => ring(radius, 0.58));
    flat(context, CREAM, () => dot({ context, x: 0, y: 0, radius: 8 }));
}

function hand(context: Ctx)
{
    context.save();
    context.translate(3, -2);
    blob(context, SKIN, () =>
    {
        box({ context, x: -22, y: -6, width: 44, height: 42, radius: 16 });
        // index, middle, ring, little finger: each fanned out a touch from its knuckle
        ([[-16, 34, -0.26], [-5.5, 41, -0.09], [5.5, 37, 0.09], [16, 27, 0.26]] as const).forEach(([x, len, first]) =>
        {
            context.save();
            context.translate(x, 6);
            context.rotate(first);
            box({ context, x: -5.5, y: -len, width: 11, height: len + 6, radius: 5.5 });
            context.restore();
        });
        context.save();
        context.translate(-18, 22);
        context.rotate(-0.95);
        box({ context, x: -6, y: -30, width: 12, height: 32, radius: 6 });
        context.restore();
    });
    flat(context, 'rgba(255,255,255,.3)', () => oval({ context, x: -8, y: 12, rx: 7, ry: 10, rot: 0.3 }));
    solid(context, CREAM, () => box({ context, x: -21, y: 34, width: 42, height: 13, radius: 5 }));
    context.restore();
}

function pointUp(context: Ctx)
{
    context.save();
    context.translate(2, 0);
    context.rotate(-0.12);
    blob(context, SKIN, () =>
    {
        box({ context, x: -28, y: -10, width: 56, height: 38, radius: 14 });
        box({ context, x: -26, y: -46, width: 13, height: 50, radius: 6.5 });

        for (const x of [-4, 10, 22])
        {
            dot({ context, x, y: -9, radius: 8 });
        }
    });
    // the gaps between the curled fingers, and the index finger's nail
    line({ context, color: SKIN_LINE, width: 3, path:  () =>
    {
        for (const x of [3, 16])
        {
            context.moveTo(x, -10);
            context.lineTo(x, 2);
        }
    } });
    flat(context, '#FBE3D0', () => box({ context, x: -23, y: -43, width: 7, height: 9, radius: 3.5 }));
    // the thumb, folded across the front of the fist
    solid(context, SKIN, () => box({ context, x: -30, y: 6, width: 40, height: 14, radius: 7 }));
    solid(context, CREAM, () => box({ context, x: -24, y: 26, width: 48, height: 16, radius: 5 }));
    context.restore();
}

function heart(context: Ctx)
{
    context.save();
    context.translate(0, 3);
    solid(context, RED, () => heartPath(context));
    flat(context, 'rgba(255,255,255,.45)', () => oval({ context, x: -27, y: -22, rx: 9, ry: 6, rot: -0.7 }));
    context.restore();
}

export const NATURE: Record<string, Drawing> = {
    '☀': sun, '🌸': blossom, '🍂': fallenLeaves, '❄': snowflake,
    '🌙': moon, '🔥': flame, '⚡': bolt,
    '❗': exclaim, '💥': burst, '✋': hand, '👆': pointUp, '❤': heart,
};
