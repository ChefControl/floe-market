import { type Ctx, BLUE, CREAM, DARK_WOOD, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, GREEN, INK, NIGHT, OUT, RED, SKIN, SKY, STEEL, TAU, WOOD, bar, box, boxed, dot, flat, heartPath, inside, leaf, line, oval, poly, solid } from './icons/kit';

export const PATH_X_LIMIT       = 40;
export const SHEAF_STEP_COUNT   = 5;
export const PATH_X_LIMIT_2     = 30;
export const PATH_Y_LIMIT       = 21;
export const CAP_PTS_COUNT      = 8;
export const PUFFER_STEP_COUNT  = 11;
export const MR_FUGU_STEP_COUNT = 18;
export const NARUTO_STEP_COUNT  = 96;
export const PATH_STEP_COUNT    = 80;
// ---------- the bubbles' own icons (shared with bubble.ts, drawn in its coordinates) ----------

export function fishIcon(context: Ctx)
{
    drawBeginPath();

    context.ellipse(44, 62, 17, 6, 0, 0, Math.PI);
    context.fill();
    context.fillStyle = GOLD;
    context.beginPath();
    context.moveTo(36, 47);
    context.lineTo(46, 38);
    context.lineTo(50, 47);
    context.closePath();
    context.fill();
    context.fillStyle = '#fff';
    context.beginPath();
    context.arc(55, 55, 3.5, 0, 7);
    context.fill();
    context.fillStyle = INK;
    context.beginPath();
    context.arc(56, 55, 1.8, 0, 7);
    context.fill();

    function drawBeginPath()
    {
        context.fillStyle = BLUE;
        context.beginPath();
        context.moveTo(24, 58);
        context.lineTo(10, 46);
        context.lineTo(10, 70);
        context.closePath();
        context.fill();
        context.beginPath();
        context.ellipse(42, 58, 22, 12, 0, 0, 7);
        context.fill();
        context.fillStyle = '#E3EAF0';
        context.beginPath();
    }
}

export function boxIcon(context: Ctx)
{
    context.fillStyle = NIGHT;
    context.beginPath();
    box({ context, x: 20, y: 44, width: 48, height: 30, radius: 6 });
    context.fill();
    context.fillStyle = DEEP_RED;
    context.beginPath();
    box({ context, x: 18, y: 40, width: 52, height: 10, radius: 4 });
    context.fill();
}

export function riceIcon(context: Ctx)
{
    context.fillStyle = '#E6DBC0';
    context.beginPath();
    box({ context, x: 18, y: 38, width: 52, height: 38, radius: 9 });
    context.fill();
    context.fillStyle = DEEP_RED;
    context.fillRect(18, 50, 52, 14);
    context.fillStyle = CREAM;
    context.font = 'bold 13px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('米', 44, 58);
}

export function sushiIcon(context: Ctx)
{
    context.fillStyle = CREAM;
    context.beginPath();
    box({ context, x: 24, y: 56, width: 40, height: 18, radius: 8 });
    context.fill();
    context.fillStyle = '#FF8A5C';
    context.beginPath();
    box({ context, x: 22, y: 44, width: 44, height: 16, radius: 8 });
    context.fill();
    context.strokeStyle = '#FFD2BC';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(34, 47);
    context.lineTo(39, 57);
    context.moveTo(47, 47);
    context.lineTo(52, 57);
    context.stroke();
}
// ---------- the market: pads, squares and stage 1's tiles ----------

export function rod(context: Ctx)
{
    line({ context, color: INK, width: 2.5, path:  () =>
    {
        context.moveTo(30, -40);
        context.lineTo(30, 16);
    } });
    bar({ context, color: WOOD, width: 7, path:  () =>
    {
        context.moveTo(-38, 40);
        context.lineTo(30, -40);
    } });
    bar({ context, color: '#3B2A20', width: 9, path:  () =>
    {
        context.moveTo(-38, 40);
        context.lineTo(-27, 27);
    } });
    solid(context, STEEL, () => dot({ context, x: -14, y: 26, radius: 9 }));
    flat(context, INK, () => dot({ context, x: -14, y: 26, radius: 3 }));
    solid(context, CREAM, () => dot({ context, x: 30, y: 26, radius: 10 }));
    flat(context, RED, () =>
    {
        context.moveTo(20, 26);
        context.arc(30, 26, 10, Math.PI, TAU);
        context.closePath();
    });
    context.beginPath();
    dot({ context, x: 30, y: 26, radius: 10 });
    context.stroke();
}

export const fish = boxed(fishIcon, [10, 38, 54, 32], 88);

