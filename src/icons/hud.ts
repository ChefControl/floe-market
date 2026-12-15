// Icons for the HUD, settings and the buttons, keyed by the emoji they stand for (icons.ts gathers them). Drawn with the kit (kit.ts), the
// design book's Icons section has the rules.
import {
  type Ctx, type Drawing, BLUE, CREAM, DEEP_GOLD, DEEP_RED, GOLD, INK, NIGHT, RED, SKY, STEEL, TAU, WOOD,
  bar, blob, box, dot, flat, inside, line, oval, poly, solid,
} from './kit';

const SHINE = 'rgba(255,255,255,.4)';

/** ⚙️ The settings button: a steel gear with eight teeth and a hole through its middle. */
function gear(context: Ctx) {
  const teeth = 8, right = 44, radius = 33, hole = 12;
  const path = () => {
    for (let i = 0; i < teeth; i++) {
      const angle = (i / teeth) * TAU - Math.PI / 2, width = 0.2;
      const pts: [number, number][] = [[radius, angle - 0.36], [right, angle - width], [right, angle + width], [radius, angle + 0.36]];
      pts.forEach(([rad, an], j) => {
        const x = Math.cos(an) * rad, y = Math.sin(an) * rad;
        if (i === 0 && j === 0) context.moveTo(x, y); else context.lineTo(x, y);
      });
    }
    context.closePath();
    // the hole: wound the other way, so it's left empty
    context.moveTo(hole, 0); context.arc(0, 0, hole, 0, -TAU, true);
  };
  solid(context, STEEL, path);
  flat(context, '#9AA7B0', () => { context.moveTo(22, 0); context.arc(0, 0, 22, 0, TAU); context.moveTo(hole, 0); context.arc(0, 0, hole, 0, -TAU, true); });
  context.beginPath(); context.moveTo(hole, 0); context.arc(0, 0, hole, 0, TAU); context.stroke();
  flat(context, SHINE, () => oval(context, -20, -18, 6, 9, 0.8));
}

/** 🏆 The scoreboard button: a gold cup with two handles on a wooden plinth. */
function trophy(context: Ctx) {
  bar(context, DEEP_GOLD, 6, () => {
    context.moveTo(-24, -32); context.bezierCurveTo(-46, -32, -44, -4, -18, 0);
    context.moveTo(24, -32); context.bezierCurveTo(46, -32, 44, -4, 18, 0);
  });
  solid(context, DEEP_GOLD, () => poly(context, -7, 6, 7, 6, 9, 26, -9, 26));
  solid(context, GOLD, () => { context.moveTo(-28, -40); context.lineTo(28, -40); context.bezierCurveTo(28, -6, 14, 10, 0, 10); context.bezierCurveTo(-14, 10, -28, -6, -28, -40); context.closePath(); });
  flat(context, SHINE, () => oval(context, -14, -24, 5, 11, 0.15));
  solid(context, WOOD, () => box(context, -24, 24, 48, 20, 4));
  flat(context, GOLD, () => box(context, -10, 30, 20, 7, 2));
}

/** The speaker that 🔊 and 🔇 share: a steel box and its cone, facing right. */
function speaker(context: Ctx) {
  blob(context, STEEL, () => { box(context, -44, -14, 20, 28, 4); poly(context, -28, -14, -4, -34, -4, 34, -28, 14); });
  flat(context, SHINE, () => box(context, -40, -10, 6, 12, 3));
}

/** 🔊 Sound on: the speaker, two sound waves coming out of it. */
function loud(context: Ctx) {
  context.translate(2, 0);
  speaker(context);
  bar(context, SKY, 6, () => {
    context.moveTo(8, -14); context.quadraticCurveTo(16, 0, 8, 14);
    context.moveTo(20, -28); context.quadraticCurveTo(36, 0, 20, 28);
  });
}

