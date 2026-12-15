// Icons for machines, buildings and tools, keyed by the emoji they stand for (icons.ts gathers them). Drawn with the kit (kit.ts), the
// design book's Icons section has the rules.
import {
  type Ctx, type Drawing, CREAM, DARK_WOOD, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, GREEN, INK, NIGHT, RED, STEEL, TAU,
  WOOD, bar, blob, box, dot, flat, inside, line, oval, poly, solid,
} from './kit';

const SHINE = 'rgba(255,255,255,.4)';
/** Bamboo, for the steamer. */
const BAMBOO = '#E3B87A', DEEP_BAMBOO = '#C3875D';
/** Smoke and the darker steel of tools. */
const SMOKE = '#9AA7B0', IRON = '#55636F';
/** A newspaper's inside pages, a shade darker than the front. */
const NEWSPRINT = '#E6DDC4';

/** A drawing scaled by `k` and moved by (dx, dy), to sit it inside the box. */
const fit = (draw: Drawing, factor: number, dx = 0, dy = 0): Drawing => context => { context.translate(dx, dy); context.scale(factor, factor); draw(context); };

/** ⏩ The faster belt: two bold green fast-forward arrows. */
function fastForward(context: Ctx) {
  solid(context, DEEP_GREEN, () => poly(context, -44, -34, 2, 0, -44, 34));
  solid(context, GREEN, () => poly(context, -4, -34, 44, 0, -4, 34));
  flat(context, SHINE, () => poly(context, 2, -22, 18, -10, 2, -10));
}

/** ♨️ Steam baskets: a stacked bamboo steamer, its lid on, steam curling up out of it. */
function steamer(context: Ctx) {
  bar(context, CREAM, 5, () => {
    for (const x of [-18, 0, 18]) {
      context.moveTo(x, -20); context.quadraticCurveTo(x - 8, -28, x, -36); context.quadraticCurveTo(x + 7, -42, x, -48 + (x ? 4 : 0));
    }
  });
  for (const top of [16, -2]) {
    solid(context, BAMBOO, () => box(context, -42, top, 84, 22, 6));
    flat(context, DEEP_BAMBOO, () => context.rect(-40, top + 9, 80, 4));
  }
  context.beginPath(); box(context, -42, -2, 84, 22, 6); context.stroke();
  solid(context, DEEP_BAMBOO, () => { context.moveTo(-40, -2); context.quadraticCurveTo(-36, -20, 0, -20); context.quadraticCurveTo(36, -20, 40, -2); context.closePath(); });
  solid(context, BAMBOO, () => box(context, -8, -26, 16, 8, 3));
  flat(context, SHINE, () => box(context, -36, 1, 10, 6, 3));
}

/** 🏚️ The smokehouse: a little plank shack, its chimney puffing grey smoke. */
function smokehouse(context: Ctx) {
  blob(context, SMOKE, () => { dot(context, 20, -30, 9); dot(context, 30, -38, 10); dot(context, 40, -32, 7); });
  solid(context, DARK_WOOD, () => context.rect(12, -24, 12, 20));
  const walls = () => context.rect(-34, -2, 68, 44);
  solid(context, WOOD, walls);
  inside(context, walls, () => line(context, DARK_WOOD, 3, () => { for (const x of [-20, -6, 8, 22]) { context.moveTo(x, -2); context.lineTo(x, 42); } }));
  context.beginPath(); walls(); context.stroke();
  solid(context, NIGHT, () => box(context, -10, 14, 20, 28, 3));
  solid(context, DEEP_RED, () => poly(context, -46, 2, 0, -30, 46, 2, 40, 8, 0, -20, -40, 8));
}

/** 🛢️ Another salt barrel: a wooden barrel, its hoops, and white salt heaped on top. */
function barrel(context: Ctx) {
  const body = () => {
    context.moveTo(-28, -30); context.quadraticCurveTo(-42, 4, -28, 40); context.lineTo(28, 40);
    context.quadraticCurveTo(42, 4, 28, -30); context.closePath();
  };
  solid(context, WOOD, body);
  inside(context, body, () => {
    line(context, DARK_WOOD, 3, () => { for (const x of [-14, 0, 14]) { context.moveTo(x, -30); context.quadraticCurveTo(x * 1.35, 4, x, 40); } });
    flat(context, NIGHT, () => { context.rect(-50, -18, 100, 7); context.rect(-50, 24, 100, 7); });
    flat(context, 'rgba(255,255,255,.25)', () => context.rect(-30, -30, 8, 70));
  });
  context.beginPath(); body(); context.stroke();
  solid(context, CREAM, () => { context.moveTo(-28, -30); context.quadraticCurveTo(-20, -48, 0, -46); context.quadraticCurveTo(20, -48, 28, -30); context.quadraticCurveTo(0, -24, -28, -30); context.closePath(); });
}

