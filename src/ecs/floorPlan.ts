// Where everybody can walk, above and below, and how high the ground is there.
import { FARM_DOOR, HALL_BOX, PATH_X, type Spot } from './marketPlan';

export { FARM_DOOR, HALL_BOX, PATH_X };

// How high the dock's boards are.
export const FY = 0.15;

export const CELLAR_STAGE = 3;
export type StageN = 1 | 2 | typeof CELLAR_STAGE;

// What has opened so far, and which floor the player is on.
export interface Places {
    stage:      { n: StageN };
    level:      { down: boolean };
    found:      { grow: boolean; den: boolean };
    casinoBoat: { open: boolean; docked: boolean };
    shedYard:   { open: boolean };
    kioskBooth: { open: boolean };
    beach:      { open: boolean; best: number };
}

export const newPlaces = (): Places => ({
    stage:      { n: 1 },
    level:      { down: false },
    found:      { grow: false, den: false },
    casinoBoat: { open: false, docked: false },
    shedYard:   { open: false },
    kioskBooth: { open: false },
    beach:      { open: false, best: 0 },
});

export const CELLAR_Y = -30;

export const HATCH_AT = { x: 6.0, z: -5.1 };

export const ARENA       = { x0: -13.5, x1: 3.5, z0: -9.5, z1: 7.4 };
export const OFFICE_ROOM = { x0: 4.1, x1: 11.0, z0: -9.5, z1: -4.1 };
export const LANDING     = { x0: 4.1, x1: 11.0, z0: -3.5, z1: 0.3 };
export const KITCHEN     = { x0: 4.1, x1: 11.0, z0: 0.9, z1: 7.4 };

export const CRAFT = { x0: 4.1, x1: 11.0, z0: 8.0, z1: 11.6 };
export const PREP  = { x0: 11.6, x1: 20.6, z0: 0.9, z1: 8.9 };
export const GROW  = { x0: 11.6, x1: 20.6, z0: -9.5, z1: 0.3 };

export const LIFT_ROOM = { x0: 21.2, x1: 24.8, z0: 1.9, z1: 7.9 };

export const RESTO = { x0: -2.9, x1: 3.5, z0: 8.0, z1: 11.6 };
export const WING  = { x0: 1.0, x1: 10.6, z0: 12.2, z1: 16.2 };
export const LOO   = { x0: -2.9, x1: 0.4, z0: 12.2, z1: 16.2 };

export const DEN = { x0: -15.5, x1: -3.4, z0: 10.2, z1: 22.0 };

export const LOANS = { x0: DEN.x0 - 5.1, x1: DEN.x0 - 0.6, z0: DEN.z0, z1: DEN.z0 + 4.4 };

export const VIP = { x0: DEN.x0 + 3.3, x1: DEN.x0 + 8.7, z0: DEN.z1 + 0.6, z1: DEN.z1 + 4.2 };

export const CARDS = { x0: LOANS.x0, x1: LOANS.x1, z0: LOANS.z1 + 0.6, z1: LOANS.z1 + 4.0 };
export type CellarRoom = 'arena' | 'landing' | 'office' | 'kitchen' | 'prep' | 'grow' | 'craft' | 'resto' | 'wing' | 'loo' | 'den' | 'loans' | 'vip' | 'cards';

export const ROOMS: Record<CellarRoom, typeof ARENA> = {
    arena:   ARENA, landing: LANDING, office:  OFFICE_ROOM, kitchen: KITCHEN, prep:    PREP, grow:    GROW, craft:   CRAFT, resto:   RESTO, wing:    WING, loo:     LOO,
    den:     DEN, loans:   LOANS, vip:     VIP, cards:   CARDS,
};

