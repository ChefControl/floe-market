import type { Technique } from './hazard';

const HIT_DMG_LIMIT                = 15;
export const FACTOR_DISTANCE_LIMIT = 420;
export const STEP_ZN_ACC_THRESHOLD = 0.5;
export const STEP_THRESHOLD_LIMIT  = 30;
export type Taste = 'spicy' | 'bitter' | 'sour' | 'salty' | 'sweet' | 'umami';

export interface TasteInfo {

    food: string; icon: string; element: string;
    color:  string;
    // Fills a ring at the zombie's feet over several hits, and goes off once full (otherwise it sticks on the first).
    builds: boolean;
}

export const TASTES: Record<Taste, TasteInfo> = {
    spicy:  { food: '🌶️', icon: '🔥', element: 'Fire', color: '#e0392b', builds: false },
    bitter: { food: '☕', icon: '☠️', element: 'Poison', color: '#6a3fa0', builds: false },
    sour:   { food: '🍋', icon: '🧪', element: 'Acid', color: '#6fa83a', builds: false },
    salty:  { food: '🧂', icon: '⚡', element: 'Electric', color: '#7fc4e0', builds: true },
    sweet:  { food: '🍬', icon: '❄️', element: 'Freeze', color: '#f08bb0', builds: true },
    umami:  { food: '🍄', icon: '🧲', element: 'Lure', color: '#b0724a', builds: true },
};
export const TASTE_LIST = Object.keys(TASTES) as Taste[];
export const fieldWidth = 1280;
export const height     = 720;
// How long a taste stays on a zombie without being topped up.
export const COAT_TIME     = 4;
export const IMMUNE_TIME   = 1;
export const SPREAD_R      = 140;
export const LEVEL_TIME    = 60;
export const LEVELS        = ['Fresh', 'Stale', 'Expired', 'BIOHAZARD'] as const;
export const LURE_R        = 220;
export const BITE_DPS      = 6;
export const CONTACT_DPS   = 12;
const POP_DMG              = 12;
export const GARNISH_SHOTS = 5;
export const GARNISH_K     = 1.5;
export const PLAYER_SPEED  = 230;
const PLAYER_HP            = 100;
// ---------- the loadout ----------
export type GunId = 'spud' | 'salt' | 'chili';

export interface Gun {
    name: string; emoji: string; taste: Taste | null;

    rate: number; dmg: number; pellets: number; spread: number; speed: number; range: number;
    mag: number; reload: number;
}

export const GUNS: Record<GunId, Gun> = {
    spud:  { name: 'Spud Rifle', emoji: '🥔', taste: null, rate: 5, dmg: 10, pellets: 1, spread: 0.04, speed: 900, range: 700, mag: 24, reload: 1.2 },
    salt:  { name: 'Rock Salt Shotgun', emoji: '🧂', taste: 'salty', rate: 1.5, dmg: 7, pellets: 6, spread: 0.35, speed: 800, range: 320, mag: 8, reload: 1.6 },
    chili: { name: 'Chili Sprayer', emoji: '🌶️', taste: 'spicy', rate: 14, dmg: 2.5, pellets: 1, spread: 0.18, speed: 520, range: 260, mag: 60, reload: 1.8 },
};
export type Dir = 'left' | 'right' | 'up' | 'down';
export const MOVES: Record<Dir, string> = { left: '🔪', right: '🥄', up: '🍳', down: '✋' };
export type DishId = 'chiliPot' | 'syrup' | 'lemon' | 'bait';

export interface Dish {
    name: string; emoji: string; taste: Taste;

    kind: 'bomb' | 'zone' | 'bait';
    code: Dir[]; servings: number;
    r: number; dmg: number;
}

export const DISHES: Record<DishId, Dish> = {
    chiliPot: { name: 'Chili Pot', emoji: '🍲', taste: 'spicy', kind: 'bomb', code: ['left', 'right', 'right', 'up'], servings: 3, r: 100, dmg: 25 },
    syrup:    { name: 'Syrup Spill', emoji: '🍯', taste: 'sweet', kind: 'zone', code: ['up', 'left', 'up'], servings: 3, r: 110, dmg: 0 },
    lemon:    { name: 'Lemon Splash', emoji: '🍋', taste: 'sour', kind: 'bomb', code: ['right', 'down', 'left'], servings: 3, r: 110, dmg: 10 },
    bait:     { name: 'Mushroom Bait', emoji: '🍄', taste: 'umami', kind: 'bait', code: ['down', 'down', 'right'], servings: 3, r: 90, dmg: 8 },
};
export interface Loadout { gun: GunId; dishes: DishId[] }

// ---------- a run ----------
export interface Zombie {
    id: number; x: number; y: number; r: number;
    hp: number; maxHp: number; speed: number;

