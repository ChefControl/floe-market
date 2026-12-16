// Plays a second game with no graphics beside the drawn one, and tells it everything the player does.
import { vi } from 'vitest';
import { createGame, type DrawingSteps, type Game, type TickInput } from '../../src/ecs/game';
import type { Goods } from '../../src/ecs/goods';
import { restore } from '../../src/ecs/save';
import { migrate } from '../../src/ecs/saveData';
import type { Luck } from '../../src/ecs/luck';
import { player } from './play';
import { pathsIn, partAt } from './state';

type Command = (...given: unknown[]) => unknown;
interface Given { command: Command; given: unknown[] }

// Everything the drawing tells the rules to do. One left out of here shows up as two games that part ways.
const COMMANDS: Record<string, string[]> = {
    bins:             ['throwAway'],
    blackjackShuffle: ['cutShoe'],
    blackjackTable:   ['answerDealer', 'dealHand', 'double', 'hit', 'split', 'stand'],
    champagne:        ['buyGlass'],
    clubTables:       ['dealMonte', 'orderDrink', 'payForFix', 'pickMonte', 'treatGus'],
    clubWay:          ['endMeeting', 'pocketBook'],
    cooking:          ['cutNow', 'endPour', 'leaveShow', 'openShow', 'startCooking', 'startPour', 'stirRound', 'takeLadle', 'throwNow'],
    finish:           ['push', 'slam'],
    gong:             ['putCoinAway', 'strikeGong'],
    loan:             ['borrow', 'repay'],
    offer:            ['answerOffer', 'putOffOffer'],
    player:           ['poseFor', 'standAt'],
    purchase:         ['buyFromMenu', 'buyLevel'],
    rally:            ['hitBall', 'leaveRally', 'startRally'],
    restroom:         ['startCry'],
    resultCard:       ['putResultAway'],
    roulette:         ['spinWheel'],
    seats:            ['sitDown'],
    slots:            ['pullLever'],
};

// The drawing looks once a frame whether E is down for these two. So they're the player's, as long as it is.
const BY_HELD_KEY = ['strikeGong', 'throwAway'];

const ASKS = ['steer', 'buying', 'hurry', 'sees', 'listening'] as const;

// What the player did since the last look. The rules call some of the same functions themselves: those don't count.
const noted = { isOn: false, inRules: false, now: [] as Given[], unasked: [] as string[], holdsKey: () => false };
const used  = new Set<string>();

// Commands that no player gave: an animation, a timer or a frame did.
export const unaskedCommands = () => noted.unasked;

// Given by the scenes at the tables, on the yacht and on the beach. The ones in the restaurant's and the cellar's scenes give all the others.
export const AT_SEA = [
    'answerDealer', 'buyGlass', 'cutShoe', 'dealHand', 'double', 'hit', 'hitBall', 'leaveRally', 'pullLever', 'putCoinAway', 'spinWheel', 'split', 'stand',
    'startCry', 'startRally', 'throwAway',
];

export const BELOW = Object.values(COMMANDS).flat().filter(command => !AT_SEA.includes(command));

// The ones of these that no scene in this file gave.
export const unusedOf = (commands: string[]) => commands.filter(command => !used.has(command));

// Before the game is loaded, so the drawing gets the noted ones.
export function noteCommands()
{
    Object.assign(noted, { isOn: false, inRules: false, now: [], unasked: [] });

    for (const [name, commands] of Object.entries(COMMANDS))
    {
        vi.doMock(`../../src/ecs/${name}`, async original =>
        {
            const module = await original<Record<string, Command>>();

            return { ...module, ...Object.fromEntries(commands.map(command => [command, noting(command, module[command])])) };
        });
    }
}

export function forgetCommands()
{
    for (const name of Object.keys(COMMANDS))
    {
        vi.doUnmock(`../../src/ecs/${name}`);
    }
}

const noting = (name: string, command: Command): Command => (...given) =>
{
    if (!noted.isOn || noted.inRules)
    {
        return command(...given);
    }

    noted.now.push({ command, given });
    used.add(name);

    if (!player.isActing && !(BY_HELD_KEY.includes(name) && noted.holdsKey()))
    {
        noted.unasked.push(name);
    }

    return asRules(() => command(...given));
};

function asRules<Answer>(run: () => Answer)
{
    const was = noted.inRules;
    noted.inRules = true;

    try
    {
        return run();
    }
    finally
    {
        noted.inRules = was;
    }
}

