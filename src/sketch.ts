export interface Point { x: number; y: number }

export type Stroke = Point[];

export const INK = { bug: '#FF2D2D', idea: '#FFD23F' };

export function paint({ out, base, strokes, ink = INK.bug }: { out: HTMLCanvasElement; base: HTMLCanvasElement; strokes: Stroke[]; ink?: string })
{
    if (out.width !== base.width || out.height !== base.height)
    {
        out.width = base.width;
        out.height = base.height;
    }

    const context = out.getContext('2d');

    if (!context)
    {
        return;
    }

    context.drawImage(base, 0, 0);
    context.strokeStyle = context.fillStyle = ink;
    context.lineWidth = Math.max(4, base.width / 110);
    context.lineCap = context.lineJoin = 'round';

    for (const stroke2 of strokes)
    {
        context.beginPath();

        if (stroke2.length === 1)
        {
            context.arc(stroke2[0].x, stroke2[0].y, context.lineWidth / 2, 0, Math.PI * 2);
            context.fill();
            continue;
        }

        context.moveTo(stroke2[0].x, stroke2[0].y);

        for (const point of stroke2.slice(1))
        {
            context.lineTo(point.x, point.y);
        }

        context.stroke();
    }
}

const elementById = (id: string) => document.getElementById(id)!;
const box         = elementById('draw');
const  cv         = elementById('drawCanvas') as HTMLCanvasElement;
const  heading    = elementById('drawTitle');
const undo        = elementById('drawUndo') as HTMLButtonElement;
const  clear      = elementById('drawClear') as HTMLButtonElement;
const  done       = elementById('drawDone');

let base: HTMLCanvasElement | null                      = null;
let  lines: Stroke[]                                    = [];
let  line: Stroke | null                                = null;
let  ink                                                = INK.bug;
let finish: ((stroke2: Stroke[] | null) => void) | null = null;

function redraw()
{
    if (base)
    {
        paint({ out: cv, base, strokes: lines, ink });
    }

    undo.disabled = clear.disabled = !lines.length;
}

function at(event: PointerEvent): Point
{
    const dOMRect = cv.getBoundingClientRect();

    return {
        x: Math.round((event.clientX - dOMRect.left) * cv.width / (dOMRect.width || cv.width)),
        y: Math.round((event.clientY - dOMRect.top) * cv.height / (dOMRect.height || cv.height)),
    };
}

function close(kept: Stroke[] | null)
{
    box.hidden = true;
    line = null;
    const callback = finish;
    finish = null;
    callback?.(kept);
}

cv.addEventListener('pointerdown', event =>
{
    if (!finish)
    {
        return;
    }

    event.preventDefault();
    cv.setPointerCapture?.(event.pointerId);
    line = [at(event)];
    lines.push(line);
    redraw();
});
cv.addEventListener('pointermove', event =>
{
    if (!line)
    {
        return;
    }

    line.push(at(event));
    redraw();
});

for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
{
    cv.addEventListener(ev, () =>
    {
        line = null;
    });
}

undo.addEventListener('click', () =>
{
    lines.pop();
    redraw();
});
clear.addEventListener('click', () =>
{
    lines = [];
    redraw();
});
done.addEventListener('click', () => close(lines));
window.addEventListener('keydown', event =>
{
    if (event.key !== 'Escape' || !finish)
    {
        return;
    }

    event.stopImmediatePropagation(); // it closes this, not the settings under it
    close(null);
}, true);

export const sketching = () => !!finish;

export function sketch(picture: HTMLCanvasElement, before: Stroke[], idea: boolean): Promise<Stroke[] | null>
{
    close(null);
    base = picture;
    lines = before.map(stroke2 => [...stroke2]);
    ink = idea ? INK.idea : INK.bug;
    heading.textContent = idea ? 'Doodle It: sketch your idea on the game' : "Draw-a-Bug: circle what's wrong";
    box.hidden = false;
    redraw();
    done.focus();

    return new Promise(resolve =>
    {
        finish = resolve;
    });
}
