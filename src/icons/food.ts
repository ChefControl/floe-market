import {
    type Ctx, type Drawing, CREAM, DARK_WOOD, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, GREEN, INK, PINK, RED, SKY, STEEL, WOOD,
    bar, blob, box, dot, flat, inside, leaf, line, oval, poly, solid,
} from './kit';

const PATH_X_LIMIT = 40;

const LEMON      = '#F7D038';
const DEEP_LEMON = '#D9B21F';

const GLASS = '#E3EAF0';

const HONEY = '#E8952A';

const SPUD      = '#D2A064';
const DEEP_SPUD = '#A9773F';
const SHINE     = 'rgba(255,255,255,.4)';

const NOODLE = '#FBE7A1';

function coffee(context: Ctx)
{
    line({ context, color: STEEL, width: 5, path:  () =>
    {
        context.moveTo(-10, -24);
        context.bezierCurveTo(-18, -32, -2, -38, -10, -46);
        context.moveTo(8, -24);
        context.bezierCurveTo(0, -32, 16, -36, 8, -44);
    } });
    solid(context, CREAM, () => oval({ context, x: -4, y: 34, rx: 42, ry: 9 }));
    bar({ context, color: CREAM, width: 6, path:  () =>
    {
        context.moveTo(18, -6);
        context.bezierCurveTo(42, -10, 42, 18, 16, 18);
    } });

    const cup = () =>
    {
        context.moveTo(-34, -12);
        context.lineTo(26, -12);
        context.bezierCurveTo(26, 14, 16, 32, -4, 32);
        context.bezierCurveTo(-24, 32, -34, 14, -34, -12);
        context.closePath();
    };

    solid(context, CREAM, cup);
    solid(context, CREAM, () => oval({ context, x: -4, y: -12, rx: 30, ry: 8 }));
    flat(context, '#6B3E26', () => oval({ context, x: -4, y: -11, rx: 24, ry: 5 }));
    flat(context, SHINE, () => oval({ context, x: -24, y: 6, rx: 4, ry: 10, rot: 0.15 }));
}

function chili(context: Ctx)
{

    const position = [-24, -17, -20, 14, 4, 42, 44, 19];

    const at = (time: number) =>
    {
        const progress = 1 - time;
        const first    = progress * progress * progress;
        const second   = 3 * progress * progress * time;
        const distance = 3 * progress * time * time;
        const entry    = time * time * time;

        return [first * position[0] + second * position[2] + distance * position[4] + entry * position[6], first * position[1] + second * position[3] + distance * position[5] + entry * position[7]];
    };

    const half            = (time: number) => 17.5 * Math.pow(1 - time, 0.85) * (1 + 0.18 * Math.sin(Math.PI * Math.min(1, time * 2.4))) + 0.9;
    const count           = 40;
    const left: number[]  = [];
    const right: number[] = [];

    addHypot();

    const tilt = Math.atan2(position[3] - position[1], position[2] - position[0]) - Math.PI / 2;
    solid(context, RED, () =>
    {
        context.moveTo(left[0], left[1]);
        context.quadraticCurveTo(position[0] + Math.sin(tilt) * 14, position[1] - Math.cos(tilt) * 14, right[0], right[1]);

        for (let i = 2; i < right.length; i += 2)
        {
            context.lineTo(right[i], right[i + 1]);
        }

        for (let i = left.length - 2; i >= 0; i -= 2)
        {
            context.lineTo(left[i], left[i + 1]);
        }

        context.closePath();
    });
    line({ context, color: 'rgba(255,255,255,.4)', width: 5, path:  () =>
    {
        const [ax, ay] = at(0.12);
        const [bx, by] = at(0.3);
        const [ex, ey] = at(0.48);
        const factor   = 8;
        context.moveTo(ax - factor, ay - 1);
        context.quadraticCurveTo(bx - factor - 3, by + 2, ex - 2, ey + factor - 1);
    } });
    // the cap and stalk, turned to sit square on the shoulder
    context.save();
    context.translate(position[0], position[1]);
    context.rotate(tilt);
    bar({ context, color: DEEP_GREEN, width: 5, path:  () =>
    {
        context.moveTo(0, -6);
        context.bezierCurveTo(0, -16, 4, -21, 14, -22);
    } });
    solid(context, GREEN, () =>
    {
        context.moveTo(-19, 4);
        context.quadraticCurveTo(-16, -10, -1, -9);
        context.quadraticCurveTo(15, -10, 19, 2);
        context.quadraticCurveTo(13, -1, 9, 6);
        context.quadraticCurveTo(4, -1, -2, 5);
        context.quadraticCurveTo(-8, -2, -11, 7);
        context.quadraticCurveTo(-14, 1, -19, 4);
        context.closePath();
    });
    context.restore();

    function addHypot()
    {
        for (let i = 0; i <= count; i++)
        {
            const time     = i / count;
            const [x, y]   = at(time);
            const [x2, y2] = at(Math.min(1, time + 0.01));
            const [x1, y1] = at(Math.max(0, time - 0.01));
            const dx       = x2 - x1;
            const dy       = y2 - y1;
            const distance = Math.hypot(dx, dy);
            const width    = half(time);
            left.push(x + dy / distance * width, y - dx / distance * width);
            right.push(x - dy / distance * width, y + dx / distance * width);
        }
    }
}

