import {
    type Ctx, type Drawing, CREAM, DARK_WOOD, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, INK, NIGHT, RED, STEEL, TAU,
    bar, box, dot, drum, flat, heartPath, inside, line, oval, poly, solid,
} from './kit';

const STAR_STEP_COUNT  = 10;
const TICKET_Y_LIMIT   = 17;
const PATH_STEP_COUNT  = 5;
const TAIKO_STEP_COUNT = 8;
const FLAG_STEP_COUNT  = 24;

const COUNTERCLOCKWISE = true;

function star({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number })
{
    for (let i = 0; i < STAR_STEP_COUNT; i++)
    {
        const angle  = -Math.PI / 2 + (i * Math.PI) / 5;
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

function cards(context: Ctx)
{
    context.save();
    context.translate(-12, -3);
    context.rotate(-0.24);
    solid(context, RED, () => box({ context, x: -24, y: -34, width: 48, height: 68, radius: 6 }));
    line({ context, color: '#F7A3A6', width: 3, path: () => box({ context, x: -16, y: -26, width: 32, height: 52, radius: 3 }) });
    context.restore();
    context.save();
    context.translate(11, 4);
    context.rotate(0.16);
    solid(context, CREAM, () => box({ context, x: -24, y: -34, width: 48, height: 68, radius: 6 }));
    // the spade: a heart upside down, on a little stem
    flat(context, NIGHT, () =>
    {
        context.save();
        context.translate(1, 0);
        context.scale(0.38, -0.38);
        heartPath(context);
        context.restore();
        poly(context, 1, 4, -7, 20, 9, 20);
    });
    // the A in the corner, as strokes
    line({ context, color: RED, width: 3.5, path:  () =>
    {
        context.moveTo(-18, -16);
        context.lineTo(-13, -28);
        context.lineTo(-8, -16);
        context.moveTo(-16, -20);
        context.lineTo(-10, -20);
    } });
    context.restore();
}

function rouletteWheel(context: Ctx)
{
    const y  = 0;
    const rx = 46;
    const ry = 30;
    drum({ context, x: 0, top: y, rx, ry, height: 10, side: DARK_WOOD, lid: '#8A5A3B' });
    context.save();
    context.translate(0, y);
    context.scale(1, ry / rx);
    const count = 12;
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
            context.arc(0, 0, 39, i * seg - seg / 2, i * seg + seg / 2);
            context.closePath();
        });
    }

    context.restore();
    solid(context, '#C3875D', () => oval({ context, x: 0, y, rx: 19, ry: 12.5 }));
    solid(context, GOLD, () =>
    {
        context.moveTo(-8, y + 2);
        context.lineTo(-3, y - 24);
        context.lineTo(3, y - 24);
        context.lineTo(8, y + 2);
        context.quadraticCurveTo(0, y + 6, -8, y + 2);
    });
    solid(context, GOLD, () => dot({ context, x: 0, y: y - 28, radius: 7 }));
    flat(context, 'rgba(255,255,255,.5)', () => dot({ context, x: -2.5, y: y - 30.5, radius: 2.5 }));
    solid(context, '#fff', () => dot({ context, x: 27, y: y + 16, radius: 6 }));
}

function slotMachine(context: Ctx)
{
    bar({ context, color: STEEL, width: 5, path:  () =>
    {
        context.moveTo(26, 8);
        context.lineTo(38, 8);
        context.lineTo(38, -18);
    } });
    solid(context, RED, () => dot({ context, x: 38, y: -25, radius: 8 }));
    solid(context, GOLD, () => box({ context, x: -44, y: -44, width: 70, height: 86, radius: 16 }));
    flat(context, 'rgba(255,255,255,.45)', () => box({ context, x: -33, y: -37, width: 30, height: 7, radius: 3.5 }));
    solid(context, CREAM, () => box({ context, x: -40, y: -23, width: 62, height: 34, radius: 5 }));
    line({ context, color: INK, width: 3.5, path:  () =>
    {
        for (const x of [-19.5, 1.5])
        {
            context.moveTo(x, -21);
            context.lineTo(x, 9);
        }
    } });

    for (const x of [-30, -9, 12])
    {
        line({ context, color: RED, width: 5, path: () => seven(context, x, -6) });
    }

    solid(context, DEEP_GOLD, () => box({ context, x: -46, y: 30, width: 74, height: 14, radius: 6 }));
    flat(context, NIGHT, () => box({ context, x: -24, y: 18, width: 30, height: 6, radius: 3 }));
}

