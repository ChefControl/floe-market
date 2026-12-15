import type { Session } from './session';
import { restroom } from './restroom';
import { Casino } from './casino';

type Layout = Session['layout'];
type Pad = Layout['GAMES']['roulette'];
export const BOOTH = { x: -12.6, z: -4.35, w: 1.3, d: 0.9 };
export const CRATES = { x: -23.3, z: -4.45, w: 1.9, d: 1.0 };
export const HALF = { x: 0.78, z: 0.82 };
export const FAN = { x: -5.85, z: -1.55 };
export const rouletteTable = (p: Pad) => ({ x: p.x, y: p.y + 0.5, z: p.z - 1.65 });
export const blackjackTable = (p: Pad) => ({ x: p.x, z: p.z - 1.75 });
export const slotBank = (p: Pad) => ({ x: p.x, z: p.z - 2.25, gap: 0.85 });
export const salonDoor = (d: Layout['DECKS']) => d.stairs.half + 0.2;
export function salonLayout(s: Layout['SALON']) {
  const BAR = { x: s.x0 + 1.1, z0: -2.75, z1: 2.55, stools: [-2.1, -1.05, 0, 1.05, 2.1] };
  const ROW = { x: s.x1 - 0.42, zs: [-2.55, -1.7] };
  return { BAR, ROW, STOOL_X: BAR.x + 0.55, PALMS: [[s.x1 - 0.26, s.side - 0.24]] };
}

/** Source of both the rendered placements and their player collision boxes. */
export function collideTables(session: Session, p: { x: number; z: number }, done: (id: string) => boolean) {
  const { GAMES, SHIP, SALON, DECKS, pushOutOfBox } = session.layout;
  const { BAR, ROW, STOOL_X, PALMS } = salonLayout(SALON),
    DOOR = salonDoor(DECKS);
  const wheel = rouletteTable(GAMES.roulette),
    felt = blackjackTable(GAMES.blackjack),
    bank = slotBank(GAMES.slots);
  if (done('roulette')) pushOutOfBox(p, wheel.x, wheel.z, HALF.x + 0.36, HALF.z + 0.36);
  if (done('blackjack')) pushOutOfBox(p, felt.x, felt.z - 0.2, 1.38, 0.9);
  if (done('slots')) pushOutOfBox(p, bank.x, bank.z, bank.gap + 0.67, 0.6);
  const x = (v: number) => SHIP.x + v,
    z = (v: number) => SHIP.z + v;
  const bar1 = STOOL_X + 0.25,
    row0 = ROW.x - 1.0,
    rowZ = [ROW.zs[0] - 0.37, ROW.zs[ROW.zs.length - 1] + 0.37];
  pushOutOfBox(
    p,
    x((SALON.x0 + bar1) / 2),
    z((BAR.z0 + BAR.z1) / 2),
    (bar1 - SALON.x0) / 2 + 0.3,
    (BAR.z1 - BAR.z0) / 2 + 0.3,
  );
  pushOutOfBox(
    p,
    x((row0 + SALON.x1) / 2),
    z((rowZ[0] + rowZ[1]) / 2),
    (SALON.x1 - row0) / 2 + 0.3,
    (rowZ[1] - rowZ[0]) / 2 + 0.3,
  );
  for (const [px, pz] of PALMS) pushOutOfBox(p, x(px), z(pz), 0.15 + 0.3, 0.15 + 0.3);
  pushOutOfBox(p, x(FAN.x), z(FAN.z), 0.25 + 0.3, 0.25 + 0.3);
  // the east wall either side of the door
  for (const s of [-1, 1])
    pushOutOfBox(p, x(SALON.x1), z((s * (DOOR + SALON.side)) / 2), 0.08 + 0.3, (SALON.side - DOOR) / 2);
  if (!session.world.get(Casino)!.cry.on) {
    const { x0, x1, z0, z1 } = restroom(SALON);
    pushOutOfBox(p, x((x0 + x1) / 2), z((z0 + z1) / 2), (x1 - x0) / 2 + 0.3, (z1 - z0) / 2 + 0.3);
  }
  for (const o of [BOOTH, CRATES]) pushOutOfBox(p, o.x, o.z, o.w / 2 + 0.3, o.d / 2 + 0.3);
}
