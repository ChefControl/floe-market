import { tilesOnFloor } from './atTheShop';
import { cellarRules } from './cellarRules';
import { FIELD_STACK } from '../src/ecs/marketPlan';
import type { loadGame } from './helpers';
import { holdStake } from '../src/ecs/loan';

type Game = Awaited<ReturnType<typeof loadGame>>;

const KEY: Record<number, string[]> = { 1: ['attendant'], 2: ['slide', 'mama'], 3: ['cook', 'smoke'], 4: ['fastslide'], 5: ['hall'] };

const LOAN_WALK = 40;

const BOSS_UP: Record<string, (item: Ring['fight']) => void> = {
    washer:    item => item.hire('washer'), salter:    item => item.hire('salter'), picker:    item => item.hire('picker'), attendant: item => item.hire('attendant'), cook:      item => item.hire('cook'),
    steam:     item => item.upgradeLine('rice'), smoke:     item => item.upgradeLine('fish'), shelves:   item => item.upgradeLine('mush'), slide:     ({ currentFight }) =>
    {
        currentFight().slide = true;
    }, fastslide: ({ currentFight }) =>
    {
        currentFight().fast = true;
    },
};

export async function ringModules()
{
    const [cellar, plan, fight, loan, loanDesk, piles] = await Promise.all([
        import('../src/cellar'), import('../src/ecs/cellarPlan'), cellarRules(), import('../src/loan'), import('../src/loanDesk'), import('../src/chipPiles'),
    ]);

    return { cellar, plan, fight, loan, loanDesk, piles };
}

type Ring = Awaited<ReturnType<typeof ringModules>>;
interface position2 { x: number; z: number }
const CASINO_GAMES = ['blackjack', 'slots'];

export interface Purchase { t: number; id: string; cost: number; money: number; rating: number }
export interface Sample { t: number; money: number; earned: number; rating: number; stage: number; idle: number; wait: number; bowls: number; prize: number; spent: number; fc: string }

export interface Fought { t: number; boss: string; n: number; need: number; turned: number; forecast: number; win: boolean; bell: number; dry: number; waited: boolean; bonus: number; slam: number }

export interface Style { show: number; showSecs: number; slam: boolean; help: boolean; skip?: string[]

    tryhard?: boolean

    riceHands?: boolean }
export const STYLE: Style = { show: 9, showSecs: 40, slam: true, help: true };

export interface Books { bowls: number; prize: number; resto: number; spent: Record<string, number>; shows: number; showSecs: number; idle: number; wait: number; lines: string[]

    locals: { t: number; crowd: number; fed: number; left: number }[] }

