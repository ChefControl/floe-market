// Icons for the arcade, ads and the beach, keyed by the emoji they stand for (icons.ts gathers them). Drawn with the kit (kit.ts), the
// design book's Icons section has the rules.
import {
  type Ctx, type Drawing, BLUE, SKY, CREAM, DEEP_RED, GOLD, INK, NIGHT, PINK, RED, STEEL, TAU,
  bar, blob, box, dot, flat, heartPath, inside, line, oval, poly, solid,
} from './kit';

/** The arcade's Acid green (hazard.ts' sour), light and deep. */
const LIME = '#A3D94A', DEEP_LIME = '#6FA83A';
/** The reef fish's yellow and orange. */
const YELLOW = '#F7D038', ORANGE = '#F08A24';
const SHINE = 'rgba(255,255,255,.4)';
/** A beach paddle's light wood (the beach's paddles, C.endGrain). */
const BLADE = '#D9A877', GRAIN = '#B9875A';

/** ☠ Poison: a friendly cartoon skull, big round eyes with a glint, over two crossed bones. */
function skull(context: Ctx) {
  for (const scale2 of [-1, 1]) {
    context.save(); context.translate(0, 20); context.rotate(scale2 * 0.42);
    blob(context, CREAM, () => { box(context, -34, -5, 68, 10, 5); dot(context, -36, -5, 7); dot(context, -36, 5, 7); dot(context, 36, -5, 7); dot(context, 36, 5, 7); });
    context.restore();
  }
  blob(context, CREAM, () => { dot(context, 0, -14, 29); box(context, -17, 0, 34, 26, 8); });
  flat(context, SHINE, () => oval(context, -15, -30, 7, 4.5, -0.6));
  flat(context, NIGHT, () => { oval(context, -11, -12, 9, 10); oval(context, 11, -12, 9, 10); poly(context, 0, 1, -4, 8, 4, 8); });
  flat(context, '#fff', () => { dot(context, -13, -15, 3); dot(context, 9, -15, 3); });
  line(context, INK, 3, () => { for (const x of [-7, 0, 7]) { context.moveTo(x, 15); context.lineTo(x, 23); } });
}

/** ☣ BIOHAZARD, the strip's top danger level: the black biohazard sign on a gold warning disc. */
function biohazard(context: Ctx) {
  const disc = () => dot(context, 0, 0, 45);
  const start = 1.3, cy = 4;
  const at = (factor: number, distance: number) => [Math.cos(factor) * distance, cy + Math.sin(factor) * distance];
  const arms = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6];
  solid(context, GOLD, disc);
  inside(context, disc, () => {
    flat(context, NIGHT, () => { for (const arm of arms) { const [x, y] = at(arm, 11 * start); dot(context, x, y, 15 * start); } });
    line(context, NIGHT, 3 * start, () => dot(context, 0, cy, 12.5 * start));
    flat(context, GOLD, () => { for (const arm of arms) { const [x, y] = at(arm, 15.5 * start); dot(context, x, y, 10.5 * start); } });
    flat(context, GOLD, () => dot(context, 0, cy, 3.5 * start));
    line(context, GOLD, 1.6 * start, () => { for (const arm of arms) { const [x, y] = at(arm, 9 * start); context.moveTo(0, cy); context.lineTo(x, y); } });
  });
  context.beginPath(); disc(); context.stroke();
}

/** 🧪 Acid: a glass test tube at a slant, half full of bubbling green acid, bubbles rising out of it. */
function testTube(context: Ctx) {
  context.save(); context.translate(-6, 8); context.rotate(0.55);
  const tube = () => { context.moveTo(-17, -30); context.lineTo(-17, 22); context.arc(0, 22, 17, Math.PI, 0, true); context.lineTo(17, -30); context.closePath(); };
  solid(context, '#E3EEF3', tube);
  inside(context, tube, () => {
    flat(context, LIME, () => context.rect(-20, -6, 40, 50));
    flat(context, DEEP_LIME, () => context.rect(-20, 18, 40, 30));
    flat(context, 'rgba(255,255,255,.6)', () => { dot(context, 5, 6, 4); dot(context, -5, 24, 3.5); });
  });
  line(context, 'rgba(255,255,255,.75)', 4.5, () => { context.moveTo(-9, -24); context.lineTo(-9, -12); });
  context.beginPath(); tube(); context.stroke();
  solid(context, '#E3EEF3', () => box(context, -22, -40, 44, 11, 5));
  context.restore();
  solid(context, LIME, () => dot(context, 26, -30, 7.5));
  solid(context, LIME, () => dot(context, 38, -42, 5));
}

