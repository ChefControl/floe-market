import {
    type Ctx, type Drawing, CREAM, DARK_WOOD, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, GREEN, INK, NIGHT, RED, STEEL, TAU,
    WOOD, bar, blob, box, dot, flat, inside, line, oval, poly, solid,
} from './kit';

const PATH_STEP_COUNT = 4;
const LADDER_RUNGS    = [-27, -9, 9, 27];

const SHINE = 'rgba(255,255,255,.4)';

const BAMBOO      = '#E3B87A';
const DEEP_BAMBOO = '#C3875D';

const SMOKE = '#9AA7B0';
const IRON  = '#55636F';

const NEWSPRINT = '#E6DDC4';

const fit = ({ draw, factor, dx = 0, dy = 0 }: { draw: Drawing; factor: number; dx?: number; dy?: number }): Drawing => context =>
{
    context.translate(dx, dy);
    context.scale(factor, factor);
    draw(context);
};

function fastForward(context: Ctx)
{
    solid(context, DEEP_GREEN, () => poly(context, -44, -34, 2, 0, -44, 34));
    solid(context, GREEN, () => poly(context, -4, -34, 44, 0, -4, 34));
    flat(context, SHINE, () => poly(context, 2, -22, 18, -10, 2, -10));
}

function steamer(context: Ctx)
{
    bar({ context, color: CREAM, width: 5, path:  () =>
    {
        for (const x of [-18, 0, 18])
        {
            context.moveTo(x, -20);
            context.quadraticCurveTo(x - 8, -28, x, -36);
            context.quadraticCurveTo(x + 7, -42, x, -48 + (x ? 4 : 0));
        }
    } });

    for (const top of [16, -2])
    {
        solid(context, BAMBOO, () => box({ context, x: -42, y: top, width: 84, height: 22, radius: 6 }));
        flat(context, DEEP_BAMBOO, () => context.rect(-40, top + 9, 80, 4));
    }

    context.beginPath();
    box({ context, x: -42, y: -2, width: 84, height: 22, radius: 6 });
    context.stroke();
    solid(context, DEEP_BAMBOO, () =>
    {
        context.moveTo(-40, -2);
        context.quadraticCurveTo(-36, -20, 0, -20);
        context.quadraticCurveTo(36, -20, 40, -2);
        context.closePath();
    });
    solid(context, BAMBOO, () => box({ context, x: -8, y: -26, width: 16, height: 8, radius: 3 }));
    flat(context, SHINE, () => box({ context, x: -36, y: 1, width: 10, height: 6, radius: 3 }));
}

function smokehouse(context: Ctx)
{
    blob(context, SMOKE, () =>
    {
        dot({ context, x: 20, y: -30, radius: 9 });
        dot({ context, x: 30, y: -38, radius: 10 });
        dot({ context, x: 40, y: -32, radius: 7 });
    });
    solid(context, DARK_WOOD, () => context.rect(12, -24, 12, 20));
    const walls = () => context.rect(-34, -2, 68, 44);
    solid(context, WOOD, walls);
    inside(context, walls, () => line({ context, color: DARK_WOOD, width: 3, path:  () =>
    {
        for (const x of [-20, -6, 8, 22])
        {
            context.moveTo(x, -2);
            context.lineTo(x, 42);
        }
    } }));
    context.beginPath();
    walls();
    context.stroke();
    solid(context, NIGHT, () => box({ context, x: -10, y: 14, width: 20, height: 28, radius: 3 }));
    solid(context, DEEP_RED, () => poly(context, -46, 2, 0, -30, 46, 2, 40, 8, 0, -20, -40, 8));
}

