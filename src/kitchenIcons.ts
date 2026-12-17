import { type Ctx, CREAM, DARK_WOOD, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, GREEN, INK, NIGHT, RED, SKIN, STEEL, TAU, WOOD, bar, blob, box, dot, drum, flat, inside, leaf, line, oval, poly, solid } from './icons/kit';
import { CAP_PTS_COUNT, PATH_X_LIMIT, PATH_X_LIMIT_2, PATH_Y_LIMIT, SHEAF_STEP_COUNT } from './marketIcons';

export function net(context: Ctx)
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

export function torii(context: Ctx)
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

export function sheaf(context: Ctx)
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
        const angle  = Math.atan2(y - 10, x);
        const along  = [Math.cos(angle), Math.sin(angle)];
        const across = [-along[1], along[0]];

        for (let i = 0; i < SHEAF_STEP_COUNT; i++)
        {
            const scale2   = i % 2 ? 1 : -1;
            const distance = -i * 7;
            solid(context, GOLD, () => oval({ context, x: x + along[0] * distance + across[0] * scale2 * 5, y: y + along[1] * distance + across[1] * scale2 * 5, rx: 6, ry: 3.5, rot: angle + scale2 * 0.5 }));
        }
    }

    solid(context, DEEP_RED, () => box({ context, x: -9, y: 16, width: 18, height: 8, radius: 3 }));
}
// ---------- the restaurant's tiles ----------

export function stool(context: Ctx)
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

export function knife(context: Ctx)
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

export function farmer(context: Ctx)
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

export function basket(context: Ctx)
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

export function seedling(context: Ctx)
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

export function parasol(context: Ctx)
{
    bar({ context, color: DARK_WOOD, width: 5, path:  () =>
    {
        context.moveTo(0, -30);
        context.lineTo(0, 40);
    } });
    solid(context, NIGHT, () => oval({ context, x: 0, y: 42, rx: 14, ry: 4 }));
    const count  = 4;
    const width2 = 88 / count;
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

export function lantern(context: Ctx)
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

export function present(context: Ctx)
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

export function lock(context: Ctx)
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

export function meh(context: Ctx)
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

export function angry(context: Ctx)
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

export function spine({ x, y, first, len, curl, w0, w1, point = 2 }: { x: number; y: number; first: number; len: number; curl: number; w0: number; w1: number; point?: number }): Spine
{
    const count         = 32;
    const spine2: Spine = [];

    for (let i = 0; i <= count; i++)
    {
        const time = i / count;
        const th   = first + curl * time ** point;
        spine2.push({ x, y, th, w: (w0 + (w1 - w0) * time) / 2 });
        x += Math.cos(th) * len / count;
        y += Math.sin(th) * len / count;
    }

    return spine2;
}

export const along = (other: Spine[number], item: number, group: number) =>
    [other.x + Math.cos(other.th) * item - Math.sin(other.th) * group, other.y + Math.sin(other.th) * item + Math.cos(other.th) * group];

// Adds a spine's shape to the path, round at both ends, always wound the same way (so blob can join several).
export function spinePath(context: Ctx, spine2: Spine)
{
    const pts: number[][] = [];

    const cap = (other: Spine[number], from: number) =>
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
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[(i + 1) % pts.length];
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
        const [x0, y0] = place(2, 0);
        const [x1, y1] = place(16, 0);
        context.moveTo(x0, y0);
        context.lineTo(x1, y1);
    } });
}

export function tempura(context: Ctx)
{
    const spine2 = spine({ x: -30, y: 27, first: -0.15, len: 62, curl: -1.25, w0: 26, w1: 13, point: 1.2 });
    tailFan(context, spine2, 1.1);
    blob(context, '#F2B33D', () =>
    {
        spinePath(context, spine2);

        for (let i = 2; i < spine2.length - 2; i += 4)
        {
            const other  = spine2[i];
            const radius = 4 + (i % 8 ? 1.5 : 0);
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

export function onigiri(context: Ctx)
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

export function prawn(context: Ctx)
{
    const position = '#FF8A5C';
    const LIGHT    = '#FFD2BC';

    const spine2  = spine({ x: 10, y: -20, first: -2.62, len: 92, curl: -4.1, w0: 24, w1: 10, point: 1.25 });
    const height2 = spine2[0];
    tailFan(context, spine2, 0.8);
    solid(context, position, () => spinePath(context, spine2));
    line({ context, color: LIGHT, width: 3, path:  () =>
    {
        for (const i of [6, 11, 16, 21, 26])
        {
            const [x0, y0] = along(spine2[i], 0, spine2[i].w - 3);
            const [x1, y1] = along(spine2[i], 0, -spine2[i].w + 3);
            context.moveTo(x0, y0);
            context.lineTo(x1, y1);
        }
    } });
    // the head: its shell, the spike on its brow, an eye, and two feelers swept back up over its back
    const [hx, hy] = along(height2, -10, 0);
    solid(context, position, () =>
    {
        const [first, second]   = along(height2, -18, 6);
        const [distance, entry] = along(height2, -29, 4);
        const [item, group]     = along(height2, -18, 0);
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

function pointAt([x, y]: number[])
{
    return { x, y };
}