/** 🧲 Lure: a red horseshoe magnet, its steel poles pulling down to the right. */
function magnet(context: Ctx) {
  context.save(); context.translate(-2, -2); context.rotate(-0.55);
  context.lineCap = 'butt';
  bar(context, RED, 22, () => { context.moveTo(-24, 22); context.lineTo(-24, -4); context.arc(0, -4, 24, Math.PI, 0); context.lineTo(24, 22); });
  context.lineCap = 'round';
  line(context, 'rgba(255,255,255,.4)', 4, () => context.arc(0, -4, 28, Math.PI * 1.1, Math.PI * 1.45));
  solid(context, STEEL, () => { box(context, -35, 20, 22, 16, 3); box(context, 13, 20, 22, 16, 3); });
  context.restore();
}

/** 🎵 Music from an ad or a radio: two sky-blue quavers joined by their beam. */
function notes(context: Ctx) {
  const shape = () => {
    oval(context, -24, 28, 14, 10.5, -0.35);
    oval(context, 22, 18, 14, 10.5, -0.35);
    context.rect(-17, -30, 7, 56);
    context.rect(29, -40, 7, 56);
    poly(context, -17, -32, 36, -44, 36, -28, -17, -16);
  };
  blob(context, SKY, shape);
  flat(context, SHINE, () => { oval(context, -28, 24, 5, 3, -0.35); oval(context, 18, 14, 5, 3, -0.35); });
}

/** A four-pointed sparkle at (x, y), `r` out. */
function sparkle(context: Ctx, x: number, y: number, radius: number) {
  const factor = radius * 0.28;
  context.moveTo(x, y - radius);
  context.quadraticCurveTo(x + factor, y - factor, x + radius, y); context.quadraticCurveTo(x + factor, y + factor, x, y + radius);
  context.quadraticCurveTo(x - factor, y + factor, x - radius, y); context.quadraticCurveTo(x - factor, y - factor, x, y - radius);
  context.closePath();
}

/** 💗 A like on an ad: a pink heart in a soft pink glow, a sparkle at its shoulder. */
function glowHeart(context: Ctx) {
  context.save(); context.translate(-2, 4);
  solid(context, '#F9B8C6', () => heartPath(context));
  context.save(); context.translate(0, 1); context.scale(0.66, 0.66);
  solid(context, PINK, () => heartPath(context));
  flat(context, SHINE, () => oval(context, -26, -22, 9, 6, -0.7));
  context.restore();
  context.restore();
  solid(context, CREAM, () => sparkle(context, 33, -32, 14));
}

/** 🐠 A tropical fish: a deep yellow body with blue stripes, an orange tail and fin. */
function reefFish(context: Ctx) {
  solid(context, ORANGE, () => poly(context, -20, 0, -46, -24, -38, 0, -46, 24));
  solid(context, ORANGE, () => { context.moveTo(-16, -20); context.quadraticCurveTo(-2, -46, 22, -22); context.closePath(); });
  solid(context, ORANGE, () => { context.moveTo(-10, 22); context.quadraticCurveTo(0, 40, 14, 24); context.closePath(); });
  const body = () => { context.moveTo(44, 0); context.ellipse(6, 0, 38, 28, 0, 0, TAU); };
  solid(context, YELLOW, body);
  inside(context, body, () => flat(context, BLUE, () => { context.rect(-12, -30, 10, 60); context.rect(13, -30, 8, 60); }));
  context.beginPath(); body(); context.stroke();
  solid(context, '#fff', () => dot(context, 29, -6, 6.5));
  flat(context, INK, () => dot(context, 31, -6, 3.2));
}

/**
 * 🏓 Matkot: two flat plywood beach paddles, face-on, and the ball: a red-painted one behind and a plain wooden one in
 * front, each a flat disc with a thin rim line on a short, straight, flat handle.
 */
function matkot(context: Ctx) {
  const paddle = (x: number, y: number, first: number, radius: number, face: string, rim: string, grain: boolean) => {
    context.save(); context.translate(x, y); context.rotate(first);
    solid(context, BLADE, () => box(context, -7, radius - 4, 14, 22, 2));
    const disc = () => dot(context, 0, 0, radius);
    solid(context, face, disc);
    if (grain) inside(context, disc, () => line(context, rim, 2.5, () => { for (const gx of [-12, -2, 9, 18]) { context.moveTo(gx, -radius); context.lineTo(gx, radius); } }));
    line(context, rim, 3, () => dot(context, 0, 0, radius - 5));
    context.beginPath(); disc(); context.stroke();
    context.restore();
  };
  paddle(-17, -13, 0.35, 23, RED, DEEP_RED, false);
  paddle(12, 2, -0.35, 25, BLADE, GRAIN, true);
  solid(context, GOLD, () => dot(context, 35, -35, 8));
}

export const ARCADE: Record<string, Drawing> = {
  '☠': skull, '☣': biohazard, '🧪': testTube, '🧲': magnet,
  '🎵': notes, '💗': glowHeart, '🐠': reefFish, '🏓': matkot,
};
