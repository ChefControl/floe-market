// Order bubbles over customers' heads, with a ring that empties as their patience runs out, the mood faces shown
// over customers further back in a queue, and the same bubble without a ring for the kitchen's needs (needs.ts).
import { Sprite, SpriteMaterial } from 'three';
import { boxIcon, drawIcon, fishIcon, riceIcon, sushiIcon } from './icons';
import { canvasTex, FONT } from './render';

export type OrderIcon = 'fish' | 'sushi' | 'box' | 'rice';

/** Ring colour for the share of patience left. */
export const moodColor = (left: number) => left > 0.6 ? '#49C25B' : left > 0.35 ? '#F2B33D' : '#E5484D';

/** Patience in 5% steps, so a bubble is only redrawn when its ring visibly changes. */
export const patienceStep = (left: number) => Math.ceil(Math.max(0, left) * 20);

/** Each icon, and the box it's drawn in: x, y, width, height. */
const ICONS: Record<OrderIcon, { draw: (context: CanvasRenderingContext2D) => void; box: [number, number, number, number] }> = {
  fish: { draw: fishIcon, box: [10, 38, 54, 32] },
  sushi: { draw: sushiIcon, box: [22, 44, 44, 30] },
  box: { draw: boxIcon, box: [18, 40, 52, 34] },
  rice: { draw: riceIcon, box: [18, 38, 52, 38] },
};
/** How big the icon is drawn, the space between it and the count, and the widest the pair may be inside the ring. */
const ICON_K = 0.8, GAP = 6, ROOM = 72;

/** The white speech bubble, with its tail pointing down at the speaker. */
function balloon(context: CanvasRenderingContext2D, width: number, height: number) {
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#fff'; context.beginPath(); context.arc(64, 58, 52, 0, 7); context.fill();
  context.beginPath(); context.moveTo(52, 104); context.lineTo(64, 124); context.lineTo(76, 104); context.fill();
}

export function drawBubble({ context, width, height, count, left, icon }: { context: CanvasRenderingContext2D; width: number; height: number; count: number; left: number; icon: OrderIcon }) {
  balloon(context, width, height);
  context.lineWidth = 7; context.lineCap = 'round';
  context.strokeStyle = 'rgba(23,48,66,.12)'; context.beginPath(); context.arc(64, 58, 46, 0, 7); context.stroke();
  if (left > 0) {
    context.strokeStyle = moodColor(left);
    context.beginPath(); context.arc(64, 58, 46, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); context.stroke();
  }
  pair(context, icon, '×' + count);
}

/** A bubble asking for something (`?`): no patience ring. */
export function drawNeed({ context, width, height, icon, label }: { context: CanvasRenderingContext2D; width: number; height: number; icon: OrderIcon; label: string }) {
  balloon(context, width, height);
  pair(context, icon, label);
}

/**
 * The icon and a label side by side, centred in the bubble as a pair, both on its middle line, and shrunk together
 * if a long label would push them into the ring.
 */
function pair(context: CanvasRenderingContext2D, icon: OrderIcon, label: string) {
  const { draw, box: [bx, by, bw, bh] } = ICONS[icon];
  context.font = '800 34px ' + FONT; context.textAlign = 'left'; context.textBaseline = 'alphabetic';
  const textMetrics = context.measureText(label);
  const iw = bw * ICON_K, tw = textMetrics.actualBoundingBoxLeft + textMetrics.actualBoundingBoxRight;
  const wide = iw + GAP + tw, factor = Math.min(1, ROOM / wide);
  context.save();
  context.translate(64 - wide * factor / 2, 58); context.scale(factor, factor);
  context.save(); context.scale(ICON_K, ICON_K); context.translate(-bx, -(by + bh / 2)); draw(context); context.restore();
  context.fillStyle = '#173042';
  context.fillText(label, iw + GAP + textMetrics.actualBoundingBoxLeft, (textMetrics.actualBoundingBoxAscent - textMetrics.actualBoundingBoxDescent) / 2);
  context.restore();
}

export type Mood = 'meh' | 'angry';
const moodMats = new Map<Mood, SpriteMaterial>();

/** Shared face sprite material for a mood. */
export function moodMat(mood: Mood) {
  let mat = moodMats.get(mood);
  if (!mat) {
    const canvasTex2 = canvasTex(64, 64, (context, width, height) => drawIcon({ context, icon: mood === 'angry' ? '😠' : '😐', x: width / 2, y: height / 2, size: 60 }));
    mat = new SpriteMaterial({ map: canvasTex2.tex, depthTest: false });
    moodMats.set(mood, mat);
  }
  return mat;
}

export function newMoodSprite(y: number) {
  const sprite = new Sprite(moodMat('meh'));
  sprite.scale.set(0.45, 0.45, 1); sprite.position.set(0, y, 0); sprite.renderOrder = 5; sprite.visible = false;
  return sprite;
}
