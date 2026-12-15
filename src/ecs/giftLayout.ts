export interface Gift {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  yaw: number;
  wrap: number;
  ribbon: number;
}
type Point = { x: number; z: number };
type Box = (p: Point, x: number, z: number, hx: number, hz: number) => void;

export function giftLayout(HOUSE_PATH_Z: number) {
  /**
   * Her front wall, and the spots on the ground the pile grows from: along the wall from just beside the door to the
   * corner of the house, and out into the yard. (Right in front of the door is hidden under the eaves from where the
   * camera looks, so the pile starts beside it, on the camera's side.)
   */
  const WALL = 24.4,
    CELL = 0.3,
    FY = 0.15;
  const COLS = [0, 1, 2, 3, 4].map((i) => WALL - 0.2 - i * CELL); // against the wall first
  const ROWS = [0, 1, 2, 3, 4, 5].map((i) => HOUSE_PATH_Z + 0.85 + i * CELL); // nearest the door first
  /** Where the pile starts, and grows up and out from. */
  const HEART = { c: 1.6, r: 2 };
  /** How high the pile gets before new presents stop showing (they're still counted): about up to the eaves. */
  const TOP = 2.1;
  const WRAPS = [0xd8394b, 0x2e9e8f, 0xf2c14e, 0xe58fb4, 0x7b5ea7, 0x3d7cc9, 0xf4f1ea];
  const RIBBONS = [0xf2c14e, 0xffffff, 0xd8394b];

  const heights = COLS.map(() => ROWS.map(() => 0));
  /** The ground the pile covers, for keeping the player out of it. */
  const covers = { x0: WALL, z0: Infinity, z1: -Infinity };

  /** Where the `i`th present goes: the lowest spot, nearest where the pile started, so it grows as a mound. Null once
   *  it's up to the eaves everywhere. */
  function nextGift(i: number): Gift | null {
    let c = -1,
      r = -1,
      bestScore = Infinity;
    for (let ci = 0; ci < COLS.length; ci++) {
      for (let ri = 0; ri < ROWS.length; ri++) {
        const h = heights[ci][ri],
          score = h + Math.hypot(ci - HEART.c, ri - HEART.r) * 0.16;
        if (h <= TOP && score < bestScore) {
          bestScore = score;
          c = ci;
          r = ri;
        }
      }
    }
    if (c < 0) return null;
    // Sizes, turns and colours from low-discrepancy sequences: the same pile every load, and no Math.random.
    const f = (k: number) => (i * k) % 1;
    const w = 0.22 + f(0.618034) * 0.12,
      d = 0.22 + f(0.754878) * 0.12,
      h = 0.15 + f(0.56984) * 0.15;
    const g: Gift = {
      x: COLS[c] + (f(0.414214) - 0.5) * 0.06,
      y: FY + heights[c][r],
      z: ROWS[r] + (f(0.302776) - 0.5) * 0.06,
      w,
      h,
      d,
      yaw: (f(0.7236068) - 0.5) * 0.9,
      wrap: WRAPS[i % WRAPS.length],
      ribbon: RIBBONS[(i * 2 + (i >> 2)) % RIBBONS.length],
    };
    heights[c][r] += h;
    covers.x0 = Math.min(covers.x0, COLS[c] - CELL / 2);
    covers.z0 = Math.min(covers.z0, ROWS[r] - CELL / 2);
    covers.z1 = Math.max(covers.z1, ROWS[r] + CELL / 2);
    return g;
  }

  let built = 0;
  function collide(n: number, p: Point, box: Box) {
    while (built < n) {
      if (!nextGift(++built)) {
        built = n;
        break;
      }
    }
    if (!n) return;
    const { x0, z0, z1 } = covers;
    box(p, (x0 + WALL) / 2, (z0 + z1) / 2, (WALL - x0) / 2 + 0.25, (z1 - z0) / 2 + 0.25);
  }

  return { nextGift, collide };
}
