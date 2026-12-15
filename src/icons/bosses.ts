import {
    type Ctx, type Drawing, BLUE, CREAM, DEEP_RED, GOLD, INK, NIGHT, SKIN, TAU,
    bar, blob, box, dot, flat, inside, line, oval, poly, solid,
} from './kit';

const DOBU_STEP_COUNT       = 7;
const SAMEHADA_STEP_COUNT   = 7;
const SAMEHADA_STEP_COUNT_2 = 6;

const COUNTERCLOCKWISE = true;

export const FACE = {
    octopus: '', crab: '', catfish: '', shark: '', puffer: '', practice: '',
} as const;

const SCAR = '#F3D3CB';

// ---------- the set's shared parts ----------

function brow({ context, scale, x, y, rx, ry }: { context: Ctx; scale: number; x: number; y: number; rx: number; ry: number })
{
    solid(context, INK, () => poly(context,
        scale * (x + rx * 1.25), y - ry * 1.15,
        scale * (x - rx * 1.2), y - ry * 0.35,
        scale * (x - rx * 1.2), y + ry * 0.2,
        scale * (x + rx * 1.15), y - ry * 0.55));
}

function glare({ context, scale, x, y, rx, ry, iris = '#fff' }: { context: Ctx; scale: number; x: number; y: number; rx: number; ry: number; iris?: string })
{
    solid(context, iris, () => oval({ context, x: scale * x, y, rx, ry }));
    flat(context, INK, () => dot({ context, x: scale * (x - rx * 0.25), y: y + ry * 0.2, radius: Math.min(rx, ry) * 0.5 }));
    brow({ context, scale, x, y, rx, ry });
}

function grit({ context, x0, x1, y, height, count, bow = 6 }: { context: Ctx; x0: number; x1: number; y: number; height: number; count: number; bow?: number })
{
    const mid = (x0 + x1) / 2;

    const shape = () =>
    {
        context.moveTo(x0, y + bow);
        context.quadraticCurveTo(mid, y - bow, x1, y + bow);
        context.lineTo(x1, y + bow + height * 0.6);
        context.quadraticCurveTo(mid, y - bow + height * 1.1, x0, y + bow + height * 0.6);
        context.closePath();
    };

    solid(context, CREAM, shape);
    line({ context, color: INK, width: 2.5, path:  () =>
    {
        context.moveTo(x0 + 2, y + bow + height * 0.3);
        context.quadraticCurveTo(mid, y - bow + height * 0.55, x1 - 2, y + bow + height * 0.3);

        for (let i = 1; i < count; i++)
        {
            const x    = x0 + ((x1 - x0) * i) / count;
            const time = (x - mid) / ((x1 - x0) / 2);
            const top  = y - bow + bow * 2 * time * time;
            context.moveTo(x, top + 1);
            context.lineTo(x, top + height * 0.85);
        }
    } });
}

function scar(context: Ctx, [x0, y0, cx, cy, x1, y1]: number[], ts: number[])
{
    line({ context, color: SCAR, width: 4.5, path:  () =>
    {
        context.moveTo(x0, y0);
        context.quadraticCurveTo(cx, cy, x1, y1);
    } });
    line({ context, color: SCAR, width: 3, path:  () =>
    {
        for (const time of ts)
        {
            const progress = 1 - time;
            const x        = progress * progress * x0 + 2 * progress * time * cx + time * time * x1;
            const y        = progress * progress * y0 + 2 * progress * time * cy + time * time * y1;
            const dx       = 2 * progress * (cx - x0) + 2 * time * (x1 - cx);
            const dy       = 2 * progress * (cy - y0) + 2 * time * (y1 - cy);
            const distance = Math.hypot(dx, dy);
            const nx       = (-dy / distance) * 4.5;
            const ny       = (dx / distance) * 4.5;
            context.moveTo(x - nx, y - ny);
            context.lineTo(x + nx, y + ny);
        }
    } });
}

