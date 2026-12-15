// Arrows at the edge of the screen pointing the way to something new (an upgrade tile that has just appeared) while
// it's off-screen. Each goes once the player has had it in view for a moment, or once it's gone. The tutorial
// (tutorial.ts) uses the same edge of the screen.
import { camera } from './render';
import { V } from './util';
import { viewSize } from './viewSize';

interface Mark {
  at: { x: number; y: number; z: number };
  /** False once there's nothing to point to any more (the tile was bought). */
  alive: () => boolean;
  el: HTMLElement;
  arrow: HTMLElement;
  /** Seconds it's been in view. */
  seen: number;
}

/** Seconds something must be in view before it no longer needs pointing to. */
const SEEN = 1;
/** How far the arrows keep in from the edges of the screen. */
const EDGE = 34;

const marks: Mark[] = [];
const box = document.getElementById('pointers')!;
const blockers = ['hud', 'corner'].map(id => document.getElementById(id)!);

/** Points to `at` (labelled with `icon`) until the player has seen it, or until `alive` says it's gone. */
export function pointAt(at: { x: number; y: number; z: number }, icon: string, alive: () => boolean) {
  const el = document.createElement('div');
  el.className = 'ptr';
  el.hidden = true;
  el.innerHTML = '<i></i><span></span>';
  el.lastChild!.textContent = icon;
  box.appendChild(el);
  marks.push({ at, alive, el, arrow: el.firstChild as HTMLElement, seen: 0 });
}

/** Where something in the world is on screen: `x`, `y` in pixels if it's `inView`, or else at the edge of the screen
 *  towards it, clear of the HUD; `angle` is the way to it from the middle of the screen. */
export function onScreen(at: { x: number; y: number; z: number }) {
  const width = viewSize.w, height = viewSize.h, cx = width / 2, cy = height / 2;
  const vector = V(at.x, at.y, at.z).project(camera);
  // behind the camera, the projection comes out mirrored
  const scale = vector.z > 1 ? -1 : 1;
  const dx = scale * vector.x * cx, dy = -scale * vector.y * cy, angle = Math.atan2(dy, dx);
  if (scale > 0 && Math.abs(dx) < cx - EDGE && Math.abs(dy) < cy - EDGE) return { inView: true, x: cx + dx, y: cy + dy, angle };
  // where the line from the middle of the screen towards it meets the edge
  const factor = Math.min((cx - EDGE) / Math.max(Math.abs(dx), 1e-6), (cy - EDGE) / Math.max(Math.abs(dy), 1e-6));
  const x = cx + dx * factor;
  let y = cy + dy * factor;
  // keep clear of the HUD and the buttons in the corner
  for (const blocker of blockers) {
    const dOMRect = blocker.getBoundingClientRect();
    if (x > dOMRect.left - EDGE && x < dOMRect.right + EDGE && y < dOMRect.bottom + EDGE) y = dOMRect.bottom + EDGE;
  }
  return { inView: false, x, y, angle };
}

export function updPointers(dt: number) {
  for (let i = marks.length - 1; i >= 0; i--) { const mark = marks[i];
    if (!mark.alive() || mark.seen >= SEEN) {
      mark.el.remove();
      marks.splice(i, 1);
      continue;
    }
    const object = onScreen({ x: mark.at.x, y: mark.at.y + 0.3, z: mark.at.z });
    if (object.inView) {
      mark.seen += dt;
      mark.el.hidden = true;
      continue;
    }
    mark.el.hidden = false;
    mark.el.style.transform = `translate(${object.x}px, ${object.y}px)`;
    mark.arrow.style.transform = `rotate(${object.angle}rad)`;
  }
}
