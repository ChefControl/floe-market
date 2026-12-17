// A game with the rules alone, from a save, and somebody to play it: they stand, walk, hold Buy and wait.
import { createGame, type Game, type TickInput } from '../../src/ecs/game';
import { give } from '../../src/ecs/purchase';
import { restore, saveGame } from '../../src/ecs/save';
import { migrate } from '../../src/ecs/saveData';
import type { UnlockId } from '../../src/ecs/upgradePlan';
import { lookForSale, upgradeOf } from '../../src/ecs/upgrades';
import { bought, FLOE_SUSHI, MARKET, saveText, type SaveFixture } from '../saves';
import { seeded } from '../setup';
import { IDLE } from './idle';

const TICK     = 1 / 60;
const SEED     = 1;
const PATIENCE = 30;

interface Place { x: number; z: number; y?: number }

export class Playing
{
    readonly game: Game;

    // What the player holds down.
    readonly input: TickInput = { ...IDLE };

    luck = seeded(SEED);

    constructor(save?: SaveFixture | string)
    {
        this.game = createGame(() => this.luck());

        if (save)
        {
            restore(this.game, migrate(JSON.parse(typeof save === 'string' ? save : saveText(save))));
        }
    }

    run(seconds: number, dt = TICK)
    {
        for (let time = 0; time < seconds; time += dt)
        {
            this.game.tick(dt, this.input);
        }
    }

    // Says how long it took. Fails the test if it never happens.
    runUntil(happens: () => boolean, atMost = PATIENCE, dt = TICK)
    {
        for (let time = 0; time < atMost; time += dt)
        {
            if (happens())
            {
                return time;
            }

            this.game.tick(dt, this.input);
        }

        throw new Error(`it didn't happen within ${atMost} s`);
    }

    stand({ x, z, y = this.game.player.y }: Place)
    {
        Object.assign(this.game.player, { x, y, z });
    }

    walk(direction: { x: number; z: number } | null)
    {
        this.input.steer = () => direction;
    }

    holdBuy(isHeld = true)
    {
        this.input.buying = () => isHeld;
    }

    tile(id: UnlockId)
    {
        return upgradeOf(this.game.upgrades, id);
    }

    // Theirs at once, without paying.
    unlock(...ids: UnlockId[])
    {
        for (const id of ids)
        {
            give(this.game, this.tile(id));
        }
    }

    forSale()
    {
        return lookForSale(this.game.upgrades).map(({ id }) => id);
    }

    saved()
    {
        return saveGame(this.game, { savedAt: 0, look: null });
    }

    reopened()
    {
        return new Playing(JSON.stringify(this.saved()));
    }
}

export const RESTAURANT = [...MARKET, 'sushi', ...FLOE_SUSHI];

// In stage 3, down in the cellar unless `level` says otherwise.
export function inTheCellar(save: SaveFixture = {})
{
    const play               = new Playing({ tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(5), ...save });
    const { cellar, wallet } = play.game;

    return { play, cellar, wallet, fight: cellar.fight };
}