function whisker({ context, color, coordinates: [x0, y0, ax, ay, bx, by, x1, y1], w0, w1, paint = solid }: { context: Ctx; color: string; coordinates: number[]; w0: number; w1: number; paint?: (context: Ctx, color: string, path: () => void) => void })
{
    const count            = 16;
    const left: number[]   = [];
    const radius: number[] = [];

    for (let i = 0; i <= count; i++)
    {
        const time     = i / count;
        const progress = 1 - time;
        const x        = progress * progress * progress * x0 + 3 * progress * progress * time * ax + 3 * progress * time * time * bx + time * time * time * x1;
        const y        = progress * progress * progress * y0 + 3 * progress * progress * time * ay + 3 * progress * time * time * by + time * time * time * y1;
        const dx       = 3 * progress * progress * (ax - x0) + 6 * progress * time * (bx - ax) + 3 * time * time * (x1 - bx);
        const dy       = 3 * progress * progress * (ay - y0) + 6 * progress * time * (by - ay) + 3 * time * time * (y1 - by);
        const distance = Math.hypot(dx, dy) || 1;
        const width    = (w0 + (w1 - w0) * time) / 2;
        left.push(x - (dy / distance) * width, y + (dx / distance) * width);
        radius.unshift(x + (dy / distance) * width, y - (dx / distance) * width);
    }

    paint(context, color, () => poly(context, ...left, ...radius));
}

// ---------- the bosses ----------

function hakkaku(context: Ctx)
{
    const SK = '#C9739F';
    const DK = '#9E5079';

    for (const [x0, cx, x1, factor] of [[-22, -38, -30, -1], [-8, -16, -16, -1], [8, 16, 16, 1], [22, 38, 30, 1]])
    {
        bar({ context, color: SK, width: 12, path:  () =>
        {
            context.moveTo(x0, 6);
            context.quadraticCurveTo(cx, 24, x1, 33);
            context.quadraticCurveTo(x1 + factor * 4, 38, x1 + factor * 7, 32);
        } });
    }

    solid(context, SK, () =>
    {
        context.moveTo(-32, 16);
        context.bezierCurveTo(-42, -10, -35, -42, 0, -42);
        context.bezierCurveTo(35, -42, 42, -10, 32, 16);
        context.quadraticCurveTo(0, 30, -34, 16);
        context.closePath();
    });
    flat(context, DK, () =>
    {
        dot({ context, x: -18, y: -34, radius: 4.5 });
        dot({ context, x: -4, y: -39, radius: 3.5 });
        dot({ context, x: -27, y: -22, radius: 3.5 });
        dot({ context, x: 16, y: -33, radius: 3.5 });
    });

    // the eyes: gold, a thick bar of a pupil across the middle, the brow pressing down on them
    for (const scale of [-1, 1])
    {
        const x    = 15;
        const y    = -3;
        const rx   = 10.5;
        const ry   = 11;
        const ball = () => oval({ context, x: scale * x, y, rx, ry });
        solid(context, GOLD, ball);
        flat(context, INK, () => box({ context, x: scale * x - rx * 0.62, y: y + ry * 0.22, width: rx * 1.24, height: ry * 0.4, radius: ry * 0.2 }));
        brow({ context, scale, x, y, rx, ry });
    }

    grit({ context, x0: -15, x1: 15, y: 12, height: 10, count: 4, bow: 3 });
}

