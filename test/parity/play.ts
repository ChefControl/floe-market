// Plays a scenario tick by tick: where the player goes, what they press and how long each tick is.
import { BEACH_SCENARIOS } from './beachScenarios';
import { CASINO_SCENARIOS } from './casinoScenarios';
import { CELLAR_SCENARIOS } from './cellarScenarios';
import type { Game } from './gameState';
import { SCENE_SCENARIOS } from './sceneScenarios';
import type { scenesReader } from './scenesState';
import { SCENARIOS, type Act, type Scenario } from './scenarios';
import { YACHT_SCENARIOS } from './yachtScenarios';

export const STEPS = [1 / 60, 1 / 30, 1 / 60, 1 / 60, 0, 1 / 45];
const WALK_KEYS    = ['d', 's', 'a', 'w'];
const WALK_EVERY   = 97;
const WALK_FOR     = 12;

export const ALL = { ...SCENARIOS, ...CASINO_SCENARIOS, ...CELLAR_SCENARIOS, ...SCENE_SCENARIOS, ...BEACH_SCENARIOS, ...YACHT_SCENARIOS };

// Whether what's going on now is the player pressing, dragging or walking somewhere.
export const player = { isActing: false };

function asPlayer(act: () => void)
{
    player.isActing = true;

    try
    {
        act();
    }
    finally
    {
        player.isActing = false;
    }
}

type Scenes = Awaited<ReturnType<typeof scenesReader>> | undefined;

// Before the first tick.
export function ready(game: Game, scenario: Scenario)
{
    if (scenario.quietFor)
    {
        game.counters.C1.trading.spawnT = game.simulation.restaurant.spawnT = scenario.quietFor;
    }

    if (scenario.holdBuy)
    {
        asPlayer(() => game.press('e'));
    }
}

export function playTick({ game, scenes, scenario, tick }: { game: Game; scenes: Scenes; scenario: Scenario; tick: number })
{
    asPlayer(() =>
    {
        goToStop(game, scenario, tick);
        act({ game, scenes, tick, acts: scenario.acts });

        if (!scenario.standStill)
        {
            walk(game, tick);
        }
    });

    game.game.tick(STEPS[tick % STEPS.length]);
}

function goToStop(game: Game, { stops, ticks, pressBuyAt }: Scenario, tick: number)
{
    const ticksAtEach = Math.floor(ticks / stops.length);
    const visit       = tick / ticksAtEach;
    const stop        = stops[visit];

    if (stop)
    {
        game.standing.set(stop.x, stop.y ?? game.util.FY, stop.z);
    }

    if (visit === pressBuyAt)
    {
        game.press('e');
    }

    if (pressBuyAt !== undefined && visit === pressBuyAt + 1)
    {
        game.press('e', 'keyup');
    }
}

function act({ game, scenes, tick, acts = [] }: { game: Game; scenes: Scenes; tick: number; acts: Act[] | undefined })
{
    for (const { at, click, tap, held = 0, drag, go } of acts)
    {
        if (at === tick && go)
        {
            game.standing.set(go.x, go.y!, go.z);
        }

        if (at === tick && click)
        {
            clickIfThere(click);
        }

        if (at === tick && drag)
        {
            scenes?.drag(drag);
        }

        if (at === tick && tap)
        {
            press('keydown', tap);
        }

        if (at + held === tick && tap)
        {
            press('keyup', tap);
        }
    }
}

const CODES: Record<string, string> = { ' ': 'Space', e: 'KeyE', a: 'KeyA' };

function press(type: 'keydown' | 'keyup', key: string)
{
    window.dispatchEvent(new KeyboardEvent(type, { key, code: CODES[key] ?? key, cancelable: true }));
}

function clickIfThere(selector: string)
{
    const button = document.querySelector<HTMLButtonElement>(selector);

    if (button && !button.disabled && !button.closest('[hidden]'))
    {
        button.click();
    }
}

function walk(game: Game, tick: number)
{
    const key = WALK_KEYS[Math.floor(tick / WALK_EVERY) % WALK_KEYS.length];

    if (tick % WALK_EVERY === 0)
    {
        game.press(key);
    }

    if (tick % WALK_EVERY === WALK_FOR)
    {
        game.press(key, 'keyup');
    }
}
