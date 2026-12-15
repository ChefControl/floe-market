// Draw-a-Bug (Doodle It for an idea): the report's picture (report.ts), big over the dimmed game, to circle what's
// wrong with a finger or the mouse, in red (yellow for an idea). Undo takes back the last line, Clear all of them,
// Done keeps them, and Escape puts it away without the lines drawn this time. The lines are kept apart from the
// picture, so they can be taken back later; report.ts paints them on before sending.

export interface Point { x: number; y: number }
/** One line, in the picture's own pixels. */
export type Stroke = Point[];

/** The ink: red for a bug, yellow for an idea. */
export const INK = { bug: '#FF2D2D', idea: '#FFD23F' };

/** The picture with the lines painted over it in `ink`, onto `out` (which takes the picture's size). */
export function paint({ out, base, strokes, ink = INK.bug }: { out: HTMLCanvasElement; base: HTMLCanvasElement; strokes: Stroke[]; ink?: string }) {
  if (out.width !== base.width || out.height !== base.height) { out.width = base.width; out.height = base.height; }
  const context = out.getContext('2d');
  if (!context) return;
  context.drawImage(base, 0, 0);
  context.strokeStyle = context.fillStyle = ink;
  context.lineWidth = Math.max(4, base.width / 110);
  context.lineCap = context.lineJoin = 'round';
  for (const stroke2 of strokes) {
    context.beginPath();
    if (stroke2.length === 1) { context.arc(stroke2[0].x, stroke2[0].y, context.lineWidth / 2, 0, Math.PI * 2); context.fill(); continue; }
    context.moveTo(stroke2[0].x, stroke2[0].y);
    for (const point of stroke2.slice(1)) context.lineTo(point.x, point.y);
    context.stroke();
  }
}

const elementById = (id: string) => document.getElementById(id)!;
const box = elementById('draw'), cv = elementById('drawCanvas') as HTMLCanvasElement, heading = elementById('drawTitle');
const undo = elementById('drawUndo') as HTMLButtonElement, clear = elementById('drawClear') as HTMLButtonElement, done = elementById('drawDone');

let base: HTMLCanvasElement | null = null, lines: Stroke[] = [], line: Stroke | null = null, ink = INK.bug;
let finish: ((stroke2: Stroke[] | null) => void) | null = null;

function redraw() {
  if (base) paint({ out: cv, base, strokes: lines, ink });
  undo.disabled = clear.disabled = !lines.length;
}
/** Where a pointer is, in the picture's pixels (the canvas is shown smaller or bigger than it is). */
function at(event: PointerEvent): Point {
  const dOMRect = cv.getBoundingClientRect();
  return {
    x: Math.round((event.clientX - dOMRect.left) * cv.width / (dOMRect.width || cv.width)),
    y: Math.round((event.clientY - dOMRect.top) * cv.height / (dOMRect.height || cv.height)),
  };
}
function close(kept: Stroke[] | null) {
  box.hidden = true;
  line = null;
  const callback = finish;
  finish = null;
  callback?.(kept);
}

cv.addEventListener('pointerdown', event => {
  if (!finish) return;
  event.preventDefault();
  cv.setPointerCapture?.(event.pointerId);
  line = [at(event)];
  lines.push(line);
  redraw();
});
cv.addEventListener('pointermove', event => {
  if (!line) return;
  line.push(at(event));
  redraw();
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, () => { line = null; });
undo.addEventListener('click', () => { lines.pop(); redraw(); });
clear.addEventListener('click', () => { lines = []; redraw(); });
done.addEventListener('click', () => close(lines));
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !finish) return;
  event.stopImmediatePropagation(); // it closes this, not the settings under it
  close(null);
}, true);

/** Whether Draw-a-Bug is open. */
export const sketching = () => !!finish;

/**
 * Opens Draw-a-Bug on `picture`, with the lines drawn before. Resolves with the lines when Done is pressed, or null
 * if it was put away with Escape.
 */
export function sketch(picture: HTMLCanvasElement, before: Stroke[], idea: boolean): Promise<Stroke[] | null> {
  close(null);
  base = picture;
  lines = before.map(stroke2 => [...stroke2]);
  ink = idea ? INK.idea : INK.bug;
  heading.textContent = idea ? 'Doodle It: sketch your idea on the game' : "Draw-a-Bug: circle what's wrong";
  box.hidden = false;
  redraw();
  done.focus();
  return new Promise(resolve => { finish = resolve; });
}
