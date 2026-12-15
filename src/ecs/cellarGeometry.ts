import { cellarPlan } from './cellarPlan';
import type { Layout } from './layout';
type Geometry = { tier: number; slide: boolean; tape: boolean; shut: boolean; flap: boolean };
type XZ = { x: number; z: number };
export function cellarGeometry(layout: Layout) {
  const {
    ARENA,
    OFFICE_ROOM,
    KITCHEN,
    PREP,
    CRAFT,
    DEN,
    RESTO,
    LOO,
    VIP,
    LOANS,
    found,
    keepOnFloor,
    walkable,
    pushOutOfBox,
    CELLAR_Y: CY,
  } = layout;
  const V = (x: number, y: number, z: number) => ({ x, y, z });
  const {
    BIN_PADS,
    MAX_MACHINES,
    machineAt,
    HEARTH,
    COUNTER,
    BAR,
    FLAP,
    GONG,
    CASHIER,
    TEPPO,
    BENCH,
    BOOTHS,
    DESKS,
    GUARDS,
    LEDGER,
    DEN_BAR,
    WALL_BOOTHS,
    inBooth,
    BANDSTAND,
    STAGE,
    DANCERS,
    AUDIENCE,
    AUDIENCE_CHAIRS,
    LOUNGE,
    CHAT,
    DEN_TABLES,
    COAT_SPOT,
    BARRELS,
    CLUB_DOOR,
    MAMA_COUNTER,
    STOOLS,
    TABLES,
    TABLE_SEAT,
    STALLS,
    STALL_DOOR,
    BASINS,
  } = cellarPlan(layout);
  const { BAR_STOOLS } = cellarPlan(layout);
  const DEN_STOOLS = [
    ...BAR_STOOLS,
    ...[-0.62, 0.62].map((dx) => ({ x: DEN_TABLES.rail.x + dx, z: DEN_TABLES.rail.z })),
  ];
  const RING = V(-4.4, CY, -1.4);
  const RING_HALF = 3.3;
  const RING_FOOT = 0.6;
  const KITCHEN_BINS = [V(KITCHEN.x0 + 0.5, CY, KITCHEN.z1 - 0.5), V(PREP.x1 - 0.55, CY, PREP.z1 - 0.55)];
  const OFFICE = V((OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2, CY, -7.9);
  const DAIS = { x0: OFFICE.x - 1.8, x1: OFFICE.x + 1.8, z0: OFFICE_ROOM.z0, z1: OFFICE.z + 0.85, h: 0.18 };
  const VAULT = V(OFFICE_ROOM.x1 - 0.75, CY, OFFICE_ROOM.z0 + 0.65);
  const GUESTS = [
    { x: OFFICE.x - 0.75, z: DAIS.z1 + 0.75 },
    { x: OFFICE.x + 0.75, z: DAIS.z1 + 0.75 },
  ];
  const CABINET = { x: OFFICE_ROOM.x1 - 0.45, z: -7.3 },
    TANK = { x: OFFICE_ROOM.x0 + 0.45, z: -8.4 };
  const PLANT = { x: OFFICE_ROOM.x1 - 0.5, z: OFFICE_ROOM.z1 - 0.5 },
    RACK = { x: 9.65, z: OFFICE_ROOM.z1 - 0.45 };
  const SACKS = { x: PREP.x1 - 0.42, z: (BIN_PADS.rice.z + BIN_PADS.fish.z) / 2 };
  const BACK = { a0: RING.x - 5.6, a1: RING.x + 5.6, wall: ARENA.z0 + 0.1 };
  const WEST = { a0: RING.z - 3.7, a1: RING.z + 3.7, wall: ARENA.x0 + 0.1 };
  const VIP_Z = RING.z + RING_HALF + RING_FOOT + 0.7;
  const KOMO = { x: ARENA.x1 - 0.35, z: -3.75 };
  const lineRamp = {
    at: { x: ARENA.x1 - 0.4, z0: BAR.z0 - 2.25, foot: BAR.z0 - 1.75, z1: BAR.z0 + 0.15 },
    up: false,
  };
  const TANSU = { x: CRAFT.x0 + 0.95, z: CRAFT.z0 + 0.25 },
    CRATES = { x: 8.3, z: CRAFT.z0 + 0.42 },
    DONABE = { x: 9.95, z: CRAFT.z0 + 0.4 };
  const SHELF = { x: CRAFT.x1 - 0.45, z: 9.75 },
    SHOWCASE = { x: 8.85, z: 10.05 };
  const STEAMERS = { x: 7.7, z: CRAFT.z1 - 0.4 },
    POTS = { x: 9.3, z: CRAFT.z1 - 0.4 },
    CROCK = { x: CRAFT.x0 + 0.4, z: CRAFT.z1 - 0.3 };
  const DRUMS = [V(-9.9, CY, RING.z - 2.6), V(-9.9, CY, RING.z + 2.6)];
  const BAR_BOXES: [number, number, number, number][] = (() => {
    const { x0, x1, z0, d } = BAR,
      W = 0.22;
    return [
      [(x0 + x1) / 2, z0 + d / 2, (x1 - x0) / 2 + W, d / 2 + W],
      [x0 + d / 2, (z0 + FLAP.z0) / 2, d / 2 + W, (FLAP.z0 - z0) / 2 + W],
    ];
  })();
  const FLAP_BOX: [number, number, number, number] = [
    BAR.x0 + BAR.d / 2,
    (FLAP.z0 + FLAP.z1) / 2,
    BAR.d / 2 + 0.22,
    (FLAP.z1 - FLAP.z0) / 2,
  ];
  const FLAP_REACH = { out: 1.6, in: 0.8, along: 0.8 };
  /** Whether the player's near enough the flap, inside the square or out, or in it. */
  const atFlap = (p: XZ) =>
    p.x > FLAP_BOX[0] - BAR.d / 2 - FLAP_REACH.out &&
    p.x < FLAP_BOX[0] + BAR.d / 2 + FLAP_REACH.in &&
    p.z > FLAP.z0 - FLAP_REACH.along &&
    p.z < FLAP.z1 + 0.3;
  function cellarBoxes(
    state: Geometry,
    machines: Record<'rice' | 'fish' | 'mush', number> = { rice: 0, fish: 0, mush: 0 },
    player = false,
  ) {
    const t = state.tier >= 2;
    const boxes: [cx: number, cz: number, hx: number, hz: number][] = [
      [RING.x, RING.z, RING_HALF + RING_FOOT + 0.2, RING_HALF + RING_FOOT + 0.2],
      [(BACK.a0 + BACK.a1) / 2, BACK.wall + (t ? 1.5 : 1.1), (BACK.a1 - BACK.a0) / 2 + 0.2, t ? 1.65 : 1.2],
      ...BAR_BOXES,
      // (the flap's shut to everyone but the player, and to them till it's open)
      ...(player && state.flap ? [] : [FLAP_BOX]),
      [GONG.x, GONG.z, 1.15, 0.45],
      [CASHIER.x, CASHIER.z, 0.65, 1.3],
      [TEPPO.x, TEPPO.z, 0.5, 0.5],
      [KOMO.x, KOMO.z, 0.5, 1.45],
      // (the bowl line's ramp, hood to top, once it's laid)
      ...(state.slide
        ? [
            [
              lineRamp.at.x,
              (lineRamp.at.foot - 0.65 + BAR.z0) / 2,
              0.38,
              (BAR.z0 - lineRamp.at.foot + 0.65) / 2,
            ] as [number, number, number, number],
          ]
        : []),
      // the hearth room: the hearth and the counter behind it, and the bowl counter
      [
        HEARTH.x,
        (KITCHEN.z0 + HEARTH.z + HEARTH.d / 2 + 0.6) / 2,
        HEARTH.w / 2 + 0.3,
        (HEARTH.z + HEARTH.d / 2 + 0.6 - KITCHEN.z0) / 2 + 0.3,
      ],
      [COUNTER.x, COUNTER.z, 0.75, 0.95],
      // the prep hall: the sacks (what comes down the dumbwaiters is all behind the east wall)
      [SACKS.x, SACKS.z, 0.45, 0.6],
      ...KITCHEN_BINS.map((b): [number, number, number, number] => [b.x, b.z, 0.65, 0.65]),
      // the cookware shop: the counter, the tansu, the crates of crockery, the clay pots, the shelves, the showcase, the
      // steamers, the stock pots and the crock
      [BENCH.x, BENCH.z, BENCH.w / 2 + 0.1, BENCH.d / 2 + 0.1],
      [TANSU.x, TANSU.z, 0.7, 0.5],
      [CRATES.x, CRATES.z, 0.95, 0.45],
      [DONABE.x, DONABE.z, 0.85, 0.5],
      [SHELF.x, SHELF.z, 0.4, 0.95],
      [SHOWCASE.x, SHOWCASE.z, 1.15, 0.45],
      [STEAMERS.x, STEAMERS.z, 0.75, 0.4],
      [POTS.x, POTS.z, 0.85, 0.45],
      [CROCK.x, CROCK.z, 0.45, 0.45],
      // Mama Moray's (resto.ts): her counter and her behind it, the stools along its front, the tables and their stools,
      // the restroom's basins and its stalls (the first shut; the second's front either side of its door, its south side
      // and its toilet), and the out-of-order stall's tape till the doorman's let you in
      [
        (MAMA_COUNTER.x0 + MAMA_COUNTER.x1) / 2,
        (RESTO.z0 + MAMA_COUNTER.z1) / 2,
        (MAMA_COUNTER.x1 - MAMA_COUNTER.x0) / 2 + 0.2,
        (MAMA_COUNTER.z1 - RESTO.z0) / 2 + 0.2,
      ],
      [
        (STOOLS[0].x + STOOLS[STOOLS.length - 1].x) / 2,
        STOOLS[0].z,
        (STOOLS[STOOLS.length - 1].x - STOOLS[0].x) / 2 + 0.35,
        0.35,
      ],
      ...TABLES.map((t): [number, number, number, number] => [t.x, t.z, TABLE_SEAT + 0.35, 0.6]),
      [RESTO.x0 + 0.42, RESTO.z0 + 0.3, 0.4, 0.3],
      ...BASINS.map((b): [number, number, number, number] => [b.x, b.z, 0.4, 0.35]),
      [
        (LOO.x0 + STALLS.x) / 2,
        (STALLS.a.z0 + STALLS.a.z1) / 2,
        (STALLS.x - LOO.x0) / 2 + 0.15,
        (STALLS.a.z1 - STALLS.a.z0) / 2 + 0.15,
      ],
      [STALLS.x, (STALLS.b.z0 + STALL_DOOR.z0) / 2, 0.15, (STALL_DOOR.z0 - STALLS.b.z0) / 2 + 0.1],
      [STALLS.x, (STALL_DOOR.z1 + STALLS.b.z1) / 2, 0.15, (STALLS.b.z1 - STALL_DOOR.z1) / 2 + 0.1],
      [(LOO.x0 + STALLS.x) / 2, STALLS.b.z1, (STALLS.x - LOO.x0) / 2 + 0.15, 0.15],
      [LOO.x0 + 0.62, STALLS.b.z1 - 0.23, 0.35, 0.25],
      ...(!state.tape
        ? []
        : [
            [STALLS.x, (STALL_DOOR.z0 + STALL_DOOR.z1) / 2, 0.15, (STALL_DOOR.z1 - STALL_DOOR.z0) / 2] as [
              number,
              number,
              number,
              number,
            ],
          ]),
      // the office: the dais and the desk, the safe, the visitors' chairs, the cabinet, the fish tank, the plant and the rack
      [
        (DAIS.x0 + DAIS.x1) / 2,
        (DAIS.z0 + DAIS.z1) / 2,
        (DAIS.x1 - DAIS.x0) / 2 + 0.3,
        (DAIS.z1 - DAIS.z0) / 2 + 0.3,
      ],
      [VAULT.x, VAULT.z, 0.9, 0.85],
      ...GUESTS.map((g): [number, number, number, number] => [g.x, g.z, 0.5, 0.5]),
      [CABINET.x, CABINET.z, 0.6, 0.7],
      [TANK.x, TANK.z, 0.6, 1.05],
      [PLANT.x, PLANT.z, 0.55, 0.55],
      [RACK.x, RACK.z, 0.4, 0.4],
    ];
    // the Undertow, once it's found: the booths under the arches from the wall to the front of their tables, Eddie's room
    // (his banquette and table, his bodyguards, the champagne, the lamp and the palm), Harry's office, Tommy's card room (his
    // table, him behind it, his screen, his easel), the bar, the stools, the tables, the stage and the barrels; and the
    // doorman's door, the out-of-order stall's back, while it's shut
    if (found.den) {
      const E = DESKS.eddie,
        H = DESKS.harry,
        T = DESKS.tommy;
      /** A box from z0 to z1, `hx` either side of x. */
      const along = (x: number, hx: number, z0: number, z1: number): [number, number, number, number] => [
        x,
        (z0 + z1) / 2,
        hx,
        (z1 - z0) / 2,
      ];
      const BS = BANDSTAND;
      boxes.push([
        (BS.x0 + BS.x1) / 2,
        (DEN.z0 + BS.z1 + 0.3) / 2,
        (BS.x1 - BS.x0) / 2 + 0.15,
        (BS.z1 + 0.3 - DEN.z0) / 2 + 0.15,
      ]);
      // (the booths round the walls, each all the way out to its benches' ends; the lounge's rail, a run at a time)
      for (const b of WALL_BOOTHS) {
        const c = inBooth(b, 0, 0.5),
          wide = Math.abs(Math.sin(b.into)) > 0.5;
        boxes.push([c.x, c.z, wide ? 0.62 : 1.0, wide ? 1.0 : 0.62]);
      }
      const ends = [LOUNGE.x0, ...LOUNGE.gaps.flat()];
      for (let k = 0; k + 1 < ends.length; k += 2)
        boxes.push([(ends[k] + ends[k + 1]) / 2, LOUNGE.z, (ends[k + 1] - ends[k]) / 2 + 0.05, 0.1]);
      boxes.push([(VIP.x0 + E.x + E.r + 0.2) / 2, E.z, (E.x + E.r + 0.2 - VIP.x0) / 2, 1.15]);
      for (const g of GUARDS) boxes.push([g.x, g.z, 0.32, 0.32]);
      boxes.push(
        [E.x + 0.25, E.z + E.r + 0.55, 0.25, 0.25],
        [VIP.x1 - 0.35, VIP.z0 + 0.35, 0.3, 0.3],
        [VIP.x1 - 0.42, VIP.z1 - 0.42, 0.4, 0.4],
      );
      // (Harry's office: his desk and him behind it, the cabinets and the safe along the back wall, his bookkeeper's desk
      // and him, the hat stand, the water cooler and the kelp)
      const K = LEDGER,
        fx1 = K.files.x + (K.files.n - 1) * 0.58 + 0.26;
      boxes.push(
        [H.x, H.z, H.w / 2 + 0.2, H.d / 2 + 0.2],
        along(LOANS.x0 + 0.5, 0.55, H.z - H.d / 2 - 0.1, H.z + H.d / 2 + 0.1),
      );
      boxes.push([(LOANS.x0 + fx1) / 2, LOANS.z0 + 0.28, (fx1 - LOANS.x0) / 2 + 0.2, 0.48]);
      boxes.push(
        along(
          (LOANS.x0 + K.desk.x + K.desk.w / 2) / 2,
          (K.desk.x + K.desk.w / 2 - LOANS.x0) / 2 + 0.2,
          K.desk.z - K.desk.d / 2 - 0.2,
          LOANS.z1,
        ),
      );
      boxes.push(
        [K.hats.x, K.hats.z, 0.32, 0.32],
        [K.cooler.x, K.cooler.z, 0.36, 0.36],
        [K.kelp.x, K.kelp.z, 0.4, 0.4],
      );
      // (Tommy's, turned as he sits: a box from his table's middle `x0` to `x1` along his front and `z0` to `z1` out from it)
      const turned = (x0: number, x1: number, z0: number, z1: number): [number, number, number, number] => {
        const f = BOOTHS.tommy.face,
          c = Math.cos(f),
          sn = Math.sin(f),
          mx = (x0 + x1) / 2,
          mz = (z0 + z1) / 2;
        const hx = (Math.abs(c) * (x1 - x0)) / 2 + (Math.abs(sn) * (z1 - z0)) / 2,
          hz = (Math.abs(sn) * (x1 - x0)) / 2 + (Math.abs(c) * (z1 - z0)) / 2;
        return [T.x + mx * c + mz * sn, T.z - mx * sn + mz * c, hx, hz];
      };
      const him = Math.hypot(BOOTHS.tommy.x - T.x, BOOTHS.tommy.z - T.z);
      boxes.push(
        turned(-T.w / 2 - 0.2, T.w / 2 + 0.2, -him - 0.75, T.d / 2 + 0.2),
        turned(-T.w / 2 - 0.7, -T.w / 2 - 0.1, -0.15, 0.45),
      );
      const B = DEN_BAR;
      boxes.push([
        (B.x0 + B.x1) / 2,
        (DEN.z0 + B.front) / 2,
        (B.x1 - B.x0) / 2 + 0.25,
        (B.front - DEN.z0) / 2 + 0.2,
      ]);
      for (const s of DEN_STOOLS) boxes.push([s.x, s.z, 0.38, 0.38]);
      for (const t of Object.values(DEN_TABLES)) boxes.push([t.x, t.z, 0.6, 0.6]);
      boxes.push([COAT_SPOT.x, COAT_SPOT.z, 0.3, 0.3]);
      for (const t of AUDIENCE) boxes.push([t.x, t.z, t.r + 0.08, t.r + 0.08]);
      for (const c of AUDIENCE_CHAIRS) boxes.push([c.x, c.z, 0.22, 0.22]);
      boxes.push(
        [CHAT.x, CHAT.z, 0.3, 0.3],
        [CHAT.a.x, CHAT.a.z, 0.22, 0.22],
        [CHAT.b.x, CHAT.b.z, 0.22, 0.22],
      );
      for (const d of DANCERS) boxes.push([d.x, d.z, 0.5, 0.5]);
      boxes.push(
        [STAGE.x, STAGE.z + STAGE.r / 2, STAGE.r + 0.15, STAGE.r / 2 + 0.15],
        [BARRELS.x, BARRELS.z, 0.5, 0.85],
      );
      if (state.shut) boxes.push(along(CLUB_DOOR.x, 0.2, CLUB_DOOR.z0, CLUB_DOOR.z1));
    }
    for (const k of ['rice', 'fish', 'mush'] as const) {
      if (k === 'mush' && !found.grow) continue;
      for (let i = 0; i < Math.min(MAX_MACHINES, machines[k]); i++) {
        const m = machineAt(k, i);
        boxes.push(k === 'mush' ? [m.x, m.z, 1.25, 0.65] : [m.x, m.z, 0.5, 0.5]);
      }
    }
    if (state.tier >= 1)
      boxes.push([
        WEST.wall + (t ? 1.5 : 1.1),
        (WEST.a0 + WEST.a1) / 2,
        t ? 1.65 : 1.2,
        (WEST.a1 - WEST.a0) / 2 + 0.2,
      ]);
    if (state.tier >= 3) boxes.push([RING.x, VIP_Z + 0.05, 3.75, 0.5]);
    if (state.tier >= 2) for (const d of DRUMS) boxes.push([d.x, d.z, 0.6, 0.6]);
    return boxes;
  }
  function collideCellar(state: Geometry, p: XZ, machines?: Record<'rice' | 'fish' | 'mush', number>) {
    const boxes = cellarBoxes(state, machines, true),
      floors = walkable();
    const inside = (x: number, z: number, [cx, cz, hx, hz]: (typeof boxes)[number], e = 1e-6) =>
      Math.abs(x - cx) < hx - e && Math.abs(z - cz) < hz - e;
    const blocked = (x: number, z: number) => boxes.some((b) => inside(x, z, b));
    if (!blocked(p.x, p.z)) return;
    const hits = boxes.filter((b) => inside(p.x, p.z, b, 0));
    let bx = 0,
      bz = 0,
      bd = Infinity;
    /** Takes (x, z) if it's nearer than the best so far, clear of every box and on the floor. */
    const tryAt = (x: number, z: number) => {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d >= bd || blocked(x, z)) return;
      const q = { x, z };
      keepOnFloor(q, floors);
      if (q.x === x && q.z === z) {
        bd = d;
        bx = x;
        bz = z;
      }
    };
    // (straight out of each box it's in, by each side; then each corner of one box's side and another's front or back,
    // always further than either side alone, so only taken when they're both shut)
    for (const [cx, cz, hx, hz] of hits) {
      tryAt(cx - hx, p.z);
      tryAt(cx + hx, p.z);
      tryAt(p.x, cz - hz);
      tryAt(p.x, cz + hz);
    }
    for (const a of hits)
      for (const b of hits)
        for (let s = -1; s <= 1; s += 2)
          for (let t = -1; t <= 1; t += 2) tryAt(a[0] + s * a[2], b[1] + t * b[3]);
    if (bd < Infinity) {
      p.x = bx;
      p.z = bz;
      return;
    }
    for (const [cx, cz, hx, hz] of boxes) pushOutOfBox(p, cx, cz, hx, hz);
  }

  return { cellarBoxes, collideCellar, atFlap };
}