export function rice(context: Ctx)
{
    solid(context, '#E6DBC0', () =>
    {
    // the frilled top, the neck, then the full body (one sack, one outline)
        context.moveTo(-10, -26);
        context.lineTo(-22, -44);
        context.lineTo(-11, -38);
        context.lineTo(0, -45);
        context.lineTo(11, -38);
        context.lineTo(22, -44);
        context.lineTo(10, -26);
        context.bezierCurveTo(30, -18, 38, 2, 37, 22);
        context.quadraticCurveTo(37, 42, 18, 42);
        context.lineTo(-18, 42);
        context.quadraticCurveTo(-37, 42, -37, 22);
        context.bezierCurveTo(-38, 2, -30, -18, -10, -26);
        context.closePath();
    });
    bar({ context, color: DEEP_RED, width: 6, path:  () =>
    {
        context.moveTo(-13, -26);
        context.lineTo(13, -26);
    } });
    flat(context, 'rgba(255,255,255,.4)', () => oval({ context, x: -25, y: 4, rx: 4.5, ry: 12, rot: 0.2 }));
    flat(context, DEEP_RED, () => dot({ context, x: 2, y: 14, radius: 18 }));
    // 米, brushed in strokes (an icon carries no text: it's a glyph in the emoji font too)
    line({ context, color: CREAM, width: 4, path:  () =>
    {
        context.moveTo(-9, 14);
        context.lineTo(13, 14);
        context.moveTo(2, 1);
        context.lineTo(2, 27);
        context.moveTo(-6, 4);
        context.lineTo(-2, 9);
        context.moveTo(10, 4);
        context.lineTo(6, 9);
        context.moveTo(0, 17);
        context.lineTo(-8, 25);
        context.moveTo(4, 17);
        context.lineTo(12, 25);
    } });
}

export function takeout(context: Ctx)
{
    context.save();
    context.translate(2, 3);
    // a small wire loop, rising out of the ridge
    bar({ context, color: STEEL, width: 2.5, path:  () =>
    {
        context.moveTo(-15, -28);
        context.quadraticCurveTo(-3, -60, 9, -28);
    } });
    // the front, wider at the top; the right side, narrower and shaded
    const front = () => poly(context, -40, -6, 8, -6, 2, 40, -32, 40);
    const side  = () => poly(context, 8, -6, 34, -18, 26, 28, 2, 40);
    solid(context, CREAM, front);
    inside(context, front, () => flat(context, RED, () => context.rect(-50, 6, 70, 9)));
    context.beginPath();
    front();
    context.stroke();
    solid(context, '#DCE4EA', side);
    inside(context, side, () => flat(context, DEEP_RED, () => poly(context, 0, 6, 40, -14, 40, -5, 0, 15)));
    context.beginPath();
    side();
    context.stroke();
    // the flaps on top: the front one folded back to the ridge, the gable end on the side
    solid(context, '#DCE4EA', () => poly(context, 8, -6, 34, -18, 22, -32));
    solid(context, CREAM, () => poly(context, -40, -6, 8, -6, 22, -32, -26, -32));
    line({ context, color: '#DCE4EA', width: 3, path:  () =>
    {
        context.moveTo(-16, -9);
        context.lineTo(-6, -29);
    } });
    context.restore();
}

export function car(context: Ctx)
{
    solid(context, RED, () => poly(context, -26, 0, -16, -24, 14, -24, 26, 0));
    flat(context, '#BFE3F2', () =>
    {
        poly(context, -18, -2, -11, -18, -3, -18, -3, -2);
        poly(context, 2, -2, 2, -18, 11, -18, 18, -2);
    });
    solid(context, RED, () => box({ context, x: -44, y: -4, width: 88, height: 26, radius: 10 }));
    flat(context, '#FFE9A8', () => box({ context, x: 34, y: 2, width: 8, height: 6, radius: 2 }));
    flat(context, DEEP_RED, () => box({ context, x: -40, y: 12, width: 80, height: 4, radius: 2 }));

    for (const x of [-24, 24])
    {
        solid(context, NIGHT, () => dot({ context, x, y: 22, radius: 11 }));
        flat(context, STEEL, () => dot({ context, x, y: 22, radius: 4.5 }));
    }
}

export function roulette(context: Ctx)
{
    solid(context, '#6B3E26', () => dot({ context, x: 0, y: 0, radius: 44 }));
    const count = 14;
    const seg   = TAU / count;

    for (let i = 0; i < count; i++)
    {
        const chooseFlat = (): string =>
        {
            if (i === 0)
            {
                return '#2E9E49';
            }

            if (i % 2)
            {
                return '#D8394B';
            }

            return '#22303C';
        };

        flat(context, chooseFlat(), () =>
        {
            context.moveTo(0, 0);
            context.arc(0, 0, 38, i * seg - Math.PI / 2 - seg / 2, i * seg - Math.PI / 2 + seg / 2);
            context.closePath();
        });
    }

    solid(context, '#C3875D', () => dot({ context, x: 0, y: 0, radius: 23 }));
    line({ context, color: GOLD, width: 4, path:  () =>
    {
        context.moveTo(-14, 0);
        context.lineTo(14, 0);
        context.moveTo(0, -14);
        context.lineTo(0, 14);
    } });
    solid(context, GOLD, () => dot({ context, x: 0, y: 0, radius: 6 }));
    solid(context, '#fff', () => dot({ context, x: 22, y: -22, radius: 5 }));
}

