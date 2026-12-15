// Where everything is down in the cellar (stage 3), as plain floor positions (x, z; the floor is CELLAR_Y): the stations
// of the kitchen's lines, the pot and its ledge, the bowl counter, the soup square, the gong, and the way between rooms.
// Kept apart from the cellar's meshes (cellar.ts) so the fight night's simulation (fight.ts) can use it without them.
import { ARENA, CARDS, type CellarRoom, CRAFT, DEN, DOORS, GROW, KITCHEN, LIFT_ROOM, LOANS, LOO, OFFICE_ROOM, PREP, RESTO, ROOMS, VIP, WING } from './layout';
import type { XZ } from './util';

export type Ing = 'rice' | 'fish' | 'mush';
/** A place to stand, and how close counts as standing there. */
export interface Pad extends XZ { r: number }
const pad = (x: number, z: number, radius: number): Pad => ({ x, z, r: radius });

// ---------- the prep hall: the dumbwaiter, the racks along the north wall, the barrels along the south ----------
/** The lift room's stores, rice on one line and fish on the other, all behind the prep hall's east wall, out of the
 *  way: the dumbwaiter from the restaurant's kitchen against its far wall; the wooden store its chute slides down into
 *  (a banded cedar tub for the rice, a slatted crate on ice and salt for the fish); and the tray at the store's foot,
 *  just over the wall (BINS). Where to stand to take from a tray is a circle against the wall, on the hall's side
 *  (peeking out under it): only someone who walks right up to the wall is there, not anyone passing by. */
const LINE_Z = { rice: 3.0, fish: 6.8 };
const each = (x: number) => ({ rice: { x, z: LINE_Z.rice }, fish: { x, z: LINE_Z.fish } });
export const LIFTS: Record<'rice' | 'fish', XZ> = each(LIFT_ROOM.x1 - 0.6);
export const STORES: Record<'rice' | 'fish', XZ> = each(LIFT_ROOM.x0 + 0.95);
export const BINS: Record<'rice' | 'fish', XZ> = each(LIFT_ROOM.x0 + 0.15);
export const BIN_PADS: Record<'rice' | 'fish', Pad> = { rice: pad(PREP.x1 - 0.1, LINE_Z.rice, 0.55), fish: pad(PREP.x1 - 0.1, LINE_Z.fish, 0.55) };
/** Each wooden chute, along x, sloping down: its bed's top from under the dumbwaiter's hatch, where the trays tip their
 *  load onto it (y0 up), to its lip over the store's mouth (y1), steep enough that what lands on it slides. */
export const CHUTE = { from: LIFTS.rice.x - 0.48, to: STORES.rice.x + 0.17, y0: 1.48, y1: 0.92 };
/** The height of a chute's bed `x` along. */
export const chuteY = (x: number) => CHUTE.y1 + ((x - CHUTE.to) / (CHUTE.from - CHUTE.to)) * (CHUTE.y0 - CHUTE.y1);
/** Where each line's machines stand, and where to stand to use them: racks, barrels, and the grow room's beds. */
export const MAX_MACHINES = 6;
export function machineAt(ing: Ing, i: number): XZ {
  if (ing === 'rice') return { x: PREP.x0 + 1.0 + i * 1.0, z: PREP.z0 + 0.7 };
  if (ing === 'fish') return { x: PREP.x0 + 1.0 + i * 1.0, z: PREP.z1 - 0.7 };
  return { x: GROW.x0 + 1.7 + (i % 3) * 2.8, z: GROW.z1 - 2.7 - Math.floor(i / 3) * 4.0 };
}
/** Where to stand to use machine `i` of a line of `n`: in front of each of the grow room's beds; and one spot for all
 *  of the prep hall's racks, and one for its barrels, in front of the first while there's one, moving along to the
 *  middle of the row as more are built, every one of them in reach from it (cellarHands.ts). */
export function machinePad(ing: Ing, i: number, count = 1): Pad {
  if (ing === 'mush') { const point = machineAt(ing, i); return pad(point.x, point.z + 0.95, 0.75); }
  const first = machineAt(ing, 0), x = first.x + (Math.min(MAX_MACHINES, Math.max(1, count)) - 1) / 2;
  return pad(x, ing === 'rice' ? first.z + 1.0 : first.z - 1.0, 0.8);
}