/** 🔇 Muted: the speaker with a red cross where its sound was. */
function muted(context: Ctx) {
  speaker(context);
  bar(context, RED, 7, () => { context.moveTo(12, -16); context.lineTo(40, 16); context.moveTo(40, -16); context.lineTo(12, 16); });
}

/** ☁️ Cloud save: a white puffy cloud. */
function cloud(context: Ctx) {
  const shape = () => {
    dot(context, -22, 8, 18); dot(context, -2, -8, 24); dot(context, 22, 2, 18);
    box(context, -40, 4, 80, 26, 13);
  };
  blob(context, CREAM, shape);
  inside(context, shape, () => flat(context, '#D6E7EF', () => context.rect(-50, 20, 100, 20)));
  flat(context, SHINE, () => oval(context, -10, -18, 8, 5, -0.5));
}

/** A four-pointed sparkle at (x, y), `r` from the middle to each point. */
function sparkle(context: Ctx, x: number, y: number, radius: number) {
  const factor = radius * 0.16;
  solid(context, GOLD, () => {
    context.moveTo(x, y - radius);
    context.quadraticCurveTo(x + factor, y - factor, x + radius, y);
    context.quadraticCurveTo(x + factor, y + factor, x, y + radius);
    context.quadraticCurveTo(x - factor, y + factor, x - radius, y);
    context.quadraticCurveTo(x - factor, y - factor, x, y - radius);
    context.closePath();
  });
}
/** ✨ Graphics: three gold sparkles, one big and two small. */
function sparkles(context: Ctx) {
  sparkle(context, -8, 8, 36);
  sparkle(context, 28, -26, 17);
  sparkle(context, 30, 30, 12);
}

/** 🕹️ Controls (and the arcade): a red-topped joystick on a dark base with a gold button. */
function joystick(context: Ctx) {
  solid(context, '#55636F', () => { context.moveTo(-42, 42); context.lineTo(-34, 14); context.lineTo(34, 14); context.lineTo(42, 42); context.closePath(); });
  flat(context, '#7A8894', () => poly(context, -32, 18, 32, 18, 34, 25, -34, 25));
  solid(context, NIGHT, () => oval(context, 4, 18, 12, 4));
  bar(context, '#3B4652', 7, () => { context.moveTo(4, 18); context.lineTo(-6, -18); });
  solid(context, RED, () => dot(context, -8, -26, 18));
  flat(context, SHINE, () => oval(context, -15, -33, 6, 4, -0.6));
  solid(context, GOLD, () => oval(context, -22, 31, 8, 4));
}

/** 👕 Your look: a T-shirt from the wardrobe, sky blue with a darker collar. */
function tshirt(context: Ctx) {
  solid(context, SKY, () => {
    context.moveTo(-12, -38); context.quadraticCurveTo(0, -28, 12, -38);
    context.lineTo(46, -22); context.lineTo(36, 0); context.lineTo(26, -6);
    context.lineTo(26, 40); context.lineTo(-26, 40); context.lineTo(-26, -6);
    context.lineTo(-36, 0); context.lineTo(-46, -22); context.closePath();
  });
  line(context, BLUE, 5, () => { context.moveTo(-11, -36); context.quadraticCurveTo(0, -26, 11, -36); });
  flat(context, SHINE, () => box(context, -20, -12, 7, 28, 3.5));
}

/** 🎲 Surprise me: a white die, three of its faces showing, the red one-spot on top. */
function die(context: Ctx) {
  solid(context, CREAM, () => box(context, -36, -12, 54, 52, 6));
  solid(context, '#E6DBC0', () => poly(context, 18, -12, 40, -30, 40, 20, 18, 40));
  solid(context, CREAM, () => poly(context, -36, -12, -14, -30, 40, -30, 18, -12));
  flat(context, RED, () => oval(context, 2, -21, 7, 4));
  flat(context, INK, () => { dot(context, -24, 0, 4.5); dot(context, -9, 14, 4.5); dot(context, 6, 28, 4.5); });
  flat(context, INK, () => { oval(context, 29, -12, 3, 4); oval(context, 29, 18, 3, 4); });
}