    coat: Taste | null; coatT: number; meter: number;
    burnT: number; burnSpreads: boolean; poison: number; poisonT: number; poisonFast: number;
    meltT: number; freezeT: number; twitchT: number; lureT: number; marinateT: number;
    immuneT: number; hasteT: number;

    ticket: Taste[] | null; step: number;
    dead: boolean;
}
export interface Shot { x: number; y: number; vx: number; vy: number; life: number; dmg: number; taste: Taste | null }
export interface Zone { x: number; y: number; r: number; t: number; kind: 'smoke' | 'caramel' | 'battery' | 'syrup'; acc: number }
export interface Thrown { x: number; y: number; fromX: number; fromY: number; t: number; dish: DishId }
export interface Stamp { text: string; x: number; y: number; t: number; color: string }
export interface Garnish { x: number; y: number; t: number }

export interface Serving {
    slot: number;

    typed: number; ready: boolean; smudge: number;
}

export interface Run {
    loadout: Loadout;
    t: number; over: boolean;
    player: { x: number; y: number; hp: number };
    ammo: number; reloadT: number; cooldown: number;
    servings: number[];
    serving:  Serving | null;
    boost:    number;
    zombies: Zombie[]; shots: Shot[]; zones: Zone[]; thrown: Thrown[]; stamps: Stamp[]; garnishes: Garnish[];
    spawnT: number; specialT: number; nextId: number;
    kills: number; cooked: number;
    rng: () => number;
}

export interface Input {
    move: { x: number; y: number };
    aim:  { x: number; y: number };
    fire: boolean;
}

export function newRun(loadout: Loadout, rng: () => number = Math.random): Run
{
    return {
        loadout, t:         0, over:      false,
        player:    { x: fieldWidth / 2, y: height / 2, hp: PLAYER_HP },
        ammo:      GUNS[loadout.gun].mag, reloadT:   0, cooldown:  0,
        servings:  loadout.dishes.map(dishId => DISHES[dishId].servings),
        serving:   null, boost:     0,
        zombies:   [], shots:     [], zones:     [], thrown:    [], stamps:    [], garnishes: [],
        spawnT:    1, specialT:  20, nextId:    1,
        kills:     0, cooked:    0,
        rng,
    };
}

export const level    = (time: number) => Math.min(LEVELS.length - 1, Math.floor(time / LEVEL_TIME));
export const stripPos = (time: number) => Math.min(LEVELS.length - 1, time / LEVEL_TIME);
export const hordeHp  = (time: number) => Math.round(30 * (1 + 0.6 * time / LEVEL_TIME));
const hordeSpeed      = (time: number) => Math.min(120, 55 + 0.25 * time);
export const spawnGap = (time: number) => Math.max(0.35, 1.6 - 0.008 * time);

export function spawn({ run, special }: { run: Run; special: boolean })
{
    // from one end of the street or the other, or a side alley
    const side  = Math.floor(run.rng() * 4);
    const along = run.rng();

    const chooseX = () =>
    {
        if (side === 0)
        {
            return -20;
        }

        if (side === 1)
        {
            return fieldWidth + 20;
        }

        return along * fieldWidth;
    };

    const x = chooseX();

    const chooseY = () =>
    {
        if (side === 0 || side === 1)
        {
            return along * height;
        }

        if (side === 2)
        {
            return -20;
        }

        return height + 20;
    };

    const y                    = chooseY();
    const hp                   = special ? hordeHp(run.t) * 4 : hordeHp(run.t);
    let ticket: Taste[] | null = null;

    if (special)
    {
        const first = TASTE_LIST[Math.floor(run.rng() * 6)];
        const rest  = TASTE_LIST.filter(taste2 => taste2 !== first);
        ticket = [first, rest[Math.floor(run.rng() * rest.length)]];
    }

    const z: Zombie = {
        id:          run.nextId++, x, y, r:           special ? 26 : 16, hp, maxHp:       hp,
        speed:       hordeSpeed(run.t) * (special ? 0.7 : 1),
        coat:        null, coatT:       0, meter:       0,
        burnT:       0, burnSpreads: false, poison:      0, poisonT:     0, poisonFast:  0,
        meltT:       0, freezeT:     0, twitchT:     0, lureT:       0, marinateT:   0, immuneT:     0, hasteT:      0,
        ticket, step:        0, dead:        false,
    };
    run.zombies.push(z);

    return z;
}

// ---------- hits ----------
export const dist = (first: { x: number; y: number }, second: { x: number; y: number }) => Math.hypot(first.x - second.x, first.y - second.y);

export function toSegment({ point, x0, y0, x1, y1 }: { point: { x: number; y: number }; x0: number; y0: number; x1: number; y1: number })
{
    const dx     = x1 - x0;
    const dy     = y1 - y0;
    const len2   = dx * dx + dy * dy;
    const factor = len2 ? Math.max(0, Math.min(1, ((point.x - x0) * dx + (point.y - y0) * dy) / len2)) : 0;

    return Math.hypot(point.x - (x0 + dx * factor), point.y - (y0 + dy * factor));
}