export function play({ game2, seconds, dt = 0.05, ring, style = STYLE, onTick }: { game2: Game; seconds: number; dt?: number; ring?: Ring; style?: Style; onTick?: (time: number) => void })
{
    const { player, wallet } = game2;
    const point              = game2.standing;
    const bought: Purchase[] = [];
    const samples: Sample[]  = [];
    const fights: Fought[]   = [];
    const logged             = new WeakSet<object>();
    let rangFc               = -1;
    let wasCalled            = false;
    let waited               = false;
    const books: Books       = { bowls: 0, prize: 0, resto: 0, spent: {}, shows: 0, showSecs: 0, idle: 0, wait: 0, lines: [], locals: [] };

    const spend = (kind: string, value2: number) =>
    {
        if (kind === 'buyout' || !ring?.fight.currentFight().boughtOut)
        {
            books.spent[kind] = (books.spent[kind] ?? 0) + value2;
        }
    };

    if (ring)
    {
        const was = ring.fight.watch.earned;

        ring.fight.watch.earned = (why, chips, kept) =>
        {
            if (!ring.fight.currentFight().boughtOut)
            {
                books[why] += chips;
            }

            was?.(why, chips, kept);
        };
    }

    // Machines on each line so far (stage 3: a line's tile is bought again and again).
    const machines = ring ? { rice: ring.fight.currentFight().lines.rice.n, fish: ring.fight.currentFight().lines.fish.n, mush: ring.fight.currentFight().lines.mush.n } : null;

    const best    = new Map<string, number>();
    let rushBonus = 0;
    let pushes    = 0;

    const PILE_STAND = ring ? { bar: ring.plan.CHIP_SPOT, mama: ring.plan.MAMA_CHIPS } : { bar: { x: 0, z: 0 }, mama: { x: 0, z: 0 } };

    const takings: { t: number; stall: number; resto: number }[] = [];

    let lastFc                                                                                = '';
    let time                                                                                  = 0;
    let earned                                                                                = 0;
    let lastMoney                                                                             = wallet.money;
    let nextSample                                                                            = 0;
    let beaten                                                                                = ring ? ring.fight.currentFight().beaten : 0;
    let plan: { path: position2[]; until: () => boolean; maxT: number; buy?: boolean } | null = null;

    let holding = false;

    const hold = (on: boolean) =>
    {
        if (on !== holding)
        {
            holding = on;
            game2.press('e', on ? 'keydown' : 'keyup');
        }
    };

    const track = () =>
    {
        if (wallet.money > lastMoney)
        {
            earned += wallet.money - lastMoney;
        }

        lastMoney = wallet.money;
    };

    // Upgrades bought so far (by id, with how many times, for upgrades that can be bought again).
    const seen = new Map<string, number>([...game2.unlocks.tiles.map(x => [x.id, x.done ? 1 : 0] as [string, number]),
        ...game2.economy.MODS.map(mod2 => [mod2.id, game2.economy.mods[mod2.id]] as [string, number])]);

    const step = () =>
    {
        track();
        game2.game.tick(dt);
        track();
        time += dt;

        recordPurchases();

        function recordPurchases()
        {
            for (const x of game2.unlocks.tiles)
            {
                if (x.done && !seen.get(x.id) && !(ring && x.line))
                {
                    seen.set(x.id, 1);
                    bought.push({ t: time, id: x.id, cost: x.cost, money: wallet.money, rating: game2.rating.rating() });

                    const chooseSpend = (): string =>
                    {
                        if (x.id === 'buyout')
                        {
                            return 'buyout';
                        }

                        if (x.id.startsWith('tier'))
                        {
                            return 'venue';
                        }

                        if (['steam', 'smoke', 'shelves'].includes(x.id))
                        {
                            return 'line upgrades';
                        }

                        return 'hires';
                    };

                    if (ring && x.stage === 3)
                    {
                        spend(chooseSpend(), x.cost / 1000);
                    }
                }
            }

            if (ring && machines)
            {
                for (const factor of ['rice', 'fish', 'mush'] as const)
                {
                    const count2 = ring.fight.currentFight().lines[factor].n;

                    // (the grow room's first bed is Hakkaku's prize)
                    while (machines[factor] < count2)
                    {
                        machines[factor]++;

                        if (factor === 'mush' && machines[factor] === 1)
                        {
                            continue;
                        }

                        const cost = Math.round(ring.fight.MACH_COST[factor] * ring.fight.MACH_STEP ** (machines[factor] - 2)) * 1000;
                        bought.push({ t: time, id: `${factor}#${machines[factor]}`, cost, money: wallet.money, rating: game2.rating.rating() });
                        spend('machines', cost / 1000);
                    }
                }
            }

            for (const mod2 of game2.economy.MODS)
            {
                const count3 = game2.economy.mods[mod2.id];

                if (count3 > seen.get(mod2.id)!)
                {
                    seen.set(mod2.id, count3);
                    bought.push({ t: time, id: `${mod2.id}${count3}`, cost: Math.round(mod2.cost * mod2.step ** (count3 - 1)), money: wallet.money, rating: game2.rating.rating() });

                    if (ring)
                    {
                        spend(`level: ${mod2.id}`, Math.round(mod2.cost * mod2.step ** (count3 - 1)) / 1000);
                    }
                }
            }
        }

        // (and every boss's rush, once his bell's done)
        recordRush();

        function recordRush()
        {
            const right = ring?.fight.currentFight().rush;

            // (whether he was called in during a local fight, and walked in after it)
            if (ring && right && !right.done && right.walk === ring.fight.WALK_IN)
            {
                waited = wasCalled;
            }

            wasCalled = !!ring?.fight.currentFight().called;

            if (ring && right?.done && !logged.has(right))
            {
                logged.add(right);
                const second = ring.fight.bossOf(right.boss);
                fights.push({ t: time, boss: second.name, n: right.n, need: ring.fight.toBeat(second, right.n), turned: right.turned, forecast: rangFc, win: right.win, bell: right.t, dry: right.dryT, waited, bonus: rushBonus, slam: right.slam });
            }

            // (the bonus the pot had as a boss walked in)
            if (ring && right && !right.done && right.walk === ring.fight.WALK_IN)
            {
                rushBonus = ring.fight.currentFight().bonus.t > 0 ? ring.fight.currentFight().bonus.pct : 0;
            }
        }

        playFinisher();

        function playFinisher()
        {
            const fin = ring && style.slam ? ring.fight.finish() : null;

            if (fin && ring)
            {
                if (fin.step === 'push' && fin.t * (style.tryhard ? 10 : 5) >= pushes + 1)
                {
                    pushes++;
                    ring.fight.push();
                }

                if (ring.fight.slamOn() && fin.held >= (style.tryhard ? 0 : 0.3))
                {
                    ring.fight.slamDown();
                }
            }
            else
            {
                pushes = 0;
            }
        }

        // (down in the cellar, the bosses beaten, as if bought)
        if (ring && ring.fight.currentFight().beaten > beaten)
        {
            beaten = ring.fight.currentFight().beaten;
            bought.push({ t: time, id: `beat ${ring.fight.BOSSES[beaten - 1].name}`, cost: 0, money: wallet.money, rating: game2.rating.rating() });
        }

        if (ring && !ring.fight.currentFight().rush && ring.fight.currentFight().bout.phase === 'sit' && ring.fight.currentFight().bout.crowd > 0 && ring.fight.currentFight().bout.t <= dt + 1e-9 && !ring.fight.currentFight().boughtOut)
        {
            const fight2 = ring.fight.currentFight();
            lastLocal = { crowd: fight2.bout.crowd, fed: fight2.bout.fed };
            books.locals.push({ t: time, crowd: fight2.bout.crowd, fed: fight2.bout.fed, left: fight2.pot.length + fight2.counter.length + fight2.stall.length });
        }
        else if (ring && !ring.fight.currentFight().rush && ring.fight.currentFight().bout.phase === 'sit' && ring.fight.currentFight().bout.crowd > 0)
        {
            lastLocal = { crowd: ring.fight.currentFight().bout.crowd, fed: ring.fight.currentFight().bout.fed };
        }

        if (style.tryhard && time >= (takings[takings.length - 1]?.t ?? -1) + 1)
        {
            takings.push({ t: time, stall: books.bowls, resto: books.resto });

            while (takings.length > 2 && takings[1].t < time - 120)
            {
                takings.shift();
            }
        }

        if (time >= nextSample)
        {
            samples.push({ t: time, money: wallet.money, earned, rating: game2.rating.rating(), stage: game2.layout.stage.n, idle: books.idle, wait: books.wait, bowls: books.bowls, prize: books.prize, spent: Object.values(books.spent).reduce((total, second2) => total + second2, 0), fc: lastFc });
            nextSample += 10;
        }
    };

    // ---------- navigation ----------
    const inS    = (other: position2) => game2.layout.stage.n === 2 && other.z > 3.3 && other.x > -10.2 && other.z < 15.5;
    const inFarm = (other: position2) => game2.layout.stage.n === 2 && other.x < -10.2;

    function route(to: position2): position2[]
    {
        if (game2.layout.level.down && ring)
        {
            // through the doorways, room by room, and round the furniture (and the ladder's foot) in each
            const cellar2          = ring.cellar;
            const lADDER_PAD       = cellar2.LADDER_PAD;
            const compute          = (factor: 'rice' | 'fish' | 'mush') => ring.fight.currentFight().lines[factor].n;
            const boxes            = [...cellar2.cellarBoxes({ machines: { rice: compute('rice'), fish: compute('fish'), mush: compute('mush') } }), [lADDER_PAD.x, lADDER_PAD.z, lADDER_PAD.r, lADDER_PAD.r] as [number, number, number, number]];
            const out: position2[] = [];
            let here: position2    = { x: point.x, z: point.z };

            for (const point2 of cellar2.cellarWay(here, to))
            {
                out.push(...cellarRoute({ boxes, first: here, second: point2, walls: game2.layout.ROOMS[cellar2.roomAt(point2)] }));
                here = point2;
            }

            return out;
        }

        if (game2.layout.stage.n === 1)
        {
            return [to];
        }

        const DOOR_IN          = { x: -9.2, z: 3.2 };
        const DOOR_OUT         = { x: -11.7, z: 3.2 };
        const out: position2[] = [];
        let here: position2    = { x: point.x, z: point.z };
        const side             = (other: position2) => (other.x < 0 ? -1 : 1);
        const farmFrom         = inFarm(here);
        const farmTo           = inFarm(to);
        // the fertilizer shed's deck is reached from the south end of the path
        const PATH_END = { x: -11.7, z: 6.0 };
        const yard     = (other: position2) => inFarm(other) && other.z > 5.5;

        if (yard(here) && !yard(to))
        {
            out.push(PATH_END);
            here = PATH_END;
        }

        if (farmFrom && !farmTo)
        {
            out.push(DOOR_OUT, DOOR_IN);
            here = DOOR_IN;
        }

        if (!farmFrom && farmTo)
        {
            if (inS(here))
            {
                out.push({ x: -6.9, z: 4.2 });
            }
            else
            {
                out.push({ x: -6.9, z: 1.6 }, { x: -6.9, z: 3.2 });
            }

            out.push(DOOR_IN, DOOR_OUT);
        }

        if (yard(to) && !yard(here))
        {
            out.push(PATH_END);
        }

        const garden = (other: position2) => other.z > 15.5;

        if (garden(to) && !garden(here))
        {
            if (!inS(here))
            {
                out.push({ x: 6.9, z: 1.6 }, { x: 6.9, z: 4.2 });
            }

            out.push({ x: 7.6, z: 12.5 }, { x: 0, z: 14.4 }, { x: 0, z: 16.6 });
            out.push(to);

            return out;
        }

        if (garden(here) && !garden(to))
        {
            out.push({ x: 0, z: 16.6 }, { x: 0, z: 14.4 });
            here = { x: 0, z: 14.4 };
        }

        if (!farmTo)
        {
            if (inS(here) !== inS(to))
            {
                const scale = inS(to) ? side(to) : side(here);

                if (inS(here))
                {
                    out.push({ x: scale * 6.9, z: 4.2 }, { x: scale * 6.9, z: 1.6 });
                }
                else
                {
                    out.push({ x: scale * 6.9, z: 1.6 }, { x: scale * 6.9, z: 4.2 });
                }
            }

            if (inS(to) && to.z > 7)
            {
                out.push({ x: side(to) * 7.6, z: Math.min(to.z, 12.5) });
            }
            // across the bar, from one side of it to the other: round its end
            else if (inS(here) && inS(to) && (here.z - 9) * (to.z - 9) < 0 && Math.abs(to.x) < 6.6)
            {
                const scale2 = side(here);
                out.push({ x: scale2 * 7.6, z: here.z }, { x: scale2 * 7.6, z: to.z });
            }
        }

        out.push(to);

        return out;
    }

    const trace: string[] = [];

    function go({ to, until, maxT = 30, buy = false }: { to: position2; until: () => boolean; maxT?: number; buy?: boolean })
    {
        plan = { path: route(to), until, maxT: time + maxT, buy };
        trace.push(`${mmss(time)} → ${to.x.toFixed(1)},${to.z.toFixed(1)} via ${plan.path.length - 1}`);

        if (trace.length > 12)
        {
            trace.shift();
        }
    }

    function walk()
    {
        const pl    = plan!;
        const width = pl.path[0];

        if (width)
        {
            const dx       = width.x - point.x;
            const dz       = width.z - point.z;
            const distance = Math.hypot(dx, dz);
            const scale    = player.speed * dt;

            if (distance < Math.max(0.05, scale))
            {
                if (pl.path.length > 1 || distance < 0.05)
                {
                    pl.path.shift();
                }

                point.x = width.x;
                point.z = width.z;
            }
            else
            {
                point.x += dx / distance * scale;
                point.z += dz / distance * scale;
                game2.simulation.player.h = Math.atan2(dx, dz);
            }
        }

        hold(!!pl.buy && !pl.path.length);

        if (pl.until() || time > pl.maxT)
        {
            plan = null;
            hold(false);
        }
    }

    // ---------- what to do next ----------
    const near = (first: position2, radius: number) => (point.x - first.x) ** 2 + (point.z - first.z) ** 2 < radius * radius;

    const cashSpots = () =>
    {
        const out: { pos: position2; v: number }[] = [];

        const add = (pos: position2, items: readonly import('three').Object3D[]) =>
        {
            const value2 = items.reduce((total, second) => total + game2.items.billValue(second), 0);

            if (value2 > 0)
            {
                out.push({ pos, v: value2 });
            }
        };

        for (const counter2 of game2.counters.COUNTERS)
        {
            if (counter2.enabled || counter2.cash.totalCount)
            {
                add(counter2.cashPos, counter2.cash.items);
            }
        }

        if (game2.layout.level.down)
        {
            if (!ring || ring.fight.currentFight().rush || ring.fight.currentFight().called)
            {
                return [];
            }

            const fight2 = ring.fight.currentFight();

            const collectMap = () =>
            {
                const result = [];

                for (const factor of (['bar', 'mama'] as const).filter(factor => fight2.piles[factor] > 0))
                {
                    result.push(({ pos: PILE_STAND[factor], v: fight2.piles[factor] * 1000 }));
                }

                return result;
            };

            return collectMap().sort((first, second) => second.v - first.v);
        }

        if (game2.simulation.restaurant.open)
        {
            add(game2.restaurant.REGISTER, game2.restaurant.register.items);
        }

        return out.sort((first, second) => second.v - first.v);
    };

    // it doesn't gamble: the casino boat's other games are fun extras, out of the balance (docs/balance.md)
    const nextTile = () => tilesOnFloor(game2).filter(x => !game2.unlocks.locked(x) && !CASINO_GAMES.includes(x.id) && Math.abs((x.y ?? 0.15) - point.y) < 2)
        .sort((first, second) => (first.cost - first.paid) - (second.cost - second.paid))[0];

    interface Up { id: string; cost: number; tile?: (typeof game2.unlocks.tiles)[number]; mod?: (typeof game2.economy.MODS)[number]['id']; apply?: () => void; gain?: number }

    const rates = () =>
    {
        const first  = takings[0];
        const second = takings[takings.length - 1];
        const model  = first && second && second.t > first.t ? (second.t - first.t) / 60 : 0;

        return model > 0.25 ? { stall: (second.stall - first.stall) / model, resto: (second.resto - first.resto) / model } : { stall: 0, resto: 0 };
    };

    function whatIf<Item>(item: Ring['fight'], ups: Up[], read: () => Item): Item
    {
        const fight2 = item.currentFight();
        const mods   = { ...game2.economy.mods };
        const keep   = {
            hires:   { ...fight2.hires }, crew:    fight2.crew.slice(), slide:   fight2.slide, fast:    fight2.fast, pantry:  { ...fight2.pantry }, pot:     fight2.pot.slice(), counter: fight2.counter.slice(), stall:   fight2.stall.slice(),
            lines:   (['rice', 'fish', 'mush'] as const).map(factor => ({ k: factor, n: fight2.lines[factor].n, up: fight2.lines[factor].up, m: fight2.lines[factor].m.slice(), items: fight2.lines[factor].m.map(machine => machine.items) })),
        };

        try
        {
            for (const ing of item.ING)
            {
                fight2.pantry[ing] = item.LEDGE_CAP;
            }

            while (fight2.pot.length < item.POT_CAP)
            {
                fight2.pot.push(item.growOpen());
            }

            while (fight2.counter.length < item.COUNTER_CAP)
            {
                fight2.counter.push(item.growOpen());
            }

            while (fight2.stall.length < item.STALL_CAP)
            {
                fight2.stall.push(item.growOpen());
            }

            for (const up2 of ups)
            {
                up2.apply!();
            }

            return read();
        }
        finally
        {
            Object.assign(fight2, { hires: keep.hires, crew: keep.crew, slide: keep.slide, fast: keep.fast, pantry: keep.pantry, pot: keep.pot, counter: keep.counter, stall: keep.stall });

            for (const line2 of keep.lines)
            {
                const line3 = fight2.lines[line2.k];
                line3.n = line2.n;
                line3.up = line2.up;
                line3.m = line2.m;
                line2.m.forEach((machine, i) =>
                {
                    machine.items = line2.items[i];
                });
            }

            Object.assign(game2.economy.mods, mods);
        }
    }

    // (each forecast asked a little differently, so the gong's never hands back one it worked out for another cellar)
    let asked = 0;

    const turnedWith = (item: Ring['fight'], ups: Up[]) => whatIf(item, ups, () => item.forecast(0, { bonus: 50, need: item.toBeat(item.nextBoss()!) + ++asked * 1e-9 })?.turned ?? 0);

    function forBoss(item: Ring['fight']): Up[]
    {
        const fight2    = item.currentFight();
        const out: Up[] = [];

        for (const x of game2.unlocks.menuOffer())
        {
            if (style.skip?.includes(x.id))
            {
                continue;
            }

            if (x.line)
            {
                const line2 = x.line;

                for (let index = fight2.lines[line2].n; index < ring!.plan.MAX_MACHINES; index++)
                {
                    out.push({ id: `${x.id}#${index + 1}`, cost: Math.round(item.MACH_COST[line2] * item.MACH_STEP ** Math.max(0, index - 1)), tile: x, apply: () => item.addMachine(line2) });
                }
            }
            else if (BOSS_UP[x.id])
            {
                out.push({ id: x.id, cost: x.cost / 1000, tile: x, apply: () => BOSS_UP[x.id](item) });
            }
        }

        // (a level's price and whether it's open go by the levels before it)
        const economy2 = game2.economy;
        const lv       = economy2.mods.cellarcrew;

        try
        {
            for (let i = 0; i < 2 && !style.skip?.includes('cellarcrew'); i++)
            {
                const color = economy2.modCost('cellarcrew');

                if (color === null || !game2.shop.modOffered('cellarcrew') || !game2.shop.modOpen('cellarcrew'))
                {
                    break;
                }

                out.push({ id:    `cellarcrew${economy2.mods.cellarcrew + 1}`, cost:  color / 1000, mod:   'cellarcrew', apply: () =>
                {
                    game2.simulation.mods.cellarcrew++;
                } });
                game2.simulation.mods.cellarcrew++;
            }
        }
        finally
        {
            game2.simulation.mods.cellarcrew = lv;
        }

        return out;
    }

    function wayToWin(item: Ring['fight'])
    {
        const need = item.toBeat(item.nextBoss()!);

        if (turnedWith(item, []) >= need)
        {
            return { ups: [] as Up[], cost: 0, wins: true };
        }

        let ups    = forBoss(item);
        const wins = turnedWith(item, ups) >= need;

        if (wins)
        {
            for (const up2 of [...ups].sort((first, second) => second.cost - first.cost))
            {
                const without = ups.filter(up3 => up3 !== up2);

                if (turnedWith(item, without) >= need)
                {
                    ups = without;
                }
            }
        }

        // (a line's machines in the order they come, the rest cheapest first)
        ups.sort((first, second) => first.cost - second.cost);

        if (process.env.SIM_DEBUG)
        {
            process.stdout.write(`\n${mmss(time)} way to ${need}: ${wins ? 'wins' : "won't"} with ${ups.map(up3 => up3.id).join(', ')}`);
        }

        return { ups, cost: ups.reduce((total, up3) => total + up3.cost, 0), wins };
    }

    function forChips(item: Ring['fight']): Up[]
    {
        const fight2    = item.currentFight();
        const radius    = rates();
        const out: Up[] = [];
        const economy2  = game2.economy;
        const fedAll    = lastLocal.fed >= lastLocal.crowd - 1;
        const crowd     = (seats: number, street: number) => Math.round(seats * Math.min(1, 0.45 * economy2.MOD.street.per ** street));
        const c0        = item.crowdNow();
        const levelOk   = (id: 'bowls' | 'street') => economy2.modCost(id) !== null && game2.shop.modOffered(id) && game2.shop.modOpen(id) && !style.skip?.some(key2 => key2 === id || (key2.startsWith(id) && Number(key2.slice(id.length)) <= economy2.mods[id]));

        if (levelOk('bowls'))
        {
            out.push({ id: 'bowls', cost: economy2.modCost('bowls')! / 1000, mod: 'bowls', gain: (radius.stall + radius.resto) * (economy2.MOD.bowls.per - 1) / (1 + (economy2.MOD.bowls.per - 1) * economy2.mods.bowls) });
        }

        if (levelOk('street') && fedAll && c0 > 0)
        {
            out.push({ id: 'street', cost: economy2.modCost('street')! / 1000, mod: 'street', gain: radius.stall * (crowd(item.TIERS[fight2.tier].seats, economy2.mods.street + 1) - c0) / c0 });
        }

        for (const x of game2.unlocks.menuOffer())
        {
            if (x.id.startsWith('tier') && fedAll && c0 > 0)
            {
                out.push({ id: x.id, cost: x.cost / 1000, tile: x, gain: radius.stall * (crowd(item.TIERS[Number(x.id.slice(4))].seats, economy2.mods.street) - c0) / c0 });
            }

            if (x.id === 'hall')
            {
                out.push({ id: x.id, cost: x.cost / 1000, tile: x, gain: radius.resto * (item.HALL_SHARE / item.RESTO_SHARE - 1) });
            }

            // (Mama Moray's, before she's taken any: about half what the stall takes, as she has in the runs so far)
            if (x.id === 'mama')
            {
                out.push({ id: x.id, cost: x.cost / 1000, tile: x, gain: radius.stall * 0.5 });
            }
        }

        return out.filter(up2 => up2.gain! > 0 && !style.skip?.includes(up2.id));
    }

    let dbgAt                                                            = 0;
    let way: { at: number; key: string; ups: Up[]; cost: number } | null = null;

    function tryWant(item: Ring['fight']): Up | null
    {
        const fight2 = item.currentFight();
        const key    = `${bought.length}|${fight2.beaten}`;

        if (fight2.rush || fight2.called)
        {
            return null;
        }

        if (!way || way.key !== key || time >= way.at + 10)
        {
            way = { at: time, key, ...(item.nextBoss() ? wayToWin(item) : { ups: [], cost: 0 }) };
        }

        // (what's piled up to be scooped counts: it's a walk away)
        const model  = (wallet.money + cashSpots().reduce((total, color) => total + color.v, 0)) / 1000;
        const radius = rates();
        const rate   = radius.stall + radius.resto;

        if (way.ups.length && model >= way.ups[0].cost)
        {
            return way.ups[0];
        }

        const loan2 = ring!.loan;
        const short = way.cost - model;
        holdStake(game2.simulation.club.stake, fight2);
        const max = way.ups.length && fight2.beaten >= 2 && loan2.owed() <= 0 && short > 0 ? loan2.maxLoan() : 0;

        if (short <= max)
        {
            const count2 = Math.min(max, Math.max(loan2.LOAN_FLOOR, Math.ceil(short / loan2.LOAN_STEP) * loan2.LOAN_STEP));

            if (ring!.loanDesk.takeLoan(count2))
            {
                time += LOAN_WALK;
                bought.push({ t: time, id: `loan ${count2}`, cost: 0, money: wallet.money, rating: game2.rating.rating() });
                books.lines.push(`${mmss(time)}  borrowed 🐡 ${count2} from Harry (back 🐡 ${loan2.owed()}) for ${way.ups.map(up2 => up2.id).join(', ')}`);

                return way.ups[0];
            }
        }

        const left = way.cost + item.BUYOUT;
        const soon = (color: number, more: number) => (color > model ? (color - model) / rate : 0) + (left - Math.max(0, model - color)) / (rate + more);

        const collectFilter = () =>
        {
            const result = [];

            for (const x of forChips(item).map(up2 => ({ u: up2, at: soon(up2.cost, up2.gain!) })))
            {
                if (x.at < (left - model) / rate)
                {
                    result.push(x);
                }
            }

            return result;
        };

        const chips = rate > 0 ? collectFilter().sort((first, second) => first.u.cost / first.u.gain! - second.u.cost / second.u.gain!)[0] : undefined;

        if (process.env.SIM_DEBUG && time >= dbgAt)
        {
            dbgAt = time + 30;
            process.stdout.write(`\n${mmss(time)} m ${model.toFixed(0)} rate ${rate.toFixed(0)} left ${left.toFixed(0)} A ${((left - model) / rate).toFixed(1)} | ${forChips(item).map(up2 => `${up2.id} ${up2.cost.toFixed(0)}/${up2.gain!.toFixed(0)} → ${soon(up2.cost, up2.gain!).toFixed(1)}`).join(' ')} | way ${way.ups.map(up2 => up2.id).join(',')} → ${(chips?.u ?? way.ups[0])?.id}`);
        }

        return chips?.u ?? way.ups[0] ?? null;
    }

    const nextMenu = () =>
    {
        if (!ring || !game2.layout.level.down || ring.fight.currentFight().rush)
        {
            return undefined;
        }

        const on   = game2.unlocks.menuOffer().filter(x => !style.skip?.includes(x.id));
        const keys = KEY[ring.fight.currentFight().beaten] ?? [];
        const key  = keys.map(key2 => on.find(x => x.id === key2)).find(Boolean);

        return ring.fight.currentFight().beaten >= ring.fight.BOSSES.length ? key : key ?? on.sort((first, second) => first.cost - second.cost)[0];
    };

    const nextMod = () => game2.economy.MODS.filter(mod2 => mod2.stage === game2.layout.stage.n && game2.economy.modCost(mod2.id) !== null && game2.shop.modOffered(mod2.id) && game2.shop.modOpen(mod2.id) && useful(mod2.id))
        .sort((first, second) => game2.economy.modCost(first.id)! - game2.economy.modCost(second.id)!)[0];

    let lastLocal = { crowd: 0, fed: 0 };

    const useful = (id: string) =>
    {
        if (!ring || !game2.layout.level.down)
        {
            return true;
        }

        if (style.skip?.some(key2 => key2 === id || (key2.startsWith(id) && Number(key2.slice(id.length)) <= game2.economy.mods[id as 'street'])))
        {
            return false;
        }

        if (id === 'cellarcrew')
        {
            return ring.fight.currentFight().crew.length > 0;
        }

        if (id === 'street')
        {
            return lastLocal.fed >= lastLocal.crowd - 1;
        }

        return true;
    };

    function decide()
    {
    // (the try-hard, down in the cellar, buys by its sums: tryWant)
        if (ring && style.tryhard && game2.layout.level.down)
        {
            return planPurchase(ring);
        }

        function planPurchase(ring: Ring)
        {
            const want = tryWant(ring.fight);
            const tile = nextTile();
            const cash = cashSpots();
            const held = cash.reduce((total, color) => total + color.v, 0);

            // (its chips in a pile, when they'd buy what it wants, or there are a lot of them: scooped first)
            const chooseShort = () =>
            {
                if (want)
                {
                    return want.cost * 1000 - wallet.money;
                }

                if (tile)
                {
                    return tile.cost - tile.paid - wallet.money;
                }

                return Infinity;
            };

            const short = chooseShort();

            if (cash.length && ((short > 0 && held >= short) || held > 150_000))
            {
                const color = cash[0];
                go({ to: color.pos, until: () => near(color.pos, 1.2) && cashSpots().every(x => x.pos !== color.pos), maxT: 30 });

                return;
            }

            if (want && wallet.money >= want.cost * 1000)
            {
                const x = want.tile;

                if (x)
                {
                    const at = ring.plan.ROOM_MENUS[x.menu!];
                    go({ to: at, until: () => x.done || (near(at, 0.6) && (game2.unlocks.buyFromMenu(x) || true)), maxT: 25 });
                }
                else
                {
                    const id = want.mod!;
                    const at = game2.shop.SHOPS[game2.layout.stage.n - 1];
                    const lv = game2.economy.mods[id];
                    go({ to: at, until: () => (near(at, 0.6) && (game2.shop.buyMod(id) || true)) || game2.economy.mods[id] > lv, maxT: 25 });
                }

                return;
            }

            if (!want && tile && wallet.money >= tile.cost - tile.paid)
            {
                const was = tile.paid;
                go({ to: tile, until: () => tile.done || tile.paid < was, maxT: 25, buy: true });

                return;
            }

            return decide3(ring);
        }

        // (nor a ring level while a boss is in: the shop's across the cellar, and the rush wants the player's hands)
        const tile        = nextTile();
        const mod         = game2.stage.staging() || ring?.fight.currentFight().rush ? undefined : nextMod();
        const cash        = cashSpots();
        const uncollected = cash.reduce((total, color2) => total + color2.v, 0);
        // (with a gold tile in sight, it saves up for that rather than buying more levels)
        let modCost = mod && !(tile?.gold) ? game2.economy.modCost(mod.id)! : Infinity;
        const menu  = nextMenu();

        if (ring && menu && game2.layout.level.down && modCost > menu.cost * 0.3)
        {
            modCost = Infinity;
        }

        if (ring && menu && wallet.money >= menu.cost && menu.cost <= modCost)
        {
            const at = ring.plan.ROOM_MENUS[menu.menu!];
            go({ to: at, until: () => menu.done || (near(at, 0.6) && (game2.unlocks.buyFromMenu(menu) || true)), maxT: 25 });

            return;
        }

        if (mod && wallet.money >= modCost && (!tile || modCost < tile.cost - tile.paid))
        {
            const at = mod.shed ? game2.shed.SHED_AT : game2.shop.SHOPS[game2.layout.stage.n - 1];
            const lv = game2.economy.mods[mod.id];
            go({ to: at, until: () => near(at, 0.6) && (game2.shop.buyMod(mod.id) || true) || game2.economy.mods[mod.id] > lv, maxT: 25 });

            return;
        }

        if (tile && wallet.money >= tile.cost - tile.paid)
        {
            const was = tile.paid;
            go({ to: tile, until: () => tile.done || tile.paid < was, maxT: 25, buy: true });

            return;
        }

        chooseDestination();

        function chooseDestination()
        {
            const target = Math.min(tile ? tile.cost - tile.paid : Infinity, modCost) - wallet.money;
            // (down in the cellar, a pile's worth the walk at 20 chips, or at 150 whatever's wanted)
            const [low, high] = game2.layout.level.down ? [20_000, 150_000] : [40, 150];

            if (cash.length && (uncollected >= Math.min(target, low) || uncollected > high))
            {
                const color2 = cash[0];
                go({ to: color2.pos, until: () => near(color2.pos, 1.2) && cashSpots().every(x => x.pos !== color2.pos), maxT: 20 });

                return;
            }

            if (game2.layout.stage.n === 1)
            {
                return decide1();
            }

            if (game2.layout.level.down && ring)
            {
                return decide3(ring);
            }

            decide2();
        }

    }

    function decide3({ cellar, plan: plan2, fight: fight2 }: Ring)
    {
        const fight3 = fight2.currentFight();
        const back   = player.back;
        const room   = () => back.cap - back.totalCount;
        const READY  = { rice: 'rrice', fish: 'cfish', mush: 'mush' } as const;
        const HIRE   = { rice: 'washer', fish: 'salter', mush: 'picker' } as const;

        if (tryForecast())
        {
            return;
        }

        function tryForecast()
        {
            if (style.tryhard && !fight3.rush && !fight3.called && fight2.nextBoss())
            {
                const need    = fight2.toBeat(fight2.nextBoss()!);
                const running = fight3.bonus.t > 0;
                const fc      = fight2.forecast(0, running ? { need } : { bonus: 50, need });

                if (fc)
                {
                    best.set(fc.boss.name, Math.max(best.get(fc.boss.name) ?? 0, fc.turned));
                    lastFc = `${fc.boss.face} ${fc.turned}/${need}`;
                }

                if (fc && fc.turned >= need)
                {
                    if (running)
                    {
                        rangFc = fc.turned;

                        if (near(plan2.GONG_PAD, 0.3))
                        {
                            go({ to: plan2.GONG_PAD, until: () => !!fight3.rush || fight3.called, maxT: 2, buy: true });
                        }
                        else
                        {
                            go({ to: plan2.GONG_PAD, until: () => near(plan2.GONG_PAD, 0.3), maxT: 20 });
                        }

                        return true;
                    }

                    if (fight2.canShow())
                    {
                        if (near(plan2.POT_PAD, 0.3))
                        {
                            fight2.showResult(12);
                            time += style.showSecs;
                            books.shows++;
                            books.showSecs += style.showSecs;
                            books.lines.push(`${mmss(time)}  cooking show before ${fc.boss.name}: +50% (forecast ${fc.turned}, need ${need})`);
                        }
                        else
                        {
                            go({ to: plan2.POT_PAD, until: () => near(plan2.POT_PAD, 0.3), maxT: 20 });
                        }

                        return true;
                    }
                }
            }

            return false;
        }

        // a boss, once the gong says his whole crowd will turn
        if (tryChallenge())
        {
            return;
        }

        function tryChallenge()
        {
            if (!style.tryhard && !fight3.rush && fight2.nextBoss())
            {
                const fc = fight2.forecast(0, { need: fight2.toBeat(fight2.nextBoss()!) });

                if (fc)
                {
                    best.set(fc.boss.name, Math.max(best.get(fc.boss.name) ?? 0, fc.turned));
                }

                if (fc)
                {
                    lastFc = `${fc.boss.face} ${fc.turned}/${fight2.toBeat(fc.boss)}`;
                }

                // (the gong's panel says it from the gong: walk over, and ring it only if it still says so there)
                if (fc && fc.turned >= fight2.toBeat(fc.boss))
                {
                    rangFc = fc.turned;

                    if (near(plan2.GONG_PAD, 0.3))
                    {
                        go({ to: plan2.GONG_PAD, until: () => !!fight3.rush || fight3.called, maxT: 2, buy: true });
                    }
                    else
                    {
                        go({ to: plan2.GONG_PAD, until: () => near(plan2.GONG_PAD, 0.3), maxT: 20 });
                    }

                    return true;
                }

                // not yet, but the cooking show's bonus would do it: play it at the pot first (the game holds still meanwhile)
                const tier = fight2.BONUS_TIERS.find(x => style.show >= x.min)!;
                const fb   = tier.pct && fight2.canShow() && !fight3.called ? fight2.forecast(0, { bonus: tier.pct, need: fight2.toBeat(fight2.nextBoss()!) }) : null;

                if (fb && fb.turned >= fight2.toBeat(fb.boss))
                {
                    if (near(plan2.POT_PAD, 0.3))
                    {
                        fight2.showResult(style.show);
                        time += style.showSecs;
                        books.shows++;
                        books.showSecs += style.showSecs;
                        books.lines.push(`${mmss(time)}  cooking show before ${fb.boss.name}: +${tier.pct}% (forecast ${fc?.turned ?? 0} → ${fb.turned}, need ${fight2.toBeat(fb.boss)})`);
                    }
                    else
                    {
                        go({ to: plan2.POT_PAD, until: () => near(plan2.POT_PAD, 0.3), maxT: 20 });
                    }

                    return true;
                }
            }

            return false;
        }

        if (back.count('bowl') && fight3.stall.length < fight2.STALL_CAP)
        {
            go({ to: plan2.BAR_PAD, until: () => !back.count('bowl') || fight3.stall.length >= fight2.STALL_CAP, maxT: 25 });

            return;
        }

        // (ready ones with room for them on the ledge: with it full, they're no use at the pot)
        const carrying = () => fight2.inPot().some(ing => back.count(READY[ing]) && fight3.pantry[ing] < fight2.LEDGE_CAP);

        if (carrying())
        {
            go({ to: plan2.POT_PAD, until: () => !carrying() && (!!fight3.hires.cook || !fight2.canCookNow()), maxT: 25 });

            return;
        }

        // raw ones for a line that's been hired out from under them: into the bin, so their arms are free for bowls
        const toss = () =>
        {
            const bin = cellar.KITCHEN_BINS[0];
            go({ to: { x: bin.x + 0.95, z: bin.z }, until: () => back.totalCount === 0, maxT: 10, buy: true });
        };

        if ((['rice', 'fish'] as const).some(factor => fight3.hires[HIRE[factor]] && back.count(factor)) && !back.count('bowl') && !carrying())
        {
            toss();

            return;
        }

        if (!fight3.hires.attendant && fight3.counter.length && fight3.stall.length < fight2.STALL_CAP && room() && (fight3.counter.length >= Math.min(10, room()) || fight3.stall.length < 6))
        {
            go({ to: plan2.COUNTER_PAD, until: () => !back.hasRoom() || !fight3.counter.length, maxT: 15 });

            return;
        }

        // (with the pot full and the ledge too, a batch goes up the belt to Mama Moray's)
        if (!fight3.hires.cook && fight2.canCookNow())
        {
            go({ to: plan2.POT_PAD, until: () => !fight2.canCookNow(), maxT: 15 });

            return;
        }

        if (tryRestock())
        {
            return;
        }

        function tryRestock()
        {
            const help = style.help && !back.count('bowl') && !fight3.rush;

            for (const ing of [...fight2.inPot()].sort((first, second) => fight3.pantry[first] - fight3.pantry[second]).flatMap(ing2 => (help ? [[ing2, 0], [ing2, 1]] : [[ing2, 0]]) as [typeof ing2, number][])
                .sort((first, second) => first[1] - second[1]).map(([ing2, pass]) =>
                {
                    const chooseMap = () =>
                    {
                        if (pass && fight3.hires[HIRE[ing2]] && fight3.pantry[ing2] < fight2.LEDGE_CAP - 8)
                        {
                            return ing2;
                        }

                        if (!pass && !fight3.hires[HIRE[ing2]])
                        {
                            return ing2;
                        }

                        return null;
                    };

                    return (chooseMap());
                }))
            {
                if (!ing)
                {
                    continue;
                }

                const ms = fight3.lines[ing].m;

                const collectFilter2 = () =>
                {
                    const result = [];

                    for (const candidate of ms.map((machine, i) => [i, fight2.doneCount(ing, machine)]))
                    {
                        const [, distance] = candidate;

                        if (distance > 0)
                        {
                            result.push(candidate);
                        }
                    }

                    return result;
                };

                const ready = collectFilter2().sort((first, second) => second[1] - first[1]);
                const raw   = ing === 'mush' ? 0 : back.count(ing);

                if (ready.length && (room() || raw))
                {
                    const i = ready[0][0];
                    go({ to: plan2.machinePad(ing, i, ms.length), until: () => fight2.doneCount(ing, ms[i]) === 0 || (!back.hasRoom() && !back.count(ing)), maxT: 15 });

                    return true;
                }

                if (ing === 'mush')
                {
                    continue;
                }

                const collectFilter3 = () =>
                {
                    const result = [];

                    for (const candidate of ms.map((machine, i) => [i, fight2.freeCount(ing, machine)]))
                    {
                        const [, count2] = candidate;

                        if (count2 > 0)
                        {
                            result.push(candidate);
                        }
                    }

                    return result;
                };

                const free = collectFilter3();

                if (raw && free.length)
                {
                    const i = free[0][0];
                    go({ to: plan2.machinePad(ing, i, ms.length), until: () => !back.count(ing) || fight2.freeCount(ing, ms[i]) === 0, maxT: 15 });

                    return true;
                }

                const open = free.reduce((sum, [, count2]) => sum + count2, 0);

                if (open > raw && room())
                {
                    go({ to: plan2.BIN_PADS[ing], until: () => back.count(ing) >= open || !back.hasRoom(), maxT: 10 });

                    return true;
                }
            }

            return false;
        }

        const ready     = () => fight2.inPot().some(ing2 => back.count(READY[ing2]));
        const bowlsWait = !fight3.hires.attendant && fight3.counter.length > 0 && fight3.stall.length < 6;

        if (!room() && !back.count('bowl') && !carrying() && (!ready() || bowlsWait))
        {
            toss();

            return;
        }

        // (nothing to do: waiting by the pot)
        const t0 = time;
        go({ to:    plan2.POT_PAD, until: () =>
        {
            if (near(plan2.POT_PAD, 0.3) && !fight3.boughtOut)
            {
                books.wait += dt;

                if (!fight2.canCookNow())
                {
                    books.idle += dt;
                }
            }

            return time - t0 >= 1;
        }, maxT: 1 });
    }

    const { pile, PILE, PAD } = game2.stations;

    const DOCK_BIN = { x: 6.0, z: 1.2 };

    const fishFrom = () =>
    {
        if (pile.items.length >= Math.min(6, player.back.cap - player.back.totalCount) && player.back.hasRoom())
        {
            go({ to: { x: PILE.x, z: PILE.z + 1.1 }, until: () => !player.back.hasRoom() || !pile.items.length, maxT: 15 });
        }
        else
        {
            go({ to: PAD, until: () => pile.items.length >= Math.min(9, pile.cap - pile.totalCount + pile.items.length), maxT: 12 });
        }
    };

    function decide1()
    {
        const fish = player.back.count('fish');
        const open = game2.counters.COUNTERS.filter(counter2 => counter2.enabled && counter2.dropPos && counter2.stock.hasRoom());

        if (fish && open.length)
        {
            const counter2 = open.sort((first, second) => first.stock.totalCount - second.stock.totalCount)[0];
            go({ to: counter2.dropPos!, until: () => !player.back.count('fish') || !counter2.stock.hasRoom(), maxT: 20 });

            return;
        }

        fishFrom();
    }

    function decide2()
    {
        const restaurant2 = game2.restaurant;
        const rice        = game2.rice;
        const hands       = style.riceHands !== false || !rice.riceFarmer();
        const fish        = player.back.count('fish');
        const bags        = player.back.count('rice');
        const room        = player.back.cap - player.back.totalCount;
        // out in the field with room for more: harvest the rest of what's ripe before carrying it in
        const ripeHere = game2.simulation.farm.cells.filter(cell => cell.grow >= 1 && !cell.taken)
            .sort((cell, second) => (cell.x - point.x) ** 2 + (cell.z - point.z) ** 2 - ((second.x - point.x) ** 2 + (second.z - point.z) ** 2));

        if (hands && inFarm(point) && room && ripeHere.length && restaurant2.ricePot.hasRoom())
        {
            const cell = ripeHere[0];
            go({ to: { x: cell.x, z: cell.z }, until: () => !player.back.hasRoom() || cell.grow < 1, maxT: 10 });

            return;
        }

        if (fish && restaurant2.fishTray.hasRoom())
        {
            go({ to: restaurant2.FISH_DROP, until: () => !player.back.count('fish') || !restaurant2.fishTray.hasRoom(), maxT: 25 });

            return;
        }

        if (bags && restaurant2.ricePot.hasRoom())
        {
            go({ to: restaurant2.RICE_DROP, until: () => !player.back.count('rice') || !restaurant2.ricePot.hasRoom(), maxT: 25 });

            return;
        }

        const needFish = restaurant2.fishTray.totalCount / restaurant2.fishTray.cap;
        const needRice = restaurant2.ricePot.totalCount / restaurant2.ricePot.cap;

        if (hands && needRice <= needFish && restaurant2.ricePot.hasRoom())
        {
            const ripe   = game2.simulation.farm.cells.filter(cell2 => cell2.grow >= 1 && !cell2.taken);
            const enough = Math.min(room, 6);

            if (room && rice.fieldStack.items.length >= enough)
            {
                go({ to: FIELD_STACK, until: () => !player.back.hasRoom() || !rice.fieldStack.items.length, maxT: 25 });

                return;
            }

            // fish the kitchen can't take go back to the pile at the rice, making room for it
            const stuck = fish > 0 && !restaurant2.fishTray.hasRoom();

            if ((room || stuck) && ripe.length && (ripe.length >= enough || !restaurant2.ricePot.totalCount))
            {
                const cell2 = ripe[0];
                go({ to: { x: cell2.x, z: cell2.z }, until: () => !player.back.hasRoom() || cell2.grow < 1, maxT: 20 });

                return;
            }
        }

        // arms full of fish the kitchen line has no room for, with the rice pot wanting filling: into the bin by the pile
        if (!room && fish && !restaurant2.fishTray.hasRoom() && restaurant2.ricePot.totalCount < restaurant2.ricePot.cap / 2)
        {
            go({ to: DOCK_BIN, until: () => !player.back.count('fish'), maxT: 20, buy: true });

            return;
        }

        // the runner keeps the fish tray stocked; only help out when it's running low
        if (restaurant2.fishTray.cap - restaurant2.fishTray.totalCount >= Math.min(8, room) && room)
        {
            fishFrom();
        }
        else
        {
            go({ to: restaurant2.FISH_DROP, until: () => true, maxT: 1 });
        }
    }

    const end = time + seconds;

    while (time < end)
    {
    // (in the cellar, done ten seconds after the buyout: nothing after it is reported)
        if (ring?.fight.currentFight().boughtOut)
        {
            const out = bought.find(purchase => purchase.id === 'buyout');

            if (out && time - out.t > 10)
            {
                break;
            }
        }

        if (!plan)
        {
            decide();
        }

        if (plan)
        {
            walk();
        }

        step();
        onTick?.(time);
    }

    return { bought, samples, earned, trace, fights, best, books };
}

