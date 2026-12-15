import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

type Lines = [number, number, number, 0 | 1, 0 | 1, 0 | 1];
interface Step {
    name: string; beaten: number; lines: Lines; hires: string[]; crew: number; slide?: boolean; fast?: boolean;

    empty?: 'front' | 'ledge';

    head?: boolean;
    // A bell of this many seconds instead of his own.
    bell?: number;
}
const STEPS: Step[] = [
    { name: 'hands, 1 rack, 1 barrel', beaten: 0, lines: [1, 1, 0, 0, 0, 0], hires: [], crew: 0 },
    { name: 'hands, 3 racks, 3 barrels', beaten: 0, lines: [3, 3, 0, 0, 0, 0], hires: [], crew: 0 },
    { name: '+ washer, salter', beaten: 0, lines: [3, 3, 0, 0, 0, 0], hires: ['washer', 'salter'], crew: 0 },
    { name: '+ 6 racks, 6 barrels', beaten: 0, lines: [6, 6, 0, 0, 0, 0], hires: ['washer', 'salter'], crew: 0 },
    { name: '+ crew 2', beaten: 0, lines: [6, 6, 0, 0, 0, 0], hires: ['washer', 'salter'], crew: 2 },
    { name: 'mushrooms: 3 beds', beaten: 1, lines: [6, 6, 3, 0, 0, 0], hires: ['washer', 'salter'], crew: 2 },
    { name: '+ 6 beds, picker', beaten: 1, lines: [6, 6, 6, 0, 0, 0], hires: ['washer', 'salter', 'picker'], crew: 2 },
    { name: '+ crew 4', beaten: 1, lines: [6, 6, 6, 0, 0, 0], hires: ['washer', 'salter', 'picker'], crew: 4 },
    { name: '+ attendant', beaten: 2, lines: [6, 6, 6, 0, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant'], crew: 4 },
    { name: '+ steam baskets', beaten: 2, lines: [6, 6, 6, 1, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant'], crew: 4 },
    { name: '+ crew 6', beaten: 2, lines: [6, 6, 6, 1, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant'], crew: 6 },
    { name: '+ cook', beaten: 3, lines: [6, 6, 6, 1, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant', 'cook'], crew: 6 },
    { name: '+ smokehouse', beaten: 3, lines: [6, 6, 6, 1, 1, 0], hires: ['washer', 'salter', 'picker', 'attendant', 'cook'], crew: 6 },
    { name: '+ glowing shelves', beaten: 4, lines: [6, 6, 6, 1, 1, 1], hires: ['washer', 'salter', 'picker', 'attendant', 'cook'], crew: 6 },
    { name: '+ crew 8', beaten: 4, lines: [6, 6, 6, 1, 1, 1], hires: ['washer', 'salter', 'picker', 'attendant', 'cook'], crew: 8 },
];

// SIM_STEPS=crew: the attendant's ceiling at each level of Cellar crew instead (all three lines hired, six of each).
const ALL          = ['washer', 'salter', 'picker', 'attendant'];
const CREW: Step[] = [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(color => [
    { name: `attendant, crew ${color}`, beaten: 2, lines: [6, 6, 6, 0, 0, 0] as Lines, hires: ALL, crew: color },
    { name: '  + shelves, cook', beaten: 4, lines: [6, 6, 6, 1, 1, 1] as Lines, hires: [...ALL, 'cook'], crew: color },
]);

const OPEN: Omit<Step, 'name' | 'crew'>[] = [
    { beaten: 0, lines: [6, 6, 0, 0, 0, 0], hires: ['washer', 'salter'] },
    { beaten: 1, lines: [6, 6, 6, 0, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant'] },
    { beaten: 2, lines: [6, 6, 6, 1, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant'], slide: true },
    { beaten: 3, lines: [6, 6, 6, 1, 1, 0], hires: ['washer', 'salter', 'picker', 'attendant', 'cook'], slide: true },
    { beaten: 4, lines: [6, 6, 6, 1, 1, 1], hires: ['washer', 'salter', 'picker', 'attendant', 'cook'], slide: true, fast: true },
];
const BOSS_STEPS: Step[] = OPEN.flatMap(omit => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(color => ({ ...omit, name: `crew ${color}`, crew: color })));

function factors(): Step[]
{
    return OPEN.flatMap((omit, index) =>
    {
        const base: Step  = { ...omit, name: 'everything open', crew: 2 * index, head: true };
        const out: Step[] = [base];
        const vector      = (name: string, partial: Partial<Step>) => out.push({ ...base, head: false, name, ...partial });

        if (base.crew > 0)
        {
            vector('crew -2', { crew: base.crew - 2 });
        }

        if (base.crew < 8)
        {
            vector('crew +2', { crew: base.crew + 2 });
        }

        vector('crew 8', { crew: 8 });
        vector('3 of each machine', { lines: omit.lines.map((line, i) => (i < 3 ? Math.min(line, 3) : line)) as Lines });
        vector('1 of each machine', { lines: omit.lines.map((line, i) => (i < 3 ? Math.min(line, 1) : line)) as Lines });

        if (omit.lines.slice(3).some(Boolean))
        {
            vector('no line upgrades', { lines: [...omit.lines.slice(0, 3), 0, 0, 0] as Lines });
        }

        vector('no line hands', { hires: omit.hires.filter(label => !['washer', 'salter', 'picker'].includes(label)) });

        if (omit.hires.includes('cook'))
        {
            vector('no cook', { hires: omit.hires.filter(label => label !== 'cook') });
        }

        if (omit.fast)
        {
            vector('no faster belt', { fast: false });
        }

        if (omit.slide)
        {
            vector('no slide', { slide: false, fast: false });
        }

        if (omit.hires.includes('attendant'))
        {
            vector(omit.slide ? 'no slide, no attendant' : 'no attendant', { slide: false, hires: omit.hires.filter(label => label !== 'attendant') });
        }

        if (!omit.slide && index < 4)
        {
            vector('+ the slide', { slide: true, hires: [...new Set([...omit.hires, 'attendant'])] });
        }

        vector('pot, counter, stall empty', { empty: 'front' });
        vector('ledge and machines empty', { empty: 'ledge' });

        return out;
    });
}

function windows(): Step[]
{
    const collectMap = (): Iterable<readonly [number, number[]]> | null | undefined =>
    {
        const selected = (process.env.SIM_BELLS2 ?? '').split(';').filter(Boolean);

        return selected.map(text =>
        {
            const [key, second] = text.split(':');

            return [Number(key), second.split(',').map(Number)] as const;
        });
    };

    const extra = new Map(collectMap());

    return OPEN.slice(1).flatMap((omit, i) =>
    {
        const factor = i + 1;

        return (extra.get(factor) ?? [0]).flatMap(bell => [
            { ...omit, name: `everything open${bell ? ` @${bell}s` : ''}`, crew: 2 * factor, head: true, bell: bell || undefined },
            { ...OPEN[factor - 1], beaten: factor, name: `last boss's kitchen${bell ? ` @${bell}s` : ''}`, crew: 2 * (factor - 1), bell: bell || undefined },
        ]);
    });
}

describe.runIf(process.env.SIM)('capacity', () =>
{
    it('measures what the kitchen turns at best', async () =>
    {
        const win    = process.env.SIM_STEPS === 'window';
        const fac    = process.env.SIM_STEPS === 'factors' || win;
        const bosses = process.env.SIM_STEPS === 'bosses' || fac;
        const BELLS  = (process.env.SIM_BELLS ?? '30,45,60,90').split(',').map(Number);
        const BONUS  = (process.env.SIM_BONUS ?? (bosses ? '0,50' : '0,35')).split(',').map(Number);
        const out    = bosses
            ? [fac ? `WHAT DECIDES EACH BOSS: fans turned in his bell, from everything open at him, a thing at a time; the cooking show's bonus at ${BONUS.join(' / ')}%`
                : `EACH BOSS, everything before him bought: fans turned at best in his bell, with the cooking show's bonus at ${BONUS.join(' / ')}%`, '']
            : [`THE GONG'S CEILINGS: fans turned at best in a bell of ${BELLS.join(' / ')} s, with the cooking show's bonus at ${BONUS.join(' / ')}%`, ''];

        if (!bosses)
        {
            out.push('step'.padEnd(28) + BONUS.map(second => `+${second}%`.padStart(4 + 6 * BELLS.length)).join(''));
        }

        const chooseIt = () =>
        {
            if (win)
            {
                return windows();
            }

            if (fac)
            {
                return factors();
            }

            if (bosses)
            {
                return BOSS_STEPS;
            }

            if (process.env.SIM_STEPS === 'crew')
            {
                return CREW;
            }

            return STEPS;
        };

        for (const step of chooseIt())
        {
            const [radius, item, model, ru, fu, mu] = step.lines;
            const game2                             = await loadGame({
                tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu:  2, level: 1, mods:  { cellarcrew: step.crew },
                ring:  {
                    beaten: step.beaten, quiet:  false, slide:  !!step.slide, fast:   !!step.fast,
                    lines:  { rice: { n: radius, up: ru, m: [] }, fish: { n: item, up: fu, m: [] }, mush: { n: model, up: mu, m: [] } },
                    hires:  Object.fromEntries(step.hires.map(label => [label, true])),
                    pantry: step.empty === 'ledge' ? { rice: 0, fish: 0, mush: 0 } : { rice: 40, fish: 40, mush: step.beaten ? 40 : 0 },
                },
            });
            const fight = await import('../src/fight');
            const plan  = await import('../src/cellarPlan');
            game2.game.tick(0.05);
            const fight2 = fight.currentFight();
            const mush   = step.beaten > 0;

            // (ready for him: everything full, every machine's ready ones waiting)
            fillKitchen();

            function fillKitchen()
            {
                if (step.empty !== 'front')
                {
                    fight2.pot = Array(fight.POT_CAP).fill(mush);
                    fight2.counter = Array(fight.COUNTER_CAP).fill(mush);
                    fight2.stall = Array(fight.STALL_CAP).fill(mush);
                }

                if (step.empty !== 'ledge')
                {
                    for (const ing of fight.ING)
                    {
                        for (const mc of fight2.lines[ing].m)
                        {
                            if (ing === 'mush')
                            {
                                mc.ready = fight.mach(ing).cap;
                            }
                            else
                            {
                                mc.items = Array(fight.mach(ing).cap).fill(1);
                            }
                        }
                    }
                }
            }

            game2.player.g.position.x = plan.GONG_PAD.x;
            game2.player.g.position.z = plan.GONG_PAD.z;
            const boss            = fight.BOSSES[step.beaten];
            const was             = { crowd: boss.crowd, bell: boss.bell };
            const cells: string[] = [];

            if (bosses && (fac ? step.head : step.crew === 0))
            {
                out.push('', `${boss.face} ${boss.name}: ${boss.crowd} fans, ${Math.floor(boss.crowd / 2) + 1} to win, ${boss.bell} s bell${fac ? `; open: crew ${step.crew}` : ''}`);
                out.push('  ' + (fac ? '' : 'crew').padEnd(fac ? 28 : 10) + BONUS.map(second => `+${second}%`.padStart(8)).join(''));
            }

            for (const bonus of BONUS)
            {
                const got: number[] = [];

                for (const bell of bosses ? [step.bell ?? was.bell] : BELLS)
                {
                    // (a second on each time: the gong keeps its forecasts for half a second)
                    boss.crowd = 5000;
                    boss.bell = bell;
                    fight2.t += 1;
                    got.push(fight.forecast(0, { bonus })!.turned);
                }

                cells.push(bosses ? String(got[0]).padStart(8) : got.map(count => String(count).padStart(6)).join('').padStart(4 + 6 * BELLS.length));
            }

            Object.assign(boss, was);
            out.push(bosses ? '  ' + step.name.padEnd(fac ? 28 : 10) + cells.join('') : step.name.padEnd(28) + cells.join(''));
        }

        expect(out.length).toBeGreaterThan(0);
        writeFileSync(process.env.SIM_OUT ?? `${tmpdir()}/floe-caps.txt`, out.join('\n') + '\n');
    }, 600_000);
});