function lemon(context: Ctx)
{
    context.save();
    context.translate(-3, 7);
    context.rotate(-0.42);

    const fruit = () =>
    {
        context.moveTo(-43, 3);
        context.quadraticCurveTo(-38, -4, -31, -8);
        context.bezierCurveTo(-22, -32, 20, -33, 31, -11);
        context.quadraticCurveTo(37, -9, 38, -3);
        context.quadraticCurveTo(37, 4, 32, 7);
        context.bezierCurveTo(22, 31, -20, 32, -31, 11);
        context.quadraticCurveTo(-38, 8, -43, 3);
        context.closePath();
    };

    solid(context, LEMON, fruit);
    inside(context, fruit, () => flat(context, DEEP_LEMON, () => oval({ context, x: 4, y: 26, rx: 40, ry: 13 })));
    context.beginPath();
    fruit();
    context.stroke();
    flat(context, SHINE, () => oval({ context, x: -14, y: -14, rx: 11, ry: 5, rot: -0.12 }));
    bar({ context, color: DARK_WOOD, width: 4, path:  () =>
    {
        context.moveTo(37, -3);
        context.lineTo(44, -4);
    } });
    context.restore();
    leaf({ context, color: GREEN, x: 36, y: -19, first: -2.45, len: 30, width: 12 });
}

function cherries(context: Ctx)
{
    bar({ context, color: DEEP_GREEN, width: 4, path:  () =>
    {
        context.moveTo(-21, 10);
        context.quadraticCurveTo(-14, -20, 12, -32);
        context.moveTo(20, 12);
        context.quadraticCurveTo(22, -12, 12, -32);
    } });
    leaf({ context, color: GREEN, x: 12, y: -32, first: -2.55, len: 32, width: 13 });
    solid(context, RED, () => dot({ context, x: -22, y: 24, radius: 19 }));
    solid(context, RED, () => dot({ context, x: 20, y: 27, radius: 18 }));
    flat(context, SHINE, () =>
    {
        oval({ context, x: -29, y: 17, rx: 5, ry: 7, rot: 0.5 });
        oval({ context, x: 13, y: 20, rx: 5, ry: 7, rot: 0.5 });
    });
}

