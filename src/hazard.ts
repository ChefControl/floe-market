const HIT_DMG_LIMIT         = 15;
const FACTOR_DISTANCE_LIMIT = 420;
const STEP_ZN_ACC_THRESHOLD = 0.5;
const STEP_THRESHOLD_LIMIT  = 30;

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

const fieldWidth = 1280;
const  height    = 720;
// How long a taste stays on a zombie without being topped up.
export const COAT_TIME = 4;

export const IMMUNE_TIME = 1;

export const SPREAD_R = 140;

export const LEVEL_TIME = 60;
export const LEVELS     = ['Fresh', 'Stale', 'Expired', 'BIOHAZARD'] as const;
const LURE_R            = 220;
const  BITE_DPS         = 6;
const  CONTACT_DPS      = 12;
const  POP_DMG          = 12;
const  GARNISH_SHOTS    = 5;
const  GARNISH_K        = 1.5;
const PLAYER_SPEED      = 230;
const  PLAYER_HP        = 100;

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

export const level = (time: number) => Math.min(LEVELS.length - 1, Math.floor(time / LEVEL_TIME));

export const stripPos = (time: number) => Math.min(LEVELS.length - 1, time / LEVEL_TIME);

export const hordeHp = (time: number) => Math.round(30 * (1 + 0.6 * time / LEVEL_TIME));
const hordeSpeed     = (time: number) => Math.min(120, 55 + 0.25 * time);
const spawnGap       = (time: number) => Math.max(0.35, 1.6 - 0.008 * time);

