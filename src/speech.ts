// A speech bubble over someone in the world: a white bubble with its tail towards them, the line wrapped onto up to
// three lines (Mr. Fugu at his desk, the Family and the regulars in the Undertow, the doorman). It fades in, stays as
// long as the line takes to read, and fades out. Its owner puts it where it'd be, over the speaker's head (`place`).
// Never more than a little of the view (so it's smaller close up, at a table); and while the camera's in close at
// someone's table, with his controls open, it stays in sight: pushed back inside the view if it would go off it (under
// the HUD at the top, over the panel at the bottom), and out from under another bubble up at the same time, its tail
// turned to where it would have been, over the speaker. Out in the room it stays over the speaker, on screen or off.
import { type Object3D, Sprite, SpriteMaterial, Vector3 } from 'three';
import { camera, canvasTex, FONT, rr } from './render';
import { viewSize } from './viewSize';

const winner = 512, height2 = 200, FADE = 0.25;
/** How long a line stays up: a few seconds, and longer the longer it is (time enough for a slow reader). */
export const readFor = (text: string) => 2.5 + text.length * 0.1;
/** The most of the view's height and width a bubble takes, and how far in from the edges of the view it's kept (all
 *  of the view, -1 to 1 across). */
const MOST = 0.13, MOST_WIDE = 0.5, EDGE = 0.03;
/** How big its words are drawn on it, in its own px. */
const WORDS = 34;
/** The least any bubble's words (the crowd's too, swarm.ts) are ever drawn on screen, in CSS px: far off, or on a
 *  phone, a bubble kept to its size in the room would be too small to read. The demo takes &words=N to try another. */
export const LEAST_WORDS = (import.meta.env.VITE_FUGU_DEMO === '1' && Number(new URLSearchParams(location.search).get('words'))) || 10;
/** Where the bubbles placed this frame are on the screen (NDC: middle and half sizes), each under its own bubble, so the
 *  next keeps clear of them. The game's loop clears it at the start of each frame (`newBubbleFrame`); a bubble never
 *  keeps clear of itself, so one placed twice, or seen again the next frame, stays put. */
const placed = new Map<object, { x: number; y: number; hx: number; hy: number }>();
/** A new frame: the bubbles placed in the last one no longer count (main.ts, at the top of each frame). */
export function newBubbleFrame() { placed.clear(); }

const at = new Vector3(), tip = new Vector3(), fwd = new Vector3(), up = new Vector3();

type Bubble = ReturnType<typeof bubble>;
/** The vendor whose bubble alone is shown, while the player's at his pad (each place with vendors says whose, or
 *  nobody's): everyone else's are hidden till they step off. */
const vendors = new Map<string, Bubble | null>();
export function onlyVendor(where: string, second: Bubble | null) { vendors.set(where, second); }
const hiddenBy = (second: Bubble) => { for (const value of vendors.values()) if (value && value !== second) return true; return false; };

/** Where on the screen a bubble may go (NDC, -1 to 1), while the camera's in close at someone's table (`close`: a
 *  casino panel's open, his controls): under the HUD (and a fight's bar) at the top, and over the panel along the
 *  bottom. */
function room() {
  const height3 = viewSize.h || 1;
  let hud = Math.min(document.getElementById('hud')?.getBoundingClientRect().bottom ?? 0, height3 * 0.14);
  // (and under the fight's strip along the top, while it's up)
  const strip = document.getElementById('rush');
  if (strip && !strip.hidden) { const dOMRect = strip.getBoundingClientRect(); if (dOMRect.height && dOMRect.top < height3 * 0.3) hud = Math.max(hud, dOMRect.bottom); }
  let bottom = height3, close = false;
  for (const element of document.querySelectorAll<HTMLElement>('.casino:not([hidden])')) {
    const dOMRect2 = element.getBoundingClientRect();
    if (!dOMRect2.height) continue;
    close = true;
    if (dOMRect2.left < viewSize.w * 0.4) bottom = Math.min(bottom, dOMRect2.top);
  }
  return { close, top: 1 - 2 * hud / height3 - EDGE, bottom: 1 - 2 * bottom / height3 + EDGE };
}