/** 🐞 Report a bug: a chubby red ladybird from above, a big black head with two friendly eyes, four big spots. */
function ladybird(context: Ctx) {
  // stubby legs and two curled feelers, under everything
  line(context, INK, 5, () => {
    for (const scale2 of [-1, 1]) { context.moveTo(scale2 * 32, 6); context.lineTo(scale2 * 45, 2); context.moveTo(scale2 * 30, 30); context.lineTo(scale2 * 42, 38); }
  });
  line(context, INK, 4, () => { for (const scale2 of [-1, 1]) { context.moveTo(scale2 * 7, -36); context.quadraticCurveTo(scale2 * 10, -46, scale2 * 20, -44); } });
  flat(context, INK, () => { dot(context, -20, -43, 4.5); dot(context, 20, -43, 4.5); });
  const shell = () => oval(context, 0, 12, 40, 33);
  solid(context, RED, shell);
  inside(context, shell, () => flat(context, NIGHT, () => { dot(context, -21, 8, 8.5); dot(context, 21, 8, 8.5); dot(context, -16, 31, 7.5); dot(context, 16, 31, 7.5); }));
  line(context, INK, 4, () => { context.moveTo(0, -6); context.lineTo(0, 45); });
  flat(context, SHINE, () => oval(context, -25, -6, 5, 8, 0.7));
  solid(context, NIGHT, () => oval(context, 0, -20, 22, 17));
  for (const scale2 of [-1, 1]) {
    solid(context, '#fff', () => dot(context, scale2 * 9, -22, 6.5));
    flat(context, INK, () => dot(context, scale2 * 9 + 1, -21, 3.5));
    flat(context, '#fff', () => dot(context, scale2 * 9 - 0.5, -23.5, 1.3));
  }
  flat(context, 'rgba(232,96,122,.75)', () => { oval(context, -15, -11, 4, 2.6); oval(context, 15, -11, 4, 2.6); });
}

/** 🖍️ Draw-a-Bug: a red crayon at a slant, its paper wrapper banded dark. */
function crayon(context: Ctx) {
  context.save(); context.rotate(-Math.PI / 4);
  solid(context, RED, () => { context.moveTo(20, -12); context.lineTo(43, -4); context.quadraticCurveTo(47, 0, 43, 4); context.lineTo(20, 12); context.closePath(); });
  const body = () => box(context, -46, -14, 68, 28, 6);
  solid(context, RED, body);
  inside(context, body, () => {
    flat(context, DEEP_RED, () => { context.rect(-34, -14, 8, 28); context.rect(4, -14, 8, 28); });
    flat(context, SHINE, () => context.rect(-46, -9, 68, 5));
  });
  context.beginPath(); body(); context.stroke();
  context.restore();
}

/** 🗑️ Toss: a steel bin with its lid and handle, ribs down its side. */
function bin(context: Ctx) {
  const body = () => poly(context, -30, -22, 30, -22, 24, 42, -24, 42);
  solid(context, STEEL, body);
  inside(context, body, () => line(context, '#9AA7B0', 4, () => { for (const x of [-12, 0, 12]) { context.moveTo(x, -16); context.lineTo(x * 0.85, 36); } }));
  flat(context, SHINE, () => poly(context, -24, -18, -17, -18, -15, 36, -19, 36));
  context.beginPath(); body(); context.stroke();
  bar(context, '#9AA7B0', 5, () => { context.moveTo(-10, -32); context.lineTo(-10, -40); context.lineTo(10, -40); context.lineTo(10, -32); });
  solid(context, STEEL, () => box(context, -38, -32, 76, 11, 5));
}