function barrel(context: Ctx)
{
    const body = () =>
    {
        context.moveTo(-28, -30);
        context.quadraticCurveTo(-42, 4, -28, 40);
        context.lineTo(28, 40);
        context.quadraticCurveTo(42, 4, 28, -30);
        context.closePath();
    };

    solid(context, WOOD, body);
    inside(context, body, () =>
    {
        line({ context, color: DARK_WOOD, width: 3, path:  () =>
        {
            for (const x of [-14, 0, 14])
            {
                context.moveTo(x, -30);
                context.quadraticCurveTo(x * 1.35, 4, x, 40);
            }
        } });
        flat(context, NIGHT, () =>
        {
            context.rect(-50, -18, 100, 7);
            context.rect(-50, 24, 100, 7);
        });
        flat(context, 'rgba(255,255,255,.25)', () => context.rect(-30, -30, 8, 70));
    });
    context.beginPath();
    body();
    context.stroke();
    solid(context, CREAM, () =>
    {
        context.moveTo(-28, -30);
        context.quadraticCurveTo(-20, -48, 0, -46);
        context.quadraticCurveTo(20, -48, 28, -30);
        context.quadraticCurveTo(0, -24, -28, -30);
        context.closePath();
    });
}

function slide(context: Ctx)
{
    bar({ context, color: STEEL, width: 5, path:  () =>
    {
        for (const y of [-14, 2, 18, 34])
        {
            context.moveTo(-38, y);
            context.lineTo(-22, y);
        }
    } });
    bar({ context, color: STEEL, width: 6, path:  () =>
    {
        context.moveTo(-38, -34);
        context.lineTo(-38, 42);
        context.moveTo(-22, -34);
        context.lineTo(-22, 42);
    } });
    bar({ context, color: RED, width: 14, path:  () =>
    {
        context.moveTo(-24, -32);
        context.bezierCurveTo(6, -32, 0, 34, 34, 34);
    } });
    line({ context, color: '#F27A7E', width: 3, path:  () =>
    {
        context.moveTo(-22, -35);
        context.bezierCurveTo(4, -35, -2, 31, 32, 31);
    } });
    solid(context, CREAM, () =>
    {
        context.moveTo(16, 6);
        context.lineTo(42, 6);
        context.quadraticCurveTo(40, 24, 29, 24);
        context.quadraticCurveTo(18, 24, 16, 6);
        context.closePath();
    });
    solid(context, GOLD, () => oval({ context, x: 29, y: 6, rx: 13, ry: 3.5 }));
}

function place(context: Ctx)
{
    solid(context, CREAM, () => dot({ context, x: 0, y: 2, radius: 30 }));
    line({ context, color: '#E3E6E0', width: 3, path: () => context.arc(0, 2, 20, 0, TAU) });
    flat(context, SHINE, () => oval({ context, x: -14, y: -12, rx: 6, ry: 4, rot: -0.7 }));
    // the fork: its tines, then its handle
    bar({ context, color: STEEL, width: 6, path:  () =>
    {
        context.moveTo(-40, -6);
        context.lineTo(-40, 42);
    } });
    solid(context, STEEL, () =>
    {
        context.moveTo(-48, -40);
        context.lineTo(-48, -14);
        context.quadraticCurveTo(-48, -4, -40, -4);
        context.quadraticCurveTo(-32, -4, -32, -14);
        context.lineTo(-32, -40);
        context.lineTo(-37, -40);
        context.lineTo(-37, -18);
        context.lineTo(-43, -18);
        context.lineTo(-43, -40);
        context.closePath();
    });
    // the knife: its blade, then its handle
    solid(context, STEEL, () =>
    {
        context.moveTo(34, 2);
        context.lineTo(34, -32);
        context.quadraticCurveTo(46, -30, 46, -6);
        context.lineTo(46, 2);
        context.closePath();
    });
    bar({ context, color: STEEL, width: 7, path:  () =>
    {
        context.moveTo(40, 4);
        context.lineTo(40, 42);
    } });
}

function hammerAt(context: Ctx)
{
    solid(context, WOOD, () => box({ context, x: -48, y: -7, width: 82, height: 14, radius: 7 }));
    flat(context, DARK_WOOD, () => box({ context, x: -48, y: -7, width: 20, height: 14, radius: 7 }));
    solid(context, IRON, () =>
    {
        context.moveTo(26, -24);
        context.lineTo(22, -34);
        context.lineTo(46, -34);
        context.lineTo(42, -24);
        context.lineTo(42, 6);
        context.quadraticCurveTo(38, 20, 22, 28);
        context.quadraticCurveTo(28, 16, 26, 6);
        context.closePath();
    });
    flat(context, 'rgba(255,255,255,.3)', () => context.rect(30, -26, 5, 26));
}