function noodles(context: Ctx)
{
    // the bowl: its foot, its red side, then the rim with the broth sitting just below it
    solid(context, DEEP_RED, () => box({ context, x: -16, y: 30, width: 32, height: 9, radius: 3 }));
    solid(context, RED, () =>
    {
        context.moveTo(-45, -6);
        context.bezierCurveTo(-43, 24, -20, 34, 0, 34);
        context.bezierCurveTo(20, 34, 43, 24, 45, -6);
        context.closePath();
    });
    flat(context, SHINE, () => oval({ context, x: -29, y: 10, rx: 4, ry: 9, rot: -0.5 }));
    solid(context, DEEP_RED, () => oval({ context, x: 0, y: -6, rx: 45, ry: 12 }));
    const broth = () => oval({ context, x: 0, y: -4, rx: 40, ry: 9 });
    flat(context, '#E8B45A', broth);
    inside(context, broth, () => line({ context, color: NOODLE, width: 3.5, path:  () =>
    {
        for (const y of [-6, 1])
        {
            context.moveTo(-40, y);

            for (let x = -40; x < PATH_X_LIMIT; x += 10)
            {
                context.quadraticCurveTo(x + 5, y - 4, x + 10, y);
            }
        }
    } }));
    solid(context, CREAM, () => oval({ context, x: -24, y: -4, rx: 9, ry: 5 }));
    flat(context, GOLD, () => oval({ context, x: -23, y: -4, rx: 4, ry: 3 }));
    solid(context, CREAM, () => oval({ context, x: 24, y: -3, rx: 8, ry: 4.5 }));
    flat(context, PINK, () => oval({ context, x: 24, y: -3, rx: 3.5, ry: 2 }));
    // chopsticks lifting a short bit of noodle just clear of the rim
    bar({ context, color: NOODLE, width: 4, path:  () =>
    {
        for (const x of [-5, 3])
        {
            context.moveTo(x, -20);
            context.bezierCurveTo(x - 5, -15, x + 5, -11, x, -5);
        }
    } });
    bar({ context, color: WOOD, width: 4, path:  () =>
    {
        context.moveTo(-7, -21);
        context.lineTo(20, -39);
        context.moveTo(-1, -19);
        context.lineTo(38, -32);
    } });
}

function nigiri(context: Ctx)
{
    context.save();
    context.translate(0, -2);
    solid(context, CREAM, () => box({ context, x: -36, y: -2, width: 72, height: 30, radius: 13 }));
    solid(context, '#FF8A5C', () =>
    {
        context.moveTo(-44, 6);
        context.quadraticCurveTo(-46, -20, -20, -22);
        context.lineTo(22, -24);
        context.quadraticCurveTo(46, -24, 44, 2);
        context.quadraticCurveTo(0, 14, -44, 6);
        context.closePath();
    });
    line({ context, color: '#FFD2BC', width: 4, path:  () =>
    {
        context.moveTo(-22, -17);
        context.lineTo(-30, 2);
        context.moveTo(-2, -18);
        context.lineTo(-10, 4);
        context.moveTo(18, -19);
        context.lineTo(10, 4);
    } });
    flat(context, SHINE, () => oval({ context, x: -30, y: -12, rx: 6, ry: 3, rot: -0.3 }));
    context.restore();
}

function candy(context: Ctx)
{
    context.save();
    context.rotate(-0.35);
    solid(context, '#F59AB0', () => poly(context, -18, 0, -46, -20, -38, -7, -44, 0, -38, 7, -46, 20));
    solid(context, '#F59AB0', () => poly(context, 18, 0, 46, -20, 38, -7, 44, 0, 38, 7, 46, 20));
    const sweet = () => oval({ context, x: 0, y: 0, rx: 24, ry: 20 });
    solid(context, PINK, sweet);
    inside(context, sweet, () => line({ context, color: CREAM, width: 5, path:  () =>
    {
        context.moveTo(-14, -24);
        context.lineTo(-24, 24);
        context.moveTo(4, -24);
        context.lineTo(-6, 24);
        context.moveTo(22, -24);
        context.lineTo(12, 24);
    } }));
    context.beginPath();
    sweet();
    context.stroke();
    context.restore();
}

