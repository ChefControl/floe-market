// Icons for people and faces, keyed by the emoji they stand for (icons.ts gathers them). Drawn with the kit (kit.ts), the
// design book's Icons section has the rules.
import {
  type Ctx, type Drawing, BLUE, CREAM, DEEP_RED, GOLD, INK, NIGHT, OUT, PINK, RED, SKIN, SKY, STEEL, TAU,
  bar, blob, box, dot, flat, inside, line, oval, poly, solid,
} from './kit';

/** The faces' yellow (😐 in icons.ts), their tears' blue, and the cheeks' blush. */
const FACE = '#F7D038', TEAR = '#6EC3F0', BLUSH = 'rgba(229,72,77,.35)', HAIR = '#3B2A20';
/** A zombie's sickly green, light and deep. */
const ZOMBIE = '#9BCB6A', DEEP_ZOMBIE = '#6E9E48';
/** Eddie's purple suit (🤝), as on his 3D model (family.ts). */
const SUIT = '#5E3A7E';
/** A deeper skin for the hand behind in a handshake (🤝), so the two hands part. */
const DEEP_SKIN = '#E0A97C';
/** A shine on the upper left. */
const SHINE = 'rgba(255,255,255,.4)';

// ---------- helpers ----------

/** A chef's toque: its band on the brow at (x, y), `w` wide, and the puffed top above it. */
function toque(context: Ctx, x: number, y: number, width: number) {
  blob(context, CREAM, () => {
    dot(context, x - width * 0.28, y - width * 0.4, width * 0.3); dot(context, x + width * 0.28, y - width * 0.4, width * 0.3); dot(context, x, y - width * 0.52, width * 0.33);
    context.rect(x - width * 0.42, y - width * 0.42, width * 0.84, width * 0.36);
  });
  solid(context, CREAM, () => box(context, x - width / 2, y - width * 0.16, width, width * 0.26, width * 0.08));
}

/** A chef's white jacket: a hump from shoulders at `y` down to the bottom of the box, `w` wide, with two buttons. */
function jacket(context: Ctx, x: number, y: number, width: number, bottom = 46) {
  solid(context, CREAM, () => {
    context.moveTo(x - width / 2, bottom); context.quadraticCurveTo(x - width / 2 + 2, y, x, y); context.quadraticCurveTo(x + width / 2 - 2, y, x + width / 2, bottom);
    context.closePath();
  });
  flat(context, STEEL, () => { dot(context, x + width * 0.1, y + (bottom - y) * 0.45, width * 0.045); dot(context, x + width * 0.1, y + (bottom - y) * 0.78, width * 0.045); });
}

/** A round yellow face emoji, the size of 😐's. */
const face = (context: Ctx) => solid(context, FACE, () => dot(context, 0, 0, 44));

// ---------- the drawings ----------

/** 💪 Fans fed this fight: the wrestler's arm, flexed: a white sleeve at the shoulder, the upper arm out flat with
 * its bicep bulging, the forearm straight up and the fist on top. */
function flex(context: Ctx) {
  blob(context, SKIN, () => {
    box(context, -36, 14, 74, 28, 14);
    oval(context, -8, 10, 21, 18);
    box(context, 18, -24, 24, 60, 12);
  });
  // the fist: one round knob, two of its curled fingers' creases on the front, towards the head
  solid(context, SKIN, () => box(context, 10, -46, 34, 30, 14));
  line(context, INK, 3, () => { context.moveTo(10, -36); context.quadraticCurveTo(16, -37, 21, -34); context.moveTo(10, -26); context.quadraticCurveTo(16, -27, 21, -24); });
  flat(context, SHINE, () => oval(context, -14, 2, 9, 5, -0.3));
  solid(context, CREAM, () => box(context, -46, 8, 16, 38, 6));
}