export const near = ({ run, at, radius, but }: { run: Run; at: { x: number; y: number }; radius: number; but?: Zombie }) =>
    run.zombies.filter(z => !z.dead && z !== but && dist(z, at) <= radius + z.r);
const nearest = ({ run, z, count, radius }: { run: Run; z: Zombie; count: number; radius: number }) =>
    near({ run, at: z, radius, but: z }).sort((zombie, second) => dist(zombie, z) - dist(second, z)).slice(0, count);

export function hurt(run: Run, z: Zombie, dmg: number)
{
    if (z.dead)
    {
        return;
    }

    if (z.meltT > 0)
    {
        dmg *= 1.35;
    }

    z.hp -= dmg;

    if (z.hp <= 0)
    {
        z.dead = true;
        run.kills++;
    }
}

export const ringNeed = (z: Zombie) => 12 + 0.25 * z.maxHp;

export function hit({ run, z, dmg, taste, fill = dmg / ringNeed(z) }: { run: Run; z: Zombie; dmg: number; taste: Taste | null; fill?: number }): string | null
{
    if (z.dead)
    {
        return null;
    }

    if (z.ticket)
    {
        return ticketHit({ run, z, dmg, taste });
    }

    // a big hit on a candied zombie shatters it
    if (z.freezeT > 0 && dmg >= HIT_DMG_LIMIT)
    {
        z.freezeT = 0;
        hurt(run, z, dmg * 1.5);
    }
    else
    {
        hurt(run, z, dmg);
    }

    if (!taste || z.dead)
    {
        return null;
    }

    if (z.coat && z.coat !== taste)
    {
        if (z.immuneT > 0)
        {
            return null;
        }

        return cook({ run, z, first: z.coat, second: taste, spreads: true });
    }

    z.coat = taste;
    z.coatT = COAT_TIME;

    applyCoating(taste);

    function applyCoating(taste: Taste)
    {
        switch (taste)
        {
            case 'spicy':
                z.burnT = 2;
                z.burnSpreads = true;
                break;
            case 'bitter':
                z.poison = Math.min(8, z.poison + 1);
                z.poisonT = 5;
                break;
            case 'sour':
                z.meltT = 4;
                break;
            case 'salty': case 'sweet': case 'umami':
                z.meter += fill;

                if (z.meter >= 1)
                {
                    z.meter = 0;
                    goOff(run, z, taste);
                }
        }
    }

    return null;
}

function goOff(run: Run, z: Zombie, taste: Taste)
{
    if (taste === 'sweet')
    {
        z.freezeT = 2.5;
    }
    else if (taste === 'salty')
    {
        z.twitchT = 0.6;

        for (const zombie of nearest({ run, z, count: 2, radius: 120 }))
        {
            zombie.twitchT = Math.max(zombie.twitchT, 0.3);
            hurt(run, zombie, 5);
        }
    }
    else
    {
        z.lureT = 3;
    }
}

function ticketHit({ run, z, dmg, taste }: { run: Run; z: Zombie; dmg: number; taste: Taste | null })
{
    const ticket = z.ticket!;
    hurt(run, z, dmg);

    if (z.dead || !taste)
    {
        return null;
    }

    if (taste !== ticket[z.step])
    {
        z.hasteT = 2;

        return null;
    }

    z.step++;

    if (z.step < ticket.length)
    {
        return null;
    }

    const name = cook({ run, z, first: ticket[0], second: ticket[1], spreads: true });

    if (!z.dead)
    {
        z.dead = true;
        run.kills++;
    }

    return name;
}

const blast = ({ run, z, radius, dmg, then }: { run: Run; z: Zombie; radius: number; dmg: number; then?: (zombie: Zombie) => void }) =>
{
    for (const zombie of near({ run, at: z, radius }))
    {
        hurt(run, zombie, dmg);
        then?.(zombie);
    }
};

const zone = ({ run, z, kind, radius, time }: { run: Run; z: Zombie; kind: Zone['kind']; radius: number; time: number }) =>
    run.zones.push({ x: z.x, y: z.y, r: radius, t: time, kind, acc: 0 });