function seven(context: Ctx, x: number, y: number)
{
    context.moveTo(x - 5, y - 9);
    context.lineTo(x + 5, y - 9);
    context.lineTo(x - 2, y + 9);
}

function ticket(context: Ctx)
{
    context.save();
    context.rotate(-0.32);

    const body = () =>
    {
        context.moveTo(-41, -23);
        context.lineTo(41, -23);
        context.lineTo(41, -8);
        context.arc(41, 0, 8, -Math.PI / 2, Math.PI / 2, COUNTERCLOCKWISE);
        context.lineTo(41, 23);
        context.lineTo(-41, 23);
        context.lineTo(-41, 8);
        context.arc(-41, 0, 8, Math.PI / 2, -Math.PI / 2, COUNTERCLOCKWISE);
        context.closePath();
    };

    solid(context, RED, body);
    inside(context, body, () => flat(context, DEEP_RED, () => context.rect(18, -30, 30, 60)));
    flat(context, CREAM, () =>
    {
        for (let y = -17; y <= TICKET_Y_LIMIT; y += 8.5)
        {
            dot({ context, x: 18, y, radius: 2.5 });
        }
    });
    context.beginPath();
    body();
    context.stroke();
    solid(context, GOLD, () => star({ context, x: -10, y: 1, radius: 16 }));
    flat(context, 'rgba(255,255,255,.35)', () => box({ context, x: -34, y: -17, width: 16, height: 5, radius: 2.5 }));
    context.restore();
}

function gem(context: Ctx)
{
    const loser    = '#C4ECF8';
    const matrix   = '#7FD0EE';
    const distance = '#3E9CC4';
    const shape    = () => poly(context, -22, -32, 22, -32, 44, -10, 0, 38, -44, -10);
    solid(context, matrix, shape);
    inside(context, shape, () =>
    {
        flat(context, loser, () =>
        {
            poly(context, -22, -32, 22, -32, 13, -10, -13, -10);
        });
        flat(context, distance, () =>
        {
            poly(context, 13, -10, 44, -10, 0, 38);
            poly(context, 22, -32, 44, -10, 13, -10);
        });
    });
    line({ context, color: distance, width: 2.5, path:  () =>
    {
        context.moveTo(-44, -10);
        context.lineTo(44, -10);
        context.moveTo(-13, -10);
        context.lineTo(0, 38);
    } });
    context.beginPath();
    shape();
    context.stroke();
    flat(context, 'rgba(255,255,255,.6)', () => poly(context, -24, -24, -16, -24, -26, -14, -34, -14));
}

function moneyBag(context: Ctx)
{
    const BAG      = '#D8B074';
    const BAG_DEEP = '#B08648';
    solid(context, BAG, () => poly(context, -12, -24, -26, -44, -8, -36, 0, -46, 8, -36, 26, -44, 12, -24));

    const body = () =>
    {
        context.moveTo(-12, -24);
        context.bezierCurveTo(-52, -4, -50, 44, 0, 44);
        context.bezierCurveTo(50, 44, 52, -4, 12, -24);
        context.closePath();
    };

    solid(context, BAG, body);
    inside(context, body, () => flat(context, BAG_DEEP, () => oval({ context, x: 18, y: 40, rx: 34, ry: 14 })));
    context.beginPath();
    body();
    context.stroke();
    solid(context, DARK_WOOD, () => box({ context, x: -17, y: -28, width: 34, height: 9, radius: 4 }));
    line({ context, color: DEEP_GREEN, width: 6, path:  () =>
    {
        context.moveTo(11, 2);
        context.bezierCurveTo(6, -6, -12, -4, -11, 6);
        context.bezierCurveTo(-10, 14, 11, 12, 11, 22);
        context.bezierCurveTo(11, 32, -8, 33, -12, 24);
        context.moveTo(0, -6);
        context.lineTo(0, 34);
    } });
    flat(context, 'rgba(255,255,255,.35)', () => oval({ context, x: -24, y: 0, rx: 6, ry: 12, rot: 0.3 }));
}