/** A bubble, `width` wide, added to `parent` (its owner places it). */
export function bubble(parent: Object3D, width = 2.6) {
  const said = canvasTex(winner, height2, () => {});
  const mat = new SpriteMaterial({ map: said.tex, depthTest: false, transparent: true, opacity: 0 });
  const sprite = new Sprite(mat);
  sprite.scale.set(width, width * height2 / winner, 1); sprite.renderOrder = 6; sprite.visible = false;
  parent.add(sprite);
  let left = 0, total = 0;
  /** Where its tail's drawn: across the bottom (or the top, `tailUp`), -1 to 1, as last drawn. */
  let tail = 0, tailUp = false;
  const redraw = (text: string) => { draw({ context: said.ctx, text, tail, tailUp }); said.tex.needsUpdate = true; };
  const self = {
    sprite,
    /** What it's saying now, or '' while it's quiet. */
    text: '',
    /** Says `text`, from now. */
    say(text: string) {
      this.text = text;
      redraw(text);
      left = total = readFor(text);
      sprite.visible = true;
    },
    /** Fades it in and out; false once it's gone. */
    upd(dt: number) {
      if (!sprite.visible) return false;
      left -= dt;
      mat.opacity = hiddenBy(self) ? 0 : Math.max(0, Math.min(1, (total - left) / FADE, left / FADE));
      if (left <= 0) { sprite.visible = false; this.text = ''; placed.delete(self); }
      return sprite.visible;
    },
    /**
     * Puts it at (x, y, z) in `parent`, where it'd be, over the speaker's head; then sizes it to the view, and (in close
     * at a table) if it would go off the view brings it back in, its tail turned to where it would have been. Or, given `faceY` (the
     * speaker's face, that high over (x, z) in `parent`), its tail's turned to his face instead: for a bubble that's
     * put lower, on his chest, out of the way of his face.
     */
    place({ x, y, z, faceY }: { x: number; y: number; z: number; faceY?: number }) {
      sprite.position.set(x, y, z);
      sprite.getWorldPosition(at);
      camera.getWorldDirection(fwd);
      const depth = Math.max(0.1, at.clone().sub(camera.position).dot(fwd));
      const viewH = 2 * depth * Math.tan(camera.fov * Math.PI / 360);
      const factor = Math.min(1, MOST * viewH / (width * height2 / winner), MOST_WIDE * viewH * camera.aspect / width);
      const width2 = Math.max(width * factor, LEAST_WORDS * height2 / WORDS * viewH / (viewSize.h || 1) * winner / height2), hgt = width2 * height2 / winner;
      sprite.scale.set(width2, hgt, 1);
      // (in the view's own terms: where it is, how big, and where its tail's tip would be)
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      if (faceY === undefined) tip.copy(at).addScaledVector(up, -hgt / 2);
      else { tip.set(x, faceY, z); sprite.parent?.localToWorld(tip); }
      tip.project(camera);
      const vector = at.clone().project(camera);
      if (vector.z > 1) return;
      const hy = hgt / viewH * 2 / 2, hx = width2 / (viewH * camera.aspect) * 2 / 2, radius = room();
      // (out in the room, it stays where it is, over the speaker)
      const cx = radius.close ? Math.max(-1 + EDGE + hx, Math.min(1 - EDGE - hx, vector.x)) : vector.x;
      let cy = radius.close ? Math.max(radius.bottom + hy, Math.min(radius.top - hy, vector.y)) : vector.y;
      // (out from under another one already up this frame: above it if there's room, else below)
      placed.delete(self);
      for (const object of hiddenBy(self) || !radius.close ? [] : placed.values()) {
        if (Math.abs(cx - object.x) >= hx + object.hx || Math.abs(cy - object.y) >= hy + object.hy) continue;
        const above = object.y + object.hy + hy, below = object.y - object.hy - hy;
        cy = above <= radius.top - hy ? above : below;
      }
      if (!hiddenBy(self)) placed.set(self, { x: cx, y: cy, hx, hy });
      if (cx !== vector.x || cy !== vector.y) {
        const moved = new Vector3(cx, cy, vector.z).unproject(camera);
        sprite.position.copy(sprite.parent ? sprite.parent.worldToLocal(moved) : moved);
      }
      // its tail towards where it'd have been: along the bottom, or (the speaker over it, at the top of the view) the top
      const time = Math.round(Math.max(-0.75, Math.min(0.75, (tip.x - cx) / hx)) * 10) / 10, enabled = tip.y > (faceY === undefined ? cy + hy : cy);
      if (time !== tail || enabled !== tailUp) { tail = time; tailUp = enabled; if (this.text) redraw(this.text); }
    },
    /** Takes it away at once. */
    hush() { left = 0; sprite.visible = false; this.text = ''; placed.delete(self); },
  };
  return self;
}

/** Draws `text` in a white bubble, its tail down (or up) at `tail` along it (-1 to 1), wrapped onto up to three lines. */
function draw({ context, text, tail = 0, tailUp = false }: { context: CanvasRenderingContext2D; text: string; tail?: number; tailUp?: boolean }) {
  context.clearRect(0, 0, winner, height2);
  context.fillStyle = '#fff';
  const top = tailUp ? 34 : 6;
  rr({ context, x: 6, y: top, width: winner - 12, height: height2 - 40, radius: 36 }); context.fill();
  const x = winner / 2 + tail * (winner / 2 - 60);
  context.beginPath();
  if (tailUp) { context.moveTo(x - 18, 36); context.lineTo(x, 6); context.lineTo(x + 18, 36); }
  else { context.moveTo(x - 18, height2 - 36); context.lineTo(x, height2 - 6); context.lineTo(x + 18, height2 - 36); }
  context.fill();
  context.font = `800 ${WORDS}px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = '#173042';
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const label = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && context.measureText(label).width < winner - 60) lines[lines.length - 1] = label; else lines.push(word);
  }
  const factor = Math.min(1, 3 / lines.length), mid = top + (height2 - 40) / 2, first = mid - (lines.length - 1) * 19 * factor;
  context.save(); context.translate(winner / 2, first); context.scale(factor, factor);
  lines.forEach((label2, i) => context.fillText(label2, 0, i * 38));
  context.restore();
}