/** 👥 The fight's crowd: two people side by side, one a step behind. */
function crowd(context: Ctx) {
  const person = (x: number, y: number, scale2: number, shirt: string) => {
    solid(context, shirt, () => { context.moveTo(x - 26 * scale2, y + 44 * scale2); context.quadraticCurveTo(x - 25 * scale2, y + 8 * scale2, x, y + 8 * scale2); context.quadraticCurveTo(x + 25 * scale2, y + 8 * scale2, x + 26 * scale2, y + 44 * scale2); context.closePath(); });
    solid(context, SKIN, () => dot(context, x, y - 12 * scale2, 16 * scale2));
    flat(context, HAIR, () => { context.moveTo(x - 16 * scale2, y - 12 * scale2); context.arc(x, y - 12 * scale2, 16 * scale2, Math.PI, TAU); context.closePath(); });
  };
  person(14, -6, 0.92, SKY);
  person(-14, 2, 1, BLUE);
}

/** 👨‍🍳 The cook you hire: a chef with a big moustache under his white toque, in his white jacket. */
function cook(context: Ctx) {
  jacket(context, 0, 20, 64);
  flat(context, RED, () => poly(context, -9, 20, 9, 20, 0, 30));
  solid(context, SKIN, () => dot(context, 0, 4, 19));
  flat(context, INK, () => { dot(context, -7, 0, 2.6); dot(context, 7, 0, 2.6); });
  flat(context, BLUSH, () => { dot(context, -12, 8, 4); dot(context, 12, 8, 4); });
  solid(context, HAIR, () => { oval(context, -7, 10, 8, 4, 0.25); oval(context, 7, 10, 8, 4, -0.25); });
  toque(context, 0, -12, 40);
}

/** 🧑‍🍳 The kitchen crew: two chefs in toques, one a step behind the other. */
function crew(context: Ctx) {
  const chef = (x: number, y: number, scale2: number) => {
    context.save(); context.translate(x, y); context.scale(scale2, scale2);
    jacket(context, 0, 20, 52, (46 - y) / scale2);
    solid(context, SKIN, () => dot(context, 0, 4, 15));
    flat(context, INK, () => { dot(context, -5.5, 2, 2.4); dot(context, 5.5, 2, 2.4); });
    line(context, INK, 2.5, () => context.arc(0, 6, 6, 0.25 * Math.PI, 0.75 * Math.PI));
    toque(context, 0, -8, 32);
    context.restore();
  };
  chef(16, -6, 0.95);
  chef(-14, 4, 1);
}

/** 😋 Yummy: eyes shut happy, a big smile, and the tongue out at the corner, licking the lip. */
function yum(context: Ctx) {
  face(context);
  line(context, INK, 5, () => { context.moveTo(-26, -6); context.quadraticCurveTo(-16, -20, -6, -6); context.moveTo(6, -6); context.quadraticCurveTo(16, -20, 26, -6); });
  flat(context, BLUSH, () => { dot(context, -29, 10, 6); dot(context, 29, 10, 6); });
  solid(context, PINK, () => { context.moveTo(6, 18); context.quadraticCurveTo(10, 38, 22, 36); context.quadraticCurveTo(34, 32, 26, 12); context.closePath(); });
  line(context, DEEP_RED, 3, () => { context.moveTo(16, 21); context.quadraticCurveTo(20, 27, 21, 31); });
  line(context, INK, 5, () => { context.moveTo(-26, 10); context.quadraticCurveTo(0, 30, 28, 12); });
}

/** 😢 Down at the casino, and the restroom to cry it out in: sad brows, a frown, and one tear on the cheek. */
function sad(context: Ctx) {
  face(context);
  line(context, INK, 5, () => { context.moveTo(-28, -18); context.lineTo(-10, -24); context.moveTo(28, -18); context.lineTo(10, -24); });
  flat(context, INK, () => { oval(context, -15, -6, 5, 7); oval(context, 15, -6, 5, 7); });
  line(context, INK, 5, () => context.arc(0, 32, 13, -0.82 * Math.PI, -0.18 * Math.PI));
  solid(context, TEAR, () => { context.moveTo(-17, 2); context.quadraticCurveTo(-26, 16, -26, 21); context.arc(-17, 21, 9, Math.PI, 0, true); context.quadraticCurveTo(-8, 16, -17, 2); context.closePath(); });
}

/** 🙂 A local fighter, nobody special: a plain, friendly smile. */
function smile(context: Ctx) {
  face(context);
  flat(context, INK, () => { oval(context, -15, -8, 5, 7.5); oval(context, 15, -8, 5, 7.5); });
  line(context, INK, 5, () => context.arc(0, 4, 20, 0.22 * Math.PI, 0.78 * Math.PI));
}