function shark(context: Ctx)
{
    const state  = '#6E8798';
    const S_DEEP = '#4F6575';
    context.save();
    context.translate(-1, 3);
    context.rotate(-0.1);
    // the dorsal fin, tall and thick
    solid(context, S_DEEP, () =>
    {
        context.moveTo(-14, -18);
        context.quadraticCurveTo(-4, -34, 4, -46);
        context.quadraticCurveTo(10, -30, 18, -19);
        context.closePath();
    });

    const body = () =>
    {
        context.moveTo(45, -2);
        context.quadraticCurveTo(40, -26, 8, -24);
        context.quadraticCurveTo(-18, -21, -30, -6);
        context.lineTo(-46, -30);
        context.lineTo(-38, 0);
        context.lineTo(-46, 26);
        context.lineTo(-29, 7);
        context.quadraticCurveTo(-6, 27, 22, 24);
        context.quadraticCurveTo(42, 19, 45, -2);
        context.closePath();
    };

    solid(context, state, body);
    inside(context, body, () => flat(context, CREAM, () => oval({ context, x: 8, y: 30, rx: 36, ry: 11 })));
    context.beginPath();
    body();
    context.stroke();
    // the pectoral fin, broad
    solid(context, S_DEEP, () =>
    {
        context.moveTo(-6, 13);
        context.quadraticCurveTo(-14, 30, -20, 40);
        context.quadraticCurveTo(2, 34, 16, 19);
        context.closePath();
    });
    // the grin: a wide white band, one bold zigzag of teeth through it
    solid(context, '#fff', () =>
    {
        context.moveTo(44, 3);
        context.quadraticCurveTo(30, 9, 10, 7);
        context.quadraticCurveTo(28, 34, 44, 3);
        context.closePath();
    });
    line({ context, color: INK, width: 3.5, path:  () =>
    {
        context.moveTo(12, 9);

        for (let i = 1; i <= PATH_STEP_COUNT; i++)
        {
            const x = 12 + i * 6.2;
            context.lineTo(x, (i % 2 ? 18 : 9) - i * 0.9);
        }
    } });
    // one eye, narrowed under a heavy brow slanting down to the snout
    solid(context, '#fff', () =>
    {
        context.moveTo(11, -15);
        context.lineTo(35, -7);
        context.quadraticCurveTo(22, 12, 11, -15);
        context.closePath();
    });
    flat(context, INK, () => dot({ context, x: 26, y: -3, radius: 4 }));
    line({ context, color: INK, width: 6.5, path:  () =>
    {
        context.moveTo(8, -22);
        context.lineTo(38, -11);
    } });
    context.restore();
}

function bell(context: Ctx)
{
    bar({ context, color: DEEP_RED, width: 5, path:  () =>
    {
        context.moveTo(0, -46);
        context.lineTo(0, -34);
    } });
    solid(context, GOLD, () =>
    {
        context.moveTo(-34, 24);
        context.quadraticCurveTo(-30, -36, 0, -36);
        context.quadraticCurveTo(30, -36, 34, 24);
        context.closePath();
    });
    solid(context, DEEP_GOLD, () => box({ context, x: -40, y: 20, width: 80, height: 10, radius: 5 }));
    solid(context, NIGHT, () => dot({ context, x: 0, y: 36, radius: 7 }));
    flat(context, 'rgba(255,255,255,.4)', () => oval({ context, x: -14, y: -12, rx: 6, ry: 14, rot: 0.2 }));
}

function taiko(context: Ctx)
{
    const body = () =>
    {
        context.moveTo(-34, -14);
        context.quadraticCurveTo(-50, 8, -34, 30);
        context.ellipse(0, 30, 34, 10, 0, Math.PI, 0, COUNTERCLOCKWISE);
        context.quadraticCurveTo(50, 8, 34, -14);
        context.closePath();
    };

    solid(context, RED, body);
    inside(context, body, () => flat(context, DEEP_RED, () => oval({ context, x: 26, y: 8, rx: 14, ry: 40 })));
    context.beginPath();
    body();
    context.stroke();
    flat(context, NIGHT, () =>
    {
        for (let i = 0; i <= TAIKO_STEP_COUNT; i++)
        {
            const angle = (i / 8) * Math.PI;
            dot({ context, x: Math.cos(angle) * 36, y: -6 + Math.sin(angle) * 9, radius: 2.5 });
            dot({ context, x: Math.cos(angle) * 36, y: 22 + Math.sin(angle) * 9, radius: 2.5 });
        }
    });
    solid(context, CREAM, () => oval({ context, x: 0, y: -14, rx: 34, ry: 10 }));
    bar({ context, color: '#C3875D', width: 6, path:  () =>
    {
        context.moveTo(-38, -42);
        context.lineTo(18, -12);
        context.moveTo(38, -42);
        context.lineTo(-18, -12);
    } });
}