/** 🛒 Buy: a shopping trolley, its red wire basket on a steel frame, the handle up the back and two black wheels. */
function trolley(context: Ctx) {
  context.save(); context.translate(2, -1); context.scale(0.92, 0.92);
  // the basket: its back edge runs along the frame, its floor level with the bottom rail
  const TL = [-28, -26], TR = [44, -26], BR = [36, 12], BL = [-18, 12];
  const back = (y: number) => TL[0] + (BL[0] - TL[0]) * (y - TL[1]) / (BL[1] - TL[1]);
  // the frame: the handle's grip, down the basket's back edge, along the bottom rail and up to the basket's front
  bar(context, STEEL, 6, () => {
    context.moveTo(-42, -36); context.lineTo(back(-36), -36); context.lineTo(back(24), 24); context.lineTo(BR[0], 24); context.lineTo(BR[0], BR[1]);
  });
  const basket = () => poly(context, TL[0], TL[1], TR[0], TR[1], BR[0], BR[1], BL[0], BL[1]);
  solid(context, RED, basket);
  inside(context, basket, () => line(context, DEEP_RED, 3.5, () => {
    for (const item of [0.25, 0.5, 0.75]) {
      context.moveTo(TL[0] + (TR[0] - TL[0]) * item, TL[1]); context.lineTo(BL[0] + (BR[0] - BL[0]) * item, BL[1]);
    }
    context.moveTo(-50, -7); context.lineTo(50, -7);
  }));
  context.beginPath(); basket(); context.stroke();
  // the wheels, evenly under the rail
  for (const x of [back(24) + 8, BR[0] - 8]) { solid(context, NIGHT, () => dot(context, x, 34, 8)); flat(context, STEEL, () => dot(context, x, 34, 3)); }
  context.restore();
}

/** 💬 Talk: a white speech bubble, its tail down to the left, three dots inside: bubble and tail one outlined shape. */
function talk(context: Ctx) {
  const loser = -44, right = 44, time = -36, end = 22, radius = 20;
  solid(context, CREAM, () => {
    context.moveTo(loser + radius, time);
    context.arcTo(right, time, right, end, radius); context.arcTo(right, end, loser, end, radius);
    // along the bottom to the tail, out to its tip and back
    context.lineTo(-6, end);
    context.quadraticCurveTo(-14, 36, -36, 44);
    context.quadraticCurveTo(-24, 34, -22, end);
    context.arcTo(loser, end, loser, time, radius); context.arcTo(loser, time, right, time, radius);
    context.closePath();
  });
  flat(context, INK, () => { dot(context, -18, -7, 5.5); dot(context, 0, -7, 5.5); dot(context, 18, -7, 5.5); });
  flat(context, SHINE, () => oval(context, -26, -25, 9, 4, -0.2));
}

/** 🛡️ The privacy notice: a blue shield, its left half lighter, with a gold tick across it. */
function shield(context: Ctx) {
  const path = () => {
    context.moveTo(0, -44);
    context.quadraticCurveTo(20, -34, 40, -34); context.lineTo(40, -6);
    context.quadraticCurveTo(38, 28, 0, 46); context.quadraticCurveTo(-38, 28, -40, -6);
    context.lineTo(-40, -34); context.quadraticCurveTo(-20, -34, 0, -44);
    context.closePath();
  };
  solid(context, BLUE, path);
  inside(context, path, () => flat(context, SKY, () => context.rect(-50, -50, 50, 100)));
  // the outline again, over the lighter half
  context.beginPath(); path(); context.stroke();
  bar(context, GOLD, 8, () => { context.moveTo(-18, 0); context.lineTo(-5, 14); context.lineTo(20, -14); });
  flat(context, SHINE, () => oval(context, -24, -24, 8, 4, -0.4));
}

export const HUD: Record<string, Drawing> = {
  '⚙': gear, '🏆': trophy, '🔊': loud, '🔇': muted, '☁': cloud, '✨': sparkles, '🕹': joystick,
  '👕': tshirt, '🎲': die, '🐞': ladybird, '🖍': crayon, '🗑': bin, '🛒': trolley, '💬': talk,
  '🛡': shield,
};
