import { type Ctx, type Drawing, BLUE, CREAM, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, GREEN, INK, NIGHT, OUT, PINK, RED, STEEL, TAU, bar, blob, box, dot, eye, flat, inside, line, oval, poly, solid } from './icons/kit';
import { HUD } from './icons/hud';
import { NATURE } from './icons/nature';
import { FOOD } from './icons/food';
import { CASINO } from './icons/casino';
import { PEOPLE } from './icons/people';
import { WORKS } from './icons/works';
import { ARCADE } from './icons/arcade';
import { BOSS } from './icons/bosses';
import { MR_FUGU_STEP_COUNT, NARUTO_STEP_COUNT, PATH_STEP_COUNT, PUFFER_STEP_COUNT, backpack, boot, brokenHeart, car, fish, pan, rice, rod, roulette, runner, scooter, sprig, takeout, target, upgrade } from './marketIcons';

export { fishIcon, boxIcon, riceIcon, sushiIcon } from './marketIcons';
import { along, angry, basket, farmer, knife, lantern, lock, meh, net, onigiri, parasol, prawn, present, seedling, sheaf, spine, spinePath, stool, tempura, torii } from './kitchenIcons';

function octopus(context: Ctx)
{
    const BACK = '#C0475E';
    const SUCK = '#F7B3C0';
    const leg  = ({ x, y, first, len, curl, width: width2 }: { x: number; y: number; first: number; len: number; curl: number; width: number }) => [spine({ x, y, first, len, curl, w0: width2, w1: 4, point: 2.5 }), spine({ x: -x, y, first: Math.PI - first, len, curl: -curl, w0: width2, w1: 4, point: 2.5 })];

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
                const other  = spine3[i];
                const [x, y] = along(other, 0, Math.sign(spine3[32].th - spine3[0].th) * other.w * 0.3);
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
    const DEEP  = '#E07A92';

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
    const cx    = 2;
    const cy    = 2;
    const right = 30;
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
            const angle  = (i / 11) * TAU - Math.PI / 2;
            const second = 0.25;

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
    const FISH   = '#E3B448';
    const HAT    = '#2E2B33';
    const SHADES = '#15181D';
    const SCAR   = '#B5364A';
    const cy     = 10;
    // spines all round, long and sharp, the ones on top hidden under the hat
    solid(context, '#F6E7B4', () =>
    {
        for (let i = 0; i < MR_FUGU_STEP_COUNT; i++)
        {
            const angle  = (i / 18) * TAU + 0.17;
            const second = 0.13;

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
            const x = 9 + 14 * factor;
            const y = -9 + 31 * factor;
            context.moveTo(x - 4, y + 2);
            context.lineTo(x + 4, y - 2);
        }
    } });

    // the shades, their tops slanting down to the middle: a glare
    applySolid();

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
}

function naruto(context: Ctx)
{
    solid(context, CREAM, () =>
    {
        for (let i = 0; i <= NARUTO_STEP_COUNT; i++)
        {
            const angle  = (i / 96) * TAU;
            const radius = 40 + 3 * Math.cos(angle * 12);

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
            const angle  = (i / 80) * 4 * Math.PI;
            const radius = 2 + angle * 2.3;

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
export const DRAWN                  = Object.keys(DRAWINGS);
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