function yokobashiri(context: Ctx)
{
    const SH  = DEEP_RED;
    const TIP = '#F4E2C8';

    for (const scale of [-1, 1])
    {
        bar({ context, color: SH, width: 6, path:  () =>
        {
            context.moveTo(scale * 26, 14);
            context.lineTo(scale * 39, 17);
            context.lineTo(scale * 43, 31);
        } });
        bar({ context, color: SH, width: 6, path:  () =>
        {
            context.moveTo(scale * 20, 26);
            context.lineTo(scale * 31, 33);
            context.lineTo(scale * 33, 44);
        } });
    }

    // the arms up to the claws: the right one heavier
    bar({ context, color: SH, width: 8, path:  () =>
    {
        context.moveTo(-22, 6);
        context.lineTo(-31, -16);
    } });
    bar({ context, color: SH, width: 10, path:  () =>
    {
        context.moveTo(22, 6);
        context.lineTo(30, -14);
    } });
    // a claw: a round palm with its two fingers open at the top, the gap turned in towards the face
    const claw = ({ x, y, radius, a0, a1 }: { x: number; y: number; radius: number; a0: number; a1: number }) => solid(context, SH, () =>
    {
        context.moveTo(x, y - radius * 0.1);
        context.arc(x, y, radius, a1, a0 + TAU);
        context.closePath();
    });
    claw({ x: -33, y: -29, radius: 12, a0: -Math.PI / 2 - 0.05, a1: -Math.PI / 2 + 0.45 });
    claw({ x: 31, y: -28, radius: 16, a0: -Math.PI / 2 - 0.5, a1: -Math.PI / 2 + 0.05 });
    flat(context, TIP, () =>
    {
        dot({ context, x: 24, y: -41, radius: 3 });
        dot({ context, x: 33, y: -42, radius: 3 });
        dot({ context, x: -36, y: -39, radius: 2.5 });
        dot({ context, x: -28, y: -39, radius: 2.5 });
    });

    const RX = 34;
    const RY = 22;
    const CY = 14;
    const at = (angle: number) => [Math.cos(angle) * RX, CY + Math.sin(angle) * RY];
    type Bump = [number, number, () => void];
    const bumps: Bump[] = [];

    drawBumps();

    grit({ context, x0: -14, x1: 14, y: 16, height: 10, count: 4, bow: 3 });

    function drawBumps()
    {
        for (const time of [0.5, 0.95, 1.4])
        {
            for (const scale2 of [-1, 1])
            {
                const angle    = -Math.PI / 2 + scale2 * time;
                const [px, py] = at(angle);
                const nx       = Math.cos(angle) * RY;
                const ny       = Math.sin(angle) * RX;
                const nl       = Math.hypot(nx, ny);
                const distance = 5.5 / Math.hypot(Math.sin(angle) * RX, Math.cos(angle) * RY);
                bumps.push([angle - distance, angle + distance, () => context.lineTo(px + (nx / nl) * 9, py + (ny / nl) * 9)]);
            }
        }

        for (const scale3 of [-1, 1])
        {
            const x0 = scale3 * 8 - 2.5;
            const x1 = scale3 * 8 + 2.5;
            bumps.push([-Math.acos(x0 / RX), -Math.acos(x1 / RX), () =>
            {
                context.lineTo(x0, -11.5);
                context.arc(scale3 * 8, -11.5, 2.5, Math.PI, TAU);
            }]);
        }

        bumps.sort((bump, bump2) => bump[0] - bump2[0]);
        solid(context, SH, () =>
        {
            // round from the bottom, so every bump (all on the top half) falls inside one turn
            let first = Math.PI / 2;
            context.moveTo(...(at(first) as [number, number]));

            for (const [a0, a1, tip] of bumps)
            {
                if (a0 + TAU > first)
                {
                    context.ellipse(0, CY, RX, RY, 0, first, a0 + TAU);
                } // spikes side by side can meet at the base

                tip();
                context.lineTo(...(at(a1) as [number, number]));
                first = a1 + TAU;
            }

            context.ellipse(0, CY, RX, RY, 0, first, Math.PI / 2 + TAU);
            context.closePath();
        });

        for (const scale4 of [-1, 1])
        {
            glare({ context, scale: scale4, x: 8.5, y: -15, rx: 7, ry: 6.5 });
        }
    }
}

