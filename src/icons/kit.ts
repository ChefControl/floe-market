
const COUNTERCLOCKWISE = true;
// The icons' drawing kit (icons.ts and its batches in this folder draw with it): the box, the outline, the colours
// and the shapes. Every drawing is a few bold, flat shapes in the game's colours, outlined in INK (the Icons section
// of the design book).
export type Ctx = CanvasRenderingContext2D;
export type Drawing = (context: Ctx) => void;

/** The outline's colour and width (in the drawings' units: each is drawn in a box from -50 to 50 each way). */
export const INK = '#1B2733', OUT = 4;
export const TAU = Math.PI * 2;

export const RED = '#E5484D', DEEP_RED = '#C0392B', GOLD = '#F2C14E', DEEP_GOLD = '#C99A22', CREAM = '#FFFDF5';
export const GREEN = '#49C25B', DEEP_GREEN = '#3FA34D', WOOD = '#8A5A3B', DARK_WOOD = '#6B4A35', STEEL = '#B9C6CF';
export const NIGHT = '#22262B', BLUE = '#355C9E', SKY = '#5FA8C8', SKIN = '#F2C9A0', PINK = '#E8607A';

/** One of the bubbles' icons, moved from its box in the bubble ([x, y, w, h]) into the middle of ours, `k` wide. */
export const boxed = (draw: Drawing, [x, y, width, height]: [number, number, number, number], factor = 92): Drawing => context => {
  const scale2 = factor / width;
  context.scale(scale2, scale2); context.translate(-(x + width / 2), -(y + height / 2));
  draw(context);
};

// ---------- drawing helpers ----------

/** Adds a circle to the path, as its own shape. */
export function dot({ context, x, y, radius }: { context: Ctx; x: number; y: number; radius: number }) { context.moveTo(x + radius, y); context.arc(x, y, radius, 0, TAU); }
/** Adds an ellipse to the path, as its own shape. */
export function oval({ context, x, y, rx, ry, rot = 0 }: { context: Ctx; x: number; y: number; rx: number; ry: number; rot?: number }) {
  context.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx); context.ellipse(x, y, rx, ry, rot, 0, TAU);
}
/** Adds a rounded rectangle to the path, as its own shape (unlike render.ts' rr, which starts a new path). */
export function box({ context, x, y, width, height, radius }: { context: Ctx; x: number; y: number; width: number; height: number; radius: number }) {
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius); context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius); context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}
/** Adds a closed polygon to the path. */
export function poly(context: Ctx, ...pts: number[]) {
  context.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) context.lineTo(pts[i], pts[i + 1]);
  context.closePath();
}

/** Fills a shape in `color`, outlined. */
export function solid(context: Ctx, color: string, path: () => void) {
  context.beginPath(); path(); context.fillStyle = color; context.fill(); context.stroke();
}
/** Fills a shape without its outline: markings on another shape. */
export function flat(context: Ctx, color: string, path: () => void) {
  context.beginPath(); path(); context.fillStyle = color; context.fill();
}
/**
 * Fills several overlapping shapes as one, with a single outline round the lot (a bumpy batter, a bottle and its
 * neck): the outline is stroked twice as wide underneath, and the fill covers its inner half.
 */
export function blob(context: Ctx, color: string, path: () => void) {
  context.beginPath(); path();
  context.lineWidth = OUT * 2; context.stroke(); context.lineWidth = OUT;
  context.fillStyle = color; context.fill();
}
/** A thick line (a rod, a leg, a stalk) `w` wide in `color`, outlined. */
export function bar({ context, color, width, path }: { context: Ctx; color: string; width: number; path: () => void }) {
  context.beginPath(); path();
  context.lineWidth = width + OUT * 2; context.stroke();
  context.lineWidth = width; context.strokeStyle = color; context.stroke();
  context.lineWidth = OUT; context.strokeStyle = INK;
}
/** A plain line, no outline. */
export function line({ context, color, width, path }: { context: Ctx; color: string; width: number; path: () => void }) {
  context.beginPath(); path();
  context.lineWidth = width; context.strokeStyle = color; context.stroke();
  context.lineWidth = OUT; context.strokeStyle = INK;
}
/** Draws `f` clipped to `path`. */
export function inside(context: Ctx, path: () => void, callback: () => void) {
  context.save(); context.beginPath(); path(); context.clip(); callback(); context.restore();
}
/** A leaf `len` long and `w` wide, from (x, y) pointing at `a`. */
export function leaf({ context, color, x, y, first, len, width }: { context: Ctx; color: string; x: number; y: number; first: number; len: number; width: number }) {
  context.save(); context.translate(x, y); context.rotate(first);
  solid(context, color, () => { context.moveTo(0, 0); context.quadraticCurveTo(len / 2, -width, len, 0); context.quadraticCurveTo(len / 2, width, 0, 0); });
  line({ context, color: 'rgba(255,255,255,.35)', width: 2.5, path: () => { context.moveTo(len * 0.15, 0); context.lineTo(len * 0.75, 0); } });
  context.restore();
}
/** An upright cylinder: its side, then its top, `h` tall from `top` down. */
export function drum({ context, x, top, rx, ry, height, side, lid }: { context: Ctx; x: number; top: number; rx: number; ry: number; height: number; side: string; lid: string }) {
  solid(context, side, () => {
    context.moveTo(x - rx, top); context.lineTo(x - rx, top + height);
    context.ellipse(x, top + height, rx, ry, 0, Math.PI, 0, COUNTERCLOCKWISE);
    context.lineTo(x + rx, top);
  });
  solid(context, lid, () => oval({ context, x, y: top, rx, ry }));
}
/** A heart, its point at the bottom. */
export function heartPath(context: Ctx) {
  context.moveTo(0, 38);
  context.bezierCurveTo(-30, 18, -46, 2, -46, -16);
  context.bezierCurveTo(-46, -34, -30, -42, -21, -42);
  context.bezierCurveTo(-9, -42, -2, -34, 0, -26);
  context.bezierCurveTo(2, -34, 9, -42, 21, -42);
  context.bezierCurveTo(30, -42, 46, -34, 46, -16);
  context.bezierCurveTo(46, 2, 30, 18, 0, 38);
  context.closePath();
}
/** An eye: white with a dark pupil looking `dx` sideways. */
export function eye({ context, x, y, radius, dx = 0 }: { context: Ctx; x: number; y: number; radius: number; dx?: number }) {
  solid(context, '#fff', () => dot({ context, x, y, radius }));
  flat(context, INK, () => dot({ context, x: x + dx, y, radius: radius * 0.5 }));
}
