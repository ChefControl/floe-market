import {
    type Ctx, type Drawing, BLUE, CREAM, DEEP_GOLD, DEEP_RED, GOLD, INK, NIGHT, RED, SKY, STEEL, TAU, WOOD,
    bar, blob, box, dot, flat, inside, line, oval, poly, solid,
} from './kit';

const COUNTERCLOCKWISE = true;

const SHINE = 'rgba(255,255,255,.4)';

function gear(context: Ctx)
{
    const teeth   = 8;
    const  right  = 44;
    const  radius = 33;
    const  hole   = 12;

    const path = () =>
    {
        for (let i = 0; i < teeth; i++)
        {
            const angle                   = (i / teeth) * TAU - Math.PI / 2;
            const  width                  = 0.2;
            const pts: [number, number][] = [[radius, angle - 0.36], [right, angle - width], [right, angle + width], [radius, angle + 0.36]];
            pts.forEach(([rad, an], j) =>
            {
                const x  = Math.cos(an) * rad;
                const  y = Math.sin(an) * rad;

                if (i === 0 && j === 0)
                {
                    context.moveTo(x, y);
                }
                else
                {
                    context.lineTo(x, y);
                }
            });
        }

        context.closePath();
        // the hole: wound the other way, so it's left empty
        context.moveTo(hole, 0);
        context.arc(0, 0, hole, 0, -TAU, COUNTERCLOCKWISE);
    };

    solid(context, STEEL, path);
    flat(context, '#9AA7B0', () =>
    {
        context.moveTo(22, 0);
        context.arc(0, 0, 22, 0, TAU);
        context.moveTo(hole, 0);
        context.arc(0, 0, hole, 0, -TAU, COUNTERCLOCKWISE);
    });
    context.beginPath();
    context.moveTo(hole, 0);
    context.arc(0, 0, hole, 0, TAU);
    context.stroke();
    flat(context, SHINE, () => oval({ context, x: -20, y: -18, rx: 6, ry: 9, rot: 0.8 }));
}

function trophy(context: Ctx)
{
    bar({ context, color: DEEP_GOLD, width: 6, path:  () =>
    {
        context.moveTo(-24, -32);
        context.bezierCurveTo(-46, -32, -44, -4, -18, 0);
        context.moveTo(24, -32);
        context.bezierCurveTo(46, -32, 44, -4, 18, 0);
    } });
    solid(context, DEEP_GOLD, () => poly(context, -7, 6, 7, 6, 9, 26, -9, 26));
    solid(context, GOLD, () =>
    {
        context.moveTo(-28, -40);
        context.lineTo(28, -40);
        context.bezierCurveTo(28, -6, 14, 10, 0, 10);
        context.bezierCurveTo(-14, 10, -28, -6, -28, -40);
        context.closePath();
    });
    flat(context, SHINE, () => oval({ context, x: -14, y: -24, rx: 5, ry: 11, rot: 0.15 }));
    solid(context, WOOD, () => box({ context, x: -24, y: 24, width: 48, height: 20, radius: 4 }));
    flat(context, GOLD, () => box({ context, x: -10, y: 30, width: 20, height: 7, radius: 2 }));
}

function speaker(context: Ctx)
{
    blob(context, STEEL, () =>
    {
        box({ context, x: -44, y: -14, width: 20, height: 28, radius: 4 });
        poly(context, -28, -14, -4, -34, -4, 34, -28, 14);
    });
    flat(context, SHINE, () => box({ context, x: -40, y: -10, width: 6, height: 12, radius: 3 }));
}

function loud(context: Ctx)
{
    context.translate(2, 0);
    speaker(context);
    bar({ context, color: SKY, width: 6, path:  () =>
    {
        context.moveTo(8, -14);
        context.quadraticCurveTo(16, 0, 8, 14);
        context.moveTo(20, -28);
        context.quadraticCurveTo(36, 0, 20, 28);
    } });
}

function muted(context: Ctx)
{
    speaker(context);
    bar({ context, color: RED, width: 7, path:  () =>
    {
        context.moveTo(12, -16);
        context.lineTo(40, 16);
        context.moveTo(40, -16);
        context.lineTo(12, 16);
    } });
}

