// Run by plain Node (scripts/nodeSpeed.mjs builds it): how many ticks a second each part of the game manages with nothing drawn.
import { createGame, type TickInput } from '../../src/ecs/game';
import { restore } from '../../src/ecs/save';
import { migrate } from '../../src/ecs/saveData';
import type { StageN } from '../../src/ecs/floorPlan';
import { UPGRADES } from '../../src/ecs/upgradePlan';
import { IDLE } from './idle';

const TICK     = 1 / 60;
const WARM_UP  = 6000;
const MEASURED = 36_000;
const SECOND   = 1000;

const FIVE_STARS = Array(20).fill(5);
const CREW       = { washer: true, salter: true, picker: true, cook: true, attendant: true };

const MACHINES = { n: 4, up: 1 };

const everythingUpTo = (stage: StageN) =>
{
    const tiles: { id: string; done: boolean }[] = [];

    for (const upgrade of UPGRADES)
    {
        if (upgrade.stage <= stage)
        {
            tiles.push({ id: upgrade.id, done: true });
        }
    }

    return tiles;
};

const BELOW: TickInput = { ...IDLE, upstairs: false, away: true };

const GAMES = {
    'the market':     { input: IDLE, save: { v: 7, tiles: everythingUpTo(1).filter(({ id }) => id !== 'sushi'), reviews: FIVE_STARS } },
    'the restaurant': { input: IDLE, save: { v: 7, tiles: everythingUpTo(2).filter(({ id }) => id !== 'dohyo'), reviews: FIVE_STARS } },
    'the cellar':     { input: BELOW, save: { v: 7, tiles: everythingUpTo(2), reviews: FIVE_STARS, fugu: 2, level: 1, ring: { beaten: 4, tier: 3, slide: true, fast: true, sparred: true, hires: CREW, lines: { rice: MACHINES, fish: MACHINES, mush: MACHINES } } } },
};

// The same luck in every run, so they all play the same game.
function steadyLuck()
{
    let seed = 1;

    return () =>
    {
        seed = (seed * 16_807) % 2_147_483_647;

        return seed / 2_147_483_647;
    };
}

function measure({ input, save }: typeof GAMES[keyof typeof GAMES])
{
    const game = createGame(steadyLuck());
    restore(game, migrate(save));

    for (let i = 0; i < WARM_UP; i++)
    {
        game.tick(TICK, input);
    }

    const start = performance.now();

    for (let i = 0; i < MEASURED; i++)
    {
        game.tick(TICK, input);
    }

    const seconds = (performance.now() - start) / SECOND;
    game.stop();

    return Math.round(MEASURED / seconds);
}

process.stdout.write(JSON.stringify(Object.entries(GAMES).map(([name, game]) => [name, measure(game)])));
