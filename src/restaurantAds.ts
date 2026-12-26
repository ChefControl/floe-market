import { C1 } from './counters';
import { showing } from './models/places';
import { adIcon, starRow } from './propsAds';
import { rr, write } from './render';
import { billboard, blogger, flyers, newspaper, picture, posters, radio, socialPhone, spot, type Ad } from './marketAds';

function tvAd(): Ad
{
    const group                = spot({ x: -3.8, y: 0, z: 14.6 });
    const { m: screen, t: tv } = picture({ width:  1.86, height: 1.04, px:     320, draw:   () =>
    {}, lit:    true });
    group.add(showing('tvAdScreen', screen));
    const SLIDE                                                                                                               = 2.4;
    const slides: ((options: { context: CanvasRenderingContext2D; width: number; height: number; factor: number }) => void)[] = [
        ({ context, width: width2, height: height2, factor }) =>
        {
            const sky = context.createLinearGradient(0, 0, 0, height2);
            sky.addColorStop(0, '#8FD3F4');
            sky.addColorStop(1, '#2E86C1');
            context.fillStyle = sky;
            context.fillRect(0, 0, width2, height2);
            context.fillStyle = '#1E6F9F';
            context.fillRect(0, height2 * 0.72, width2, height2 * 0.28);
            adIcon({ context, icon: '🐟', x: width2 * (0.15 + 0.7 * factor), y: height2 * 0.62 - Math.sin(factor * Math.PI) * height2 * 0.4, size: 64 });
            write({ context, text: 'FRESH FISH!', x: width2 / 2, y: height2 * 0.86, size: 30, color: '#FFFFFF' });
        },
        ({ context, width: width2, height: height2, factor }) =>
        {
            context.fillStyle = '#FFD24A';
            context.fillRect(0, 0, width2, height2);
            write({ context, text: 'ONLY', x: width2 * 0.36, y: height2 * 0.3, size: 30, color: '#23384A' });
            write({ context, text: '$' + C1.price, x: width2 * 0.36, y: height2 * 0.6, size: 70 + Math.sin(factor * 12) * 4, color: '#C0392B' });
            adIcon({ context, icon: '🐟', x: width2 * 0.74, y: height2 * 0.5, size: 80 });
        },
        ({ context, width: width2, height: height2, factor }) =>
        {
            context.fillStyle = '#FFB3C1';
            context.fillRect(0, 0, width2, height2);
            adIcon({ context, icon: '😋', x: width2 * 0.3, y: height2 * 0.5, size: 80 + Math.sin(factor * 10) * 6 });
            write({ context, text: 'So good!', x: width2 * 0.68, y: height2 * 0.38, size: 32, color: '#8E2B2B' });
            starRow({ context, x: width2 * 0.68, y: height2 * 0.62, size: 24 });
        },
        ({ context, width: width2, height: height2 }) =>
        {
            context.fillStyle = '#23384A';
            context.fillRect(0, 0, width2, height2);
            adIcon({ context, icon: '🐟', x: width2 / 2, y: height2 * 0.3, size: 44 });
            write({ context, text: 'Floe Market', x: width2 / 2, y: height2 * 0.58, size: 40, color: '#FFFFFF' });
            write({ context, text: 'On the dock, open now', x: width2 / 2, y: height2 * 0.8, size: 18, color: '#8FB3C9' });
        },
    ];
    let next = 0;

    return {
        g:   group, upd: (_dt, time3) =>
        {
            if (time3 < next)
            {
                return;
            }

            next = time3 + 1 / 8;
            const { ctx: ctx2, canvas: { width: width2, height: height2 } } = tv;
            const count2                                                    = Math.floor(time3 / SLIDE);
            const factor                                                    = (time3 % SLIDE) / SLIDE;
            slides[count2 % slides.length]({ context: ctx2, width: width2, height: height2, factor });
            ctx2.fillStyle = 'rgba(0,0,0,.45)';
            rr({ context: ctx2, x: 8, y: 8, width: 34, height: 20, radius: 5 });
            ctx2.fill();
            write({ context: ctx2, text: 'AD', x: 25, y: 19, size: 13, color: '#FFFFFF' });
            ctx2.fillStyle = 'rgba(0,0,0,.35)';
            ctx2.fillRect(0, height2 - 5, width2, 5);
            ctx2.fillStyle = '#FFD24A';
            ctx2.fillRect(0, height2 - 5, width2 * factor, 5);
            tv.tex.needsUpdate = true;
        },
    };
}

export const marketAds: Ad[] = [posters(), flyers(), radio(), socialPhone(), billboard(), blogger(), newspaper(), tvAd()];
