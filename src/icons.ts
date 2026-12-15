import {
    type Ctx, type Drawing, BLUE, CREAM, DARK_WOOD, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, GREEN, INK, NIGHT, OUT, PINK,
    RED, SKIN, SKY, STEEL, TAU, WOOD,
    bar, blob, box, boxed, dot, drum, eye, flat, heartPath, inside, leaf, line, oval, poly, solid,
} from './icons/kit';
import { HUD } from './icons/hud';
import { NATURE } from './icons/nature';
import { FOOD } from './icons/food';
import { CASINO } from './icons/casino';
import { PEOPLE } from './icons/people';
import { WORKS } from './icons/works';
import { ARCADE } from './icons/arcade';
import { BOSS } from './icons/bosses';

const PATH_X_LIMIT       = 40;
const SHEAF_STEP_COUNT   = 5;
const PATH_X_LIMIT_2     = 30;
const PATH_Y_LIMIT       = 21;
const CAP_PTS_COUNT      = 8;
const PUFFER_STEP_COUNT  = 11;
const MR_FUGU_STEP_COUNT = 18;
const NARUTO_STEP_COUNT  = 96;
const PATH_STEP_COUNT    = 80;

// ---------- the bubbles' own icons (shared with bubble.ts, drawn in its coordinates) ----------