function cloud(context: Ctx)
{
    const shape = () =>
    {
        dot({ context, x: -22, y: 8, radius: 18 });
        dot({ context, x: -2, y: -8, radius: 24 });
        dot({ context, x: 22, y: 2, radius: 18 });
        box({ context, x: -40, y: 4, width: 80, height: 26, radius: 13 });
    };

    blob(context, CREAM, shape);
    inside(context, shape, () => flat(context, '#D6E7EF', () => context.rect(-50, 20, 100, 20)));
    flat(context, SHINE, () => oval({ context, x: -10, y: -18, rx: 8, ry: 5, rot: -0.5 }));
}

function sparkle({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number })
{
    const factor = radius * 0.16;
    solid(context, GOLD, () =>
    {
        context.moveTo(x, y - radius);
        context.quadraticCurveTo(x + factor, y - factor, x + radius, y);
        context.quadraticCurveTo(x + factor, y + factor, x, y + radius);
        context.quadraticCurveTo(x - factor, y + factor, x - radius, y);
        context.quadraticCurveTo(x - factor, y - factor, x, y - radius);
        context.closePath();
    });
}

function sparkles(context: Ctx)
{
    sparkle({ context, x: -8, y: 8, radius: 36 });
    sparkle({ context, x: 28, y: -26, radius: 17 });
    sparkle({ context, x: 30, y: 30, radius: 12 });
}

function joystick(context: Ctx)
{
    solid(context, '#55636F', () =>
    {
        context.moveTo(-42, 42);
        context.lineTo(-34, 14);
        context.lineTo(34, 14);
        context.lineTo(42, 42);
        context.closePath();
    });
    flat(context, '#7A8894', () => poly(context, -32, 18, 32, 18, 34, 25, -34, 25));
    solid(context, NIGHT, () => oval({ context, x: 4, y: 18, rx: 12, ry: 4 }));
    bar({ context, color: '#3B4652', width: 7, path:  () =>
    {
        context.moveTo(4, 18);
        context.lineTo(-6, -18);
    } });
    solid(context, RED, () => dot({ context, x: -8, y: -26, radius: 18 }));
    flat(context, SHINE, () => oval({ context, x: -15, y: -33, rx: 6, ry: 4, rot: -0.6 }));
    solid(context, GOLD, () => oval({ context, x: -22, y: 31, rx: 8, ry: 4 }));
}

function tshirt(context: Ctx)
{
    solid(context, SKY, () =>
    {
        context.moveTo(-12, -38);
        context.quadraticCurveTo(0, -28, 12, -38);
        context.lineTo(46, -22);
        context.lineTo(36, 0);
        context.lineTo(26, -6);
        context.lineTo(26, 40);
        context.lineTo(-26, 40);
        context.lineTo(-26, -6);
        context.lineTo(-36, 0);
        context.lineTo(-46, -22);
        context.closePath();
    });
    line({ context, color: BLUE, width: 5, path:  () =>
    {
        context.moveTo(-11, -36);
        context.quadraticCurveTo(0, -26, 11, -36);
    } });
    flat(context, SHINE, () => box({ context, x: -20, y: -12, width: 7, height: 28, radius: 3.5 }));
}

function die(context: Ctx)
{
    solid(context, CREAM, () => box({ context, x: -36, y: -12, width: 54, height: 52, radius: 6 }));
    solid(context, '#E6DBC0', () => poly(context, 18, -12, 40, -30, 40, 20, 18, 40));
    solid(context, CREAM, () => poly(context, -36, -12, -14, -30, 40, -30, 18, -12));
    flat(context, RED, () => oval({ context, x: 2, y: -21, rx: 7, ry: 4 }));
    flat(context, INK, () =>
    {
        dot({ context, x: -24, y: 0, radius: 4.5 });
        dot({ context, x: -9, y: 14, radius: 4.5 });
        dot({ context, x: 6, y: 28, radius: 4.5 });
    });
    flat(context, INK, () =>
    {
        oval({ context, x: 29, y: -12, rx: 3, ry: 4 });
        oval({ context, x: 29, y: 18, rx: 3, ry: 4 });
    });
}