export const TECHNIQUES: Record<string, Technique> = {
    'spicy+bitter': { name: 'SMOKED!', does: (run, z) => zone({ run, z, kind: 'smoke', radius: 110, time: 3 }) },
    'spicy+sour':   { name: 'FLAMBÉED!', does: (run, z) => blast({ run, z, radius: 120, dmg:    25, then:   zombie =>
    {
        zombie.burnT = Math.max(zombie.burnT, 2);
    } }) },
    'spicy+salty': { name: 'CRACKLED!', does: (run, z) =>
    {
        for (const zombie of nearest({ run, z, count: 6, radius: 160 }))
        {
            hurt(run, zombie, 10);
        }
    } },
    'spicy+sweet': { name: 'BRÛLÉED!', does: (run, z) =>
    {
        hurt(run, z, 50);
        zone({ run, z, kind: 'caramel', radius: 80, time: 3 });
    } },
    'spicy+umami': { name: 'BARBECUED!', does: (run, z) =>
    {
        for (const zombie of near({ run, at: z, radius: LURE_R }))
        {
            zombie.burnT = Math.max(zombie.burnT, 3);
        }
    } },
    'bitter+sour': { name: 'FERMENTED!', does: (_, z) =>
    {
        z.poison = Math.min(8, z.poison * 2 + 2);
        z.poisonT = 5;
        z.poisonFast = 4;
    } },
    'bitter+salty': { name: 'CURED!', does: (run, z) =>
    {
        for (const zombie of nearest({ run, z, count: 2, radius: 160 }))
        {
            zombie.poison = Math.min(8, zombie.poison + 3);
            zombie.poisonT = 5;
        }
    } },
    'bitter+sweet': { name: 'TEMPERED!', does: (run, z) =>
    {
        hurt(run, z, 20);

        for (const zombie of near({ run, at: z, radius: 100 }))
        {
            zombie.poison = Math.min(8, zombie.poison + 3);
            zombie.poisonT = 5;
        }
    } },
    'bitter+umami': { name: 'STEWED!', does: (run, z) =>
    {
        for (const zombie of near({ run, at: z, radius: 160 }))
        {
            zombie.poison = Math.min(8, zombie.poison + 2);
            zombie.poisonT = 5;
        }

        z.lureT = Math.max(z.lureT, 2);
    } },
    'sour+salty': { name: 'PICKLED!', does: (run, z) => zone({ run, z, kind: 'battery', radius: 150, time: 3 }) },
    'sour+sweet': { name: 'CRYSTALLIZED!', does: (run, z) => blast({ run, z, radius: 140, dmg:    8, then:   zombie =>
    {
        zombie.meltT = Math.max(zombie.meltT, 4);
    } }) },
    'sour+umami': { name: 'MARINATED!', does: (_, z) =>
    {
        z.meltT = Math.max(z.meltT, 4);
        z.lureT = 3;
        z.marinateT = 3;
    } },
    'salty+sweet': { name: 'CHURNED!', does: (run, z) =>
    {
        z.freezeT = 2;

        for (const zombie of nearest({ run, z, count: 2, radius: 160 }))
        {
            zombie.freezeT = Math.max(zombie.freezeT, 2);
        }
    } },
    'salty+umami': { name: 'BRINED!', does: (run, z) =>
    {
        for (const zombie of near({ run, at: z, radius: 200 }))
        {
            zombie.twitchT = Math.max(zombie.twitchT, 1);
        }
    } },
    'sweet+umami': { name: 'GLAZED!', does: (run, z) =>
    {
        for (const zombie of near({ run, at: z, radius: 160, but: z }))
        {
            // pulled in against it, stuck there
            const distance = dist(zombie, z) || 1;
            const factor   = Math.max(0, distance - z.r - zombie.r) / distance;
            zombie.x -= (zombie.x - z.x) * factor;
            zombie.y -= (zombie.y - z.y) * factor;
            zombie.freezeT = Math.max(zombie.freezeT, 2);
        }

        z.freezeT = 2;
    } },
};

export const pair = (first: Taste, second: Taste) =>
    TASTE_LIST.indexOf(first) < TASTE_LIST.indexOf(second) ? `${first}+${second}` : `${second}+${first}`;
export const technique = (first: Taste, second: Taste) => TECHNIQUES[pair(first, second)];

function cook({ run, z, first, second, spreads }: { run: Run; z: Zombie; first: Taste; second: Taste; spreads: boolean }): string
{
    const tech = technique(first, second);
    hurt(run, z, POP_DMG);
    tech.does(run, z);
    z.coat = null;
    z.coatT = 0;
    z.meter = 0;
    z.immuneT = IMMUNE_TIME;
    run.cooked++;

    if (spreads)
    {
        run.stamps.push({ text: tech.name, x: z.x, y: z.y - 40, t: 1.2, color: TASTES[second].color });
        run.garnishes.push({ x: z.x, y: z.y, t: 8 });

        for (const zombie of near({ run, at: z, radius: SPREAD_R, but: z }))
        {
            if (zombie.coat === first && zombie.immuneT <= 0 && !zombie.ticket)
            {
                cook({ run, z: zombie, first, second, spreads: false });
            }
        }
    }

    return tech.name;
}
