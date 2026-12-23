// Plays the game's main features as a player would, and fails if one doesn't work: npm run play, or npm run play -- casino.
import { currentRun, startRun, stopRun } from './chrome.mjs';
import { FEATURES } from './features/index.mjs';
import { NOT_PLAYED } from './notPlayed.mjs';
import { withPlayer } from './player.mjs';

const NEW_GAME = 'a new game';
const SECOND   = 1000;
const FAILED   = 1;

for (const ending of ['SIGINT', 'SIGTERM', 'SIGHUP'])
{
    process.once(ending, () => void giveUp());
}

await main();

// Stopped half way, as by Ctrl-C: the Chrome nobody sees would stay open, and the next run would be refused.
async function giveUp()
{
    if (currentRun())
    {
        await stopRun();
    }

    process.exit(FAILED);
}

async function main()
{
    const asked = process.argv.slice(2).join(' ').toLowerCase();

    if (asked === '--list')
    {
        showMap();

        return;
    }

    const chosen = FEATURES.filter(({ name }) => name.toLowerCase().includes(asked));

    if (!chosen.length)
    {
        throw new Error(`No feature called ${asked}`);
    }

    const problems = [
        ...await playAll(chosen.filter(({ from }) => from === NEW_GAME), { saves: true }),
        ...await playAll(chosen.filter(({ from }) => from !== NEW_GAME), { saves: false }),
    ];

    console.log(problems.length ? `\n${problems.length} of ${chosen.length} broken.` : `\nAll ${chosen.length} work.`);
    process.exitCode = problems.length ? 1 : 0;
}

// The feature map, from the features themselves.
function showMap()
{
    for (const { name, about, file } of FEATURES)
    {
        console.log(`${name} (scripts/play/features/${file})\n  ${about}`);
    }

    console.log(`\nNot played yet: ${[...new Set(Object.values(NOT_PLAYED))].join('; ')}`);
}

// A new game needs the build that saves, and the rest the demo build, so each has a run of its own.
async function playAll(features, { saves })
{
    const problems = [];

    if (!features.length)
    {
        return problems;
    }

    try
    {
        const run = await startRun({ saves, out: process.env.PLAY_OUT });

        for (const feature of features)
        {
            const problem = await playOne(run, feature);

            if (problem)
            {
                problems.push(problem);
            }
        }
    }
    finally
    {
        await stopRun();
    }

    return problems;
}

async function playOne(run, feature)
{
    const began = Date.now();

    return withPlayer(run, async player =>
    {
        try
        {
            await (feature.from === NEW_GAME ? player.openNewGame() : player.open(feature.from));
            await feature.play(player, { check });
            await lookBack(player, feature);
            console.log(`✓ ${feature.name} (${Math.round((Date.now() - began) / SECOND)} s)`);

            return null;
        }
        catch (error)
        {
            console.log(`✗ ${feature.name}: ${error.message}`);
            await showWhere(player, feature);

            return error;
        }
    });
}

function check(what, isSo)
{
    if (!isSo)
    {
        throw new Error(`Not so: ${what}`);
    }
}

// Whatever it was about, nothing may have gone wrong on the way, and the panels it says it shows have been seen.
async function lookBack(player, { shows })
{
    const { errors } = await player.now();
    check(`no errors (${errors.join('; ')})`, !errors.length);

    for (const panel of shows)
    {
        check(`#${panel} was shown`, player.seen.has(panel));
    }
}

async function showWhere(player, { name })
{
    try
    {
        console.log(`  ${await player.shot(`broken ${name}`)}\n  ${JSON.stringify(await player.now())}`);
    }
    catch (error)
    {
        console.log(`  (no picture: ${error.message})`);
    }
}
