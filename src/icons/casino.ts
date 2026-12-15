// Icons for the casino, the Undertow and fight night, keyed by the emoji they stand for (icons.ts gathers them). Drawn with the kit (kit.ts), the
// design book's Icons section has the rules.
import {
  type Ctx, type Drawing, CREAM, DARK_WOOD, DEEP_GOLD, DEEP_GREEN, DEEP_RED, GOLD, INK, NIGHT, RED, TAU,
  bar, box, dot, drum, flat, heartPath, inside, line, oval, poly, solid,
} from './kit';

/** A five-pointed star, `r` out to its points. */
function star(context: Ctx, x: number, y: number, radius: number) {
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5, factor = i % 2 ? radius * 0.45 : radius;
    if (i) context.lineTo(x + Math.cos(angle) * factor, y + Math.sin(angle) * factor); else context.moveTo(x + Math.cos(angle) * factor, y + Math.sin(angle) * factor);
  }
  context.closePath();
}

/** 🃏 The blackjack table: two cards fanned, a red back behind the ace of spades. */
function cards(context: Ctx) {
  context.save(); context.translate(-12, -3); context.rotate(-0.24);
  solid(context, RED, () => box(context, -24, -34, 48, 68, 6));
  line(context, '#F7A3A6', 3, () => box(context, -16, -26, 32, 52, 3));
  context.restore();
  context.save(); context.translate(11, 4); context.rotate(0.16);
  solid(context, CREAM, () => box(context, -24, -34, 48, 68, 6));
  // the spade: a heart upside down, on a little stem
  flat(context, NIGHT, () => {
    context.save(); context.translate(1, 0); context.scale(0.38, -0.38); heartPath(context); context.restore();
    poly(context, 1, 4, -7, 20, 9, 20);
  });
  // the A in the corner, as strokes
  line(context, RED, 3.5, () => { context.moveTo(-18, -16); context.lineTo(-13, -28); context.lineTo(-8, -16); context.moveTo(-16, -20); context.lineTo(-10, -20); });
  context.restore();
}

/** 🎡 The roulette table: the wheel seen from the side, its pockets round a gold spindle, the ball in a pocket. */
function rouletteWheel(context: Ctx) {
  const y = 0, rx = 46, ry = 30;
  drum(context, 0, y, rx, ry, 10, DARK_WOOD, '#8A5A3B');
  context.save(); context.translate(0, y); context.scale(1, ry / rx);
  const count = 12, seg = TAU / count;
  for (let i = 0; i < count; i++) {
    flat(context, i === 0 ? '#2E9E49' : i % 2 ? '#D8394B' : '#22303C', () => {
      context.moveTo(0, 0); context.arc(0, 0, 39, i * seg - seg / 2, i * seg + seg / 2); context.closePath();
    });
  }
  context.restore();
  solid(context, '#C3875D', () => oval(context, 0, y, 19, 12.5));
  solid(context, GOLD, () => { context.moveTo(-8, y + 2); context.lineTo(-3, y - 24); context.lineTo(3, y - 24); context.lineTo(8, y + 2); context.quadraticCurveTo(0, y + 6, -8, y + 2); });
  solid(context, GOLD, () => dot(context, 0, y - 28, 7));
  flat(context, 'rgba(255,255,255,.5)', () => dot(context, -2.5, y - 30.5, 2.5));
  solid(context, '#fff', () => dot(context, 27, y + 16, 6));
}

/** 🎟 The casino boat's ticket: red, a notch each side, a gold star and the tear-off stub. */
function ticket(context: Ctx) {
  context.save(); context.rotate(-0.32);
  const body = () => {
    context.moveTo(-41, -23); context.lineTo(41, -23); context.lineTo(41, -8);
    context.arc(41, 0, 8, -Math.PI / 2, Math.PI / 2, true);
    context.lineTo(41, 23); context.lineTo(-41, 23); context.lineTo(-41, 8);
    context.arc(-41, 0, 8, Math.PI / 2, -Math.PI / 2, true);
    context.closePath();
  };
  solid(context, RED, body);
  inside(context, body, () => flat(context, DEEP_RED, () => context.rect(18, -30, 30, 60)));
  flat(context, CREAM, () => { for (let y = -17; y <= 17; y += 8.5) dot(context, 18, y, 2.5); });
  context.beginPath(); body(); context.stroke();
  solid(context, GOLD, () => star(context, -10, 1, 16));
  flat(context, 'rgba(255,255,255,.35)', () => box(context, -34, -17, 16, 5, 2.5));
  context.restore();
}

/** 💎 The slots' gem: a cut diamond, its facets in two blues. */
function gem(context: Ctx) {
  const loser = '#C4ECF8', matrix = '#7FD0EE', distance = '#3E9CC4';
  const shape = () => poly(context, -22, -32, 22, -32, 44, -10, 0, 38, -44, -10);
  solid(context, matrix, shape);
  inside(context, shape, () => {
    flat(context, loser, () => { poly(context, -22, -32, 22, -32, 13, -10, -13, -10); });
    flat(context, distance, () => { poly(context, 13, -10, 44, -10, 0, 38); poly(context, 22, -32, 44, -10, 13, -10); });
  });
  line(context, distance, 2.5, () => { context.moveTo(-44, -10); context.lineTo(44, -10); context.moveTo(-13, -10); context.lineTo(0, 38); });
  context.beginPath(); shape(); context.stroke();
  flat(context, 'rgba(255,255,255,.6)', () => poly(context, -24, -24, -16, -24, -26, -14, -34, -14));
}