function honey(context: Ctx)
{
    solid(context, GOLD, () =>
    {
        context.moveTo(-24, -20);
        context.lineTo(24, -20);
        context.quadraticCurveTo(40, -16, 40, 2);
        context.lineTo(40, 34);
        context.quadraticCurveTo(40, 44, 30, 44);
        context.lineTo(-30, 44);
        context.quadraticCurveTo(-40, 44, -40, 34);
        context.lineTo(-40, 2);
        context.quadraticCurveTo(-40, -16, -24, -20);
        context.closePath();
    });
    flat(context, DEEP_GOLD, () => box({ context, x: -36, y: 30, width: 72, height: 10, radius: 5 }));
    flat(context, 'rgba(255,255,255,.45)', () =>
    {
        box({ context, x: -32, y: -4, width: 7, height: 28, radius: 3.5 });
        dot({ context, x: -28, y: 30, radius: 2.5 });
    });
    solid(context, HONEY, () =>
    {
        context.moveTo(-26, -22);
        context.lineTo(26, -22);
        context.lineTo(26, -14);
        context.lineTo(19, -14);
        context.lineTo(19, 4);
        context.bezierCurveTo(22, 10, 22, 19, 14.5, 19);
        context.bezierCurveTo(7, 19, 7, 10, 10, 4);
        context.lineTo(10, -14);
        context.lineTo(-8, -14);
        context.lineTo(-8, -6);
        context.quadraticCurveTo(-12, 0, -16, -6);
        context.lineTo(-16, -14);
        context.lineTo(-26, -14);
        context.closePath();
    });
    solid(context, RED, () =>
    {
        context.moveTo(-26, -30);
        context.quadraticCurveTo(-26, -42, 0, -42);
        context.quadraticCurveTo(26, -42, 26, -30);
        context.lineTo(32, -16);
        context.quadraticCurveTo(24, -12, 18, -16);
        context.quadraticCurveTo(9, -11, 0, -16);
        context.quadraticCurveTo(-9, -11, -18, -16);
        context.quadraticCurveTo(-24, -12, -32, -16);
        context.closePath();
    });
    bar({ context, color: CREAM, width: 3, path:  () =>
    {
        context.moveTo(-26, -28);
        context.quadraticCurveTo(0, -24, 26, -28);
    } });
    flat(context, CREAM, () =>
    {
        dot({ context, x: -12, y: -35, radius: 2.5 });
        dot({ context, x: 6, y: -36, radius: 2.5 });
        dot({ context, x: 16, y: -21, radius: 2.5 });
        dot({ context, x: -14, y: -19, radius: 2.5 });
    });
}

function cocktail(context: Ctx)
{
    bar({ context, color: GLASS, width: 5, path:  () =>
    {
        context.moveTo(0, 6);
        context.lineTo(0, 38);
    } });
    solid(context, GLASS, () => oval({ context, x: 0, y: 40, rx: 22, ry: 5 }));
    solid(context, GLASS, () => poly(context, -44, -34, 44, -34, 0, 10));
    flat(context, SKY, () => poly(context, -36, -28, 36, -28, 0, 5));
    bar({ context, color: WOOD, width: 3, path:  () =>
    {
        context.moveTo(-6, -12);
        context.lineTo(22, -46);
    } });
    solid(context, GREEN, () => dot({ context, x: -4, y: -14, radius: 9 }));
    flat(context, RED, () => dot({ context, x: -1, y: -16, radius: 3.5 }));
    flat(context, SHINE, () => poly(context, -30, -27, -20, -27, -8, -6));
}

