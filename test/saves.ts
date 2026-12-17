// Saves for the tests to start from: only what matters to the test, the rest is filled in.
export interface SaveFixture {
    money?:    number;
    tiles?:    { id: string; paid: number; done: boolean }[];
    reviews?:  unknown[];
    pile?:     number;
    back?:     number;
    backRice?: number;
    c1?:       number;
    c1c?:      number;
    c2?:       number;
    c2c?:      number;
    fish?:     number;
    rice?:     number;
    plates?:   number;
    cash?:     number;
    boxes?:    number;
    tcash?:    number;
    field?:    number;
    mods?:     Record<string, number>;
    season?:   number;
    seasonT?:  number;
    matkot?:   number;
    fugu?:     number;

    level?:       number;
    hands?:       Record<string, number>;
    ring?:        Record<string, unknown>;
    presents?:    number;
    presentPaid?: number;
    learnt?:      string[];

    till?: number | null;
}

export const MARKET = ['pack', 'turret', 'roulette', 'runner', 'boots', 'sled', 'runner2', 'net'];

export const FLOE_SUSHI = ['paddy', 'farmer', 'seats', 'chef', 'tables', 'plot2', 'runner3', 'chef3', 'tables2', 'plot3', 'kiosk', 'porter', 'premium'];

export const RING_DONE = { beaten: 5, tier: 3, slide: true, fast: true, hires: { washer: true, salter: true, picker: true, cook: true, attendant: true } };

export const bought = (...ids: string[]) => ids.map(id => ({ id, paid: 999, done: true }));

// A save as it's written on the device, with everything the test doesn't mention empty.
export function saveText(save: SaveFixture)
{
    const empty = {
        v:        7, money:    0, tiles:    [], reviews:  [], pile:     0, back:     0, backRice: 0, c1:       0, c1c:      0, c2:       0, c2c:      0, fish:     0, rice:     0,
        plates:   0, cash:     0, boxes:    0, tcash:    0, field:    0, till:     0,
    };

    const ring: Record<string, unknown> = { sparred: true, ...save.ring };
    ring.den = { met: { eddie: true, harry: true, tommy: true }, ...(ring.den as object | undefined) };

    return JSON.stringify({ ...empty, ...save, ring });
}