/** 🚶 Not today: the chef walking off, in no hurry. */
function walk(context: Ctx) {
  const PANTS = '#22303C', NEAR = '#34495C';
  bar(context, CREAM, 8, () => { context.moveTo(0, -18); context.lineTo(-10, -4); context.lineTo(-14, 6); });
  bar(context, PANTS, 9, () => { context.moveTo(-2, 8); context.lineTo(-10, 24); context.lineTo(-18, 40); });
  solid(context, CREAM, () => box(context, -9, -22, 18, 34, 8));
  bar(context, NEAR, 9, () => { context.moveTo(2, 8); context.lineTo(10, 24); context.lineTo(14, 40); });
  bar(context, NIGHT, 4, () => { context.moveTo(-19, 41); context.lineTo(-13, 42); context.moveTo(15, 41); context.lineTo(21, 41); });
  bar(context, CREAM, 8, () => { context.moveTo(2, -16); context.lineTo(12, -2); context.lineTo(18, 6); });
  solid(context, SKIN, () => dot(context, 2, -34, 11));
  flat(context, HAIR, () => { context.moveTo(-9, -34); context.arc(2, -34, 11, Math.PI, TAU * 0.92); context.closePath(); });
}

/** 🚔 Is this legal?: a police car, front on, its lights on the roof. */
function police(context: Ctx) {
  const LIGHT_BLUE = '#3D8BFF';
  context.translate(0, -3);
  solid(context, NIGHT, () => { box(context, -38, 22, 18, 20, 5); box(context, 20, 22, 18, 20, 5); });
  solid(context, CREAM, () => { context.moveTo(-28, -2); context.lineTo(-22, -24); context.quadraticCurveTo(0, -28, 22, -24); context.lineTo(28, -2); context.closePath(); });
  flat(context, SKY, () => poly(context, -22, -4, -18, -19, 18, -19, 22, -4));
  solid(context, BLUE, () => box(context, -44, -6, 88, 34, 10));
  flat(context, CREAM, () => context.rect(-42, 6, 84, 6));
  solid(context, GOLD, () => { dot(context, -31, 4, 6); dot(context, 31, 4, 6); });
  flat(context, NIGHT, () => box(context, -14, 16, 28, 6, 3));
  solid(context, RED, () => box(context, -16, -36, 16, 10, 4));
  solid(context, LIGHT_BLUE, () => box(context, 0, -36, 16, 10, 4));
}

/** 🤝 Shaking on it: Eddie fixing a fight, the chef joining the fights. Drawn the way emoji draw a handshake: two hands
 * meet at a gentle slant, Eddie's in front from his purple suit and white shirt cuff on the left, its four fingers as
 * bands wrapped over the chef's hand; the chef's from his white sleeve on the right, behind, his fingertips peeking out
 * under Eddie's palm and his thumb across the back of it. */