/** 💰 Harry's loan booth: a tied sack of money, a green $ on it. */
function moneyBag(context: Ctx) {
  const BAG = '#D8B074', BAG_DEEP = '#B08648';
  solid(context, BAG, () => poly(context, -12, -24, -26, -44, -8, -36, 0, -46, 8, -36, 26, -44, 12, -24));
  const body = () => {
    context.moveTo(-12, -24); context.bezierCurveTo(-52, -4, -50, 44, 0, 44); context.bezierCurveTo(50, 44, 52, -4, 12, -24); context.closePath();
  };
  solid(context, BAG, body);
  inside(context, body, () => flat(context, BAG_DEEP, () => oval(context, 18, 40, 34, 14)));
  context.beginPath(); body(); context.stroke();
  solid(context, DARK_WOOD, () => box(context, -17, -28, 34, 9, 4));
  line(context, DEEP_GREEN, 6, () => {
    context.moveTo(11, 2); context.bezierCurveTo(6, -6, -12, -4, -11, 6); context.bezierCurveTo(-10, 14, 11, 12, 11, 22);
    context.bezierCurveTo(11, 32, -8, 33, -12, 24);
    context.moveTo(0, -6); context.lineTo(0, 34);
  });
  flat(context, 'rgba(255,255,255,.35)', () => oval(context, -24, 0, 6, 12, 0.3));
}

/** 🦈 Samehada, and Harry the loan shark: a mean grey shark, thick fins, a heavy brow over one narrowed eye, a wide grin of teeth. */
function shark(context: Ctx) {
  const state = '#6E8798', S_DEEP = '#4F6575';
  context.save(); context.translate(-1, 3); context.rotate(-0.1);
  // the dorsal fin, tall and thick
  solid(context, S_DEEP, () => { context.moveTo(-14, -18); context.quadraticCurveTo(-4, -34, 4, -46); context.quadraticCurveTo(10, -30, 18, -19); context.closePath(); });
  const body = () => {
    context.moveTo(45, -2); context.quadraticCurveTo(40, -26, 8, -24); context.quadraticCurveTo(-18, -21, -30, -6);
    context.lineTo(-46, -30); context.lineTo(-38, 0); context.lineTo(-46, 26); context.lineTo(-29, 7);
    context.quadraticCurveTo(-6, 27, 22, 24); context.quadraticCurveTo(42, 19, 45, -2); context.closePath();
  };
  solid(context, state, body);
  inside(context, body, () => flat(context, CREAM, () => oval(context, 8, 30, 36, 11)));
  context.beginPath(); body(); context.stroke();
  // the pectoral fin, broad
  solid(context, S_DEEP, () => { context.moveTo(-6, 13); context.quadraticCurveTo(-14, 30, -20, 40); context.quadraticCurveTo(2, 34, 16, 19); context.closePath(); });
  // the grin: a wide white band, one bold zigzag of teeth through it
  solid(context, '#fff', () => { context.moveTo(44, 3); context.quadraticCurveTo(30, 9, 10, 7); context.quadraticCurveTo(28, 34, 44, 3); context.closePath(); });
  line(context, INK, 3.5, () => {
    context.moveTo(12, 9);
    for (let i = 1; i <= 5; i++) { const x = 12 + i * 6.2; context.lineTo(x, (i % 2 ? 18 : 9) - i * 0.9); }
  });
  // one eye, narrowed under a heavy brow slanting down to the snout
  solid(context, '#fff', () => { context.moveTo(11, -15); context.lineTo(35, -7); context.quadraticCurveTo(22, 12, 11, -15); context.closePath(); });
  flat(context, INK, () => dot(context, 26, -3, 4));
  line(context, INK, 6.5, () => { context.moveTo(8, -22); context.lineTo(38, -11); });
  context.restore();
}

/** 🔔 The gong's bell: a gold bell with its clapper, hung from a red cord. */
function bell(context: Ctx) {
  bar(context, DEEP_RED, 5, () => { context.moveTo(0, -46); context.lineTo(0, -34); });
  solid(context, GOLD, () => { context.moveTo(-34, 24); context.quadraticCurveTo(-30, -36, 0, -36); context.quadraticCurveTo(30, -36, 34, 24); context.closePath(); });
  solid(context, DEEP_GOLD, () => box(context, -40, 20, 80, 10, 5));
  solid(context, NIGHT, () => dot(context, 0, 36, 7));
  flat(context, 'rgba(255,255,255,.4)', () => oval(context, -14, -12, 6, 14, 0.2));
}