function spawn({ run, special }: { run: Run; special: boolean })
{
    // from one end of the street or the other, or a side alley
    const side   = Math.floor(run.rng() * 4);
    const  along = run.rng();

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
const dist = (first: { x: number; y: number }, second: { x: number; y: number }) => Math.hypot(first.x - second.x, first.y - second.y);

function toSegment({ point, x0, y0, x1, y1 }: { point: { x: number; y: number }; x0: number; y0: number; x1: number; y1: number })
{
    const dx     = x1 - x0;
    const  dy    = y1 - y0;
    const  len2  = dx * dx + dy * dy;
    const factor = len2 ? Math.max(0, Math.min(1, ((point.x - x0) * dx + (point.y - y0) * dy) / len2)) : 0;

    return Math.hypot(point.x - (x0 + dx * factor), point.y - (y0 + dy * factor));
}

const near = ({ run, at, radius, but }: { run: Run; at: { x: number; y: number }; radius: number; but?: Zombie }) =>
    run.zombies.filter(z => !z.dead && z !== but && dist(z, at) <= radius + z.r);

const nearest = ({ run, z, count, radius }: { run: Run; z: Zombie; count: number; radius: number }) =>
    near({ run, at: z, radius, but: z }).sort((zombie, second) => dist(zombie, z) - dist(second, z)).slice(0, count);

function hurt(run: Run, z: Zombie, dmg: number)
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

// ---------- techniques ----------
interface Technique { name: string; does: (run: Run, z: Zombie) => void }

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
            const  factor  = Math.max(0, distance - z.r - zombie.r) / distance;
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

export function startServe(run: Run, slot: number)
{
    if (run.over || slot >= run.servings.length || run.servings[slot] <= 0)
    {
        return false;
    }

    if (run.serving?.ready)
    {
        return false;
    }

    run.serving = { slot, typed: 0, ready: false, smudge: 0 };

    return true;
}

// An arrow while serving: the next step of the code, or a slip that smudges the ticket and starts it over.
export function press(run: Run, dir: Dir): 'step' | 'done' | 'slip' | null
{
    const serving2 = run.serving;

    if (!serving2 || serving2.ready)
    {
        return null;
    }

    const code = DISHES[run.loadout.dishes[serving2.slot]].code;

    if (code[serving2.typed] !== dir)
    {
        serving2.typed = 0;
        serving2.smudge = 0.4;

        return 'slip';
    }

    serving2.typed++;

    if (serving2.typed < code.length)
    {
        return 'step';
    }

    serving2.ready = true;

    return 'done';
}

export function letGo(run: Run)
{
    if (run.serving && !run.serving.ready)
    {
        run.serving = null;
    }
}

export function throwDish(run: Run, at: { x: number; y: number })
{
    const serving2 = run.serving;

    if (!serving2?.ready)
    {
        return false;
    }

    const point     = run.player;
    const  distance = Math.hypot(at.x - point.x, at.y - point.y);
    const  factor   = distance > FACTOR_DISTANCE_LIMIT ? 420 / distance : 1;
    run.thrown.push({ x: point.x + (at.x - point.x) * factor, y: point.y + (at.y - point.y) * factor, fromX: point.x, fromY: point.y, t: 0.5, dish: run.loadout.dishes[serving2.slot] });
    run.servings[serving2.slot]--;
    run.serving = null;

    return true;
}

function land(run: Run, th: Thrown)
{
    const dish = DISHES[th.dish];

    if (dish.kind === 'zone')
    {
        run.zones.push({ x: th.x, y: th.y, r: dish.r, t: 5, kind: 'syrup', acc: 0 });

        return;
    }

    for (const z of near({ run, at: th, radius: dish.r }))
    {
        hit({ run, z, dmg: dish.dmg, taste: dish.taste, fill: 1 });
    }
}

export function shove(run: Run)
{
    const point = run.player;

    for (const z of near({ run, at: point, radius: 60 }))
    {
        const distance = dist(z, point) || 1;
        z.x += (z.x - point.x) / distance * 80;
        z.y += (z.y - point.y) / distance * 80;
        hurt(run, z, 5);
    }
}

export function reload(run: Run)
{
    if (run.reloadT > 0 || run.ammo === GUNS[run.loadout.gun].mag)
    {
        return;
    }

    run.reloadT = GUNS[run.loadout.gun].reload;
}

function fire(run: Run, aim: { x: number; y: number })
{
    const gun    = GUNS[run.loadout.gun];
    const  point = run.player;

    if (run.cooldown > 0 || run.reloadT > 0)
    {
        return;
    }

    if (run.ammo <= 0)
    {
        reload(run);

        return;
    }

    run.ammo--;
    run.cooldown = 1 / gun.rate;
    const boosted = run.boost > 0;

    if (boosted)
    {
        run.boost--;
    }

    const angle = Math.atan2(aim.y - point.y, aim.x - point.x);

    for (let i = 0; i < gun.pellets; i++)
    {
        const ang = angle + (run.rng() - 0.5) * gun.spread;
        run.shots.push({
            x:     point.x, y:     point.y, vx:    Math.cos(ang) * gun.speed, vy:    Math.sin(ang) * gun.speed,
            life:  gun.range / gun.speed, dmg:   gun.dmg * (boosted ? GARNISH_K : 1), taste: gun.taste,
        });
    }

    if (run.ammo === 0)
    {
        reload(run);
    }
}

export function step(run: Run, dt: number, input: Input)
{
    if (run.over)
    {
        return;
    }

    run.t += dt;
    const point = run.player;
    const  gun  = GUNS[run.loadout.gun];

    // the chef: stands still while a code goes in, otherwise walks and fires (a dish in hand is thrown instead)
    applyShot();

function applyShot()
{
applyRun();

function applyRun()
{
if (!run.serving || run.serving.ready)
    {
        const distance = Math.hypot(input.move.x, input.move.y);

        if (distance > 0)
        {
            point.x += input.move.x / distance * PLAYER_SPEED * dt;
            point.y += input.move.y / distance * PLAYER_SPEED * dt;
        }

        point.x = Math.max(20, Math.min(fieldWidth - 20, point.x));
        point.y = Math.max(20, Math.min(height - 20, point.y));
    }

    if (run.serving)
    {
        run.serving.smudge = Math.max(0, run.serving.smudge - dt);
    }

    run.cooldown = Math.max(0, run.cooldown - dt);

    if (run.reloadT > 0)
    {
        run.reloadT -= dt;

        if (run.reloadT <= 0)
        {
            run.reloadT = 0;
            run.ammo = gun.mag;
        }
    }

    if (input.fire && !run.serving)
    {
        fire(run, input.aim);
    }
}

    // the horde keeps coming, faster and tougher; now and then a special with a ticket
    run.spawnT -= dt;

    if (run.spawnT <= 0)
    {
        spawn({ run, special: false });
        run.spawnT = spawnGap(run.t);
    }

    run.specialT -= dt;

    if (run.specialT <= 0)
    {
        spawn({ run, special: true });
        run.specialT = 40;
    }

    for (const shot of run.shots)
    {
        const x0  = shot.x;
        const  y0 = shot.y;
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        shot.life -= dt;
        const z = run.zombies.find(zombie => !zombie.dead && toSegment({ point: zombie, x0, y0, x1: shot.x, y1: shot.y }) <= zombie.r + 4);

        if (z)
        {
            shot.life = 0;
            hit({ run, z, dmg: shot.dmg, taste: shot.taste });
        }
    }
}

    run.shots = run.shots.filter(shot2 => shot2.life > 0);

    // dishes in the air land
    applyRun4();

function applyRun4()
{
for (const th of run.thrown)
    {
        th.t -= dt;

        if (th.t <= 0)
        {
            land(run, th);
        }
    }

    run.thrown = run.thrown.filter(th => th.t > 0);

    // zones linger: a smoke cloud poisons, the burnt caramel burns, the pickle battery zaps, the syrup candies
    for (const zn of run.zones)
    {
        zn.t -= dt;
        zn.acc += dt;

        if (zn.acc < STEP_ZN_ACC_THRESHOLD)
        {
            continue;
        }

        const applyInside = () =>
{
zn.acc -= 0.5;
        const inside = near({ run, at: zn, radius: zn.r });

        if (zn.kind === 'smoke')
        {
            for (const zombie of inside)
            {
                zombie.poison = Math.min(8, zombie.poison + 1);
                zombie.poisonT = 5;
            }
        }

        if (zn.kind === 'caramel')
        {
            for (const zombie2 of inside)
            {
                zombie2.burnT = Math.max(zombie2.burnT, 1);
            }
        }

        if (zn.kind === 'battery')
        {
            for (const zombie3 of inside.sort((first, second) => dist(first, zn) - dist(second, zn)).slice(0, 2))
            {
                hurt(run, zombie3, 6);
                zombie3.twitchT = Math.max(zombie3.twitchT, 0.3);
            }
        }

        if (zn.kind === 'syrup')
        {
            for (const zombie4 of inside)
            {
                hit({ run, z: zombie4, dmg: 0, taste: 'sweet', fill: 0.4 });
            }
        }
};
applyInside();
    }
}

    run.zones = run.zones.filter(zn => zn.t > 0);

    // the zombies: their tastes wear off and their burns and poisons tick; then they shamble at the chef, or at the bait
    const baits = run.zombies.filter(z => !z.dead && z.lureT > 0);

    applyRun3();

function applyRun3()
{
for (const z of run.zombies)
    {
        if (z.dead)
        {
            continue;
        }

        z.coatT -= dt;

        const applyBurnT = () =>
{
if (z.coatT <= 0 && z.coat)
        {
            z.coat = null;
            z.meter = 0;
        }

        for (const factor of ['immuneT', 'hasteT', 'meltT', 'freezeT', 'twitchT', 'lureT', 'marinateT', 'poisonFast'] as const)
        {
            z[factor] = Math.max(0, z[factor] - dt);
        }

        if (z.burnT > 0)
        {
            z.burnT -= dt;
            hurt(run, z, 4 * dt);

            // a burn from a hit catches on whoever it touches (theirs doesn't spread further)
            if (z.burnSpreads)
            {
                for (const zombie5 of near({ run, at: z, radius: z.r + 2, but: z }))
                {
                    if (zombie5.burnT <= 0)
                    {
                        zombie5.burnT = 1;
                        zombie5.burnSpreads = false;
                    }
                }
            }
        }

        if (z.poisonT > 0)
        {
            z.poisonT -= dt;
            hurt(run, z, 2 * z.poison * (z.poisonFast > 0 ? 2 : 1) * dt);

            if (z.poisonT <= 0)
            {
                z.poison = 0;
            }
        }
};
applyBurnT();

        if (z.dead)
        {
            continue;
        }

        const applyBait = () =>
{
const bait   = z.lureT > 0 ? null : baits.find(second => !second.dead && second !== z && dist(second, z) < LURE_R);
        const target = bait ?? point;
        let speed    = z.speed * (z.hasteT > 0 ? 1.6 : 1) * (z.coat === 'sweet' ? 1 - 0.5 * z.meter : 1);

        if (z.freezeT > 0 || z.twitchT > 0)
        {
            speed = 0;
        }

        // (a little past touching: they don't stand in each other, so they'd never quite get there)
        const distance2 = dist(z, target);
        const  reach    = z.r + (bait ? bait.r : 18) + 2;

        if (distance2 > reach)
        {
            z.x += (target.x - z.x) / distance2 * speed * dt;
            z.y += (target.y - z.y) / distance2 * speed * dt;
        }
        else if (speed > 0)
        {
            if (bait)
            {
                hurt(run, bait, BITE_DPS * (bait.marinateT > 0 ? 3 : 1) * dt);
            }
            else
            {
                point.hp -= CONTACT_DPS * dt;
            }
        }
};
applyBait();
    }

    // (they don't stand in each other)
    const live = run.zombies.filter(z => !z.dead);

    applyRun2();

function applyRun2()
{
for (let i = 0; i < live.length; i++)
    {
        for (let j = i + 1; j < live.length; j++)
        {
            const first      = live[i];
            const  second    = live[j];
            const  distance3 = dist(first, second) || 0.01;
            const  overlap   = first.r + second.r - distance3;

            if (overlap > 0)
            {
                const factor2 = overlap / distance3 / 2;
                first.x -= (second.x - first.x) * factor2;
                first.y -= (second.y - first.y) * factor2;
                second.x += (second.x - first.x) * factor2;
                second.y += (second.y - first.y) * factor2;
            }
        }
    }

    run.zombies = run.zombies.filter(z => !z.dead);

    // garnishes wait to be picked up; stamps fade
    for (const garnishe of run.garnishes)
    {
        garnishe.t -= dt;

        if (dist(garnishe, point) < STEP_THRESHOLD_LIMIT)
        {
            garnishe.t = 0;
            run.boost = GARNISH_SHOTS;
        }
    }
}

    run.garnishes = run.garnishes.filter(garnish => garnish.t > 0);

    for (const stamp of run.stamps)
    {
        stamp.t -= dt;
    }

    run.stamps = run.stamps.filter(stamp2 => stamp2.t > 0);

    if (point.hp <= 0)
    {
        point.hp = 0;
        run.over = true;
    }
}
}

export { fieldWidth as W, height as H };