export function cellarRoute({ boxes, first, second, walls }: { boxes: [number, number, number, number][]; first: position2; second: position2; walls?: { x0: number; x1: number; z0: number; z1: number } }): position2[]
{
    const PAD    = 0.12;
    const out    = boxes.map(([cx, cz, hx, hz]) => [cx - hx - PAD, cx + hx + PAD, cz - hz - PAD, cz + hz + PAD]);
    const inside = (other: position2) => out.some(([x0, x1, z0, z1]) => other.x > x0 + 0.01 && other.x < x1 - 0.01 && other.z > z0 + 0.01 && other.z < z1 - 0.01);

    const blocked = (point: position2, other: position2) => out.some(([x0, x1, z0, z1]) =>
    {
        let t0   = 0.001;
        let t1   = 0.999;
        const dx = other.x - point.x;
        const dz = other.z - point.z;

        for (const [pp, qq] of [[-dx, point.x - x0], [dx, x1 - point.x], [-dz, point.z - z0], [dz, z1 - point.z]])
        {
            if (pp === 0)
            {
                if (qq <= 0)
                {
                    return false;
                }

                continue;
            }

            const radius = qq / pp;

            if (pp < 0)
            {
                if (radius > t1)
                {
                    return false;
                }

                if (radius > t0)
                {
                    t0 = radius;
                }
            }
            else
            {
                if (radius < t0)
                {
                    return false;
                }

                if (radius < t1)
                {
                    t1 = radius;
                }
            }
        }

        return t0 < t1;
    });

    if (!blocked(first, second))
    {
        return [second];
    }

    const inRoom = (other: position2) => !walls || (other.x >= walls.x0 && other.x <= walls.x1 && other.z >= walls.z0 && other.z <= walls.z1);

    const collectFilter4 = () =>
    {
        const result = [];

        for (const other of out.flatMap(([x0, x1, z0, z1]) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }]))
        {
            if (!inside(other) && inRoom(other))
            {
                result.push(other);
            }
        }

        return result;
    };

    const nodes: position2[] = [first, second, ...collectFilter4()];
    const dist               = nodes.map(() => Infinity);
    const prev               = nodes.map(() => -1);
    const done               = nodes.map(() => false);
    dist[0] = 0;

    for (;;)
    {
        let progress = -1;

        for (let i = 0; i < nodes.length; i++)
        {
            if (!done[i] && (progress < 0 || dist[i] < dist[progress]))
            {
                progress = i;
            }
        }

        if (progress < 0 || dist[progress] === Infinity || progress === 1)
        {
            break;
        }

        done[progress] = true;

        for (let index = 0; index < nodes.length; index++)
        {
            if (done[index] || blocked(nodes[progress], nodes[index]))
            {
                continue;
            }

            const distance = dist[progress] + Math.hypot(nodes[index].x - nodes[progress].x, nodes[index].z - nodes[progress].z);

            if (distance < dist[index])
            {
                dist[index] = distance;
                prev[index] = progress;
            }
        }
    }

    if (prev[1] < 0)
    {
        return [second];
    }

    const path: position2[] = [];

    for (let index2 = 1; index2 > 0; index2 = prev[index2])
    {
        path.unshift(nodes[index2]);
    }

    return path;
}

export const mmss = (scale: number) => `${Math.floor(scale / 60)}:${String(Math.floor(scale % 60)).padStart(2, '0')}`;