// ---------- the hearth room: the pot, its ledge, the bowl counter ----------
export const HEARTH = { x: KITCHEN.x0 + 4.2, z: KITCHEN.z0 + 0.8, w: 3.2, d: 1.2, h: 0.75 };
export const POT = { x: HEARTH.x, z: HEARTH.z };
/** Where each ingredient waits on the ledge in front of the hearth. */
export const LEDGE: Record<Ing, XZ> = {
  rice: { x: HEARTH.x - 0.7, z: HEARTH.z + 1.0 }, fish: { x: HEARTH.x, z: HEARTH.z + 1.0 }, mush: { x: HEARTH.x + 0.7, z: HEARTH.z + 1.0 },
};
/** Where ingredients are dropped off, and where standing keeps the pot cooking (full batches, as a cook's are). */
export const POT_PAD = pad(HEARTH.x, HEARTH.z + 1.95, 0.9);
export const COOK_AT = { x: HEARTH.x + 1.45, z: HEARTH.z + 1.6 };
/** The counter the bowls come out on: a low table against the east wall, in the corner south of the prep hall's door,
 *  where nobody passes (the doorways and the pot are all north and west of it); and where to stand to pick them up, a
 *  small circle right against its side, so only someone who walks up to the counter takes any, not anyone going by. */
export const COUNTER = { x: KITCHEN.x1 - 0.65, z: KITCHEN.z1 - 0.75 };
export const COUNTER_PAD = pad(COUNTER.x - 0.95, COUNTER.z, 0.5);
/** Where the fans' chips pile up on the floor (chipPiles.ts): against the hearth room's west wall, between its north
 *  end and the doorway to the soup square, in sight of the pot. Nothing stops you walking over them. */
export const CHIP_SPOT = { x: KITCHEN.x0 + 0.5, z: KITCHEN.z0 + 2.0 };

// ---------- the arena: the soup square, the gong and its window, the watch spot ----------
/** The soup square: two painted clay counters at right angles, closing in a corner of the arena against the hearth
 *  room's wall and the arena's south wall, the doorway from the hearth room opening into it (DOORS' kitchen-arena door
 *  now leads only in there). The north counter runs from the west one to the hearth room's wall, the west one from the
 *  north one to the south wall. The player serves from inside, like the sushi chefs inside their belt upstairs; the
 *  fans buy from outside, along the north and west. Its outer edges, how deep each counter is, and how high it stands;
 *  x and z are its middle. (The east and south sides are the walls: the counters run on to them, past the arena's
 *  edge.) */