export function fishIcon(context: Ctx)
{
    drawBeginPath();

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

function rod(context: Ctx)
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

const fish = boxed(fishIcon, [10, 38, 54, 32], 88);

function rice(context: Ctx)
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

function takeout(context: Ctx)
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

function car(context: Ctx)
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

function roulette(context: Ctx)
{
    solid(context, '#6B3E26', () => dot({ context, x: 0, y: 0, radius: 44 }));
    const count = 14;
    const  seg  = TAU / count;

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

function scooter(context: Ctx)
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

function brokenHeart(context: Ctx)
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

function pan(context: Ctx)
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

function upgrade(context: Ctx)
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

function sprig(context: Ctx)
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

function backpack(context: Ctx)
{
    bar({ context, color: '#7A2A22', width: 6, path: () => context.arc(0, -30, 11, Math.PI, TAU) });
    solid(context, RED, () => box({ context, x: -32, y: -30, width: 64, height: 74, radius: 16 }));
    solid(context, DEEP_RED, () => box({ context, x: -32, y: -30, width: 64, height: 32, radius: 16 }));
    solid(context, DEEP_RED, () => box({ context, x: -22, y: 12, width: 44, height: 24, radius: 8 }));
    flat(context, '#7A2A22', () => context.rect(-4, -4, 8, 18));
    solid(context, GOLD, () => box({ context, x: -7, y: 4, width: 14, height: 10, radius: 2 }));
}

function target(context: Ctx)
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

function runner(context: Ctx)
{
    const PANTS   = '#22303C';
    const  JACKET = '#2F6FD0';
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

function boot(context: Ctx)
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

function net(context: Ctx)
{
    inside(context, () => context.rect(-38, -26, 76, 62), () =>
    {
        line({ context, color: '#5B7A8C', width: 2.5, path:  () =>
        {
            for (let x = -80; x <= PATH_X_LIMIT; x += 12)
            {
                context.moveTo(x, 36);
                context.lineTo(x + 62, -26);
                context.moveTo(x + 40, 36);
                context.lineTo(x - 22, -26);
            }
        } });
    });
    bar({ context, color: '#E6DBC0', width: 4, path:  () =>
    {
        context.moveTo(-38, -26);
        context.lineTo(38, -26);
    } });

    for (const x of [-38, 38])
    {
        bar({ context, color: DARK_WOOD, width: 8, path:  () =>
        {
            context.moveTo(x, -38);
            context.lineTo(x, 42);
        } });
    }

    for (const x of [-18, 0, 18])
    {
        solid(context, '#F08A24', () => dot({ context, x, y: -26, radius: 6 }));
    }
}

function torii(context: Ctx)
{
    for (const x of [-26, 26])
    {
        solid(context, DEEP_RED, () => context.rect(x - 5, -26, 10, 64));
        solid(context, NIGHT, () => box({ context, x: x - 7, y: 34, width: 14, height: 8, radius: 2 }));
    }

    solid(context, DEEP_RED, () => context.rect(-40, -14, 80, 8));
    solid(context, NIGHT, () => context.rect(-5, -26, 10, 12));
    solid(context, RED, () => context.rect(-40, -30, 80, 8));
    solid(context, NIGHT, () =>
    {
        context.moveTo(-48, -42);
        context.quadraticCurveTo(0, -30, 48, -42);
        context.lineTo(44, -30);
        context.quadraticCurveTo(0, -22, -44, -30);
        context.closePath();
    });
}

function sheaf(context: Ctx)
{
    const stalks: [number, number][] = [[-22, -30], [0, -40], [22, -30]];

    for (const [x, y] of stalks)
    {
        bar({ context, color: DEEP_GOLD, width: 3, path:  () =>
        {
            context.moveTo(0, 42);
            context.quadraticCurveTo(x * 0.2, 0, x, y);
        } });
    }

    for (const [x, y] of stalks)
    {
        const angle   = Math.atan2(y - 10, x);
        const  along  = [Math.cos(angle), Math.sin(angle)];
        const  across = [-along[1], along[0]];

        for (let i = 0; i < SHEAF_STEP_COUNT; i++)
        {
            const scale2    = i % 2 ? 1 : -1;
            const  distance = -i * 7;
            solid(context, GOLD, () => oval({ context, x: x + along[0] * distance + across[0] * scale2 * 5, y: y + along[1] * distance + across[1] * scale2 * 5, rx: 6, ry: 3.5, rot: angle + scale2 * 0.5 }));
        }
    }

    solid(context, DEEP_RED, () => box({ context, x: -9, y: 16, width: 18, height: 8, radius: 3 }));
}

// ---------- the restaurant's tiles ----------

function stool(context: Ctx)
{
    drum({ context, x: 0, top: 32, rx: 22, ry: 7, height: 6, side: '#3B4652', lid: '#55636F' });
    bar({ context, color: '#3B4652', width: 8, path:  () =>
    {
        context.moveTo(0, -10);
        context.lineTo(0, 32);
    } });
    bar({ context, color: '#55636F', width: 4, path: () => context.ellipse(0, 12, 14, 4, 0, 0, Math.PI) });
    drum({ context, x: 0, top: -26, rx: 32, ry: 11, height: 12, side: DEEP_RED, lid: RED });
}

function knife(context: Ctx)
{
    context.save();
    context.rotate(-Math.PI / 4);
    context.scale(1.12, 1.12);
    solid(context, DARK_WOOD, () => box({ context, x: -44, y: -7, width: 32, height: 14, radius: 5 }));
    flat(context, STEEL, () =>
    {
        dot({ context, x: -36, y: 0, radius: 2.5 });
        dot({ context, x: -24, y: 0, radius: 2.5 });
    });
    solid(context, '#9AA7B0', () => context.rect(-14, -8, 6, 16));
    solid(context, '#DDE5EA', () =>
    {
        context.moveTo(-8, -9);
        context.lineTo(44, -9);
        context.quadraticCurveTo(38, 10, 14, 10);
        context.lineTo(-8, 10);
        context.closePath();
    });
    line({ context, color: '#fff', width: 3, path:  () =>
    {
        context.moveTo(-4, 6);
        context.lineTo(16, 6);
    } });
    context.restore();
}

function farmer(context: Ctx)
{
    solid(context, DEEP_GREEN, () =>
    {
        context.moveTo(-32, 46);
        context.quadraticCurveTo(-30, 18, 0, 18);
        context.quadraticCurveTo(30, 18, 32, 46);
        context.closePath();
    });
    solid(context, SKIN, () => dot({ context, x: 0, y: 0, radius: 19 }));
    flat(context, INK, () =>
    {
        dot({ context, x: -7, y: 0, radius: 2.6 });
        dot({ context, x: 7, y: 0, radius: 2.6 });
    });
    flat(context, 'rgba(229,72,77,.35)', () =>
    {
        dot({ context, x: -12, y: 8, radius: 4 });
        dot({ context, x: 12, y: 8, radius: 4 });
    });
    line({ context, color: INK, width: 2.5, path: () => context.arc(0, 6, 7, 0.25 * Math.PI, 0.75 * Math.PI) });
    solid(context, '#E3B448', () => oval({ context, x: 0, y: -14, rx: 42, ry: 9 }));
    solid(context, GOLD, () =>
    {
        context.moveTo(-19, -14);
        context.quadraticCurveTo(-17, -40, 0, -40);
        context.quadraticCurveTo(17, -40, 19, -14);
        context.closePath();
    });
    flat(context, DEEP_RED, () => context.rect(-18, -22, 36, 6));
}

function basket(context: Ctx)
{
    bar({ context, color: DARK_WOOD, width: 6, path: () => context.arc(0, -8, 30, Math.PI, TAU) });
    const body = () => poly(context, -40, -6, 40, -6, 30, 40, -30, 40);
    solid(context, '#C3875D', body);
    inside(context, body, () => line({ context, color: '#8A5A3B', width: 3, path:  () =>
    {
        for (const y of [8, 22])
        {
            context.moveTo(-40, y);
            context.lineTo(40, y);
        }

        for (let x = -30; x <= PATH_X_LIMIT_2; x += 12)
        {
            context.moveTo(x, -6);
            context.lineTo(x * 0.8, 40);
        }
    } }));
    context.beginPath();
    body();
    context.stroke();
    solid(context, '#A86B44', () => box({ context, x: -44, y: -14, width: 88, height: 11, radius: 5 }));
}

function seedling(context: Ctx)
{
    bar({ context, color: DEEP_GREEN, width: 6, path:  () =>
    {
        context.moveTo(0, 30);
        context.lineTo(0, -2);
    } });
    leaf({ context, color: GREEN, x: 0, y: -2, first: -2.6, len: 36, width: 15 });
    leaf({ context, color: DEEP_GREEN, x: 0, y: -2, first: -0.45, len: 40, width: 16 });
    solid(context, WOOD, () =>
    {
        context.moveTo(-38, 40);
        context.quadraticCurveTo(0, 10, 38, 40);
        context.closePath();
    });
}

function parasol(context: Ctx)
{
    bar({ context, color: DARK_WOOD, width: 5, path:  () =>
    {
        context.moveTo(0, -30);
        context.lineTo(0, 40);
    } });
    solid(context, NIGHT, () => oval({ context, x: 0, y: 42, rx: 14, ry: 4 }));
    const count   = 4;
    const  width2 = 88 / count;
    solid(context, RED, () =>
    {
        context.moveTo(-44, -4);
        context.quadraticCurveTo(-40, -44, 0, -44);
        context.quadraticCurveTo(40, -44, 44, -4);

        for (let i = 0; i < count; i++)
        {
            context.quadraticCurveTo(44 - width2 * (i + 0.5), -14, 44 - width2 * (i + 1), -4);
        }

        context.closePath();
    });
    line({ context, color: DEEP_RED, width: 3, path:  () =>
    {
        for (let i = 1; i < count; i++)
        {
            context.moveTo(0, -42);
            context.lineTo(-44 + width2 * i, -6);
        }
    } });
    solid(context, RED, () => dot({ context, x: 0, y: -46, radius: 4 }));
}

function lantern(context: Ctx)
{
    line({ context, color: INK, width: 3, path:  () =>
    {
        context.moveTo(0, -48);
        context.lineTo(0, -38);
    } });
    bar({ context, color: GOLD, width: 5, path:  () =>
    {
        context.moveTo(0, 36);
        context.lineTo(0, 48);
    } });
    const body = () => oval({ context, x: 0, y: 0, rx: 30, ry: 34 });
    solid(context, RED, body);
    inside(context, body, () => line({ context, color: DEEP_RED, width: 3, path:  () =>
    {
        for (let y = -21; y <= PATH_Y_LIMIT; y += 10.5)
        {
            context.moveTo(-30, y);
            context.lineTo(30, y);
        }
    } }));
    flat(context, 'rgba(255,255,255,.28)', () => oval({ context, x: -14, y: -8, rx: 6, ry: 15 }));
    context.beginPath();
    body();
    context.stroke();
    solid(context, NIGHT, () => box({ context, x: -15, y: -40, width: 30, height: 9, radius: 3 }));
    solid(context, NIGHT, () => box({ context, x: -15, y: 31, width: 30, height: 9, radius: 3 }));
}

function present(context: Ctx)
{
    solid(context, RED, () => box({ context, x: -34, y: -8, width: 68, height: 48, radius: 5 }));
    solid(context, '#F06A6E', () => box({ context, x: -39, y: -20, width: 78, height: 16, radius: 5 }));
    solid(context, GOLD, () => context.rect(-7, -20, 14, 60));
    solid(context, GOLD, () =>
    {
        oval({ context, x: -14, y: -29, rx: 14, ry: 8, rot: -0.4 });
        oval({ context, x: 14, y: -29, rx: 14, ry: 8, rot: 0.4 });
    });
    solid(context, DEEP_GOLD, () => dot({ context, x: 0, y: -25, radius: 6 }));
}

function lock(context: Ctx)
{
    bar({ context, color: '#9AA7B0', width: 7, path:  () =>
    {
        context.moveTo(-14, -2);
        context.lineTo(-14, -18);
        context.arc(0, -18, 14, Math.PI, TAU);
        context.lineTo(14, -2);
    } });
    solid(context, GOLD, () => box({ context, x: -25, y: -6, width: 50, height: 42, radius: 8 }));
    flat(context, '#7A5A14', () =>
    {
        dot({ context, x: 0, y: 10, radius: 5.5 });
        context.rect(-2.5, 10, 5, 14);
    });
}

// ---------- faces ----------

function meh(context: Ctx)
{
    solid(context, '#F7D038', () => dot({ context, x: 0, y: 0, radius: 44 }));
    flat(context, INK, () =>
    {
        oval({ context, x: -15, y: -8, rx: 5, ry: 7.5 });
        oval({ context, x: 15, y: -8, rx: 5, ry: 7.5 });
    });
    bar({ context, color: INK, width: 4, path:  () =>
    {
        context.moveTo(-15, 20);
        context.lineTo(15, 20);
    } });
}

function angry(context: Ctx)
{
    solid(context, '#F08A3C', () => dot({ context, x: 0, y: 0, radius: 44 }));
    flat(context, INK, () =>
    {
        oval({ context, x: -15, y: -2, rx: 5, ry: 6.5 });
        oval({ context, x: 15, y: -2, rx: 5, ry: 6.5 });
    });
    line({ context, color: INK, width: 7, path:  () =>
    {
        context.moveTo(-28, -22);
        context.lineTo(-6, -12);
        context.moveTo(28, -22);
        context.lineTo(6, -12);
    } });
    line({ context, color: INK, width: 6, path: () => context.arc(0, 34, 15, -0.82 * Math.PI, -0.18 * Math.PI) });
}

// ---------- chef's specials: the dishes on the menu tags ----------

type Spine = { x: number; y: number; th: number; w: number }[];

function spine({ x, y, first, len, curl, w0, w1, point = 2 }: { x: number; y: number; first: number; len: number; curl: number; w0: number; w1: number; point?: number }): Spine
{
    const count          = 32;
    const  spine2: Spine = [];

    for (let i = 0; i <= count; i++)
    {
        const time = i / count;
        const  th  = first + curl * time ** point;
        spine2.push({ x, y, th, w: (w0 + (w1 - w0) * time) / 2 });
        x += Math.cos(th) * len / count;
        y += Math.sin(th) * len / count;
    }

    return spine2;
}

const along = (other: Spine[number], item: number, group: number) =>
    [other.x + Math.cos(other.th) * item - Math.sin(other.th) * group, other.y + Math.sin(other.th) * item + Math.cos(other.th) * group];

// Adds a spine's shape to the path, round at both ends, always wound the same way (so blob can join several).
function spinePath(context: Ctx, spine2: Spine)
{
    const pts: number[][] = [];

    const  cap = (other: Spine[number], from: number) =>
    {
        for (let index = 1; index < CAP_PTS_COUNT; index++)
        {
            const second = from - index * Math.PI / 8;
            pts.push([other.x + Math.cos(second) * other.w, other.y + Math.sin(second) * other.w]);
        }
    };

    for (const other of spine2)
    {
        pts.push(along(other, 0, other.w));
    }

    cap(spine2[spine2.length - 1], spine2[spine2.length - 1].th + Math.PI / 2);

    for (let i = spine2.length - 1; i >= 0; i--)
    {
        pts.push(along(spine2[i], 0, -spine2[i].w));
    }

    cap(spine2[0], spine2[0].th - Math.PI / 2);
    let area = 0;

    for (let i = 0; i < pts.length; i++)
    {
        const [x0, y0]  = pts[i];
        const  [x1, y1] = pts[(i + 1) % pts.length];
        area += x0 * y1 - x1 * y0;
    }

    if (area < 0)
    {
        pts.reverse();
    }

    poly(context, ...pts.flat());
}

function tailFan(context: Ctx, spine2: Spine, factor = 1)
{
    const entry = spine2[spine2.length - 1];
    const place = (item: number, group: number) => along(entry, item * factor, group * factor);
    solid(context, RED, () => poly(context, ...place(-5, -5), ...place(15, -19), ...place(18, -8), ...place(25, 0), ...place(18, 8), ...place(15, 19), ...place(-5, 5)));
    line({ context, color: DEEP_RED, width: 3, path:  () =>
    {
        const [x0, y0]  = place(2, 0);
        const  [x1, y1] = place(16, 0);
        context.moveTo(x0, y0);
        context.lineTo(x1, y1);
    } });
}

function tempura(context: Ctx)
{
    const spine2 = spine({ x: -30, y: 27, first: -0.15, len: 62, curl: -1.25, w0: 26, w1: 13, point: 1.2 });
    tailFan(context, spine2, 1.1);
    blob(context, '#F2B33D', () =>
    {
        spinePath(context, spine2);

        for (let i = 2; i < spine2.length - 2; i += 4)
        {
            const other   = spine2[i];
            const  radius = 4 + (i % 8 ? 1.5 : 0);
            dot({ context, ...pointAt((along(other, 0, other.w))), radius });
            dot({ context, ...pointAt((along(other, 2, -other.w))), radius: 9.5 - radius });
        }
    });
    flat(context, '#D9922A', () =>
    {
        for (const [i, group] of [[5, -6], [11, 5], [17, -3], [23, 4], [27, -4], [8, 1]])
        {
            const [x, y] = along(spine2[i], 0, group);
            dot({ context, x, y, radius: 2.6 });
        }
    });
    flat(context, 'rgba(255,255,255,.4)', () =>
    {
        for (const [i, group] of [[6, -10], [14, -8]])
        {
            const [x, y] = along(spine2[i], 0, group);
            oval({ context, x, y, rx: 6, ry: 3.5, rot: spine2[i].th });
        }
    });
}

function onigiri(context: Ctx)
{
    const ball = () =>
    {
        context.moveTo(-9, -36);
        context.quadraticCurveTo(0, -46, 9, -36);
        context.quadraticCurveTo(30, -14, 39, 14);
        context.quadraticCurveTo(46, 36, 22, 38);
        context.quadraticCurveTo(0, 41, -22, 38);
        context.quadraticCurveTo(-46, 36, -39, 14);
        context.quadraticCurveTo(-30, -14, -9, -36);
        context.closePath();
    };

    solid(context, CREAM, ball);
    inside(context, ball, () => flat(context, '#1E2A26', () => box({ context, x: -18, y: 6, width: 36, height: 40, radius: 4 })));
    context.beginPath();
    ball();
    context.stroke();
    flat(context, 'rgba(255,255,255,.4)', () => oval({ context, x: 7, y: 22, rx: 2.5, ry: 7, rot: 0.1 }));
    flat(context, '#E9E2CF', () =>
    {
        dot({ context, x: -24, y: 18, radius: 2.5 });
        dot({ context, x: 22, y: 8, radius: 2.5 });
        dot({ context, x: -6, y: -18, radius: 2.5 });
    });
}

function prawn(context: Ctx)
{
    const position = '#FF8A5C';
    const  LIGHT   = '#FFD2BC';

    const spine2   = spine({ x: 10, y: -20, first: -2.62, len: 92, curl: -4.1, w0: 24, w1: 10, point: 1.25 });
    const  height2 = spine2[0];
    tailFan(context, spine2, 0.8);
    solid(context, position, () => spinePath(context, spine2));
    line({ context, color: LIGHT, width: 3, path:  () =>
    {
        for (const i of [6, 11, 16, 21, 26])
        {
            const [x0, y0]  = along(spine2[i], 0, spine2[i].w - 3);
            const  [x1, y1] = along(spine2[i], 0, -spine2[i].w + 3);
            context.moveTo(x0, y0);
            context.lineTo(x1, y1);
        }
    } });
    // the head: its shell, the spike on its brow, an eye, and two feelers swept back up over its back
    const [hx, hy] = along(height2, -10, 0);
    solid(context, position, () =>
    {
        const [first, second]    = along(height2, -18, 6);
        const  [distance, entry] = along(height2, -29, 4);
        const  [item, group]     = along(height2, -18, 0);
        context.moveTo(first, second);
        context.lineTo(distance, entry);
        context.lineTo(item, group);
        context.closePath();
    });
    solid(context, position, () => oval({ context, x: hx, y: hy, rx: 15, ry: 12.5, rot: height2.th }));

    {
        const [x, y] = along(height2, -15, 4.5);
        flat(context, INK, () => dot({ context, x, y, radius: 3.4 }));
    }

    line({ context, color: INK, width: 2.5, path:  () =>
    {
        const [x, y] = along(height2, -22, -1);
        context.moveTo(x, y);
        context.bezierCurveTo(x + 14, y - 22, x - 2, y - 40, x - 30, y - 34);
        context.moveTo(x, y);
        context.bezierCurveTo(x + 18, y - 12, x + 16, y - 30, x + 4, y - 40);
    } });
}

function octopus(context: Ctx)
{
    const BACK  = '#C0475E';
    const  SUCK = '#F7B3C0';
    const leg   = ({ x, y, first, len, curl, width: width2 }: { x: number; y: number; first: number; len: number; curl: number; width: number }) => [spine({ x, y, first, len, curl, w0: width2, w1: 4, point: 2.5 }), spine({ x: -x, y, first: Math.PI - first, len, curl: -curl, w0: width2, w1: 4, point: 2.5 })];

    // the legs behind, darker; then the four in front, joined to the head as one body
    for (const spine2 of leg({ x: -9, y: -4, first: 1.72, len: 44, curl: -2.4, width: 11 }))
    {
        solid(context, BACK, () => spinePath(context, spine2));
    }

    const front = [...leg({ x: -17, y: -8, first: 2.1, len: 33, curl: 2.5, width: 12 }), ...leg({ x: -6, y: -4, first: 1.82, len: 44, curl: 2.3, width: 12 })];
    blob(context, PINK, () =>
    {
        context.ellipse(0, -22, 26, 24, 0, 0, TAU);

        for (const spine3 of front)
        {
            spinePath(context, spine3);
        }
    });
    flat(context, SUCK, () =>
    {
        for (const spine3 of front)
        {
            for (const i of [20, 24, 27])
            {
                const other   = spine3[i];
                const  [x, y] = along(other, 0, Math.sign(spine3[32].th - spine3[0].th) * other.w * 0.3);
                dot({ context, x, y, radius: 2.6 });
            }
        }
    });
    flat(context, '#F59AAA', () =>
    {
        dot({ context, x: -12, y: -34, radius: 4.5 });
        dot({ context, x: 7, y: -39, radius: 3.5 });
        dot({ context, x: 16, y: -28, radius: 3.5 });
    });
    flat(context, 'rgba(255,255,255,.4)', () => oval({ context, x: -13, y: -36, rx: 5, ry: 8, rot: 0.6 }));
    eye({ context, x: -10, y: -6, radius: 6.5, dx: 1 });
    eye({ context, x: 10, y: -6, radius: 6.5, dx: -1 });
}

function squid(context: Ctx)
{
    const state = '#F2A7B8';
    const  DEEP = '#E07A92';

    // the two long arms with their club tips, then the eight short legs
    for (const sd of [-1, 1])
    {
        const spine2 = spine({ x: sd * 10, y: 16, first: Math.PI / 2 - sd * 0.4, len: 27, curl: -sd * 0.6, w0: 5, w1: 5, point: 1.5 });
        blob(context, state, () =>
        {
            spinePath(context, spine2);
            const entry = spine2[spine2.length - 1];
            oval({ context, x: entry.x, y: entry.y, rx: 7.5, ry: 4.5, rot: entry.th });
        });
    }

    for (const [x, first, curl] of [[-9, 1.9, 0.5], [-3, 1.67, 0.35], [3, 1.47, -0.35], [9, 1.24, -0.5]])
    {
        solid(context, state, () => spinePath(context, spine({ x, y: 14, first, len: 26, curl, w0: 8, w1: 4 })));
    }

    // the body and its fin as one shape, and the head below
    blob(context, state, () =>
    {
        context.moveTo(0, -47);
        context.quadraticCurveTo(10, -38, 25, -27);
        context.quadraticCurveTo(27, -20, 20, -18);
        context.quadraticCurveTo(14, -17, 13, -13);
        context.lineTo(15, 8);
        context.quadraticCurveTo(0, 14, -15, 8);
        context.lineTo(-13, -13);
        context.quadraticCurveTo(-14, -17, -20, -18);
        context.quadraticCurveTo(-27, -20, -25, -27);
        context.quadraticCurveTo(-10, -38, 0, -47);
        context.closePath();
        context.moveTo(16, 13);
        context.ellipse(0, 13, 16, 9, 0, 0, TAU);
    });
    flat(context, DEEP, () =>
    {
        dot({ context, x: -5, y: -24, radius: 3 });
        dot({ context, x: 6, y: -14, radius: 3 });
        dot({ context, x: -5, y: -4, radius: 3 });
        dot({ context, x: 3, y: -34, radius: 2.5 });
    });
    flat(context, 'rgba(255,255,255,.4)', () => oval({ context, x: -8, y: -14, rx: 3.5, ry: 9 }));
    eye({ context, x: -8, y: 12, radius: 6 });
    eye({ context, x: 8, y: 12, radius: 6 });
}

function crab(context: Ctx)
{
    for (const scale2 of [-1, 1])
    {
        for (const [y, dy] of [[4, 10], [12, 18], [20, 26]])
        {
            bar({ context, color: RED, width: 5, path:  () =>
            {
                context.moveTo(scale2 * 20, y);
                context.lineTo(scale2 * 38, y + 4);
                context.lineTo(scale2 * 44, dy + 12);
            } });
        }

        bar({ context, color: RED, width: 7, path:  () =>
        {
            context.moveTo(scale2 * 16, 0);
            context.lineTo(scale2 * 28, -20);
        } });
        solid(context, RED, () =>
        {
            context.moveTo(scale2 * 30, -28);
            context.arc(scale2 * 30, -28, 12, -Math.PI / 2 + 0.45, -Math.PI / 2 - 0.45 + TAU);
            context.closePath();
        });
        bar({ context, color: INK, width: 3, path:  () =>
        {
            context.moveTo(scale2 * 7, -4);
            context.lineTo(scale2 * 9, -16);
        } });
    }

    solid(context, RED, () => oval({ context, x: 0, y: 10, rx: 30, ry: 20 }));
    eye({ context, x: -9, y: -18, radius: 5 });
    eye({ context, x: 9, y: -18, radius: 5 });
    line({ context, color: INK, width: 3, path: () => context.arc(0, 8, 8, 0.2 * Math.PI, 0.8 * Math.PI) });
}

function bento(context: Ctx)
{
    solid(context, NIGHT, () => box({ context, x: -44, y: -34, width: 88, height: 68, radius: 8 }));
    flat(context, DEEP_RED, () => box({ context, x: -39, y: -29, width: 78, height: 58, radius: 5 }));
    solid(context, CREAM, () => box({ context, x: -35, y: -25, width: 36, height: 50, radius: 4 }));
    flat(context, DEEP_RED, () => dot({ context, x: -17, y: 0, radius: 6 }));
    solid(context, '#FF8A5C', () => box({ context, x: 5, y: -25, width: 30, height: 22, radius: 4 }));
    line({ context, color: '#FFD2BC', width: 3, path:  () =>
    {
        context.moveTo(14, -22);
        context.lineTo(10, -6);
        context.moveTo(26, -22);
        context.lineTo(22, -6);
    } });
    solid(context, GREEN, () => box({ context, x: 5, y: 3, width: 14, height: 22, radius: 4 }));
    solid(context, '#F7D038', () => box({ context, x: 21, y: 3, width: 14, height: 22, radius: 4 }));
}

function puffer(context: Ctx)
{
    const cx     = 2;
    const  cy    = 2;
    const  right = 30;
    solid(context, DEEP_GOLD, () =>
    {
        context.moveTo(-24, 2);
        context.lineTo(-45, -15);
        context.quadraticCurveTo(-39, 2, -45, 19);
        context.closePath();
    });
    solid(context, DEEP_GOLD, () =>
    {
        for (let i = 0; i < PUFFER_STEP_COUNT; i++)
        {
            const angle   = (i / 11) * TAU - Math.PI / 2;
            const  second = 0.25;

            if (Math.cos(angle) < -0.8)
            {
                continue;
            }

            context.moveTo(cx + Math.cos(angle - second) * (right - 4), cy + Math.sin(angle - second) * (right - 4));
            context.lineTo(cx + Math.cos(angle) * 45, cy + Math.sin(angle) * 45);
            context.lineTo(cx + Math.cos(angle + second) * (right - 4), cy + Math.sin(angle + second) * (right - 4));
        }
    });
    solid(context, GOLD, () => dot({ context, x: cx, y: cy, radius: right }));
    flat(context, '#FFF4D6', () => oval({ context, x: cx + 3, y: cy + 18, rx: 20, ry: 9 }));
    flat(context, 'rgba(255,255,255,.45)', () => oval({ context, x: -14, y: -13, rx: 6, ry: 10, rot: 0.5 }));
    // one big eye, narrowed under a brow that slants down to the front
    solid(context, '#fff', () => oval({ context, x: 13, y: -4, rx: 10, ry: 9 }));
    flat(context, INK, () => dot({ context, x: 16, y: -2, radius: 5.5 }));
    solid(context, INK, () => poly(context, -4, -22, 32, -11, 30, -3, -2, -13));
    // teeth bared at the front
    solid(context, CREAM, () => poly(context, 8, 13, 31, 9, 31, 21, 9, 22));
    line({ context, color: INK, width: 3, path:  () =>
    {
        context.moveTo(16, 11);
        context.lineTo(16, 22);
        context.moveTo(24, 10);
        context.lineTo(24, 21);
    } });
}

function mrFugu(context: Ctx)
{
    const FISH    = '#E3B448';
    const  HAT    = '#2E2B33';
    const  SHADES = '#15181D';
    const  SCAR   = '#B5364A';
    const  cy     = 10;
    // spines all round, long and sharp, the ones on top hidden under the hat
    solid(context, '#F6E7B4', () =>
    {
        for (let i = 0; i < MR_FUGU_STEP_COUNT; i++)
        {
            const angle   = (i / 18) * TAU + 0.17;
            const  second = 0.13;

            if (Math.sin(angle) < -0.55)
            {
                continue;
            }

            context.moveTo(Math.cos(angle - second) * 27, cy + Math.sin(angle - second) * 27);
            context.lineTo(Math.cos(angle) * 41, cy + Math.sin(angle) * 41);
            context.lineTo(Math.cos(angle + second) * 27, cy + Math.sin(angle + second) * 27);
        }
    });
    solid(context, FISH, () => dot({ context, x: 0, y: cy, radius: 30 }));
    flat(context, '#FFF4D6', () => oval({ context, x: 0, y: cy + 21, rx: 19, ry: 8 }));
    flat(context, '#B07A3A', () =>
    {
        dot({ context, x: -21, y: cy + 8, radius: 3 });
        dot({ context, x: -15, y: cy + 15, radius: 2.5 });
        dot({ context, x: 22, y: cy + 13, radius: 2.5 });
    });
    // the scar, from the brow to the cheek, stitched; the shades go over the middle of it
    line({ context, color: SCAR, width: 4, path:  () =>
    {
        context.moveTo(9, -9);
        context.lineTo(23, 22);
    } });
    line({ context, color: SCAR, width: 2.5, path:  () =>
    {
        for (const factor of [0.25, 0.55, 0.85])
        {
            const x  = 9 + 14 * factor;
            const  y = -9 + 31 * factor;
            context.moveTo(x - 4, y + 2);
            context.lineTo(x + 4, y - 2);
        }
    } });

    // the shades, their tops slanting down to the middle: a glare
    applySolid();

function applySolid()
{
for (const scale2 of [-1, 1])
    {
        solid(context, SHADES, () => poly(context, scale2 * 28, -3, scale2 * 4, 4, scale2 * 5, 13, scale2 * 25, 11));
        line({ context, color: 'rgba(255,255,255,.55)', width: 2.5, path:  () =>
        {
            context.moveTo(scale2 * 22, 1);
            context.lineTo(scale2 * 15, 3);
        } });
    }

    bar({ context, color: SHADES, width: 3, path:  () =>
    {
        context.moveTo(-4, 5);
        context.lineTo(4, 5);
    } });
    // the scowl, a gold tooth under it, and the toothpick
    solid(context, '#F2C14E', () => box({ context, x: -9, y: 30, width: 6, height: 6, radius: 1.5 }));
    line({ context, color: INK, width: 5, path:  () =>
    {
        context.moveTo(-14, 33);
        context.quadraticCurveTo(0, 24, 14, 32);
    } });
    bar({ context, color: '#E3C26B', width: 2.5, path:  () =>
    {
        context.moveTo(12, 32);
        context.lineTo(31, 24);
    } });
    // the fedora, tipped a little: its brim, its pinched crown, and its red band
    context.save();
    context.translate(0, -16);
    context.rotate(-0.12);
    solid(context, HAT, () => oval({ context, x: 0, y: 0, rx: 43, ry: 7 }));
}

    const crown = () =>
    {
        context.moveTo(-24, 0);
        context.lineTo(-20, -27);
        context.quadraticCurveTo(-10, -34, 0, -27);
        context.quadraticCurveTo(10, -34, 20, -27);
        context.lineTo(24, 0);
        context.closePath();
    };

    solid(context, HAT, crown);
    inside(context, crown, () => flat(context, '#A8322D', () => context.rect(-30, -9, 60, 7)));
    context.beginPath();
    crown();
    context.stroke();
    context.restore();
}

function naruto(context: Ctx)
{
    solid(context, CREAM, () =>
    {
        for (let i = 0; i <= NARUTO_STEP_COUNT; i++)
        {
            const angle   = (i / 96) * TAU;
            const  radius = 40 + 3 * Math.cos(angle * 12);

            if (i)
            {
                context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
            }
            else
            {
                context.moveTo(radius, 0);
            }
        }

        context.closePath();
    });
    line({ context, color: PINK, width: 6, path:  () =>
    {
        for (let i = 0; i <= PATH_STEP_COUNT; i++)
        {
            const angle   = (i / 80) * 4 * Math.PI;
            const  radius = 2 + angle * 2.3;

            if (i)
            {
                context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
            }
            else
            {
                context.moveTo(2, 0);
            }
        }
    } });
}

function oden(context: Ctx)
{
    context.save();
    context.rotate(0.35);
    bar({ context, color: '#C3875D', width: 4, path:  () =>
    {
        context.moveTo(0, -48);
        context.lineTo(0, 48);
    } });
    solid(context, '#7D8790', () => poly(context, 0, -44, -17, -18, 17, -18));
    flat(context, '#5D6770', () =>
    {
        dot({ context, x: -4, y: -26, radius: 1.8 });
        dot({ context, x: 5, y: -30, radius: 1.8 });
        dot({ context, x: 3, y: -22, radius: 1.8 });
    });
    solid(context, '#F2E3C0', () => dot({ context, x: 0, y: -1, radius: 14 }));
    solid(context, '#E3B05A', () => box({ context, x: -14, y: 16, width: 28, height: 24, radius: 4 }));
    context.restore();
}

function tea(context: Ctx)
{
    line({ context, color: STEEL, width: 4, path:  () =>
    {
        context.moveTo(-8, -24);
        context.quadraticCurveTo(-15, -31, -8, -38);
        context.quadraticCurveTo(-1, -44, -7, -48);
        context.moveTo(9, -24);
        context.quadraticCurveTo(2, -31, 9, -38);
    } });
    solid(context, '#DCE4EA', () => box({ context, x: -15, y: 34, width: 30, height: 8, radius: 3 }));

    const cup = () =>
    {
        context.moveTo(-29, -16);
        context.lineTo(29, -16);
        context.bezierCurveTo(29, 8, 26, 28, 18, 36);
        context.quadraticCurveTo(14, 39, 8, 39);
        context.lineTo(-8, 39);
        context.quadraticCurveTo(-14, 39, -18, 36);
        context.bezierCurveTo(-26, 28, -29, 8, -29, -16);
        context.closePath();
    };

    solid(context, CREAM, cup);
    // one glaze band, curving round the cup
    inside(context, cup, () => flat(context, DEEP_GREEN, () =>
    {
        context.moveTo(-40, 10);
        context.quadraticCurveTo(0, 16, 40, 10);
        context.lineTo(40, 19);
        context.quadraticCurveTo(0, 25, -40, 19);
        context.closePath();
    }));
    context.beginPath();
    cup();
    context.stroke();
    solid(context, CREAM, () => oval({ context, x: 0, y: -16, rx: 29, ry: 8 }));
    flat(context, '#9BD15A', () => oval({ context, x: 0, y: -15, rx: 23, ry: 5 }));
}

function sake(context: Ctx)
{
    const x = -12;

    const flask = () =>
    {
        context.moveTo(x - 9, -44);
        context.lineTo(x + 9, -44);
        context.quadraticCurveTo(x + 5, -38, x + 5, -28);
        context.bezierCurveTo(x + 5, -14, x + 28, -8, x + 28, 14);
        context.bezierCurveTo(x + 28, 32, x + 18, 40, x + 14, 42);
        context.lineTo(x - 14, 42);
        context.bezierCurveTo(x - 18, 40, x - 28, 32, x - 28, 14);
        context.bezierCurveTo(x - 28, -8, x - 5, -14, x - 5, -28);
        context.quadraticCurveTo(x - 5, -38, x - 9, -44);
        context.closePath();
    };

    solid(context, CREAM, flask);
    inside(context, flask, () => flat(context, BLUE, () => context.rect(x - 40, 6, 80, 11)));
    context.beginPath();
    flask();
    context.stroke();
    flat(context, INK, () => oval({ context, x, y: -42, rx: 5, ry: 1.8 }));
    flat(context, '#E3EAF0', () => oval({ context, x: x - 16, y: 26, rx: 4, ry: 8, rot: 0.3 }));

    const cup = () =>
    {
        context.moveTo(18, 22);
        context.lineTo(44, 22);
        context.quadraticCurveTo(43, 38, 36, 42);
        context.lineTo(26, 42);
        context.quadraticCurveTo(19, 38, 18, 22);
        context.closePath();
    };

    solid(context, CREAM, cup);
    inside(context, cup, () => flat(context, BLUE, () => context.rect(10, 31, 40, 5)));
    context.beginPath();
    cup();
    context.stroke();
    solid(context, '#E3EAF0', () => oval({ context, x: 31, y: 22, rx: 13, ry: 3.5 }));
}

function chanko(context: Ctx)
{
    line({ context, color: STEEL, width: 4, path:  () =>
    {
        context.moveTo(-12, -24);
        context.quadraticCurveTo(-20, -32, -12, -40);
        context.quadraticCurveTo(-4, -46, -10, -52);
        context.moveTo(10, -24);
        context.quadraticCurveTo(2, -32, 10, -40);
    } });
    bar({ context, color: '#3A3A40', width: 6, path:  () =>
    {
        context.moveTo(-44, -6);
        context.lineTo(-34, -6);
        context.moveTo(34, -6);
        context.lineTo(44, -6);
    } });
    solid(context, '#4A4A52', () =>
    {
        context.moveTo(-38, -10);
        context.lineTo(38, -10);
        context.lineTo(32, 26);
        context.quadraticCurveTo(0, 40, -32, 26);
        context.closePath();
    });
    flat(context, '#6A6A74', () => context.rect(-36, 4, 72, 5));
    solid(context, '#E8873A', () => oval({ context, x: 0, y: -10, rx: 38, ry: 10 }));
    flat(context, CREAM, () => oval({ context, x: -14, y: -11, rx: 9, ry: 4 }));
    flat(context, '#F2A65A', () => dot({ context, x: 10, y: -9, radius: 5 }));
    flat(context, GREEN, () => oval({ context, x: 2, y: -14, rx: 7, ry: 3, rot: 0.4 }));
}

function mushroom(context: Ctx)
{
    solid(context, CREAM, () => box({ context, x: -12, y: -6, width: 24, height: 40, radius: 8 }));
    solid(context, '#9C6A3E', () =>
    {
        context.moveTo(-40, 0);
        context.quadraticCurveTo(-40, -42, 0, -42);
        context.quadraticCurveTo(40, -42, 40, 0);
        context.closePath();
    });
    flat(context, '#E8D6B8', () =>
    {
        dot({ context, x: -16, y: -22, radius: 6 });
        dot({ context, x: 12, y: -28, radius: 5 });
        dot({ context, x: 22, y: -12, radius: 4 });
    });
}

export const DRAWINGS: Record<string, Drawing> = {
    '🎣':      rod, '🐟':      fish, '🍚':      rice, '🚗':      car, '🎰':      roulette, '🛴':      scooter, '💔':      brokenHeart,
    '📈':      upgrade, '🍳':      pan, '🌿':      sprig,
    '🎒':      backpack, '🎯':      target, '🏃':      runner, '🥾':      boot, '🥅':      net, '🏯':      torii,
    '🌾':      sheaf, '🪑':      stool, '🔪':      knife, '🧑‍🌾':      farmer, '🧺':      basket, '🌱':      seedling, '⛱️':      parasol, '⛱':      parasol,
    '🥡':      takeout, '🏮':      lantern, '🎁':      present, '🔒':      lock,
    '😐':      meh, '😠':      angry,
    '🍤':      tempura, '🍙':      onigiri, '🦐':      prawn, '🐙':      octopus, '🦑':      squid, '🦀':      crab, '🍱':      bento, '🐡':      puffer,
    '🍥':      naruto, '🍢':      oden, '🍵':      tea, '🍶':      sake, '🍲':      chanko, '🍄':      mushroom,
    // (a drawing of its own, with no emoji: the buy-in tile's, unlocks.ts' `art`)
    'mrFugu': mrFugu,
    // (the rest, drawn by theme: src/icons/*.ts)
    ...HUD, ...NATURE, ...FOOD, ...CASINO, ...PEOPLE, ...WORKS, ...ARCADE, ...BOSS,
};

export const DRAWN = Object.keys(DRAWINGS);

let spare: HTMLCanvasElement | null = null;

export function drawIcon({ context, icon, x, y, size }: { context: Ctx; icon: string; x: number; y: number; size: number })
{
    const draw = DRAWINGS[icon] ?? DRAWINGS[icon.replace(/\uFE0F/g, '')];

    if (!draw)
    {
        context.font = `${size}px "Floe Emoji",serif`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(icon, x, y);

        return;
    }

    // see-through, the overlapping shapes would show through each other: draw it whole on the spare, then fade that
    if (context.globalAlpha < 1)
    {
        const px = Math.ceil(size * 1.1);
        spare ??= document.createElement('canvas');
        spare.width = spare.height = px;
        const context2 = spare.getContext('2d');

        if (context2)
        {
            paint({ context: context2, draw, x: px / 2, y: px / 2, size });
            context.drawImage(spare, x - px / 2, y - px / 2);
        }

        return;
    }

    paint({ context, draw, x, y, size });
}

function paint({ context, draw, x, y, size }: { context: Ctx; draw: Drawing; x: number; y: number; size: number })
{
    context.save();
    context.translate(x, y);
    context.scale(size / 100, size / 100);
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.lineWidth = OUT;
    context.strokeStyle = INK;
    draw(context);
    context.restore();
}

function pointAt([x, y]: number[])
{
    return { x, y };
}
