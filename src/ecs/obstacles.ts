import { GARDEN_SPOT } from './layout';
import type { Session } from './session';
import { Cellar } from './cellar';
import { cellarGeometry } from './cellarGeometry';
import { cellarPlan } from './cellarPlan';
import { Casino } from './casino';
import { Kitchen } from './service';
import { personal, Unlock } from './personal';
import { SeasonState } from './progress';
type Point = { x: number; z: number };
export function obstacleRules(session: Session) {
  const { layout, world: w } = session,
    { stage, level, GAMES, SHIP, SALON, BEACH, pushOutOfBox: box } = layout;
  const geometry = cellarGeometry(layout),
    plan = cellarPlan(layout);
  const done = (id: string) =>
    w.query(Unlock).some((e) => {
      const t = e.get(Unlock)!;
      return t.key === id && t.done;
    });
  let flap = 0,
    open = 0,
    wait = 0,
    greeted = false;
  const heights = Array.from({ length: 5 }, () => Array<number>(6).fill(0));
  let built = 0,
    x0 = 24.4,
    z0 = Infinity,
    z1 = -Infinity;
  function gifts(p: Point) {
    const n = personal(w).gifts.n;
    while (built < n) {
      let best = Infinity,
        c = -1,
        r = -1;
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 6; j++) {
          const h = heights[i][j],
            score = h + Math.hypot(i - 1.6, j - 2) * 0.16;
          if (h <= 2.1 && score < best) {
            c = i;
            r = j;
            best = score;
          }
        }
      if (c < 0) {
        built = n;
        break;
      }
      heights[c][r] += 0.15 + ((++built * 0.56984) % 1) * 0.15;
      const z = layout.HOUSE_PATH_Z + 0.85 + r * 0.3;
      x0 = Math.min(x0, 24.4 - 0.2 - c * 0.3 - 0.15);
      z0 = Math.min(z0, z - 0.15);
      z1 = Math.max(z1, z + 0.15);
    }
    if (n) box(p, (x0 + 24.4) / 2, (z0 + z1) / 2, (24.4 - x0) / 2 + 0.25, (z1 - z0) / 2 + 0.25);
  }
  function kitchen(p: Point) {
    const ax = Math.min(4.2, Math.max(-4.2, p.x)),
      dx = p.x - ax,
      dz = p.z - 9,
      d = Math.hypot(dx, dz),
      r = 2.25;
    if (d < r) {
      if (d < 1e-6) p.z = 9 + r;
      else {
        p.x = ax + (dx / d) * r;
        p.z = 9 + (dz / d) * r;
      }
    }
    box(p, 0, 2.6, 6.3, 0.8);
    box(p, 6.5, 14.3, 0.9, 0.6);
    if (done('tables')) {
      box(p, 5.2, 15.95, 1.15, 0.55);
      for (const x of [4.5, 5.8, 7.1, 8.4]) box(p, x, 19.9, 0.45, 0.88);
    }
    if (done('tables2')) for (const x of [-4.5, -5.8, -7.1, -8.4]) box(p, x, 21, 0.45, 0.88);
  }
  function casino(p: Point) {
    const { roulette, slots, blackjack } = GAMES;
    if (done('roulette')) box(p, roulette.x, roulette.z - 1.65, 1.14, 1.18);
    if (done('blackjack')) box(p, blackjack.x, blackjack.z - 1.75 - 0.2, 1.38, 0.9);
    if (done('slots')) box(p, slots.x, slots.z - 2.25, 1.52, 0.6);
    const { x0, x1, side } = SALON;
    const ship = (x: number, z: number, hx: number, hz: number) => box(p, SHIP.x + x, SHIP.z + z, hx, hz);
    ship(x0 + 0.95, -0.1, 1.25, 2.95);
    ship(x1 - 0.71, -2.125, 1.01, 1.095);
    ship(x1 - 0.26, side - 0.24, 0.45, 0.45);
    ship(-5.85, -1.55, 0.55, 0.55);
    for (const s of [-1, 1]) ship(x1, (s * (0.95 + side)) / 2, 0.38, (side - 0.95) / 2);
    if (!w.get(Casino)!.cry.on)
      ship(
        (2 + x1 - 0.06) / 2,
        (1.45 + side - 0.06) / 2,
        (x1 - 0.06 - 2) / 2 + 0.3,
        (side - 0.06 - 1.45) / 2 + 0.3,
      );
    box(p, -12.6, -4.35, 0.95, 0.75);
    box(p, -23.3, -4.45, 1.25, 0.8);
  }
  function cellar(p: Point, dt: number) {
    const f = w.get(Cellar)!.fight;
    const { rice, fish, mush } = f.lines;
    geometry.collideCellar(
      {
        tier: f.tier,
        slide: f.slide,
        flap: layout.gates.flapOpen ?? flap > 0.7,
        tape: !layout.gates.torn && !f.den.way,
        shut: !(layout.gates.doorOpen ?? open >= 0.6),
      },
      p,
      { rice: rice.n, fish: fish.n, mush: mush.n },
    );
    flap = geometry.atFlap(p) ? Math.min(1, flap + dt / 0.3) : Math.max(0, flap - dt / 0.45);
    if (f.den.way) {
      const door = plan.CLUB_DOOR;
      const d = Math.hypot(p.x - door.x, p.z - (door.z0 + door.z1) / 2);
      if (d > 6) greeted = false;
      if (d < 1.5 && p.x > door.x && !greeted) {
        wait = 0.9;
        greeted = true;
      }
      wait = Math.max(0, wait - dt);
      const want = wait <= 0 && (d < 1.5 || (open > 0 && d <= 2.2));
      open += ((want ? 1 : 0) - open) * Math.min(1, dt * (want ? 4 : 2.5));
    }
  }
  return (p: Point, dt: number) => {
    if (level.down) {
      cellar(p, dt);
      return;
    }
    if (w.get(Kitchen)!.built) kitchen(p);
    gifts(p);
    if (layout.beach.open && stage.n >= 2 && p.x >= BEACH.x0) {
      if (layout.beach.fair || [1, 2].includes(w.get(SeasonState)!.i)) {
        box(p, 10.6, -15.3, 0.45, 0.45);
        for (const [x, z] of [
          [8.75, -9.3],
          [8.65, -16.7],
        ]) {
          box(p, x, z, 0.3, 0.3);
          box(p, x + 0.75, z, 0.6, 0.85);
        }
        box(p, 9.35, -15.9, 0.5, 0.42);
      }
      box(p, 11, -18.1, 0.95, 1.2);
      for (const t of layout.beach.trees) box(p, t.x, t.z, 0.45, 0.45);
    }
    box(p, 2.65, -5.95, 0.6, 0.6);
    if (stage.n >= 2) {
      box(p, -11.7, -2.6, 0.6, 0.6);
      box(p, -12.65, 4.7, 0.6, 0.6);
    }
    if (layout.casinoBoat.open) casino(p);
    if (stage.n >= 2 && done('korki')) box(p, GARDEN_SPOT.statue.x, GARDEN_SPOT.statue.z, 1.25, 0.8);
  };
}