export const DOORS: { a: CellarRoom; b: CellarRoom; x0: number; x1: number; z0: number; z1: number }[] = [
    { a: 'landing', b: 'arena', x0: ARENA.x1, x1: LANDING.x0, z0: -1.2, z1: 0 },
    { a: 'landing', b: 'kitchen', x0: 4.7, x1: 5.9, z0: LANDING.z1, z1: KITCHEN.z0 },
    { a: 'landing', b: 'office', x0: (OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2 - 0.6, x1: (OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2 + 0.6, z0: OFFICE_ROOM.z1, z1: LANDING.z0 },
    // (into the soup square in the arena, closed in by its counters: the way out to serve, not to the ring)
    { a: 'kitchen', b: 'arena', x0: ARENA.x1, x1: KITCHEN.x0, z0: 4.9, z1: 6.1 },
    { a: 'kitchen', b: 'prep', x0: KITCHEN.x1, x1: PREP.x0, z0: 4.4, z1: 5.6 },
    // (towards the west end of the hearth room's south wall, so it opens straight onto the shop counter's square)
    { a: 'kitchen', b: 'craft', x0: 6.0, x1: 7.2, z0: KITCHEN.z1, z1: CRAFT.z0 },
    // (at the east end of the prep hall's back wall, past the racks along it)
    { a: 'prep', b: 'grow', x0: 18.5, x1: 19.7, z0: GROW.z1, z1: PREP.z0 },

    { a: 'arena', b: 'resto', x0: -1.9, x1: -0.7, z0: ARENA.z1, z1: RESTO.z0 },
    { a: 'resto', b: 'wing', x0: WING.x0, x1: RESTO.x1, z0: RESTO.z1, z1: WING.z0 },
    { a: 'wing', b: 'loo', x0: LOO.x1, x1: WING.x0, z0: LOO.z0 + 1.3, z1: LOO.z0 + 2.5 },
    // (and from the dining wing into the cookware shop, through its south wall, right below the shop counter's square)
    { a: 'wing', b: 'craft', x0: 5.7, x1: 6.9, z0: CRAFT.z1, z1: WING.z0 },
    { a: 'loo', b: 'den', x0: DEN.x1, x1: LOO.x0, z0: LOO.z1 - 2.25, z1: LOO.z1 - 1.05 },
    // (Harry's office, through the club's west wall, south of the bar)
    { a: 'den', b: 'loans', x0: LOANS.x1, x1: DEN.x0, z0: DEN.z0 + 2.4, z1: DEN.z0 + 3.6 },
    // (Tommy's card room, through the club's west wall south of Harry's office, near the front)
    { a: 'den', b: 'cards', x0: CARDS.x1, x1: DEN.x0, z0: CARDS.z1 - 2.0, z1: CARDS.z1 - 0.8 },
    // (Eddie's room, through the club's south wall, at its east end)
    { a: 'den', b: 'vip', x0: VIP.x1 - 2.55, x1: VIP.x1 - 1.35, z0: DEN.z1, z1: VIP.z0 },
];

export const inUndertow = (point: { x: number; z: number }) =>
    [DEN, LOANS, VIP, CARDS].some(radius => point.x > radius.x0 - 0.5 && point.x < radius.x1 + 0.5 && point.z > radius.z0 - 0.5 && point.z < radius.z1 + 0.5);

const CLUB_ROOMS: CellarRoom[] = ['den', 'loans', 'vip', 'cards'];

const shown = ({ found }: Places, cellarRoom: CellarRoom) => (cellarRoom !== 'grow' || found.grow) && (!CLUB_ROOMS.includes(cellarRoom) || found.den);
// How far a walker's middle keeps from a cellar wall: about their width, so they stop at its face, not halfway in.
const BODY = 0.2;

const cellarFloors = (places: Places) =>
{
    const doorwayFloors = () =>
    {
        const result = [];

        for (const distance of DOORS.filter(distance => shown(places, distance.a) && shown(places, distance.b)))
        {
            result.push(distance.x1 - distance.x0 < distance.z1 - distance.z0
                ? { x0: distance.x0 - BODY, x1: distance.x1 + BODY, z0: distance.z0, z1: distance.z1 }
                : { x0: distance.x0, x1: distance.x1, z0: distance.z0 - BODY, z1: distance.z1 + BODY });
        }

        return result;
    };

    const roomFloors = () =>
    {
        const result = [];

        for (const [, radius] of (Object.entries(ROOMS) as [CellarRoom, typeof ARENA][]).filter(([cellarRoom]) => shown(places, cellarRoom)))
        {
            result.push(({ x0: radius.x0 + BODY, x1: radius.x1 - BODY, z0: radius.z0 + BODY, z1: radius.z1 - BODY }));
        }

        return result;
    };

    return [
        ...roomFloors(),
        // a doorway reaches that far into the rooms either side (across the wall it's in: its narrow way), to meet them
        ...doorwayFloors(),
    ].map(radius => ({ ...radius, y: CELLAR_Y }));
};

export interface Area { x0: number; x1: number; z0: number; z1: number; y: number }
const area = ({ x0, x1, z0, z1, y = FY }: { x0: number; x1: number; z0: number; z1: number; y?: number }): Area => ({ x0, x1, z0, z1, y });

const DECK = area({ x0: -7.4, x1: 7.4, z0: -6.25, z1: 7.3 });

const ROW = 14.5 / 32; // one row of the dock's boards (world.ts deck)

export const PIER = {
    edge: -6.5, row:  ROW, x0:   3.75 - 1.5 * ROW, x1:   3.75 + 1.5 * ROW, ramp: 2 * ROW, y:    FY + 0.15,
    arm:  { x0: 0.6, z1: -6.5 - 12 * ROW, z0: -6.5 - 15 * ROW },
};

const PIER_AREAS = [
    area({ x0: PIER.x0 + 0.25, x1: PIER.x1 - 0.25, z0: PIER.arm.z0 + 0.25, z1: DECK.z0 + 0.25 }),
    area({ x0: PIER.arm.x0 + 0.25, x1: PIER.x1 - 0.25, z0: PIER.arm.z0 + 0.25, z1: PIER.arm.z1 - 0.25 }),
];

const pierY = (point: Spot) => FY + (PIER.y - FY) * Math.max(0, Math.min(1, (PIER.edge - point.z) / PIER.ramp));

const onPier = (point: Spot) => PIER_AREAS.some(first => inside(first, point)) && point.z < DECK.z0;

export const GATE_W = 2.2;

export const TERRACES = [
    { x0: -16.5, x1: -12.3, top: 0.35 },
    { x0: -20.7, x1: -16.5, top: 0.7 },
    { x0: -24.9, x1: -20.7, top: 1.05 },
];
export const TERRACE_Z = { z0: -3.4, z1: 5.0 };

export const CHANNEL_X = -10.65;

export const SHED_YARD = { x0: -14.45, x1: PATH_X.x1, z0: 5.7, z1: 8.5, y: 0.12 };

export const HOUSE_PATH_Z = 6.05;

export const YARD = area({ x0: 19.2, x1: 23.7, z0: HOUSE_PATH_Z - 2.3, z1: HOUSE_PATH_Z + 2.3 });

export const EAST_DOOR = { z0: HOUSE_PATH_Z - 0.6, z1: HOUSE_PATH_Z + 0.6 };

export const KIOSK_BOOTH = { x0: HALL_BOX.x1, x1: 12.8, z0: HALL_BOX.z0, z1: 5.0 };
export const KIOSK_Z     = (KIOSK_BOOTH.z0 + KIOSK_BOOTH.z1) / 2;

export const BAY = { sea: { x0: -51.05, z0: -40.5 }, x0: -51.05 - 44 * 0.9, x1: 7.45, z0: -40.5 - 24 * 0.9, shore: -6.5 };

export const QUAY = { x0: -24.6, x1: -8.0, z0: -6.5, z1: -3.7 };

export const SHIP = { x: -17.5, z: -9.95, half: 8.6, beam: 3.3, sides: 2.5, bow: 8.7 };

export const hullHalf = (x: number) =>
    x <= SHIP.sides ? SHIP.beam : SHIP.beam * Math.max(0, 1 - ((x - SHIP.sides) / (SHIP.bow - SHIP.sides)) ** 2);

export const UPPER = FY + 2.1;

export const DECKS = { stern: -8.3, front: 3.6, stairs: { x0: 3.6, x1: 5.6, half: 0.75 }, gangway: 6.1 };

export const SALON = { x0: DECKS.stern + 0.05, x1: DECKS.front - 0.05, side: SHIP.beam - 0.18, h: 2.35 };

const along  = (x: number) => SHIP.x + x;
const across = (z: number) => SHIP.z + z;

export const GAMES = {
    roulette:  { x: along(-4.8), y: UPPER, z: across(0) },
    blackjack: { x: along(-2.2), y: UPPER, z: across(0) },
    slots:     { x: along(0.4), y: UPPER, z: across(0) },
};
const QUAY_FLOOR = area({ x0: QUAY.x0 + 0.3, x1: QUAY.x1 + 0.6, z0: QUAY.z0 + 0.3, z1: QUAY.z1 - 0.2 });

const FOREDECK_EDGE = hullHalf(DECKS.gangway + 0.4) - 0.35;
const GANGWAY       = area({ x0: along(DECKS.gangway) - 0.35, x1: along(DECKS.gangway) + 0.35, z0: across(FOREDECK_EDGE), z1: QUAY.z0 + 0.4 });
const FOREDECK      = area({ x0: along(DECKS.stairs.x1 - 0.2), x1: along(DECKS.gangway + 0.4), z0: across(-0.7), z1: across(FOREDECK_EDGE) });
const STAIRS        = area({ x0: along(DECKS.stairs.x0), x1: along(DECKS.stairs.x1), z0: across(-DECKS.stairs.half), z1: across(DECKS.stairs.half), y: UPPER });
const UPPER_DECK    = area({ x0: along(DECKS.stern), x1: along(DECKS.front), z0: across(-SHIP.beam + 0.5), z1: across(SHIP.beam - 0.5), y: UPPER });

const casinoAreas = ({ casinoBoat }: Places) =>
{
    if (!casinoBoat.open)
    {
        return [];
    }

    if (casinoBoat.docked)
    {
        return [QUAY_FLOOR, GANGWAY, FOREDECK, STAIRS, UPPER_DECK];
    }

    return [QUAY_FLOOR];
};

function casinoY({ casinoBoat }: Places, point: Spot)
{
    if (!casinoBoat.open)
    {
        return null;
    }

    if (!casinoBoat.docked)
    {
        return inside(QUAY_FLOOR, point) ? FY : null;
    }

    if (inside(STAIRS, point))
    {
        return FY + (UPPER - FY) * (STAIRS.x1 - point.x) / (STAIRS.x1 - STAIRS.x0);
    }

    if (inside(UPPER_DECK, point))
    {
        return UPPER;
    }

    return [QUAY_FLOOR, GANGWAY, FOREDECK].some(first => inside(first, point)) ? FY : null;
}

export const onHarbor = (places: Places, point: Spot) => casinoY(places, point) !== null;

// Aboard the yacht (never from down in the cellar, wherever under it the player is).
export const aboard = ({ level }: Places, point: Spot) => !level.down &&
  Math.abs(point.x - SHIP.x) < SHIP.half + 0.5 && Math.abs(point.z - SHIP.z) < SHIP.beam + 0.1;

export const inSalon = (places: Places, point: Spot & { y: number }) => aboard(places, point) && point.y > FY + 1.0;

export const BEACH = { x0: 7.45, x1: 12.6, z0: -19, z1: 1.3, fence: 7.85, shore: -6.25, gap: { z0: -2.4, z1: 0 } };

const BEACH_AREAS = [
    // along the water, north of the dock
    area({ x0: BEACH.x0 + 0.3, x1: BEACH.x1 - 0.3, z0: BEACH.z0 + 0.3, z1: BEACH.shore - 0.2, y: 0 }),
    // east of the dock's fence
    area({ x0: BEACH.fence + 0.3, x1: BEACH.x1 - 0.3, z0: BEACH.shore - 0.2, z1: BEACH.z1 - 0.3, y: 0 }),
    // through the gap in the fence, off the dock
    area({ x0: 7.3, x1: BEACH.fence + 0.35, z0: BEACH.gap.z0 + 0.35, z1: BEACH.gap.z1 - 0.35, y: 0 }),
];
const beachAreas = ({ beach, stage }: Places) => beach.open && stage.n >= 2 ? BEACH_AREAS : [];

export const onBeach = ({ beach, stage, level }: Places, point: Spot) => beach.open && stage.n >= 2 && !level.down && BEACH_AREAS.some(first => inside(first, point));

const DOCK2 = area({ x0: -7.4, x1: 7.4, z0: -6.25, z1: 1.9 });
const HALL  = area({ x0: HALL_BOX.x0 + 0.4, x1: HALL_BOX.x1 - 0.4, z0: 1.8, z1: HALL_BOX.z1 - 0.4 });

const BOOTH   = area({ x0: HALL.x1 - 0.2, x1: 11.5, z0: KIOSK_BOOTH.z0 + 0.45, z1: KIOSK_BOOTH.z1 - 0.45 });
const GATEWAY = area({ x0: -GATE_W + 0.4, x1: GATE_W - 0.4, z0: 14.8, z1: 16.6 });
const GARDEN  = area({ x0: -8.6, x1: 8.6, z0: 16.2, z1: 22.6, y: 0.02 });
const BRIDGE  = area({ x0: PATH_X.x0, x1: HALL.x0 + 0.2, z0: FARM_DOOR.z0 + 0.3, z1: FARM_DOOR.z1 - 0.3 });
const PATH    = area({ x0: PATH_X.x0, x1: PATH_X.x1, z0: TERRACE_Z.z0 - 0.4, z1: TERRACE_Z.z1 + 1.2, y: 0.06 });

const FIELDS = TERRACES.map((time, i) =>
    area({ x0: time.x0 + (i === TERRACES.length - 1 ? 0.2 : 0), x1: time.x1, z0: TERRACE_Z.z0 + 0.2, z1: TERRACE_Z.z1 - 0.2, y: time.top }));

const housePath = ({ stage }: Places) => area({ x0: stage.n === 1 ? 7.3 : HALL.x1 - 0.2, x1: YARD.x0 + 0.3, z0: HOUSE_PATH_Z - 0.25, z1: HOUSE_PATH_Z + 0.25 });

export const walkable = (places: Places): Area[] =>
{
    if (places.level.down)
    {
        return cellarFloors(places);
    }

    if (places.stage.n === 1)
    {
        return [DECK, ...PIER_AREAS, ...casinoAreas(places), housePath(places), YARD];
    }

    return [DOCK2, ...PIER_AREAS, ...casinoAreas(places), HALL, GATEWAY, GARDEN, BRIDGE, PATH, ...FIELDS, ...(places.shedYard.open ? [SHED_YARD] : []),
        ...(places.kioskBooth.open ? [BOOTH] : []), housePath(places), YARD, ...beachAreas(places)];
};

const inside = (first: Area, point: Spot) => point.x >= first.x0 && point.x <= first.x1 && point.z >= first.z0 && point.z <= first.z1;

export function groundY(places: Places, { point, down = false }: { point: Spot; down?: boolean })
{
    if (down)
    {
        return CELLAR_Y;
    }

    const casino = casinoY(places, point);

    if (casino !== null)
    {
        return casino;
    }

    if (onPier(point))
    {
        return pierY(point);
    }

    const house = inside(housePath(places), point) || inside(YARD, point);

    return finishInside();

    function finishInside()
    {
        if (places.stage.n === 1)
        {
            return inside(DECK, point) || house ? FY : 0;
        }

        for (const first of FIELDS)
        {
            if (inside(first, point))
            {
                return first.y;
            }
        }

        if (places.shedYard.open && inside(SHED_YARD, point))
        {
            return SHED_YARD.y;
        }

        if (inHall(point) || inside(DOCK2, point) || inside(BRIDGE, point) || house || (places.kioskBooth.open && inside(BOOTH, point)))
        {
            return FY;
        }

        return inside(PATH, point) ? PATH.y : 0;
    }
}

export const inHall = (point: Spot) =>
    point.x >= HALL_BOX.x0 && point.x <= HALL_BOX.x1 && point.z >= HALL_BOX.z0 && point.z <= HALL_BOX.z1;

export function keepOnFloor(point: Spot, areas: Area[])
{
    let bx = point.x;
    let bz = point.z;
    let bd = Infinity;

    for (const first of areas)
    {
        const x        = Math.max(first.x0, Math.min(first.x1, point.x));
        const z        = Math.max(first.z0, Math.min(first.z1, point.z));
        const distance = (x - point.x) ** 2 + (z - point.z) ** 2;

        if (distance < bd)
        {
            bd = distance;
            bx = x;
            bz = z;
        }
    }

    point.x = bx;
    point.z = bz;
}

export function setLevel({ level }: Places, { down }: { down: boolean })
{
    level.down = down;
}