function hammer(context: Ctx)
{
    context.save();
    context.translate(-4, 4);
    context.scale(0.88, 0.88);
    context.rotate(-Math.PI / 4);
    context.translate(-2, 4);
    hammerAt(context);
    context.restore();
}

function tools(context: Ctx)
{
    context.save();
    context.translate(0, 3);
    context.rotate(-3 * Math.PI / 4);
    context.scale(0.92, 0.92);
    const radius = 13;
    const angle  = 0.55;
    solid(context, STEEL, () =>
    {
        context.moveTo(-34, -5);
        context.lineTo(22, -5);
        context.arc(34, 0, radius, Math.PI + 0.38, TAU - angle);
        context.lineTo(36, -5);
        context.lineTo(36, 5);
        context.lineTo(34 + radius * Math.cos(angle), radius * Math.sin(angle));
        context.arc(34, 0, radius, angle, Math.PI - 0.38);
        context.lineTo(-34, 5);
        context.arc(-34, 0, 5, Math.PI / 2, -Math.PI / 2);
        context.closePath();
    });
    context.restore();
    context.save();
    context.translate(0, 3);
    context.scale(0.86, 0.86);
    context.rotate(-Math.PI / 4);
    context.translate(-2, 4);
    hammerAt(context);
    context.restore();
}

function tag(context: Ctx)
{
    line({ context, color: INK, width: 3, path:  () =>
    {
        context.moveTo(-14, -14);
        context.bezierCurveTo(-30, -30, -40, -20, -44, -40);
    } });
    context.save();
    context.rotate(Math.PI / 4);
    const body = () => poly(context, -40, 0, -24, -18, 40, -18, 40, 18, -24, 18);
    solid(context, GOLD, body);
    flat(context, DEEP_GOLD, () =>
    {
        context.rect(-4, -8, 34, 5);
        context.rect(-4, 3, 22, 5);
    });
    context.beginPath();
    body();
    context.stroke();
    solid(context, CREAM, () => dot({ context, x: -24, y: 0, radius: 5 }));
    context.restore();
}

function megaphone(context: Ctx)
{
    line({ context, color: INK, width: 4, path:  () =>
    {
        context.arc(30, -8, 12, -0.7, 0.7);
        context.moveTo(30 + 22 * Math.cos(-0.7), -8 + 22 * Math.sin(-0.7));
        context.arc(30, -8, 22, -0.7, 0.7);
    } });
    context.save();
    context.rotate(-0.25);
    context.translate(-6, 2);
    bar({ context, color: DARK_WOOD, width: 8, path:  () =>
    {
        context.moveTo(-12, 8);
        context.lineTo(-18, 26);
    } });
    solid(context, NIGHT, () => box({ context, x: -42, y: -9, width: 14, height: 18, radius: 4 }));
    solid(context, RED, () => poly(context, -30, -10, 24, -30, 24, 30, -30, 10));
    flat(context, DEEP_RED, () => poly(context, -30, 4, 24, 16, 24, 30, -30, 10));
    solid(context, CREAM, () => oval({ context, x: 24, y: 0, rx: 9, ry: 30 }));
    flat(context, SHINE, () => poly(context, -24, -6, 10, -20, 10, -14, -24, -2));
    context.restore();
}

