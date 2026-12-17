// The cellar as it's saved, and as it comes back.
import { BONUS_S, BONUS_TIERS, BOSSES, COUNTER_CAP, HIRES, ING, LEDGE_CAP, POT_CAP, STALL_CAP, TIERS, type Role } from './cellarNumbers';
import { MAX_MACHINES, type Ing } from './cellarPlan';
import { newWorker } from './cellarCrew';
import { blank, FINISHES, freshBout, type Fight, type Line, type Machine, type ShowRun, type Worker } from './fightRecord';

const clamp = (value: number, first: number, second: number) => Math.max(first, Math.min(second, value));

export function saveFight(fight: Fight): Fight
{
    const fight3 = structuredClone(fight);

    // (and a fix that held on it holds again next time: the player's paid for it)
    if (fight3.rush?.fix && !fight3.rush.fix.caught)
    {
        fight3.den.eddie = { boss: fight3.rush.boss, cut: fight3.rush.fix.cut, caught: false };
    }

    if (fight3.rush)
    {
        fight3.rush = null;
        fight3.queue = [];
        fight3.bout = freshBout(fight3.bout.n);
    }

    fight3.called = false;

    return fight3;
}

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function showFrom(value: unknown): ShowRun | null
{
    const partial = value as Partial<ShowRun> | null;

    if (!partial || typeof partial !== 'object' || !isNum(partial.step) || !Array.isArray(partial.got) || !Array.isArray(partial.lines))
    {
        return null;
    }

    const nums = ({ first, count, lo, hi }: { first: unknown; count: number; lo: number; hi: number }) => (Array.isArray(first) ? first.filter(isNum).slice(0, count).map(x => clamp(x, lo, hi)) : []);

    return {
        step:  clamp(Math.floor(partial.step), 0, 4),
        got:   [0, 1, 2, 3].map(j => nums({ first: partial.got![j], count: 16, lo: -1, hi: 60 })),
        lines: nums({ first: partial.lines, count: 3, lo: 0, hi: 1 }),
    };
}