/** 🥁 The ring's second tier: a red taiko drum with its tacks, two sticks crossed on its head. */
function taiko(context: Ctx) {
  const body = () => {
    context.moveTo(-34, -14); context.quadraticCurveTo(-50, 8, -34, 30); context.ellipse(0, 30, 34, 10, 0, Math.PI, 0, true);
    context.quadraticCurveTo(50, 8, 34, -14); context.closePath();
  };
  solid(context, RED, body);
  inside(context, body, () => flat(context, DEEP_RED, () => oval(context, 26, 8, 14, 40)));
  context.beginPath(); body(); context.stroke();
  flat(context, NIGHT, () => {
    for (let i = 0; i <= 8; i++) {
      const angle = (i / 8) * Math.PI;
      dot(context, Math.cos(angle) * 36, -6 + Math.sin(angle) * 9, 2.5);
      dot(context, Math.cos(angle) * 36, 22 + Math.sin(angle) * 9, 2.5);
    }
  });
  solid(context, CREAM, () => oval(context, 0, -14, 34, 10));
  bar(context, '#C3875D', 6, () => { context.moveTo(-38, -42); context.lineTo(18, -12); context.moveTo(38, -42); context.lineTo(-18, -12); });
}

/** ⛩ The ring's third tier: a grand stone shrine gate, its posts leaning in, a dark cap on its swept-up top beam, a gold plaque. */
function shrineGate(context: Ctx) {
  const STONE = '#A9B4BC', STONE_DEEP = '#8996A0';
  for (const scale2 of [-1, 1]) {
    solid(context, STONE, () => poly(context, scale2 * 19, -30, scale2 * 29, -30, scale2 * 34, 38, scale2 * 21, 38));
    solid(context, NIGHT, () => box(context, scale2 * 27.5 - 9, 36, 18, 7, 2));
  }
  solid(context, GOLD, () => box(context, -9, -32, 18, 22, 3));
  flat(context, DEEP_GOLD, () => box(context, -4, -27, 8, 12, 1.5));
  solid(context, STONE, () => context.rect(-42, -14, 84, 9));
  solid(context, STONE_DEEP, () => { context.moveTo(-42, -36); context.quadraticCurveTo(0, -30, 42, -36); context.lineTo(42, -28); context.quadraticCurveTo(0, -22, -42, -28); context.closePath(); });
  solid(context, NIGHT, () => {
    context.moveTo(-48, -47); context.quadraticCurveTo(0, -36, 48, -47);
    context.lineTo(45, -37); context.quadraticCurveTo(0, -30, -45, -37); context.closePath();
  });
}

/** 🏁 The tech tree's Start: a chequered flag waving from its pole. */
function chequered(context: Ctx) {
  const x0 = -30, x1 = 44, top = -40, height = 40, cols = 6, rows = 4;
  const wave = (x: number) => -6 * Math.sin(((x - x0) / (x1 - x0)) * TAU);
  const at = (x: number, factor: number) => top + wave(x) + factor * height;
  const flag = () => {
    context.moveTo(x0, at(x0, 0));
    for (let i = 1; i <= 24; i++) { const x = x0 + ((x1 - x0) * i) / 24; context.lineTo(x, at(x, 0)); }
    for (let i = 24; i >= 0; i--) { const x = x0 + ((x1 - x0) * i) / 24; context.lineTo(x, at(x, 1)); }
    context.closePath();
  };
  bar(context, DARK_WOOD, 6, () => { context.moveTo(-36, -42); context.lineTo(-36, 44); });
  solid(context, CREAM, flag);
  inside(context, flag, () => flat(context, NIGHT, () => {
    const width = (x1 - x0) / cols;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if ((i + j) % 2) continue;
      const first = x0 + i * width, second = first + width, point = j / rows, other = (j + 1) / rows;
      poly(context, first, at(first, point), (first + second) / 2, at((first + second) / 2, point), second, at(second, point), second, at(second, other), (first + second) / 2, at((first + second) / 2, other), first, at(first, other));
    }
  }));
  context.beginPath(); flag(); context.stroke();
  solid(context, GOLD, () => dot(context, -36, -44, 5));
}

/** 🔓 What a beaten boss opens: the padlock again (🔒's), its shackle up and swung open. */
function unlocked(context: Ctx) {
  context.save(); context.translate(0, 4);
  bar(context, '#9AA7B0', 7, () => { context.moveTo(-14, -2); context.lineTo(-14, -30); context.arc(0, -30, 14, Math.PI, TAU); context.lineTo(14, -20); });
  solid(context, GOLD, () => box(context, -25, -6, 50, 42, 8));
  flat(context, '#7A5A14', () => { dot(context, 0, 10, 5.5); context.rect(-2.5, 10, 5, 14); });
  context.restore();
}

export const CASINO: Record<string, Drawing> = {
  '🃏': cards, '🎡': rouletteWheel, '🎟': ticket, '💎': gem, '💰': moneyBag, '🦈': shark, '🔔': bell,
  '🥁': taiko, '⛩': shrineGate, '🏁': chequered, '🔓': unlocked,
};