function shrineGate(context: Ctx)
{
    const STONE      = '#A9B4BC';
    const STONE_DEEP = '#8996A0';

    for (const scale2 of [-1, 1])
    {
        solid(context, STONE, () => poly(context, scale2 * 19, -30, scale2 * 29, -30, scale2 * 34, 38, scale2 * 21, 38));
        solid(context, NIGHT, () => box({ context, x: scale2 * 27.5 - 9, y: 36, width: 18, height: 7, radius: 2 }));
    }

    solid(context, GOLD, () => box({ context, x: -9, y: -32, width: 18, height: 22, radius: 3 }));
    flat(context, DEEP_GOLD, () => box({ context, x: -4, y: -27, width: 8, height: 12, radius: 1.5 }));
    solid(context, STONE, () => context.rect(-42, -14, 84, 9));
    solid(context, STONE_DEEP, () =>
    {
        context.moveTo(-42, -36);
        context.quadraticCurveTo(0, -30, 42, -36);
        context.lineTo(42, -28);
        context.quadraticCurveTo(0, -22, -42, -28);
        context.closePath();
    });
    solid(context, NIGHT, () =>
    {
        context.moveTo(-48, -47);
        context.quadraticCurveTo(0, -36, 48, -47);
        context.lineTo(45, -37);
        context.quadraticCurveTo(0, -30, -45, -37);
        context.closePath();
    });
}

function chequered(context: Ctx)
{
    const x0     = -30;
    const x1     = 44;
    const top    = -40;
    const height = 40;
    const cols   = 6;
    const rows   = 4;
    const wave   = (x: number) => -6 * Math.sin(((x - x0) / (x1 - x0)) * TAU);
    const at     = (x: number, factor: number) => top + wave(x) + factor * height;

    const flag = () =>
    {
        context.moveTo(x0, at(x0, 0));

        for (let i = 1; i <= FLAG_STEP_COUNT; i++)
        {
            const x = x0 + ((x1 - x0) * i) / 24;
            context.lineTo(x, at(x, 0));
        }

        for (let i = 24; i >= 0; i--)
        {
            const x = x0 + ((x1 - x0) * i) / 24;
            context.lineTo(x, at(x, 1));
        }

        context.closePath();
    };

    bar({ context, color: DARK_WOOD, width: 6, path:  () =>
    {
        context.moveTo(-36, -42);
        context.lineTo(-36, 44);
    } });
    solid(context, CREAM, flag);
    inside(context, flag, () => flat(context, NIGHT, () =>
    {
        const width = (x1 - x0) / cols;

        for (let i = 0; i < cols; i++)
        {
            for (let j = 0; j < rows; j++)
            {
                if ((i + j) % 2)
                {
                    continue;
                }

                const first  = x0 + i * width;
                const second = first + width;
                const point  = j / rows;
                const other  = (j + 1) / rows;
                poly(context, first, at(first, point), (first + second) / 2, at((first + second) / 2, point), second, at(second, point), second, at(second, other), (first + second) / 2, at((first + second) / 2, other), first, at(first, other));
            }
        }
    }));
    context.beginPath();
    flag();
    context.stroke();
    solid(context, GOLD, () => dot({ context, x: -36, y: -44, radius: 5 }));
}

function unlocked(context: Ctx)
{
    context.save();
    context.translate(0, 4);
    bar({ context, color: '#9AA7B0', width: 7, path:  () =>
    {
        context.moveTo(-14, -2);
        context.lineTo(-14, -30);
        context.arc(0, -30, 14, Math.PI, TAU);
        context.lineTo(14, -20);
    } });
    solid(context, GOLD, () => box({ context, x: -25, y: -6, width: 50, height: 42, radius: 8 }));
    flat(context, '#7A5A14', () =>
    {
        dot({ context, x: 0, y: 10, radius: 5.5 });
        context.rect(-2.5, 10, 5, 14);
    });
    context.restore();
}

export const CASINO: Record<string, Drawing> = {
    '🃏': cards, '🎡': rouletteWheel, '🎰': slotMachine, '🎟': ticket, '💎': gem, '💰': moneyBag, '🦈': shark, '🔔': bell,
    '🥁': taiko, '⛩': shrineGate, '🏁': chequered, '🔓': unlocked,
};