export function scooter(context: Ctx)
{
    bar({ context, color: GOLD, width: 8, path:  () =>
    {
        context.moveTo(-30, 26);
        context.lineTo(22, 26);
    } });
    bar({ context, color: GOLD, width: 7, path:  () =>
    {
        context.moveTo(30, 30);
        context.lineTo(20, -36);
    } });
    bar({ context, color: GOLD, width: 7, path:  () =>
    {
        context.moveTo(8, -36);
        context.lineTo(32, -36);
    } });
    bar({ context, color: NIGHT, width: 7, path:  () =>
    {
        context.moveTo(8, -36);
        context.lineTo(13, -36);
    } });

    for (const x of [-30, 30])
    {
        solid(context, NIGHT, () => dot({ context, x, y: 30, radius: 10 }));
        flat(context, DEEP_GOLD, () => dot({ context, x, y: 30, radius: 4 }));
    }
}

export function brokenHeart(context: Ctx)
{
    const crack = [0, -26, -7, -12, 5, 0, -5, 14, 2, 25, 0, 38];

    for (const side of [-1, 1])
    {
        context.save();
        context.translate(side * 4, 2);
        context.rotate(side * 0.1);
        // this half: everything on its side of the crack
        context.beginPath();
        context.moveTo(side * 70, -70);
        context.lineTo(0, -70);

        const drawLineTo = () =>
        {
            for (let i = 0; i < crack.length; i += 2)
            {
                context.lineTo(crack[i], crack[i + 1]);
            }

            context.lineTo(0, 70);
            context.lineTo(side * 70, 70);
            context.closePath();
            context.clip();
            context.beginPath();
            heartPath(context);
            context.fillStyle = RED;
            context.fill();

            if (side < 0)
            {
                flat(context, 'rgba(255,255,255,.45)', () => oval({ context, x: -29, y: -24, rx: 8, ry: 5, rot: -0.7 }));
            }
        };

        drawLineTo();

        // the outline is cut in half by the clip, so it's stroked twice as wide, round the crack too
        context.lineWidth = OUT * 2;
        context.beginPath();
        heartPath(context);
        context.stroke();
        context.beginPath();
        context.moveTo(crack[0], crack[1]);

        for (let i = 2; i < crack.length; i += 2)
        {
            context.lineTo(crack[i], crack[i + 1]);
        }

        context.stroke();
        context.restore();
    }
}

export function pan(context: Ctx)
{
    context.save();
    context.rotate(-Math.PI / 7);
    solid(context, WOOD, () => box({ context, x: 22, y: -7, width: 32, height: 14, radius: 6 }));
    flat(context, DARK_WOOD, () => context.rect(46, -7, 4, 14));
    solid(context, '#3A3D44', () => dot({ context, x: -8, y: 0, radius: 34 }));
    flat(context, '#24262B', () => dot({ context, x: -8, y: 0, radius: 26 }));
    solid(context, CREAM, () =>
    {
        context.moveTo(-26, -2);
        context.bezierCurveTo(-28, -20, -4, -22, 4, -12);
        context.bezierCurveTo(14, -2, 6, 16, -10, 14);
        context.bezierCurveTo(-24, 14, -24, 8, -26, -2);
        context.closePath();
    });
    solid(context, GOLD, () => dot({ context, x: -9, y: -3, radius: 8 }));
    flat(context, 'rgba(255,255,255,.7)', () => dot({ context, x: -12, y: -6, radius: 2.5 }));
    context.restore();
}

export function upgrade(context: Ctx)
{
    [[-40, 18], [-14, 32], [12, 48]].forEach(([x, height2]) => solid(context, SKY, () => box({ context, x, y: 40 - height2, width: 20, height: height2, radius: 4 })));
    bar({ context, color: GREEN, width: 9, path:  () =>
    {
        context.moveTo(-40, 6);
        context.lineTo(-16, -10);
        context.lineTo(2, -2);
        context.lineTo(30, -28);
    } });
    solid(context, GREEN, () => poly(context, 44, -42, 39, -14, 18, -35));
}

