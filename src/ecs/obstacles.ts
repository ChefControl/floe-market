import { giftLayout } from './giftLayout';
import { surfaceBins } from './stations';
import { tableRows, seatDistance, passDesk } from './dining';
import { GARDEN_SPOT } from './layout';
import type { Session } from './session';
import { Cellar } from './cellar';
import { cellarGeometry } from './cellarGeometry';
import { collideTables } from './casinoGeometry';
import { HIM, COOL, UMBRELLAS, TOWER } from './rally';
import { Kitchen } from './service';
import { personal, Unlock } from './personal';
import { SeasonState } from './progress';
type Point = { x: number; z: number };
export function obstacleRules(session: Session) {
  const { layout, world: w } = session,
    { stage, level, BEACH, pushOutOfBox: box } = layout;
  const geometry = cellarGeometry(layout);
  const done = (id: string) =>
    w.query(Unlock).some((e) => {
      const t = e.get(Unlock)!;
      return t.key === id && t.done;
    });
  const pile = giftLayout(layout.HOUSE_PATH_Z);
  function gifts(p: Point) {
    pile.collide(personal(w).gifts.n, p, box);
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
    if (done('tables')) box(p, passDesk.x, passDesk.z, passDesk.w / 2 + 0.3, passDesk.d / 2 + 0.3);
    for (const row of tableRows) {
      if (!done(row.side === 1 ? 'tables' : 'tables2')) continue;
      for (const x of row.xs) box(p, x, row.z, 0.45, seatDistance + 0.3);
    }
  }
  function cellar(p: Point) {
    const f = w.get(Cellar)!.fight;
    const { rice, fish, mush } = f.lines;
    geometry.collideCellar(
      {
        tier: f.tier,
        slide: f.slide,
        flap: layout.gates.flap > 0.7,
        tape: !layout.gates.torn && !f.den.way,
        shut: !layout.gates.doorOpen,
      },
      p,
      { rice: rice.n, fish: fish.n, mush: mush.n },
    );
  }
  return (p: Point) => {
    if (level.down) {
      cellar(p);
      return;
    }
    if (w.get(Kitchen)!.built) kitchen(p);
    gifts(p);
    if (layout.beach.open && stage.n >= 2 && p.x >= BEACH.x0) {
      if (layout.beach.fair || [1, 2].includes(w.get(SeasonState)!.i)) {
        box(p, HIM.x, HIM.z, 0.45, 0.45);
        for (const { x, z } of UMBRELLAS) {
          box(p, x, z, 0.3, 0.3);
          box(p, x + 0.75, z, 0.6, 0.85);
        }
        box(p, COOL.x, COOL.z, 0.5, 0.42);
      }
      box(p, TOWER.x, TOWER.z, 0.95, 1.2);
      for (const t of layout.beach.trees) box(p, t.x, t.z, 0.45, 0.45);
    }
    for (const bin of surfaceBins) if (stage.n >= bin.stage) box(p, bin.x, bin.z, 0.6, 0.6);
    if (layout.casinoBoat.open) collideTables(session, p, done);
    if (stage.n >= 2 && done('korki')) box(p, GARDEN_SPOT.statue.x, GARDEN_SPOT.statue.z, 1.25, 0.8);
  };
}