function dobu(context: Ctx)
{
    const SK    = '#6B6748';
    const DK    = '#4C4931';
    const UNDER = '#CFC29C';
    // the low fin down his back, behind his head, and his side fins
    solid(context, DK, () =>
    {
        context.moveTo(-12, -24);
        context.quadraticCurveTo(-4, -40, 10, -38);
        context.quadraticCurveTo(8, -30, 12, -24);
        context.closePath();
    });

    for (const scale of [-1, 1])
    {
        solid(context, DK, () =>
        {
            context.moveTo(scale * 30, 8);
            context.quadraticCurveTo(scale * 46, 14, scale * 46, 30);
            context.quadraticCurveTo(scale * 36, 26, scale * 24, 18);
            context.closePath();
        });
    }

    // the head: broad, flat on top, widest at the jaw
    const head = () =>
    {
        context.moveTo(-38, -4);
        context.bezierCurveTo(-38, -24, -30, -30, 0, -30);
        context.bezierCurveTo(30, -30, 38, -24, 38, -4);
        context.bezierCurveTo(38, 12, 24, 20, 0, 20);
        context.bezierCurveTo(-24, 20, -38, 12, -38, -4);
        context.closePath();
    };

    solid(context, SK, head);
    inside(context, head, () =>
    {
        flat(context, UNDER, () => oval({ context, x: 0, y: 22, rx: 32, ry: 10 }));
        flat(context, DK, () =>
        {
            dot({ context, x: -8, y: -23, radius: 3.5 });
            dot({ context, x: 8, y: -25, radius: 3 });
            dot({ context, x: 0, y: -16, radius: 2.5 });
        });
    });
    context.beginPath();
    head();
    context.stroke();
    // the mouth from ear to ear, down at the corners, pale lips drawn back off a row of small teeth
    solid(context, UNDER, () =>
    {
        context.moveTo(-33, 4);
        context.quadraticCurveTo(0, -18, 33, 4);
        context.quadraticCurveTo(0, 28, -33, 4);
        context.closePath();
    });
    solid(context, '#2A1E1A', () =>
    {
        context.moveTo(-25, 4);
        context.quadraticCurveTo(0, -6, 25, 4);
        context.quadraticCurveTo(0, 14, -25, 4);
        context.closePath();
    });
    flat(context, CREAM, () =>
    {
        for (let i = 0; i < DOBU_STEP_COUNT; i++)
        {
            const x    = -15 + i * 5;
            const time = x / 25;
            const y    = 4 - 5 * (1 - time * time) + 1;
            context.moveTo(x - 2.5, y - 1);
            context.lineTo(x, y + 4);
            context.lineTo(x + 2.5, y - 1);
            context.closePath();
        }
    });

    // the long whiskers from the corners of his lips, out over his cheeks and drooping
    for (const scale2 of [-1, 1])
    {
        whisker({ context, color: UNDER, coordinates: [scale2 * 29, 3, scale2 * 50, -6, scale2 * 36, 30, scale2 * 48, 42], w0: 10, w1: 4.5 });
    }

    for (const scale3 of [-1, 1])
    {
        glare({ context, scale: scale3, x: 21, y: -15, rx: 6.5, ry: 6, iris: GOLD });
    }
}