export const BAR = (() => {
  const x0 = 0.2, x1 = ARENA.x1 + 0.2, z0 = 3.65, z1 = ARENA.z1 + 0.04;
  return { x0, x1, z0, z1, d: 0.7, top: 0.95, x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
})();
/** The flap: the west counter's south end, by the wall, `z0` to `z1`, a way through for the player alone. Walk right up
 *  to it, from inside or out, and its top hinges up and the panels under it swing back against the wall (cellar.ts);
 *  step away and it shuts. Nothing's set out on it. */
export const FLAP = { z0: BAR.z1 - 0.9, z1: BAR.z1 };
/** Where to stand to set the bowls out: the square's floor, inside its counters. */
export const BAR_PAD = pad(2.2, 5.6, 0.8);
/** How far a point is from the square's outside (0 on or inside it). */
export const fromBar = (point: XZ) => Math.hypot(Math.max(BAR.x0 - point.x, 0, point.x - BAR.x1), Math.max(BAR.z0 - point.z, 0, point.z - BAR.z1));
/** The nearest point of the square's outside to `p` (where a fan waiting there looks). */
export const nearBar = (point: XZ): XZ => ({ x: Math.min(BAR.x1, Math.max(BAR.x0, point.x)), z: Math.min(BAR.z1, Math.max(BAR.z0, point.z)) });
/** Whether `p` is on the square's floor, inside its counters (or in its doorway). */
export const inSquare = (point: XZ) => point.x > BAR.x0 + BAR.d - 0.1 && point.x < KITCHEN.x0 - 0.05 && point.z > BAR.z0 + BAR.d - 0.1 && point.z < BAR.z1 + 0.1;
/** The places on the counters' tops where the bowls are set out, in the order they're filled: along the west counter
 *  from the flap, then along the north one from the corner to the hearth room's wall. Each counter has two rows of
 *  them, staggered (the corner's the north one's; the west one's a little closer together, to leave the flap clear).
 *  (No mark where a bowl isn't: an empty place looks empty.) */
export const BAR_PLACES: XZ[] = (() => {
  const { x0, x1, z0, d } = BAR, ROWS = 0.17, GAP = 0.4, WEST = 7, from = FLAP.z0 - 0.15;
  /** `n` places a row, `gap` apart, from `a` on, the second row half a gap on. */
  const rows = ({ count, first2, dir, gap, at }: { count: number; first2: number; dir: number; gap: number; at: (time: number, side: number) => XZ }) =>
    Array.from({ length: count * 2 }, (_, i) => at(first2 + dir * (Math.floor(i / 2) * gap + (i % 2) * gap / 2), i % 2 ? 1 : -1));
  return [
    ...rows({ count: WEST, first2: from, dir: -1, gap: (from - (z0 + d + 0.1)) / (WEST - 0.5), at: (z, scale) => ({ x: x0 + d / 2 + scale * ROWS, z }) }),
    ...rows({ count: 8, first2: x0 + 0.15, dir: 1, gap: GAP, at: (x, scale) => ({ x, z: z0 + d / 2 + scale * ROWS }) }),
  ].filter(point => point.x < x1 - 0.1);
})();
/** Where round the square the fans step up to buy their bowl: a little out from its counters, along its north and west
 *  sides, each spot an arm's length from the next (swarm.ts sends each fan to a free one). */
export const BAR_SPOTS: XZ[] = (() => {
  // (none on the north side's east end: the sake barrels stand there; and none outside the flap, to keep it clear)
  const { x0, z0 } = BAR, OUT = 0.35;
  return [
    ...[0.75, 1.45, 2.15].map(x => ({ x, z: z0 - OUT })),
    ...[4.25, 4.9, 5.55, 6.2].map(z => ({ x: x0 - OUT, z })),
  ];
})();
/** The arena floor along the south wall, from the square across, where the fans queue and a boss's crowd floods in
 *  (swarm.ts crowds them round the square first, and keeps them off it and off where they buy). */
export const FLOOR = { x0: ARENA.x0 + 0.7, x1: ARENA.x1 - 0.5, z0: 3.9, z1: ARENA.z1 - 0.3 };
/** The gong, out on the floor south-west of the ring, facing the near wall (and the camera), and where to stand to
 *  ring it, in front of it; the cashier's window by the east wall. */
export const GONG = { x: -5.3, z: 4.3 };
export const GONG_PAD = pad(GONG.x, GONG.z + 1.3, 0.85);
export const CASHIER = { x: ARENA.x1 - 0.55, z: -5.2 };
/** The watch spot 👁️: stand on it and the camera closes in on the ring. */
export const WATCH = pad(0.7, -5.6, 0.7);
/** The teppo post the sparring partner slaps, and where the champion waits between bouts. */
export const TEPPO = { x: 2.6, z: -8.5 };
export const CORNER = { x: 1.0, z: -0.4 };
/** The fans' tunnels, through the arena's tall back walls (west, by the south corner, and north, by the west corner,
 *  clear of the stands): fans turn up deep in one, out of sight, come in through its doorway (the mouth, just inside
 *  the arena), and go home the same way. `at` is where along the wall it is; it's TUNNEL_W wide and TUNNEL_D deep. */
export const TUNNEL_W = 1.3, TUNNEL_D = 5;
export const TUNNELS = [
  { side: 'w' as const, at: 6.2, mouth: { x: ARENA.x0 + 0.5, z: 6.2 }, deep: { x: ARENA.x0 - TUNNEL_D + 0.6, z: 6.2 } },
  { side: 'n' as const, at: -11.9, mouth: { x: -11.9, z: ARENA.z0 + 0.5 }, deep: { x: -11.9, z: ARENA.z0 - TUNNEL_D + 0.6 } },
];

// ---------- the cookware shop: the shop counter ----------
/** The shop counter (still BENCH: it was a crafting bench), against the shop's west wall (along it), and the square in
 *  front of it to stand on, which opens a menu of everything bought down here (shop.ts): the ring's upgrades, and each
 *  room's. */
export const BENCH = { x: CRAFT.x0 + 0.55, z: (CRAFT.z0 + CRAFT.z1) / 2, w: 1.0, d: 2.4 };
export const BENCH_PAD = { x: BENCH.x + 1.65, z: BENCH.z };
/** Each room whose upgrades the bench sells (all of them at the bench now, so a room's tiles point there). */
export type MenuRoom = 'prep' | 'grow' | 'hearth' | 'venue';
export const ROOM_MENUS: Record<MenuRoom, XZ> = { prep: BENCH_PAD, grow: BENCH_PAD, hearth: BENCH_PAD, venue: BENCH_PAD };

// ---------- the Undertow: the club, and the Family's three spread round it ----------
/** The three pointed arches along the club's back wall, east of the bar (their middles, west to east), the bandstand
 *  across them; each 2·ARCH_HALF wide. */
export const ARCH_HALF = 1.0;
export const ARCHES = [DEN.x0 + 6.75, DEN.x0 + 8.75, DEN.x0 + 10.75];
export type Booth = 'eddie' | 'harry' | 'tommy';
/** Where each of the Family deals from, and which way he faces (0: out into the room, south; a quarter turn: east):
 *  Eddie sat on his banquette at the far end of his private room through the club's south wall, facing its door, Harry
 *  behind his desk in his office through the club's west wall (its
 *  door on his right as he sits), and Tommy sat in his card room through the club's west wall, behind his card table,
 *  facing its door. */
export const BOOTHS: Record<Booth, XZ & { face: number }> = {
  eddie: { x: VIP.x0 + 0.72, z: (VIP.z0 + VIP.z1) / 2, face: Math.PI / 2 },
  harry: { x: LOANS.x0 + 0.75, z: LOANS.z0 + 2.1, face: Math.PI / 2 },
  tommy: { x: CARDS.x0 + 0.75, z: (CARDS.z0 + CARDS.z1) / 2, face: Math.PI / 2 },
};
/** What each deals across: Eddie's round table (`r`), Harry's desk (`w` across x, `d` across z) and Tommy's half-moon card
 *  table, its straight edge towards him (`w` along his front, `d` out from it); each `h` high. */
export const DESKS = {
  eddie: { x: VIP.x0 + 1.55, z: (VIP.z0 + VIP.z1) / 2, r: 0.45, h: 0.76 },
  harry: { x: LOANS.x0 + 1.6, z: LOANS.z0 + 2.1, w: 0.7, d: 1.4, h: 0.78 },
  tommy: { x: CARDS.x0 + 1.45, z: (CARDS.z0 + CARDS.z1) / 2, w: 1.2, d: 0.6, h: 0.76 },
};
/** The pad in front of each, where you step up to deal with him. */
export const BOOTH_PADS: Record<Booth, Pad> = {
  eddie: pad(DESKS.eddie.x + DESKS.eddie.r + 0.65, DESKS.eddie.z, 0.6),
  harry: pad(DESKS.harry.x + DESKS.harry.w / 2 + 0.7, DESKS.harry.z, 0.6),
  tommy: pad(DESKS.tommy.x + DESKS.tommy.d / 2 + 0.75, DESKS.tommy.z, 0.6),
};
/** Eddie's two bodyguards, out on the carpet either side of his table, just past the ends of his banquette (where
 *  they're seen, and his light's on them), each half turned towards whoever steps up to it: the one nearer the door
 *  towards the room, the other along the carpet. */
export const GUARDS = [{ x: DESKS.eddie.x + DESKS.eddie.r + 0.5, z: BOOTHS.eddie.z - 1.05, face: 0.75 }, { x: DESKS.eddie.x + DESKS.eddie.r + 0.5, z: BOOTHS.eddie.z + 1.0, face: Math.PI / 2 + 0.45 }];
/** Harry's office (LOANS), round him: his bookkeeper's little desk in the south-west corner (him at its west end, facing
 *  east, as Harry does), the safe in the north-west corner, the filing cabinets along the back wall (`n` of them, from
 *  `x`), the hat stand and the water cooler by the door, and a potted kelp in the south-east corner. */
export const LEDGER = {
  clerk: { x: LOANS.x0 + 0.6, z: LOANS.z1 - 0.62 }, desk: { x: LOANS.x0 + 1.22, z: LOANS.z1 - 0.62, w: 0.55, d: 0.95, h: 0.74 },
  safe: { x: LOANS.x0 + 0.42, z: LOANS.z0 + 0.4 }, files: { x: LOANS.x0 + 1.25, n: 3, z: LOANS.z0 + 0.26 },
  hats: { x: LOANS.x1 - 0.32, z: LOANS.z0 + 0.38 }, cooler: { x: LOANS.x1 - 0.3, z: LOANS.z0 + 1.15 }, kelp: { x: LOANS.x1 - 0.38, z: LOANS.z1 - 0.36 },
};
/** The bar, the length of the back wall west of the arches, facing the room: its counter (x0 to x1, `d` deep to its front at
 *  `front`, `h` high), and where the barman stands behind it, in front of the shelves on the wall. */
export const DEN_BAR = { x0: DEN.x0 + 0.25, x1: ARCHES[0] - ARCH_HALF - 0.15, front: DEN.z0 + 1.15, d: 0.55, h: 1.05 };
export const BARMAN = { x: (DEN_BAR.x0 + DEN_BAR.x1) / 2 + 0.3, z: DEN.z0 + 0.3 };
/** The bar's stools, along the front of its counter, either side of where you order (the fourth is the blobfish's, off
 *  on his own in the far corner, out of the barman's way). */
export const BAR_STOOLS: XZ[] = [-1.45, -0.9, 0.85, -2.6, 1.35, 1.95].map(dx => ({ x: BARMAN.x + dx, z: DEN_BAR.front + 0.45 }));
/** Where you order a drink, in front of the barman. */
export const DRINK_PAD = pad(BARMAN.x, DEN_BAR.front + 0.95, 0.4);
/** The booths round the walls, red leather, high-backed, a bench either side of a table that runs out from the wall,
 *  a lamp on it: two along the west wall (between Harry's door and Tommy's, and south of Tommy's) and three along the
 *  south wall (two west of Eddie's door, one east of it). Each from (x, z) on the wall, running out `into` the room (the
 *  way it's turned, as a figure faces: π/2 east, π north). */
export const WALL_BOOTHS = [
  { x: DEN.x0, z: DEN.z0 + 5.0, into: Math.PI / 2 }, { x: DEN.x0, z: DEN.z1 - 2.6, into: Math.PI / 2 },
  { x: DEN.x0 + 2.3, z: DEN.z1, into: Math.PI }, { x: DEN.x0 + 4.45, z: DEN.z1, into: Math.PI }, { x: DEN.x1 - 3.1, z: DEN.z1, into: Math.PI },
];
/** How far out from the wall a booth's table is, and its benches either side of it. */
export const BOOTH_TABLE = 0.55, BOOTH_SEAT = 0.62;
/** A point in booth `b`'s own frame (`across` it, `out` from the wall) in the room. */
export const inBooth = (second: (typeof WALL_BOOTHS)[number], across: number, out: number) =>
  ({ x: second.x + across * Math.cos(second.into) + out * Math.sin(second.into), z: second.z - across * Math.sin(second.into) + out * Math.cos(second.into) });
/** The booths' seats, two to each, facing across its table (`face`). */
export const BOOTH_SEATS = WALL_BOOTHS.map(second => [-1, 1].map(scale => ({ ...inBooth(second, scale * BOOTH_SEAT, BOOTH_TABLE), face: second.into - scale * Math.PI / 2 })));
/** Doc Murk's place: in the first booth on the west wall, on its north bench, facing south across its table. */
export const SNUG = { ...BOOTH_SEATS[0][1], table: inBooth(WALL_BOOTHS[0], 0, BOOTH_TABLE) };
/** The bandstand across the arches, its back on the wall: x0 to x1, z0 to z1, `h` up, a step along its
 *  front; and the singer's half-round out from the middle of its front (STAGE, `r` across), where Velvet sings. */
export const BANDSTAND = { x0: ARCHES[0] - ARCH_HALF + 0.05, x1: DEN.x1 - 0.15, z0: DEN.z0, z1: DEN.z0 + 2.2, h: 0.42 };
export const STAGE = { x: (BANDSTAND.x0 + BANDSTAND.x1) / 2, z: BANDSTAND.z1, r: 0.85, h: BANDSTAND.h };
/** Where the band are on it (`face`: which way each faces, 0 out into the room): the turtle at the grand's keys at the
 *  west end (the grand running east from him), the octopus behind his drums at the back, the vibes on his right, the
 *  crab and the upright bass at the east end, and the trumpet and the tenor sax out at the front, either side of
 *  Velvet. */
export const BAND = {
  piano: { x: BANDSTAND.x0 + 0.38, z: BANDSTAND.z0 + 0.9, face: Math.PI / 2 },
  drums: { x: BANDSTAND.x0 + 2.3, z: BANDSTAND.z0 + 0.45, face: 0.15 },
  vibes: { x: BANDSTAND.x0 + 3.25, z: BANDSTAND.z0 + 0.65, face: 0 },
  bass: { x: BANDSTAND.x1 - 0.6, z: BANDSTAND.z0 + 0.8, face: -0.45 },
  trumpet: { x: STAGE.x - 1.35, z: BANDSTAND.z1 - 0.4, face: 0.3 },
  sax: { x: STAGE.x + 1.35, z: BANDSTAND.z1 - 0.45, face: -0.3 },
} satisfies Record<string, XZ & { face: number }>;
/** The dance floor in front of the bandstand, a half-round of parquet round the singer's (`r` out from her middle), as a
 *  jazz club's is, the band playing right over it; and where the couples dance on it, either side of her, each going
 *  slowly round its own spot. */
export const DANCE = { x: STAGE.x, z: STAGE.z, r: 2.05 };
export const DANCERS: XZ[] = [{ x: STAGE.x - 1.25, z: STAGE.z + 1.3 }, { x: STAGE.x + 1.3, z: STAGE.z + 1.25 }];
/** The audience's little tables round the dance floor, fanned round the stage in two rows, as a jazz club's are: four
 *  for two close in, three for three behind them (fanned from a little west of the stage's middle, so they keep clear of
 *  the way in from the club's doors, down the east side); each `r` round and `h` high, a lamp on it. And their chairs,
 *  on the far side of each from the stage, all turned to it (`face`). */
export const AUDIENCE = [
  ...[-0.95, -0.32, 0.3, 0.8].map(first2 => ({ a: first2, d: 3.0, seats: 2 })), ...[-0.62, -0.05, 0.5].map(first2 => ({ a: first2, d: 4.3, seats: 3 })),
].map(({ a, d, seats }) => ({ x: STAGE.x - 0.8 + Math.sin(a) * d, z: STAGE.z + Math.cos(a) * d, r: seats === 2 ? 0.28 : 0.34, h: 0.72, a, seats }));
export const AUDIENCE_CHAIRS = AUDIENCE.flatMap(time => (time.seats === 2 ? [-0.95, 0.95] : [-1.15, 0, 1.15]).map(distance => {
  const x = time.x + Math.sin(time.a + distance) * (time.r + 0.27), z = time.z + Math.cos(time.a + distance) * (time.r + 0.27);
  return { x, z, face: Math.atan2(STAGE.x - x, STAGE.z - z) };
}));
/** The lounge at the back of the room, behind a brass rail across it at `z` from `x0` (open at the west end, by Tommy's
 *  door), with two ways through (`gaps`: the one to Eddie's door, and one at the east end by the dance floor); a green
 *  carpet in it. */
export const LOUNGE = {
  z: DEN.z1 - 3.8, x0: DEN.x0 + 2.0,
  gaps: [[VIP.x1 - 2.85, VIP.x1 - 1.05], [DEN.x1 - 1.2, DEN.x1]] as [number, number][],
};
/** Where two locals stand and talk: a high table by the bar's west end (`a` and `b` either side of it, each facing the
 *  other). */
export const CHAT = { x: DEN.x0 + 3.0, z: DEN.z0 + 4.5, a: { x: DEN.x0 + 2.5, z: DEN.z0 + 4.5, face: Math.PI / 2 }, b: { x: DEN.x0 + 3.5, z: DEN.z0 + 4.6, face: -Math.PI / 2 } };
/** The waiter's round: from the end of the bar, down the west side of the audience, through the rail to the lounge and
 *  over to the booths, and back the same way, round the audience and not through it (`stop`: where he stops a while, at
 *  the bar, in the lounge and at the booth). */
export const WAITER_ROUND: (XZ & { stop?: boolean })[] = [
  { x: DEN_BAR.x1 - 1.1, z: DEN_BAR.front + 1.25, stop: true }, { x: DEN.x0 + 4.5, z: LOUNGE.z - 0.6 }, { x: VIP.x1 - 1.95, z: LOUNGE.z },
  { x: VIP.x1 - 1.95, z: DEN.z1 - 2.4, stop: true }, { x: DEN.x0 + 4.45, z: DEN.z1 - 1.7, stop: true }, { x: VIP.x1 - 2.4, z: DEN.z1 - 3.0 },
  { x: VIP.x1 - 2.4, z: LOUNGE.z }, { x: DEN.x0 + 4.5, z: LOUNGE.z - 0.6 },
];
/** In the lounge: a round table with two stools, just inside the rail; and the barrels in the corner. */
export const DEN_TABLES = {
  rail: { x: DEN.x0 + 3.6, z: LOUNGE.z + 0.6 },
} satisfies Record<string, XZ>;
/** Where the trench coat lurks: tucked into the lounge's dark south-east corner, between the last booth and the
 *  barrels, its back to the front wall, turned to watch the room. */
export const COAT_SPOT = { x: DEN.x1 - 1.45, z: DEN.z1 - 0.55, face: Math.PI + 0.6 };
export const BARRELS = { x: DEN.x1 - 0.6, z: DEN.z1 - 0.8 };
/** The way into the club: the out-of-order stall's back (`x`, `z0` to `z1`), the doorman's door (southDoor.ts), through
 *  the restroom's west wall and the club's east one; and the short way through the rock between them (`CLUB_WAY`). */
export const CLUB_DOOR = (() => { const distance = DOORS.find(time => time.b === 'den')!; return { x: (distance.x0 + distance.x1) / 2, z0: distance.z0, z1: distance.z1 }; })();
export const CLUB_WAY = { x0: DEN.x1, x1: LOO.x0, z0: CLUB_DOOR.z0, z1: CLUB_DOOR.z1 };

// ---------- Mama Moray's, out front (resto.ts) ----------
/** Her counter, in the front hall, the belt looped round its top: Mama behind it at her till (`MAMA`, `TILL`), stools
 *  along its front (`STOOLS`), facing it. The belt comes up under the floor from the hearth (resto.ts, underBelt.ts) and
 *  through a slot in the counter's top at its east end (`RISE`), inside the loop. */
export const MAMA_COUNTER = { x0: -0.3, x1: 3.2, z0: 8.7, z1: 9.75, h: 1.0 };
export const MAMA = { x: 0.9, z: 8.3 };
export const TILL = { x: 1.75, z: (MAMA_COUNTER.z0 + MAMA_COUNTER.z1) / 2 };
export const RISE = { x: 2.75, z: (MAMA_COUNTER.z0 + MAMA_COUNTER.z1) / 2 };
/** Where her cut piles up on the floor (chipPiles.ts): against her hall's west wall, between the doorway from the arena
 *  and the table. */
export const MAMA_CHIPS = { x: RESTO.x0 + 0.5, z: RESTO.z0 + 1.2 };
export const STOOLS: XZ[] = [0.15, 0.85, 1.55, 2.25, 2.95].map(x => ({ x, z: MAMA_COUNTER.z1 + 0.42 }));
/** The tables, each with its nabe on a burner and a stool either side (east and west, `TABLE_SEAT` out): one in the
 *  hall, two rows of four down the dining wing, staggered (each a metre clear of the doorways). */
export const TABLES: XZ[] = [
  { x: -2.1, z: 10.6 },
  // (none in front of the doorway through to the cookware shop)
  ...[4.5, 8.0, 9.6].map(x => ({ x, z: WING.z0 + 1.0 })),
  ...[3.0, 5.0, 7.0, 9.0].map(x => ({ x, z: WING.z1 - 1.0 })),
];
export const TABLE_SEAT = 0.62;
/** The restroom's two stalls along its west wall, their fronts at `x`; the second's out of order, its back the doorman's
 *  door (`CLUB_DOOR`), and its own door the gap `door` (z0 to z1) in its front. */
export const STALLS = { x: LOO.x0 + 1.35, a: { z0: LOO.z0 - 0.15, z1: CLUB_DOOR.z0 - 0.13 }, b: { z0: CLUB_DOOR.z0 - 0.1, z1: CLUB_DOOR.z1 + 0.35 } };
export const STALL_DOOR = { z0: (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2 - 0.4, z1: (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2 + 0.4 };
/** The out-of-order stall's floor, from the restroom's west wall out to its front. */
export const STALL = { x0: LOO.x0, x1: STALLS.x, z0: STALLS.b.z0, z1: STALLS.b.z1 };
/** The basins along the restroom's north wall, east of the stalls. */
export const BASINS: XZ[] = [{ x: -0.95, z: LOO.z0 + 0.25 }, { x: -0.15, z: LOO.z0 + 0.25 }];

// ---------- the landing and the office ----------
/** Stage 3's upgrade square: the shop counter's. */
export const SHOP3 = BENCH_PAD;
export const OFFICE_DOOR = { x: (OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2, z: OFFICE_ROOM.z1 - 1.2 };

// ---------- where the crew stand when there's nothing to do ----------
export const HOME = {
  washer: { x: PREP.x0 + 0.9, z: PREP.z0 + 2.3 }, salter: { x: PREP.x0 + 0.9, z: PREP.z1 - 2.3 },
  picker: { x: (GROW.x0 + GROW.x1) / 2 + 1.6, z: GROW.z1 - 0.9 }, cook: COOK_AT, attendant: { x: COUNTER_PAD.x - 0.5, z: KITCHEN.z1 - 0.35 },
} as const;
/** Where the attendant works the bowl line's motor once it's in, in the bowl counter's place (bowlLine.ts): at its
 *  west side, by its flywheel. */
export const MOTOR_AT = { x: COUNTER.x - 0.8, z: COUNTER.z - 0.1 };
/** Where a hire goes when there's nothing to do. */
export const homeOf = (role: keyof typeof HOME, slide: boolean) => (role === 'attendant' && slide ? MOTOR_AT : HOME[role]);

// ---------- getting about ----------
type Rect = typeof ARENA;
/** Which room `p` is in: the one it's inside, or (in a doorway) the nearest. */
export function roomAt(point: XZ): CellarRoom {
  let best: CellarRoom = 'arena', bd = Infinity;
  for (const [cellarRoom, radius] of Object.entries(ROOMS) as [CellarRoom, Rect][]) {
    const dx = Math.max(radius.x0 - point.x, 0, point.x - radius.x1), dz = Math.max(radius.z0 - point.z, 0, point.z - radius.z1);
    if (dx * dx + dz * dz < bd) { bd = dx * dx + dz * dz; best = cellarRoom; }
  }
  return best;
}
/** Where a doorway opens into `room`: its middle, a step inside. */
function mouth(time: (typeof DOORS)[number], room: CellarRoom): XZ {
  const radius = ROOMS[room], cl = (value: number, first2: number, second: number) => Math.max(first2 + 0.5, Math.min(second - 0.5, value));
  return { x: cl((time.x0 + time.x1) / 2, radius.x0, radius.x1), z: cl((time.z0 + time.z1) / 2, radius.z0, radius.z1) };
}
/** The hearth room's doorway into the soup square: the only way in or out of it, and no way into the rest of the arena. */
const SQUARE_DOOR = DOORS.find(distance => distance.a === 'kitchen' && distance.b === 'arena')!;
/** The rooms to walk through from one to another, fewest doorways first: the doorways in order (the arena reached
 *  round by the landing: the hearth room's doorway into it only leads into the soup square). */
function doorsBetween(from: CellarRoom, to: CellarRoom) {
  const prev = new Map<CellarRoom, [CellarRoom, (typeof DOORS)[number]] | null>([[from, null]]);
  const cellarRoom: CellarRoom[] = [from];
  while (cellarRoom.length) {
    const cellarRoom2 = cellarRoom.shift()!;
    if (cellarRoom2 === to) break;
    for (const distance of DOORS) {
      if (distance === SQUARE_DOOR) continue;
      const other = distance.a === cellarRoom2 ? distance.b : distance.b === cellarRoom2 ? distance.a : null;
      if (other && !prev.has(other)) { prev.set(other, [cellarRoom2, distance]); cellarRoom.push(other); }
    }
  }
  const out: [CellarRoom, CellarRoom, (typeof DOORS)[number]][] = [];
  for (let row = to; prev.get(row); row = prev.get(row)![0]) out.unshift([prev.get(row)![0], row, prev.get(row)![1]]);
  return out;
}
/** The way from `a` to `b` down here, for someone walking it: through the doorways, room by room, then to `b` (into or
 *  out of the soup square through the hearth room). */
export function cellarWay(point: XZ, second: XZ): XZ[] {
  const inA = inSquare(point), inB = inSquare(second), hearth = mouth(SQUARE_DOOR, 'kitchen'), square = mouth(SQUARE_DOOR, 'arena');
  if (inB && !inA) return [...cellarWay(point, hearth), square, { x: second.x, z: second.z }];
  if (inA && !inB) return [square, hearth, ...cellarWay(hearth, second)];
  const way: XZ[] = [];
  for (const [r0, r1, distance] of doorsBetween(roomAt(point), roomAt(second))) way.push(mouth(distance, r0), mouth(distance, r1));
  way.push({ x: second.x, z: second.z });
  return way;
}