export function fightFrom(raw: unknown): Fight
{
    const second = blank();

    if (!raw || typeof raw !== 'object')
    {
        return second;
    }

    try
    {
        const partial = structuredClone(raw) as Partial<Fight>;
        const num     = (value: unknown, distance = 0) => (isNum(value) ? value : distance);
        const list    = <Item>(value: unknown, ok: (x: unknown) => boolean): Item[] => (Array.isArray(value) ? value.filter(ok) as Item[] : []);

        const collectMap = (): Iterable<readonly [PropertyKey, true]> =>
        {
            const result = [];

            for (const role2 of (Object.keys(HIRES) as Role[]).filter(role2 => partial.hires?.[role2]))
            {
                result.push([role2, true] as const);
            }

            return result;
        };

        function savedBonus()
        {
            return BONUS_TIERS.some(x => x.pct && x.pct === partial.bonus?.pct) && num(partial.bonus?.t) > 0 ? { pct: partial.bonus!.pct, t: clamp(num(partial.bonus?.t), 0, BONUS_S) } : second.bonus;
        }

        function savedDen(): Fight['den']
        {
            return {
                // (a game saved before the doorman's door: the way's open already, if the second boss was beaten)
                book:  typeof partial.den?.book === 'boolean' ? partial.den.book : num(partial.beaten) >= 2,
                way:   typeof partial.den?.way === 'boolean' ? partial.den.way : num(partial.beaten) >= 2,
                door:  partial.den?.door === true, monte: { bout: Math.floor(num(partial.den?.monte?.bout, -1)), played: clamp(Math.floor(num(partial.den?.monte?.played)), 0, 99) },
                eddie: savedEddie(),
                ...denRecords(),
            };
        }

        function savedEddie()
        {
            return num(partial.den?.eddie?.cut) >= 1
                ? { boss: clamp(Math.floor(num(partial.den?.eddie?.boss, -1)), -1, BOSSES.length - 1), cut: clamp(Math.round(num(partial.den?.eddie?.cut)), 1, 5), caught: partial.den?.eddie?.caught === true }
                : second.den.eddie;
        }

        function denRecords()
        {
            return {
                scandal: { cut: clamp(Math.round(num(partial.den?.scandal?.cut)), 0, 5), bouts: clamp(Math.floor(num(partial.den?.scandal?.bouts)), 0, 3) },
                loan:    { owed: Math.max(0, num(partial.den?.loan?.owed)), total: Math.max(0, num(partial.den?.loan?.total), num(partial.den?.loan?.owed)) },

                met: acquaintances(),
            };
        }

        function acquaintances()
        {
            return partial.den?.met && typeof partial.den.met === 'object'
                ? { eddie: partial.den.met.eddie === true, harry: partial.den.met.harry === true, tommy: partial.den.met.tommy === true }
                : {
                    eddie: num(partial.den?.eddie?.cut) >= 1 || num(partial.den?.scandal?.bouts) > 0,
                    harry: num(partial.den?.loan?.owed) > 0,
                    tommy: num(partial.den?.monte?.bout, -1) >= 0,
                };

        }

        const fight3: Fight = {
            ...second,
            t:         Math.max(0, num(partial.t)),
            beaten:    clamp(Math.floor(num(partial.beaten)), 0, BOSSES.length), tier:      clamp(Math.floor(num(partial.tier)), 0, TIERS.length - 1),
            boughtOut: !!partial.boughtOut, practice:  partial.practice === true, sparred:   partial.sparred === true, quiet:     partial.quiet === true,
            hires:     Object.fromEntries(collectMap()),
            pantry:    Object.fromEntries(ING.map(ing => [ing, clamp(Math.floor(num(partial.pantry?.[ing])), 0, LEDGE_CAP)])) as Record<Ing, number>,
            pot:       list<boolean>(partial.pot, x => typeof x === 'boolean').slice(0, POT_CAP),
            counter:   list<boolean>(partial.counter, x => typeof x === 'boolean').slice(0, COUNTER_CAP),
            stall:     list<boolean>(partial.stall, x => typeof x === 'boolean').slice(0, STALL_CAP),
            queue:     list<number>(partial.queue, isNum),
            fed:       list<number>(partial.fed, isNum), cooked:    list<number>(partial.cooked, isNum), full:      list<number>(partial.full, isNum),
            fullAcc:   num(partial.fullAcc), earned:    list<[number, number]>(partial.earned, x => Array.isArray(x) && x.every(isNum)),
            seed:      clamp(Math.floor(num(partial.seed, 3)), 1, 2147483646), cookT:     0,
            bonus:     savedBonus(),
            show:      showFrom(partial.show),
            slide:     partial.slide === true, slideAcc:  0, fast:      partial.slide === true && partial.fast === true, // (a game saved before she was bought had her open with the slide)
            mama:      partial.slide === true && (typeof partial.mama === 'boolean' ? partial.mama : true), hall:      partial.hall === true, resto:     Math.max(0, Math.floor(num(partial.resto))),
            piles:     { bar: Math.max(0, num(partial.piles?.bar)), mama: Math.max(0, num(partial.piles?.mama)) },
            den:       savedDen(),

        };

        const addBout2 = () =>
        {
            for (const ing of ING)
            {
                const partial2 = (partial.lines?.[ing] ?? {}) as Partial<Line>;
                fight3.lines[ing] = {
                    n:  clamp(Math.floor(num(partial2.n, second.lines[ing].n)), 0, MAX_MACHINES), up: partial2.up ? 1 : 0,
                    m:  list<Partial<Machine>>(partial2.m, x => !!x && typeof x === 'object').map(partial3 => ({
                        items: list<number>(partial3.items, isNum).map(point => clamp(point, 0, 1)), coming: 0, ready: Math.max(0, Math.floor(num(partial3.ready))), p: clamp(num(partial3.p), 0, 1),
                    })),
                };
            }

            // a bout carries on where it was; a rush cut short by closing the page is called off (no win, no loss)
            if (partial.bout && ['prep', 'sit', 'fight', 'pay'].includes(partial.bout.phase))
            {
                const bout2 = partial.bout;
                fight3.bout = { ...second.bout, phase:  bout2.phase, t:      num(bout2.t), win:    !!bout2.win, tug:    clamp(num(bout2.tug), -1, 1), noise:  num(bout2.noise), n:      num(bout2.n),
                    crowd:  Math.floor(num(bout2.crowd, -1)), came:   Math.floor(num(bout2.came)), fed:    Math.floor(num(bout2.fed)), finish: FINISHES.includes(bout2.finish) ? bout2.finish : 'push' };
            }

            // the crew start their jobs over, from where they stand
            for (const role of Object.keys(fight3.hires) as Role[])
            {
                const partial3 = list<Partial<Worker>>(partial.crew, x => !!x && typeof x === 'object').find(x => x.role === role);
                const at       = newWorker(second, role);
                fight3.crew.push(partial3 && isNum(partial3.x) && isNum(partial3.z) ? { ...at, x: partial3.x, z: partial3.z } : at);
            }
        };

        addBout2();

        return fight3;
    }
    catch
    {
        return second;
    }
}