function flute(context: Ctx, x: number, first: number)
{
    context.save();
    context.translate(x, 42);
    context.rotate(first);
    bar({ context, color: GLASS, width: 4, path:  () =>
    {
        context.moveTo(0, -2);
        context.lineTo(0, -30);
    } });
    solid(context, GLASS, () => oval({ context, x: 0, y: 0, rx: 14, ry: 4 }));

    const bowl = () =>
    {
        context.moveTo(-14, -86);
        context.lineTo(14, -86);
        context.lineTo(12, -42);
        context.quadraticCurveTo(0, -28, -12, -42);
        context.closePath();
    };

    solid(context, GLASS, bowl);
    inside(context, bowl, () =>
    {
        flat(context, GOLD, () => context.rect(-20, -72, 40, 50));
        flat(context, CREAM, () =>
        {
            dot({ context, x: -3, y: -48, radius: 2.5 });
            dot({ context, x: 3, y: -58, radius: 2.5 });
        });
    });
    context.beginPath();
    bowl();
    context.stroke();
    context.restore();
}

function cheers(context: Ctx)
{
    flute(context, -24, 0.3);
    flute(context, 24, -0.3);
}

function potato(context: Ctx)
{
    context.save();
    context.rotate(-0.3);
    blob(context, SPUD, () =>
    {
        oval({ context, x: -8, y: -2, rx: 36, ry: 28 });
        oval({ context, x: 18, y: 4, rx: 26, ry: 24 });
    });
    flat(context, DEEP_SPUD, () =>
    {
        oval({ context, x: -20, y: 6, rx: 4, ry: 2.5 });
        oval({ context, x: 4, y: -12, rx: 4, ry: 2.5 });
        oval({ context, x: 24, y: 12, rx: 4, ry: 2.5 });
        oval({ context, x: -4, y: 16, rx: 3, ry: 2 });
    });
    flat(context, SHINE, () => oval({ context, x: -22, y: -14, rx: 10, ry: 5, rot: -0.2 }));
    context.restore();
}

function salt(context: Ctx)
{
    const body = () =>
    {
        context.moveTo(-22, -18);
        context.lineTo(22, -18);
        context.lineTo(30, 38);
        context.quadraticCurveTo(30, 44, 24, 44);
        context.lineTo(-24, 44);
        context.quadraticCurveTo(-30, 44, -30, 38);
        context.closePath();
    };

    solid(context, GLASS, body);
    inside(context, body, () => flat(context, CREAM, () => context.rect(-40, 4, 80, 50)));
    context.beginPath();
    body();
    context.stroke();
    flat(context, SHINE, () => box({ context, x: -20, y: -12, width: 6, height: 50, radius: 3 }));
    solid(context, STEEL, () =>
    {
        context.moveTo(-22, -18);
        context.quadraticCurveTo(-22, -46, 0, -46);
        context.quadraticCurveTo(22, -46, 22, -18);
        context.closePath();
    });
    flat(context, INK, () =>
    {
        dot({ context, x: -8, y: -32, radius: 2.8 });
        dot({ context, x: 6, y: -36, radius: 2.8 });
        dot({ context, x: 6, y: -26, radius: 2.8 });
    });
}

function spoon(context: Ctx)
{
    context.save();
    context.rotate(-Math.PI / 4);
    solid(context, STEEL, () =>
    {
        context.moveTo(-14, -3);
        context.lineTo(48, -6);
        context.quadraticCurveTo(58, -6, 58, 0);
        context.quadraticCurveTo(58, 6, 48, 6);
        context.lineTo(-14, 3);
        context.closePath();
    });
    solid(context, STEEL, () => oval({ context, x: -34, y: 0, rx: 24, ry: 17 }));
    flat(context, '#9AAAB5', () => oval({ context, x: -32, y: 2, rx: 17, ry: 11 }));
    flat(context, SHINE, () => oval({ context, x: -40, y: -6, rx: 7, ry: 3.5, rot: -0.2 }));
    context.restore();
}

export const FOOD: Record<string, Drawing> = {
    '☕': coffee, '🌶': chili, '🍋': lemon, '🍒': cherries, '🍜': noodles, '🍣': nigiri, '🍬': candy, '🍯': honey,
    '🍸': cocktail, '🥂': cheers, '🥔': potato, '🧂': salt, '🥄': spoon,
};