function ladybird(context: Ctx)
{
    // stubby legs and two curled feelers, under everything
    line({ context, color: INK, width: 5, path:  () =>
    {
        for (const scale2 of [-1, 1])
        {
            context.moveTo(scale2 * 32, 6);
            context.lineTo(scale2 * 45, 2);
            context.moveTo(scale2 * 30, 30);
            context.lineTo(scale2 * 42, 38);
        }
    } });
    line({ context, color: INK, width: 4, path:  () =>
    {
        for (const scale2 of [-1, 1])
        {
            context.moveTo(scale2 * 7, -36);
            context.quadraticCurveTo(scale2 * 10, -46, scale2 * 20, -44);
        }
    } });
    flat(context, INK, () =>
    {
        dot({ context, x: -20, y: -43, radius: 4.5 });
        dot({ context, x: 20, y: -43, radius: 4.5 });
    });
    const shell = () => oval({ context, x: 0, y: 12, rx: 40, ry: 33 });
    solid(context, RED, shell);
    inside(context, shell, () => flat(context, NIGHT, () =>
    {
        dot({ context, x: -21, y: 8, radius: 8.5 });
        dot({ context, x: 21, y: 8, radius: 8.5 });
        dot({ context, x: -16, y: 31, radius: 7.5 });
        dot({ context, x: 16, y: 31, radius: 7.5 });
    }));
    line({ context, color: INK, width: 4, path:  () =>
    {
        context.moveTo(0, -6);
        context.lineTo(0, 45);
    } });
    flat(context, SHINE, () => oval({ context, x: -25, y: -6, rx: 5, ry: 8, rot: 0.7 }));
    solid(context, NIGHT, () => oval({ context, x: 0, y: -20, rx: 22, ry: 17 }));

    for (const scale2 of [-1, 1])
    {
        solid(context, '#fff', () => dot({ context, x: scale2 * 9, y: -22, radius: 6.5 }));
        flat(context, INK, () => dot({ context, x: scale2 * 9 + 1, y: -21, radius: 3.5 }));
        flat(context, '#fff', () => dot({ context, x: scale2 * 9 - 0.5, y: -23.5, radius: 1.3 }));
    }

    flat(context, 'rgba(232,96,122,.75)', () =>
    {
        oval({ context, x: -15, y: -11, rx: 4, ry: 2.6 });
        oval({ context, x: 15, y: -11, rx: 4, ry: 2.6 });
    });
}

function crayon(context: Ctx)
{
    context.save();
    context.rotate(-Math.PI / 4);
    solid(context, RED, () =>
    {
        context.moveTo(20, -12);
        context.lineTo(43, -4);
        context.quadraticCurveTo(47, 0, 43, 4);
        context.lineTo(20, 12);
        context.closePath();
    });
    const body = () => box({ context, x: -46, y: -14, width: 68, height: 28, radius: 6 });
    solid(context, RED, body);
    inside(context, body, () =>
    {
        flat(context, DEEP_RED, () =>
        {
            context.rect(-34, -14, 8, 28);
            context.rect(4, -14, 8, 28);
        });
        flat(context, SHINE, () => context.rect(-46, -9, 68, 5));
    });
    context.beginPath();
    body();
    context.stroke();
    context.restore();
}

function bin(context: Ctx)
{
    const body = () => poly(context, -30, -22, 30, -22, 24, 42, -24, 42);
    solid(context, STEEL, body);
    inside(context, body, () => line({ context, color: '#9AA7B0', width: 4, path:  () =>
    {
        for (const x of [-12, 0, 12])
        {
            context.moveTo(x, -16);
            context.lineTo(x * 0.85, 36);
        }
    } }));
    flat(context, SHINE, () => poly(context, -24, -18, -17, -18, -15, 36, -19, 36));
    context.beginPath();
    body();
    context.stroke();
    bar({ context, color: '#9AA7B0', width: 5, path:  () =>
    {
        context.moveTo(-10, -32);
        context.lineTo(-10, -40);
        context.lineTo(10, -40);
        context.lineTo(10, -32);
    } });
    solid(context, STEEL, () => box({ context, x: -38, y: -32, width: 76, height: 11, radius: 5 }));
}