export function sprig(context: Ctx)
{
    bar({ context, color: DEEP_GREEN, width: 5, path:  () =>
    {
        context.moveTo(-22, 42);
        context.quadraticCurveTo(-6, 0, 18, -36);
    } });
    leaf({ context, color: GREEN, x: -14, y: 22, first: -2.6, len: 30, width: 11 });
    leaf({ context, color: DEEP_GREEN, x: -10, y: 14, first: -0.5, len: 32, width: 11 });
    leaf({ context, color: GREEN, x: -3, y: 0, first: -2.4, len: 30, width: 11 });
    leaf({ context, color: DEEP_GREEN, x: 3, y: -8, first: -0.3, len: 30, width: 10 });
    leaf({ context, color: GREEN, x: 12, y: -24, first: -1.4, len: 26, width: 10 });
}

export function backpack(context: Ctx)
{
    bar({ context, color: '#7A2A22', width: 6, path: () => context.arc(0, -30, 11, Math.PI, TAU) });
    solid(context, RED, () => box({ context, x: -32, y: -30, width: 64, height: 74, radius: 16 }));
    solid(context, DEEP_RED, () => box({ context, x: -32, y: -30, width: 64, height: 32, radius: 16 }));
    solid(context, DEEP_RED, () => box({ context, x: -22, y: 12, width: 44, height: 24, radius: 8 }));
    flat(context, '#7A2A22', () => context.rect(-4, -4, 8, 18));
    solid(context, GOLD, () => box({ context, x: -7, y: 4, width: 14, height: 10, radius: 2 }));
}

export function target(context: Ctx)
{
    [[42, RED], [32, CREAM], [22, RED], [12, CREAM]].forEach(([label, col]) => solid(context, col as string, () => dot({ context, x: 0, y: 0, radius: label as number })));
    solid(context, RED, () => dot({ context, x: 0, y: 0, radius: 5 }));
    bar({ context, color: DARK_WOOD, width: 5, path:  () =>
    {
        context.moveTo(0, 0);
        context.lineTo(36, -36);
    } });
    solid(context, GREEN, () =>
    {
        poly(context, 30, -30, 34, -46, 40, -40);
        poly(context, 30, -30, 46, -34, 40, -40);
    });
}

export function runner(context: Ctx)
{
    const PANTS  = '#22303C';
    const JACKET = '#2F6FD0';
    line({ context, color: '#8FB3C9', width: 4, path:  () =>
    {
        context.moveTo(-46, -14);
        context.lineTo(-32, -14);
        context.moveTo(-48, -2);
        context.lineTo(-30, -2);
        context.moveTo(-44, 10);
        context.lineTo(-32, 10);
    } });
    bar({ context, color: JACKET, width: 8, path:  () =>
    {
        context.moveTo(4, -12);
        context.lineTo(-10, -2);
        context.lineTo(-20, -14);
    } });
    bar({ context, color: PANTS, width: 10, path:  () =>
    {
        context.moveTo(-2, 10);
        context.lineTo(-14, 24);
        context.lineTo(-30, 30);
    } });
    bar({ context, color: JACKET, width: 16, path:  () =>
    {
        context.moveTo(-2, 10);
        context.lineTo(6, -14);
    } });
    bar({ context, color: PANTS, width: 10, path:  () =>
    {
        context.moveTo(-2, 10);
        context.lineTo(16, 18);
        context.lineTo(12, 40);
    } });
    bar({ context, color: JACKET, width: 8, path:  () =>
    {
        context.moveTo(4, -12);
        context.lineTo(18, -2);
        context.lineTo(30, -12);
    } });
    solid(context, SKIN, () => dot({ context, x: 14, y: -32, radius: 11 }));
    flat(context, '#3B2A20', () =>
    {
        context.moveTo(3, -33);
        context.arc(14, -32, 11, Math.PI, TAU * 0.86);
        context.closePath();
    });
}

export function boot(context: Ctx)
{
    solid(context, '#3B2A20', () => box({ context, x: -32, y: 30, width: 72, height: 11, radius: 5 }));
    solid(context, WOOD, () =>
    {
        context.moveTo(-28, 32);
        context.lineTo(-28, -26);
        context.lineTo(6, -26);
        context.lineTo(8, 4);
        context.quadraticCurveTo(36, 8, 38, 32);
        context.closePath();
    });
    flat(context, DARK_WOOD, () => oval({ context, x: 28, y: 24, rx: 10, ry: 6 }));
    line({ context, color: GOLD, width: 3, path:  () =>
    {
        for (const y of [-14, -4, 6])
        {
            context.moveTo(-6, y);
            context.lineTo(6, y + 5);
            context.moveTo(-6, y + 5);
            context.lineTo(6, y);
        }
    } });
    solid(context, CREAM, () => box({ context, x: -34, y: -40, width: 46, height: 17, radius: 8 }));
}