/** 🛝 The bowl slide: a ladder up to a red chute curving down, a bowl riding off its end. */
function slide(context: Ctx) {
  bar(context, STEEL, 5, () => { for (const y of [-14, 2, 18, 34]) { context.moveTo(-38, y); context.lineTo(-22, y); } });
  bar(context, STEEL, 6, () => { context.moveTo(-38, -34); context.lineTo(-38, 42); context.moveTo(-22, -34); context.lineTo(-22, 42); });
  bar(context, RED, 14, () => { context.moveTo(-24, -32); context.bezierCurveTo(6, -32, 0, 34, 34, 34); });
  line(context, '#F27A7E', 3, () => { context.moveTo(-22, -35); context.bezierCurveTo(4, -35, -2, 31, 32, 31); });
  solid(context, CREAM, () => { context.moveTo(16, 6); context.lineTo(42, 6); context.quadraticCurveTo(40, 24, 29, 24); context.quadraticCurveTo(18, 24, 16, 6); context.closePath(); });
  solid(context, GOLD, () => oval(context, 29, 6, 13, 3.5));
}

/** 🍽️ Mama's dining hall: a white plate between a fork and a knife. */
function place(context: Ctx) {
  solid(context, CREAM, () => dot(context, 0, 2, 30));
  line(context, '#E3E6E0', 3, () => context.arc(0, 2, 20, 0, TAU));
  flat(context, SHINE, () => oval(context, -14, -12, 6, 4, -0.7));
  // the fork: its tines, then its handle
  bar(context, STEEL, 6, () => { context.moveTo(-40, -6); context.lineTo(-40, 42); });
  solid(context, STEEL, () => { context.moveTo(-48, -40); context.lineTo(-48, -14); context.quadraticCurveTo(-48, -4, -40, -4); context.quadraticCurveTo(-32, -4, -32, -14); context.lineTo(-32, -40); context.lineTo(-37, -40); context.lineTo(-37, -18); context.lineTo(-43, -18); context.lineTo(-43, -40); context.closePath(); });
  // the knife: its blade, then its handle
  solid(context, STEEL, () => { context.moveTo(34, 2); context.lineTo(34, -32); context.quadraticCurveTo(46, -30, 46, -6); context.lineTo(46, 2); context.closePath(); });
  bar(context, STEEL, 7, () => { context.moveTo(40, 4); context.lineTo(40, 42); });
}

/** A claw hammer, along +x from its handle's end to its head (its face to -y, its claw to +y), in its own frame. */
function hammerAt(context: Ctx) {
  solid(context, WOOD, () => box(context, -48, -7, 82, 14, 7));
  flat(context, DARK_WOOD, () => box(context, -48, -7, 20, 14, 7));
  solid(context, IRON, () => {
    context.moveTo(26, -24); context.lineTo(22, -34); context.lineTo(46, -34); context.lineTo(42, -24); context.lineTo(42, 6);
    context.quadraticCurveTo(38, 20, 22, 28); context.quadraticCurveTo(28, 16, 26, 6); context.closePath();
  });
  flat(context, 'rgba(255,255,255,.3)', () => context.rect(30, -26, 5, 26));
}

/** 🔨 Fix up the arena: a claw hammer, raised to strike. */
function hammer(context: Ctx) {
  context.save(); context.translate(-4, 4); context.scale(0.88, 0.88); context.rotate(-Math.PI / 4); context.translate(-2, 4);
  hammerAt(context);
  context.restore();
}

/** 🛠️ The demo's tools: a hammer and a spanner, crossed. */
function tools(context: Ctx) {
  context.save(); context.translate(0, 3); context.rotate(-3 * Math.PI / 4); context.scale(0.92, 0.92);
  const radius = 13, angle = 0.55;
  solid(context, STEEL, () => {
    context.moveTo(-34, -5);
    context.lineTo(22, -5); context.arc(34, 0, radius, Math.PI + 0.38, TAU - angle); context.lineTo(36, -5); context.lineTo(36, 5); context.lineTo(34 + radius * Math.cos(angle), radius * Math.sin(angle));
    context.arc(34, 0, radius, angle, Math.PI - 0.38); context.lineTo(-34, 5);
    context.arc(-34, 0, 5, Math.PI / 2, -Math.PI / 2);
    context.closePath();
  });
  context.restore();
  context.save(); context.translate(0, 3); context.scale(0.86, 0.86); context.rotate(-Math.PI / 4); context.translate(-2, 4);
  hammerAt(context);
  context.restore();
}