function samehada(context: Ctx)
{
    const SK    = '#6F88A0';
    const DK    = '#4F6575';
    const UNDER = '#EEF0F0';
    // the fin on his back behind his head, a bite out of its edge
    solid(context, DK, () =>
    {
        context.moveTo(-6, -24);
        context.lineTo(4, -48);
        context.lineTo(9, -40);
        context.quadraticCurveTo(5, -36, 11, -32);
        context.lineTo(16, -24);
        context.closePath();
    });

    // the pectoral fins out to the sides
    drawHead();

    // the jaws, gaping, a row of teeth top and bottom
    const mouth = () =>
    {
        context.moveTo(-28, 6);
        context.quadraticCurveTo(0, -4, 28, 6);
        context.quadraticCurveTo(26, 38, 0, 38);
        context.quadraticCurveTo(-26, 38, -28, 6);
        context.closePath();
    };

    solid(context, '#5A1E26', mouth);
    inside(context, mouth, () =>
    {
        flat(context, '#fff', () =>
        {
            for (let i = 0; i < SAMEHADA_STEP_COUNT; i++)
            {
                const x = -24 + i * 8;
                const y = 2 + Math.abs(x) * 0.12 + 1;
                context.moveTo(x - 4.5, y);
                context.lineTo(x, y + 11);
                context.lineTo(x + 4.5, y);
                context.closePath();
            }

            for (let i = 0; i < SAMEHADA_STEP_COUNT_2; i++)
            {
                const x = -20 + i * 8;
                const y = 40 - Math.abs(x) * 0.25;
                context.moveTo(x - 4, y);
                context.lineTo(x, y - 10);
                context.lineTo(x + 4, y);
                context.closePath();
            }
        });
    });
    context.beginPath();
    mouth();
    context.stroke();

    for (const scale3 of [-1, 1])
    {
        glare({ context, scale: scale3, x: 20, y: -14, rx: 8, ry: 6.5 });
    }

    inside(context, () =>
    {
        context.rect(-50, -50, 100, 100);
        context.moveTo(28, -14);
        context.ellipse(20, -14, 8, 6.5, 0, 0, TAU, COUNTERCLOCKWISE); // the eye's white, left out…
        poly(context, 29.2, -15.6, 10.4, -10.7, 10.4, -16.3, 30, -21.5);
    }, () => scar(context, [13, -31, 25, -19, 27, -1], [0.16, 0.87]));

    function drawHead()
    {
        for (const scale of [-1, 1])
        {
            solid(context, DK, () => poly(context, scale * 30, 14, scale * 48, 32, scale * 26, 28));
        }

        const head = () =>
        {
            context.moveTo(0, -36);
            context.bezierCurveTo(30, -36, 42, -12, 40, 10);
            context.bezierCurveTo(38, 34, 20, 42, 0, 42);
            context.bezierCurveTo(-20, 42, -38, 34, -40, 10);
            context.bezierCurveTo(-42, -12, -30, -36, 0, -36);
            context.closePath();
        };

        solid(context, SK, head);
        inside(context, head, () => flat(context, UNDER, () => oval({ context, x: 0, y: 32, rx: 38, ry: 20 })));
        context.beginPath();
        head();
        context.stroke();

        for (const scale2 of [-1, 1])
        {
            line({ context, color: DK, width: 2.5, path:  () =>
            {
                for (const x of [33, 37])
                {
                    context.moveTo(scale2 * x, -4);
                    context.lineTo(scale2 * (x - 1), 10);
                }
            } });
        }
    }
}

function fukure(context: Ctx)
{
    const SK    = '#8E8358';
    const UNDER = '#F2EEE2';
    const IRIS  = '#E8C640';
    const cy    = 2;
    const right = 32;
    const count = 12;

    const ball = () =>
    {
        dot({ context, x: 0, y: cy, radius: right });

        for (let i = 0; i < count; i++)
        {
            const angle  = (i / count) * TAU - Math.PI / 2;
            const second = 0.2;
            const at     = (time: number, radius: number) => [Math.cos(angle + time) * radius, cy + Math.sin(angle + time) * radius];
            poly(context, ...at(-second, right - 3), ...at(0, 46), ...at(second, right - 3));
        }
    };

    blob(context, SK, ball);
    inside(context, ball, () =>
    {
        flat(context, UNDER, () => oval({ context, x: 0, y: cy + 30, rx: 27, ry: 13 }));
        flat(context, '#2A2116', () =>
        {
            dot({ context, x: -16, y: -20, radius: 2.8 });
            dot({ context, x: 0, y: -24, radius: 2.8 });
            dot({ context, x: 16, y: -20, radius: 2.8 });
        });
    });

    // the eyes, and thin brows slanting down to the middle just over them, clear of the pupils
    for (const scale of [-1, 1])
    {
        const x  = 14;
        const y  = -3;
        const rx = 10.5;
        const ry = 9.5;
        solid(context, IRIS, () => oval({ context, x: scale * x, y, rx, ry }));
        flat(context, INK, () => dot({ context, x: scale * (x - rx * 0.25), y: y + ry * 0.2, radius: ry * 0.5 }));
        solid(context, INK, () => poly(context, scale * 1.5, -10, scale * 27.5, -17.5, scale * 26.5, -14, scale * 2, -7));
    }

    grit({ context, x0: -17, x1: 17, y: 17, height: 12, count: 4, bow: 4 });
}