function paper(context: Ctx)
{
    context.save();
    context.translate(-1, 1);
    context.rotate(-0.16);
    // the pages under it, their edges showing to the right and below
    solid(context, NEWSPRINT, () => poly(context, -30, -36, 40, -36, 40, 42, -30, 42));
    line({ context, color: SMOKE, width: 2.5, path:  () =>
    {
        context.moveTo(-26, 37);
        context.lineTo(36, 37);
        context.moveTo(35, -31);
        context.lineTo(35, 36);
    } });
    // the front page
    const page = () => poly(context, -38, -42, 32, -42, 32, 34, -38, 34);
    solid(context, CREAM, page);
    flat(context, NIGHT, () => box({ context, x: -31, y: -35, width: 56, height: 11, radius: 2 }));
    line({ context, color: INK, width: 2.5, path:  () =>
    {
        context.moveTo(-31, -19);
        context.lineTo(25, -19);
    } });
    solid(context, SMOKE, () => context.rect(-30, -11, 22, 18));
    line({ context, color: SMOKE, width: 3.5, path:  () =>
    {
        for (const y of [-10, -2, 6])
        {
            context.moveTo(-1, y);
            context.lineTo(25, y);
        }

        for (const y of [16, 25])
        {
            context.moveTo(-31, y);
            context.lineTo(25, y);
        }
    } });
    context.restore();
}

function stopwatch(context: Ctx)
{
    solid(context, IRON, () => box({ context, x: -8, y: -46, width: 16, height: 10, radius: 3 }));
    bar({ context, color: IRON, width: 6, path:  () =>
    {
        context.moveTo(0, -36);
        context.lineTo(0, -30);
    } });
    context.save();
    context.translate(0, 6);
    context.rotate(Math.PI / 4);
    solid(context, IRON, () => box({ context, x: -5, y: -46, width: 10, height: 9, radius: 3 }));
    context.restore();
    solid(context, STEEL, () => dot({ context, x: 0, y: 6, radius: 38 }));
    solid(context, CREAM, () => dot({ context, x: 0, y: 6, radius: 29 }));
    line({ context, color: INK, width: 3.5, path:  () =>
    {
        for (let i = 0; i < PATH_STEP_COUNT; i++)
        {
            const angle = i * Math.PI / 2;
            context.moveTo(Math.cos(angle) * 21, 6 + Math.sin(angle) * 21);
            context.lineTo(Math.cos(angle) * 26, 6 + Math.sin(angle) * 26);
        }
    } });
    flat(context, 'rgba(229,72,77,.3)', () =>
    {
        context.moveTo(0, 6);
        context.arc(0, 6, 26, -Math.PI / 2, 0.1);
        context.closePath();
    });
    bar({ context, color: RED, width: 4, path:  () =>
    {
        context.moveTo(0, 6);
        context.lineTo(18, 13);
    } });
    solid(context, RED, () => dot({ context, x: 0, y: 6, radius: 5 }));
    flat(context, SHINE, () => oval({ context, x: -24, y: -12, rx: 4, ry: 9, rot: 0.7 }));
}

// 🪜 The way back up to the dock.
function ladder(context: Ctx)
{
    for (const rung of LADDER_RUNGS)
    {
        bar({ context, color: BAMBOO, width: 8, path:  () =>
        {
            context.moveTo(-18, rung);
            context.lineTo(18, rung);
        } });
    }

    for (const side of [-1, 1])
    {
        bar({ context, color: WOOD, width: 11, path:  () =>
        {
            context.moveTo(side * 25, 40);
            context.lineTo(side * 19, -40);
        } });
        line({ context, color: SHINE, width: 3, path:  () =>
        {
            context.moveTo(side * 24 - 2, 26);
            context.lineTo(side * 20 - 2, -30);
        } });
    }
}

export const WORKS: Record<string, Drawing> = {
    '⏩': fit({ draw: fastForward, factor: 0.92 }), '♨': fit({ draw: steamer, factor: 0.92, dx: 0, dy: 3 }), '🏚': fit({ draw: smokehouse, factor: 0.92, dx: -2, dy: 3 }), '🛢': fit({ draw: barrel, factor: 0.94, dx: 0, dy: 2 }),
    '🛝': slide, '🍽': fit({ draw: place, factor: 0.9 }), '🔨': hammer, '🛠': tools, '🏷': tag, '📣': megaphone, '🗞': paper,
    '⏱': fit({ draw: stopwatch, factor: 0.94, dx: 0, dy: 1 }), '🪜': ladder,
};