function trolley(context: Ctx)
{
    context.save();
    context.translate(2, -1);
    context.scale(0.92, 0.92);
    // the basket: its back edge runs along the frame, its floor level with the bottom rail
    const TL   = [-28, -26];
    const  TR  = [44, -26];
    const  BR  = [36, 12];
    const  BL  = [-18, 12];
    const back = (y: number) => TL[0] + (BL[0] - TL[0]) * (y - TL[1]) / (BL[1] - TL[1]);
    // the frame: the handle's grip, down the basket's back edge, along the bottom rail and up to the basket's front
    bar({ context, color: STEEL, width: 6, path:  () =>
    {
        context.moveTo(-42, -36);
        context.lineTo(back(-36), -36);
        context.lineTo(back(24), 24);
        context.lineTo(BR[0], 24);
        context.lineTo(BR[0], BR[1]);
    } });
    const basket = () => poly(context, TL[0], TL[1], TR[0], TR[1], BR[0], BR[1], BL[0], BL[1]);
    solid(context, RED, basket);
    inside(context, basket, () => line({ context, color: DEEP_RED, width: 3.5, path:  () =>
    {
        for (const item of [0.25, 0.5, 0.75])
        {
            context.moveTo(TL[0] + (TR[0] - TL[0]) * item, TL[1]);
            context.lineTo(BL[0] + (BR[0] - BL[0]) * item, BL[1]);
        }

        context.moveTo(-50, -7);
        context.lineTo(50, -7);
    } }));
    context.beginPath();
    basket();
    context.stroke();

    // the wheels, evenly under the rail
    for (const x of [back(24) + 8, BR[0] - 8])
    {
        solid(context, NIGHT, () => dot({ context, x, y: 34, radius: 8 }));
        flat(context, STEEL, () => dot({ context, x, y: 34, radius: 3 }));
    }

    context.restore();
}

function talk(context: Ctx)
{
    const loser   = -44;
    const  right  = 44;
    const  time   = -36;
    const  end    = 22;
    const  radius = 20;
    solid(context, CREAM, () =>
    {
        context.moveTo(loser + radius, time);
        context.arcTo(right, time, right, end, radius);
        context.arcTo(right, end, loser, end, radius);
        // along the bottom to the tail, out to its tip and back
        context.lineTo(-6, end);
        context.quadraticCurveTo(-14, 36, -36, 44);
        context.quadraticCurveTo(-24, 34, -22, end);
        context.arcTo(loser, end, loser, time, radius);
        context.arcTo(loser, time, right, time, radius);
        context.closePath();
    });
    flat(context, INK, () =>
    {
        dot({ context, x: -18, y: -7, radius: 5.5 });
        dot({ context, x: 0, y: -7, radius: 5.5 });
        dot({ context, x: 18, y: -7, radius: 5.5 });
    });
    flat(context, SHINE, () => oval({ context, x: -26, y: -25, rx: 9, ry: 4, rot: -0.2 }));
}

function shield(context: Ctx)
{
    const path = () =>
    {
        context.moveTo(0, -44);
        context.quadraticCurveTo(20, -34, 40, -34);
        context.lineTo(40, -6);
        context.quadraticCurveTo(38, 28, 0, 46);
        context.quadraticCurveTo(-38, 28, -40, -6);
        context.lineTo(-40, -34);
        context.quadraticCurveTo(-20, -34, 0, -44);
        context.closePath();
    };

    solid(context, BLUE, path);
    inside(context, path, () => flat(context, SKY, () => context.rect(-50, -50, 50, 100)));
    // the outline again, over the lighter half
    context.beginPath();
    path();
    context.stroke();
    bar({ context, color: GOLD, width: 8, path:  () =>
    {
        context.moveTo(-18, 0);
        context.lineTo(-5, 14);
        context.lineTo(20, -14);
    } });
    flat(context, SHINE, () => oval({ context, x: -24, y: -24, rx: 8, ry: 4, rot: -0.4 }));
}

export const HUD: Record<string, Drawing> = {
    '⚙': gear, '🏆': trophy, '🔊': loud, '🔇': muted, '☁': cloud, '✨': sparkles, '🕹': joystick,
    '👕': tshirt, '🎲': die, '🐞': ladybird, '🖍': crayon, '🗑': bin, '🛒': trolley, '💬': talk,
    '🛡': shield,
};
