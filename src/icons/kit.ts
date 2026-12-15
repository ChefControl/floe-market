const COUNTERCLOCKWISE = true;

export type Ctx = CanvasRenderingContext2D;
export type Drawing = (context: Ctx) => void;

export const INK  = '#1B2733';
export const  OUT = 4;
export const TAU  = Math.PI * 2;

export const RED         = '#E5484D';
export const  DEEP_RED   = '#C0392B';
export const  GOLD       = '#F2C14E';
export const  DEEP_GOLD  = '#C99A22';
export const  CREAM      = '#FFFDF5';
export const GREEN       = '#49C25B';
export const  DEEP_GREEN = '#3FA34D';
export const  WOOD       = '#8A5A3B';
export const  DARK_WOOD  = '#6B4A35';
export const  STEEL      = '#B9C6CF';
export const NIGHT       = '#22262B';
export const  BLUE       = '#355C9E';
export const  SKY        = '#5FA8C8';
export const  SKIN       = '#F2C9A0';
export const  PINK       = '#E8607A';

export const boxed = (draw: Drawing, [x, y, width, height]: [number, number, number, number], factor = 92): Drawing => context =>
{
    const scale2 = factor / width;
    context.scale(scale2, scale2);
    context.translate(-(x + width / 2), -(y + height / 2));
    draw(context);
};

// ---------- drawing helpers ----------

export function dot({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number })
{
    context.moveTo(x + radius, y);
    context.arc(x, y, radius, 0, TAU);
}

export function oval({ context, x, y, rx, ry, rot = 0 }: { context: Ctx; x: number; y: number; rx: number; ry: number; rot?: number })
{
    context.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
    context.ellipse(x, y, rx, ry, rot, 0, TAU);
}

export function box({ context, x, y, width, height, radius }: { context: Ctx; x: number; y: number; width: number; height: number; radius: number })
{
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
}

export function poly(context: Ctx, ...pts: number[])
{
    context.moveTo(pts[0], pts[1]);

    for (let i = 2; i < pts.length; i += 2)
    {
        context.lineTo(pts[i], pts[i + 1]);
    }

    context.closePath();
}

export function solid(context: Ctx, color: string, path: () => void)
{
    context.beginPath();
    path();
    context.fillStyle = color;
    context.fill();
    context.stroke();
}

// Fills a shape without its outline: markings on another shape.
export function flat(context: Ctx, color: string, path: () => void)
{
    context.beginPath();
    path();
    context.fillStyle = color;
    context.fill();
}

export function blob(context: Ctx, color: string, path: () => void)
{
    context.beginPath();
    path();
    context.lineWidth = OUT * 2;
    context.stroke();
    context.lineWidth = OUT;
    context.fillStyle = color;
    context.fill();
}

export function bar({ context, color, width, path }: { context: Ctx; color: string; width: number; path: () => void })
{
    context.beginPath();
    path();
    context.lineWidth = width + OUT * 2;
    context.stroke();
    context.lineWidth = width;
    context.strokeStyle = color;
    context.stroke();
    context.lineWidth = OUT;
    context.strokeStyle = INK;
}

export function line({ context, color, width, path }: { context: Ctx; color: string; width: number; path: () => void })
{
    context.beginPath();
    path();
    context.lineWidth = width;
    context.strokeStyle = color;
    context.stroke();
    context.lineWidth = OUT;
    context.strokeStyle = INK;
}

export function inside(context: Ctx, path: () => void, callback: () => void)
{
    context.save();
    context.beginPath();
    path();
    context.clip();
    callback();
    context.restore();
}

export function leaf({ context, color, x, y, first, len, width }: { context: Ctx; color: string; x: number; y: number; first: number; len: number; width: number })
{
    context.save();
    context.translate(x, y);
    context.rotate(first);
    solid(context, color, () =>
    {
        context.moveTo(0, 0);
        context.quadraticCurveTo(len / 2, -width, len, 0);
        context.quadraticCurveTo(len / 2, width, 0, 0);
    });
    line({ context, color: 'rgba(255,255,255,.35)', width: 2.5, path:  () =>
    {
        context.moveTo(len * 0.15, 0);
        context.lineTo(len * 0.75, 0);
    } });
    context.restore();
}

export function drum({ context, x, top, rx, ry, height, side, lid }: { context: Ctx; x: number; top: number; rx: number; ry: number; height: number; side: string; lid: string })
{
    solid(context, side, () =>
    {
        context.moveTo(x - rx, top);
        context.lineTo(x - rx, top + height);
        context.ellipse(x, top + height, rx, ry, 0, Math.PI, 0, COUNTERCLOCKWISE);
        context.lineTo(x + rx, top);
    });
    solid(context, lid, () => oval({ context, x, y: top, rx, ry }));
}

export function heartPath(context: Ctx)
{
    context.moveTo(0, 38);
    context.bezierCurveTo(-30, 18, -46, 2, -46, -16);
    context.bezierCurveTo(-46, -34, -30, -42, -21, -42);
    context.bezierCurveTo(-9, -42, -2, -34, 0, -26);
    context.bezierCurveTo(2, -34, 9, -42, 21, -42);
    context.bezierCurveTo(30, -42, 46, -34, 46, -16);
    context.bezierCurveTo(46, 2, 30, 18, 0, 38);
    context.closePath();
}

export function eye({ context, x, y, radius, dx = 0 }: { context: Ctx; x: number; y: number; radius: number; dx?: number })
{
    solid(context, '#fff', () => dot({ context, x, y, radius }));
    flat(context, INK, () => dot({ context, x: x + dx, y, radius: radius * 0.5 }));
}
