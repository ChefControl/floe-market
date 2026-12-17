// What the drawing may not do to the game. Each line has to be refused by the type check, and the last ones not.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { expect, it } from 'vitest';

const HOME = process.cwd();

const REFUSED = [
    'game.wallet.money = 5;',
    'game.trade.counters.counter.price = 5;',
    'game.player.holds.clear();',
    'game.lessons.learnt.add("fish");',
    'game.reviews.push(5);',
    'game.reviews[0] = 5;',
    'game.reviews.length = 0;',
    'game.upgrades.lying.splice(0, 1);',
    'game.upgrades.lying.sort();',
    'game.cellar.fight.crew.pop();',
    'game.cellar.fight.stall.fill(true);',
    'game.casino.blackjack.shoe.draw();',
    'game.casino.blackjack.round?.hit();',
];

const ALLOWED = ['game.wallet.money + game.reviews.length;', 'game.player.holds.has("offer");', 'standAt(game.player, { x: 0, z: 0 });', 'game.trade.watch.paid = undefined;'];

it('is refused by the type check, while reading and giving commands is not', () =>
{
    const lines    = [`import { standAt } from '${HOME}/src/ecs/player';`, `import { simulation as game } from '${HOME}/src/simulation';`, ...REFUSED, ...ALLOWED];
    const problems = problemsIn(lines);
    const refused  = lines.filter((_, i) => problems.has(i + 1));
    expect(refused).toEqual(REFUSED);
}, 60_000);

// The lines, counted from 1, that the type check refuses.
function problemsIn(lines: string[])
{
    const folder = mkdtempSync(`${tmpdir()}/floe-seen-`);

    try
    {
        writeFileSync(`${folder}/probe.ts`, lines.join('\n'));
        writeFileSync(`${folder}/tsconfig.json`, JSON.stringify({ extends: `${HOME}/tsconfig.json`, include: ['probe.ts', `${HOME}/src/globals.d.ts`] }));
        const { stdout } = spawnSync(`${HOME}/node_modules/.bin/tsc`, ['-p', folder], { encoding: 'utf8' });

        return new Set([...stdout.matchAll(/probe\.ts\((\d+),/g)].map(([, line]) => Number(line)));
    }
    finally
    {
        rmSync(folder, { recursive: true });
    }
}
