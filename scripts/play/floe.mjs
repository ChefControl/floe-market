#!/usr/bin/env node
// Plays Floe Market one command at a time. How to use it: .claude/skills/verify-floe-market/SKILL.md.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { commandOf, currentRun, needRun, startRun, stopRun } from './chrome.mjs';
import { PLACES, withPlayer } from './player.mjs';

const COMMANDS = {
    start, stop, doctor,
    open:   (query = '') => play(player => player.open(query), `Opened ${query || 'the game'}`),
    reload: () => play(player => player.reload(), 'Reloaded'),
    state:  () => play(player => player.now()),
    look:   code => play(player => player.look(code)),
    words:  selector => play(player => player.words(selector)),
    shot:   name => play(player => player.shot(name)),
    wait:   (condition, seconds) => play(player => player.waitUntil(`now => (${condition})`, { atMost: seconds ? Number(seconds) : undefined, what: condition })),
    press:  key => play(player => player.press(key), `Pressed ${key}`),
    hold:   (key, until) => play(player => (Number(until) ? player.holdFor(key, Number(until)) : player.holdUntil(key, `now => (${until})`)), `Held ${key} (${until})`),
    walk:   (place, z) => play(player => player.walkTo(place, z)),
    click:  asked => play(player => player.click(asked)),
};

await main();

async function main()
{
    const [name, ...rest] = process.argv.slice(2);
    const command         = COMMANDS[name];

    if (!command)
    {
        console.log(`floe.mjs ${Object.keys(COMMANDS).join(' | ')}\nplaces: ${Object.keys(PLACES).join(', ')}, tile:<upgrade id>`);
        process.exitCode = name ? 1 : 0;

        return;
    }

    try
    {
        const answer = await command(...rest);
        console.log(typeof answer === 'string' ? answer : JSON.stringify(answer, null, 1));
    }
    catch (error)
    {
        console.error(`✗ ${error.message}`);
        process.exitCode = 1;
    }
}

async function play(act, said)
{
    const answer = await withPlayer(needRun(), act);

    return said ?? answer;
}

async function start(...words)
{
    const at    = words.indexOf('--out');
    const out   = at >= 0 ? words.splice(at, 2)[1] : undefined;
    const saves = words.includes('--saves');
    const query = words.find(word => word.startsWith('?')) ?? '';
    const old   = oldPackages();

    if (old.length)
    {
        throw new Error(`Run npm ci first. Not the version package.json asks for: ${old.join(', ')}`);
    }

    const run = await startRun({ saves, out });
    await withPlayer(run, player => player.open(query));

    return `Ready at ${run.page}${query} (${saves ? 'the normal game, which saves' : 'the demo build'}). Screenshots go to ${run.out}`;
}

async function stop()
{
    const run = await stopRun();

    return `Closed Chrome and the server, and deleted the throwaway profile. Screenshots are still in ${run.out}`;
}

async function doctor()
{
    const run = currentRun();

    if (!run)
    {
        return { ok: false, why: 'nothing is running' };
    }

    const checks = { server: commandOf(run.server).includes(new URL(run.page).port), chrome: commandOf(run.chrome).includes('floe-verify'), sameFolder: run.root === process.cwd(), rightPackages: !oldPackages().length };

    if (checks.server && checks.chrome)
    {
        Object.assign(checks, await withPlayer(run, player => lookOver(player, run)));
    }

    return { ok: Object.values(checks).every(Boolean), build: run.saves ? 'normal, saves' : 'demo', page: run.page, ...checks };
}

async function lookOver(player, run)
{
    const { seconds, errors } = await player.now();

    return {
        ourPage:    await player.look(`location.href.startsWith(${JSON.stringify(run.page)})`),
        silent:     await player.look('navigator.webdriver'),
        clockGoing: seconds > 0,
        noErrors:   !errors.length,
        offline:    await player.look("fetch('https://example.com', { mode: 'no-cors' }).then(() => false, () => true)"),
    };
}

// The packages that aren't the version package.json asks for: the game would be tested on something it doesn't ship with.
function oldPackages()
{
    const { dependencies, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
    const old                               = [];

    for (const [name, wanted] of Object.entries({ ...dependencies, ...devDependencies }))
    {
        const file = join('node_modules', name, 'package.json');

        if (!existsSync(file) || JSON.parse(readFileSync(file, 'utf8')).version !== wanted)
        {
            old.push(name);
        }
    }

    return old;
}