export class Bare
{
    readonly game: Game;

    private readonly drawn: Game;

    static async beside(drawn: Game, save: string, loading: Luck)
    {
        const { buyHeld } = await import('../../src/input');
        noted.holdsKey = buyHeld;

        return new Bare(drawn, save, loading);
    }

    // `luck` is drawn on while it loads, as the drawn one did. After that, set `next`.
    private constructor(drawn: Game, save: string, public next: Luck)
    {
        this.drawn = drawn;
        this.game = createGame(() => this.next());
        restore(this.game, migrate(JSON.parse(save)));
        this.follow();
        noted.isOn = true;
    }

    // From now on, each tick of the drawn game is played here right after it.
    private follow()
    {
        const { drawn, game } = this;
        const tick            = drawn.tick.bind(drawn);
        const cards           = this.followCards();

        drawn.tick = (dt, input) =>
        {
            this.repeat(noted.now.splice(0));
            const { heard, drawing, answers } = this.listenIn(input);
            cards.splice(0);
            asRules(() => tick(dt, { ...input, ...heard, drawing }));
            game.tick(dt, { ...input, ...answers });
        };
    }

    private repeat(commands: Given[])
    {
        const places = commands.length ? pathsIn(this.drawn) : null;

        for (const { command, given } of commands)
        {
            asRules(() => command(...given.map(part => this.mine(part, places!))));
        }
    }

    // The same part of this game.
    private mine(part: unknown, places: Map<unknown, string[]>): unknown
    {
        const path = places.get(part);

        if (path)
        {
            return partAt(this.game, path);
        }

        if (typeof part === 'function')
        {
            return this.game.luck;
        }

        if (Array.isArray(part) || typeof part !== 'object' || part === null)
        {
            return part;
        }

        return Object.fromEntries(Object.entries(part).map(([name, value]) => [name, this.mine(value, places)]));
    }

    // Writes down what the page answers and which commands come from which step, to say and do the same here.
    private listenIn(input: TickInput)
    {
        const said: Record<string, unknown[]> = {};
        const heard: Partial<TickInput>       = {};
        const answers: Partial<TickInput>     = {};

        for (const ask of ASKS)
        {
            said[ask] = [];
            Object.assign(heard, { [ask]: () => keep(said[ask], asPage<unknown>(input[ask])) });
            Object.assign(answers, { [ask]: () => said[ask].shift() });
        }

        const steps: Partial<DrawingSteps> = {};
        const again: Partial<DrawingSteps> = {};

        for (const [name, step] of Object.entries(input.drawing ?? {}) as [keyof DrawingSteps, DrawingSteps[keyof DrawingSteps]][])
        {
            const came: Given[][] = [];

            steps[name] = (dt: number, landed: readonly Goods[] = []) =>
            {
                asPage(() => step(dt, landed));
                came.push(noted.now.splice(0));
            };

            again[name] = () => this.repeat(came.shift() ?? []);
        }

        return { heard, drawing: steps as DrawingSteps, answers: { ...answers, drawing: again as DrawingSteps } };
    }

    // Whether the player has shut a card is theirs to say, too.
    private followCards()
    {
        const { casino, club } = this.drawn;
        const said: boolean[]  = [];
        const mine             = this.game;
        const pairs            = [
            [casino.roulette.seat, mine.casino.roulette.seat], [casino.blackjack.seat, mine.casino.blackjack.seat], [casino.slots.seat, mine.casino.slots.seat],
            [casino.champagne, mine.casino.champagne], [casino.restroom, mine.casino.restroom],
            [club.seats.eddie, mine.club.seats.eddie], [club.seats.harry, mine.club.seats.harry], [club.seats.tommy, mine.club.seats.tommy], [club.seats.bar, mine.club.seats.bar],
        ];

        for (const [theirs, own] of pairs)
        {
            const { card } = theirs.watch;

            if (card)
            {
                theirs.watch.card = wanted => keep(said, asPage(() => card(wanted)));
                own.watch.card = () => said.shift()!;
            }
        }

        return said;
    }
}

function keep<Answer>(said: unknown[], answer: Answer)
{
    said.push(answer);

    return answer;
}

// The page is answering, not the rules: a command it gives now counts.
function asPage<Answer>(answer: () => Answer)
{
    const was = noted.inRules;
    noted.inRules = false;

    try
    {
        return answer();
    }
    finally
    {
        noted.inRules = was;
    }
}
