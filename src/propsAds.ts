import { drawIcon } from './icons';
import { shade } from './kit';

export { twoMeshes, posterTape, flyerSheet, flyerStack, radioCrate, radioSet, bigPhone, phoneSnow, billboardFrame, billboardSnow, newsBox, newsSnow, bigTV, tvSnow, bloggerCamera, aFrame, aFrameSnow } from './adBoards';
import { OUTLINE, TAU, dot, flat, solid, starPath, type Ctx } from './adFurniture';

export { lanternTrim, ringStand, criticTable, criticChair, rack, tripod, tvCamera, studioLight, guidePedestal, flagPegs, rippled } from './adFurniture';

const OWN: Record<string, (context: Ctx) => void> = {

    '🐠': context =>
    {
        solid(context, '#F08A24', () =>
        {
            context.moveTo(-18, 0);
            context.lineTo(-46, -22);
            context.lineTo(-38, 0);
            context.lineTo(-46, 22);
            context.closePath();
        });
        solid(context, '#F08A24', () =>
        {
            context.moveTo(-14, -18);
            context.quadraticCurveTo(0, -46, 22, -20);
            context.closePath();
        });

        const body = () =>
        {
            context.moveTo(42, 0);
            context.ellipse(6, 0, 36, 26, 0, 0, TAU);
        };

        solid(context, '#F7D038', body);
        context.save();
        context.beginPath();
        body();
        context.clip();
        flat(context, '#2F6FD0', () =>
        {
            context.rect(-10, -30, 9, 60);
            context.rect(14, -30, 7, 60);
        });
        context.restore();
        context.beginPath();
        body();
        context.stroke();
        solid(context, '#FFFFFF', () => dot({ context, x: 26, y: -6, radius: 6.5 }));
        flat(context, OUTLINE, () => dot({ context, x: 28, y: -6, radius: 3.2 }));
    },

    '💗': context =>
    {
        solid(context, '#FF5C8A', () =>
        {
            context.moveTo(0, 38);
            context.bezierCurveTo(-30, 18, -46, 2, -46, -16);
            context.bezierCurveTo(-46, -34, -30, -42, -21, -42);
            context.bezierCurveTo(-9, -42, -2, -34, 0, -26);
            context.bezierCurveTo(2, -34, 9, -42, 21, -42);
            context.bezierCurveTo(30, -42, 46, -34, 46, -16);
            context.bezierCurveTo(46, 2, 30, 18, 0, 38);
            context.closePath();
        });
        flat(context, 'rgba(255,255,255,.7)', () => context.ellipse(-24, -20, 8, 12, -0.6, 0, TAU));
    },
    // 🎵 A quaver: a round head, its stem and flag, outlined in white so it reads over anything.
    '🎵': context =>
    {
        drawNote();

        function drawNote()
        {
            const note = () =>
            {
                context.moveTo(-6, 26);
                context.ellipse(-18, 26, 16, 11, -0.4, 0, TAU);
                context.moveTo(-6, 24);
                context.lineTo(-6, -40);
                context.moveTo(-6, -40);
                context.bezierCurveTo(6, -30, 30, -22, 20, 6);
            };

            context.strokeStyle = '#FFFFFF';
            context.lineWidth = 16;
            context.beginPath();
            note();
            context.stroke();
            context.fillStyle = '#FFFFFF';
            context.beginPath();
            context.ellipse(-18, 26, 16, 11, -0.4, 0, TAU);
            context.fill();
            context.strokeStyle = '#23384A';
            context.lineWidth = 8;
        }

        context.beginPath();
        context.moveTo(-6, 24);
        context.lineTo(-6, -40);
        context.bezierCurveTo(6, -30, 30, -22, 20, 6);
        context.stroke();
        context.fillStyle = '#23384A';
        context.beginPath();
        context.ellipse(-18, 26, 14, 10, -0.4, 0, TAU);
        context.fill();
        context.strokeStyle = OUTLINE;
        context.lineWidth = 4;
    },

    '😋': context =>
    {
        solid(context, '#FFD24A', () => dot({ context, x: 0, y: 0, radius: 44 }));
        context.lineWidth = 6;
        context.beginPath();
        context.arc(-16, -8, 8, Math.PI * 1.1, Math.PI * 1.9);
        context.moveTo(24, -11);
        context.arc(16, -8, 8, Math.PI * 1.1, Math.PI * 1.9);
        context.stroke();
        context.beginPath();
        context.arc(0, 6, 22, 0.15 * Math.PI, 0.85 * Math.PI);
        context.stroke();
        context.lineWidth = 4;
        solid(context, '#E85D75', () =>
        {
            context.moveTo(18, 24);
            context.ellipse(10, 24, 9, 8, 0.3, 0, TAU);
        });
        flat(context, 'rgba(242,120,90,.45)', () =>
        {
            dot({ context, x: -28, y: 10, radius: 7 });
            dot({ context, x: 28, y: 8, radius: 7 });
        });
    },

    '🍣': context =>
    {
        solid(context, '#FFFDF5', () =>
        {
            context.moveTo(-34, 4);
            context.roundRect(-34, -2, 68, 30, 12);
        });
        solid(context, '#FF8A5C', () =>
        {
            context.moveTo(-40, -20);
            context.roundRect(-40, -22, 80, 26, 13);
        });
        context.lineWidth = 5;
        context.strokeStyle = '#FFD2BC';
        context.beginPath();
        context.moveTo(-16, -18);
        context.lineTo(-8, 0);
        context.moveTo(2, -18);
        context.lineTo(10, 0);
        context.moveTo(20, -18);
        context.lineTo(26, -4);
        context.stroke();
        context.lineWidth = 4;
        context.strokeStyle = OUTLINE;
    },
};

export function adIcon({ context, icon, x, y, size }: { context: Ctx; icon: string; x: number; y: number; size: number })
{
    const own = OWN[icon];

    if (!own)
    {
        drawIcon({ context, icon, x, y, size });

        return;
    }

    context.save();
    context.translate(x, y);
    context.scale(size / 100, size / 100);
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.lineWidth = 4;
    context.strokeStyle = OUTLINE;
    own(context);
    context.restore();
}

export function starRow({ context, x, y, size, count: count2 = 5, color = '#F2A81D' }: { context: Ctx; x: number; y: number; size: number; count?: number; color?: string })
{
    context.save();
    context.fillStyle = color;
    context.strokeStyle = shadeCss(color);
    context.lineWidth = Math.max(1, size / 14);
    context.lineJoin = 'round';

    for (let i = 0; i < count2; i++)
    {
        context.beginPath();
        starPath({ context, x: x + (i - (count2 - 1) / 2) * size * 0.95, y, radius: size / 2 });
        context.fill();
        context.stroke();
    }

    context.restore();
}

const shadeCss = (hex: string) => '#' + shade(parseInt(hex.slice(1), 16), 0.72).toString(16).padStart(6, '0');