function sparring(context: Ctx)
{
    const PAD   = BLUE;
    const SEAM  = '#24447A';
    const MOUTH = '#5A1E26';
    const cy    = 8;
    const face  = () => oval({ context, x: 0, y: cy, rx: 37, ry: 36 });
    solid(context, SKIN, face);
    inside(context, face, () =>
    {
    // his hair, slicked back, its line low on his brow and down his cheeks
        flat(context, NIGHT, () =>
        {
            context.moveTo(-44, cy - 50);
            context.lineTo(44, cy - 50);
            context.lineTo(44, cy + 4);
            context.lineTo(31, cy + 4);
            context.quadraticCurveTo(30, cy - 11, 20, cy - 12);
            context.quadraticCurveTo(0, cy - 8, -20, cy - 12);
            context.quadraticCurveTo(-30, cy - 11, -31, cy + 4);
            context.lineTo(-44, cy + 4);
            context.closePath();
        });
        flat(context, 'rgba(255,255,255,.3)', () => oval({ context, x: -16, y: cy - 31, rx: 7, ry: 2.6, rot: -0.35 }));
    });
    context.beginPath();
    face();
    context.stroke();
    // his topknot, folded forward on the crown
    solid(context, NIGHT, () => oval({ context, x: 0, y: cy - 39, rx: 11, ry: 6.5 }));
    flat(context, 'rgba(255,255,255,.3)', () => oval({ context, x: -4, y: cy - 41, rx: 4, ry: 1.8, rot: -0.2 }));
    // the head guard: a padded band round his forehead and pads over his ears
    solid(context, PAD, () => box({ context, x: -33, y: cy - 26, width: 66, height: 9, radius: 4.5 }));

    drawGrin();

    function drawGrin()
    {
        for (const scale of [-1, 1])
        {
            solid(context, PAD, () => oval({ context, x: scale * 38, y: cy + 2, rx: 8, ry: 11 }));
        }

        line({ context, color: SEAM, width: 2.5, path:  () =>
        {
            for (const x of [-13, 13])
            {
                context.moveTo(x, cy - 23.5);
                context.lineTo(x, cy - 19.5);
            }
        } });

        // set brows, eyes, a grin and rosy cheeks
        for (const scale2 of [-1, 1])
        {
            line({ context, color: INK, width: 5, path:  () =>
            {
                context.moveTo(scale2 * 21, cy - 5);
                context.lineTo(scale2 * 8, cy - 2);
            } });
            flat(context, INK, () => dot({ context, x: scale2 * 13, y: cy + 5, radius: 4.5 }));
            flat(context, 'rgba(229,72,77,.35)', () => dot({ context, x: scale2 * 24, y: cy + 16, radius: 6 }));
        }

        const grin = () =>
        {
            context.moveTo(-14, cy + 15);
            context.quadraticCurveTo(0, cy + 18, 14, cy + 15);
            context.quadraticCurveTo(12, cy + 30, 0, cy + 30);
            context.quadraticCurveTo(-12, cy + 30, -14, cy + 15);
            context.closePath();
        };

        solid(context, MOUTH, grin);
        inside(context, grin, () => flat(context, CREAM, () => box({ context, x: -16, y: cy + 12, width: 32, height: 8.5, radius: 2 })));
        context.beginPath();
        grin();
        context.stroke();
    }
}

export const BOSS: Record<string, Drawing> = {
    [FACE.octopus]:  hakkaku,
    [FACE.crab]:     yokobashiri,
    [FACE.catfish]:  dobu,
    [FACE.shark]:    samehada,
    [FACE.puffer]:   fukure,
    [FACE.practice]: sparring,
};