/** 🏷️ The price of a bowl: a gold price tag on its string. */
function tag(context: Ctx) {
  line(context, INK, 3, () => { context.moveTo(-14, -14); context.bezierCurveTo(-30, -30, -40, -20, -44, -40); });
  context.save(); context.rotate(Math.PI / 4);
  const body = () => poly(context, -40, 0, -24, -18, 40, -18, 40, 18, -24, 18);
  solid(context, GOLD, body);
  flat(context, DEEP_GOLD, () => { context.rect(-4, -8, 34, 5); context.rect(-4, 3, 22, 5); });
  context.beginPath(); body(); context.stroke();
  solid(context, CREAM, () => dot(context, -24, 0, 5));
  context.restore();
}

/** 📣 Marketing: a red megaphone calling out, its sound lines spreading. */
function megaphone(context: Ctx) {
  line(context, INK, 4, () => {
    context.arc(30, -8, 12, -0.7, 0.7);
    context.moveTo(30 + 22 * Math.cos(-0.7), -8 + 22 * Math.sin(-0.7)); context.arc(30, -8, 22, -0.7, 0.7);
  });
  context.save(); context.rotate(-0.25); context.translate(-6, 2);
  bar(context, DARK_WOOD, 8, () => { context.moveTo(-12, 8); context.lineTo(-18, 26); });
  solid(context, NIGHT, () => box(context, -42, -9, 14, 18, 4));
  solid(context, RED, () => poly(context, -30, -10, 24, -30, 24, 30, -30, 10));
  flat(context, DEEP_RED, () => poly(context, -30, 4, 24, 16, 24, 30, -30, 10));
  solid(context, CREAM, () => oval(context, 24, 0, 9, 30));
  flat(context, SHINE, () => poly(context, -24, -6, 10, -20, 10, -14, -24, -2));
  context.restore();
}

/** 🗞️ The fix made the papers: a folded newspaper at a slant, the inside pages peeking out behind its front page:
 * a big black headline, a photo and columns of grey lines. */
function paper(context: Ctx) {
  context.save(); context.translate(-1, 1); context.rotate(-0.16);
  // the pages under it, their edges showing to the right and below
  solid(context, NEWSPRINT, () => poly(context, -30, -36, 40, -36, 40, 42, -30, 42));
  line(context, SMOKE, 2.5, () => { context.moveTo(-26, 37); context.lineTo(36, 37); context.moveTo(35, -31); context.lineTo(35, 36); });
  // the front page
  const page = () => poly(context, -38, -42, 32, -42, 32, 34, -38, 34);
  solid(context, CREAM, page);
  flat(context, NIGHT, () => box(context, -31, -35, 56, 11, 2));
  line(context, INK, 2.5, () => { context.moveTo(-31, -19); context.lineTo(25, -19); });
  solid(context, SMOKE, () => context.rect(-30, -11, 22, 18));
  line(context, SMOKE, 3.5, () => {
    for (const y of [-10, -2, 6]) { context.moveTo(-1, y); context.lineTo(25, y); }
    for (const y of [16, 25]) { context.moveTo(-31, y); context.lineTo(25, y); }
  });
  context.restore();
}

/** ⏱️ The arcade's round timer: a steel stopwatch, its red hand sweeping round. */
function stopwatch(context: Ctx) {
  solid(context, IRON, () => box(context, -8, -46, 16, 10, 3));
  bar(context, IRON, 6, () => { context.moveTo(0, -36); context.lineTo(0, -30); });
  context.save(); context.translate(0, 6); context.rotate(Math.PI / 4);
  solid(context, IRON, () => box(context, -5, -46, 10, 9, 3));
  context.restore();
  solid(context, STEEL, () => dot(context, 0, 6, 38));
  solid(context, CREAM, () => dot(context, 0, 6, 29));
  line(context, INK, 3.5, () => {
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      context.moveTo(Math.cos(angle) * 21, 6 + Math.sin(angle) * 21); context.lineTo(Math.cos(angle) * 26, 6 + Math.sin(angle) * 26);
    }
  });
  flat(context, 'rgba(229,72,77,.3)', () => { context.moveTo(0, 6); context.arc(0, 6, 26, -Math.PI / 2, 0.1); context.closePath(); });
  bar(context, RED, 4, () => { context.moveTo(0, 6); context.lineTo(18, 13); });
  solid(context, RED, () => dot(context, 0, 6, 5));
  flat(context, SHINE, () => oval(context, -24, -12, 4, 9, 0.7));
}

export const WORKS: Record<string, Drawing> = {
  '⏩': fit(fastForward, 0.92), '♨': fit(steamer, 0.92, 0, 3), '🏚': fit(smokehouse, 0.92, -2, 3), '🛢': fit(barrel, 0.94, 0, 2),
  '🛝': slide, '🍽': fit(place, 0.9), '🔨': hammer, '🛠': tools, '🏷': tag, '📣': megaphone, '🗞': paper,
  '⏱': fit(stopwatch, 0.94, 0, 1),
};
