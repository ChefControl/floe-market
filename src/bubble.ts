import { Sprite, SpriteMaterial } from 'three';
import { boxIcon, drawIcon, fishIcon, riceIcon, sushiIcon } from './icons';
import { canvasTex, FONT } from './render';

const MOOD_COLOR_LEFT_THRESHOLD   = 0.6;
const MOOD_COLOR_LEFT_THRESHOLD_2 = 0.35;

export type OrderIcon = 'fish' | 'sushi' | 'box' | 'rice';

export const moodColor = (left: number) =>
{
    if (left > MOOD_COLOR_LEFT_THRESHOLD)
    {
        return '#49C25B';
    }

    if (left > MOOD_COLOR_LEFT_THRESHOLD_2)
    {
        return '#F2B33D';
    }

    return '#E5484D';
};

// Patience in 5% steps, so a bubble is only redrawn when its ring visibly changes.
export const patienceStep = (left: number) => Math.ceil(Math.max(0, left) * 20);

const ICONS: Record<OrderIcon, { draw: (context: CanvasRenderingContext2D) => void; box: [number, number, number, number] }> = {
    fish:  { draw: fishIcon, box: [10, 38, 54, 32] },
    sushi: { draw: sushiIcon, box: [22, 44, 44, 30] },
    box:   { draw: boxIcon, box: [18, 40, 52, 34] },
    rice:  { draw: riceIcon, box: [18, 38, 52, 38] },
};

const ICON_K = 0.8;
const GAP    = 6;
const ROOM   = 72;

function balloon(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#fff';
    context.beginPath();
    context.arc(64, 58, 52, 0, 7);
    context.fill();
    context.beginPath();
    context.moveTo(52, 104);
    context.lineTo(64, 124);
    context.lineTo(76, 104);
    context.fill();
}

export function drawBubble({ context, width, height, count, left, icon }: { context: CanvasRenderingContext2D; width: number; height: number; count: number; left: number; icon: OrderIcon })
{
    balloon(context, width, height);
    context.lineWidth = 7;
    context.lineCap = 'round';
    context.strokeStyle = 'rgba(23,48,66,.12)';
    context.beginPath();
    context.arc(64, 58, 46, 0, 7);
    context.stroke();

    if (left > 0)
    {
        context.strokeStyle = moodColor(left);
        context.beginPath();
        context.arc(64, 58, 46, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
        context.stroke();
    }

    pair(context, icon, '×' + count);
}

export function drawNeed({ context, width, height, icon, label }: { context: CanvasRenderingContext2D; width: number; height: number; icon: OrderIcon; label: string })
{
    balloon(context, width, height);
    pair(context, icon, label);
}

function pair(context: CanvasRenderingContext2D, icon: OrderIcon, label: string)
{
    const { draw, box: [bx, by, bw, bh] } = ICONS[icon];
    context.font = '800 34px ' + FONT;
    context.textAlign = 'left';
    context.textBaseline = 'alphabetic';
    const textMetrics = context.measureText(label);
    const iw          = bw * ICON_K;
    const tw          = textMetrics.actualBoundingBoxLeft + textMetrics.actualBoundingBoxRight;
    const wide        = iw + GAP + tw;
    const factor      = Math.min(1, ROOM / wide);
    context.save();
    context.translate(64 - wide * factor / 2, 58);
    context.scale(factor, factor);
    context.save();
    context.scale(ICON_K, ICON_K);
    context.translate(-bx, -(by + bh / 2));
    draw(context);
    context.restore();
    context.fillStyle = '#173042';
    context.fillText(label, iw + GAP + textMetrics.actualBoundingBoxLeft, (textMetrics.actualBoundingBoxAscent - textMetrics.actualBoundingBoxDescent) / 2);
    context.restore();
}

export type Mood = 'meh' | 'angry';
const moodMats = new Map<Mood, SpriteMaterial>();

export function moodMat(mood: Mood)
{
    let mat = moodMats.get(mood);

    if (!mat)
    {
        const canvasTex2 = canvasTex(64, 64, (context, width, height) => drawIcon({ context, icon: mood === 'angry' ? '😠' : '😐', x: width / 2, y: height / 2, size: 60 }));
        mat = new SpriteMaterial({ map: canvasTex2.tex, depthTest: false });
        moodMats.set(mood, mat);
    }

    return mat;
}

export function newMoodSprite(y: number)
{
    const sprite = new Sprite(moodMat('meh'));
    sprite.scale.set(0.45, 0.45, 1);
    sprite.position.set(0, y, 0);
    sprite.renderOrder = 5;
    sprite.visible = false;

    return sprite;
}