function shake(context: Ctx) {
  const end = 8.5, TIPS = [38, 39, 34, 27];
  context.save(); context.translate(0, -3);
  /** Eddie's fingers' frame: from the index finger's root, pointing down-right, the other fingers stacked below it. */
  const compute = (callback: () => void) => { context.save(); context.translate(-8, -20); context.rotate(0.62); callback(); context.restore(); };
  // the chef's hand, behind: the back of it on the right, and his fingertips curled round under Eddie's palm
  blob(context, DEEP_SKIN, () => {
    context.moveTo(34, -22); context.lineTo(2, -22); context.lineTo(-8, 8); context.lineTo(2, 24); context.quadraticCurveTo(8, 27, 14, 22);
    context.lineTo(30, 8); context.quadraticCurveTo(34, 5, 34, 0); context.closePath();
  });
  compute(() => { for (let i = 0; i < 4; i++) solid(context, DEEP_SKIN, () => box(context, 1 + i * 7.4, 26, 7.4, 16 - i * 0.5, 3.7)); });
  // Eddie's hand in front: palm and four fingers as one shape, the fingers parted by three creases
  blob(context, SKIN, () => {
    context.moveTo(-34, -22); context.lineTo(-6, -22); context.lineTo(-6, 0); context.lineTo(-30, 10); context.lineTo(-34, 6); context.closePath();
    compute(() => {
      context.moveTo(-2, 0); context.lineTo(TIPS[0] - end / 2, 0);
      TIPS.forEach((time, i) => context.arc(time - end / 2, i * end + end / 2, end / 2, -Math.PI / 2, Math.PI / 2));
      context.lineTo(-2, 4 * end); context.closePath();
    });
  });
  compute(() => line(context, INK, 3, () => { for (let i = 1; i < 4; i++) { context.moveTo(16, i * end); context.lineTo(TIPS[i] - 7, i * end); } }));
  // the chef's thumb across the back of Eddie's hand, its root hidden in the chef's palm (no outline there)
  const thumb = () => {
    context.moveTo(18, -22); context.lineTo(-8, -26); context.quadraticCurveTo(-20, -28, -20, -19);
    context.quadraticCurveTo(-20, -12, -10, -12); context.lineTo(12, -10);
  };
  flat(context, DEEP_SKIN, () => { thumb(); context.lineTo(22, -16); context.closePath(); });
  line(context, INK, OUT, thumb);
  flat(context, SHINE, () => oval(context, -22, -10, 5, 3.5, -0.3));
  // the sleeves: Eddie's purple with a white shirt cuff, the chef's white
  const sleeve = (side: number, cloth: string, cuff?: string) => {
    context.save(); context.scale(side, 1); context.translate(-38, -8); context.rotate(-0.12);
    solid(context, cloth, () => box(context, -8, -19, 16, 36, 4));
    if (cuff) solid(context, cuff, () => box(context, 3, -18, 6, 34, 3));
    context.restore();
  };
  sleeve(1, SUIT, CREAM);
  sleeve(-1, CREAM);
  context.restore();
}

/** 🧟 The arcade's horde: a cute green zombie, arms out, one eye bigger than the other. */
function zombie(context: Ctx) {
  bar(context, ZOMBIE, 9, () => { context.moveTo(-4, 16); context.lineTo(33, 14); });
  solid(context, BLUE, () => { context.moveTo(-36, 46); context.quadraticCurveTo(-34, 12, -8, 12); context.quadraticCurveTo(16, 12, 18, 46); context.closePath(); });
  bar(context, ZOMBIE, 9, () => { context.moveTo(-6, 26); context.lineTo(37, 26); });
  solid(context, ZOMBIE, () => dot(context, -6, -14, 26));
  flat(context, DEEP_ZOMBIE, () => { dot(context, -20, -28, 4); dot(context, 8, -4, 3); });
  flat(context, INK, () => { context.moveTo(-28, -30); context.lineTo(-20, -40); context.lineTo(-14, -32); context.lineTo(-6, -42); context.lineTo(2, -32); context.lineTo(6, -39); context.lineTo(14, -28); context.arc(-6, -14, 26, -0.5, Math.PI + 0.6, true); context.closePath(); });
  solid(context, '#fff', () => dot(context, 4, -14, 7));
  flat(context, INK, () => { dot(context, 6, -14, 3); dot(context, -14, -14, 3); });
  line(context, INK, 3, () => { context.moveTo(-14, -2); context.lineTo(8, -2); });
  flat(context, CREAM, () => context.rect(-6, -2, 5, 4));
}

/** 👁 Watch: one wide eye, its iris and a shine. */
function look(context: Ctx) {
  const almond = () => { context.moveTo(-44, 0); context.quadraticCurveTo(0, -46, 44, 0); context.quadraticCurveTo(0, 46, -44, 0); context.closePath(); };
  solid(context, '#fff', almond);
  inside(context, almond, () => {
    solid(context, SKY, () => dot(context, 0, 0, 20));
    flat(context, INK, () => dot(context, 0, 0, 10));
    flat(context, '#fff', () => dot(context, -7, -7, 5));
  });
  context.beginPath(); almond(); context.stroke();
}

export const PEOPLE: Record<string, Drawing> = {
  '💪': flex, '👥': crowd, '👨‍🍳': cook, '🧑‍🍳': crew, '😋': yum, '😢': sad, '🙂': smile, '🚶': walk, '🚔': police,
  '🤝': shake, '🧟': zombie, '👁': look,
};
