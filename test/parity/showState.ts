import { vi } from 'vitest';
import type { Game } from './gameState';

const SHOWN = ['banner', 'fade', 'toast', 'tip', 'stage'];

// What's for sale, and what the screen says and shows. Messages follow the game's time, not the computer's.
export async function showReader(game: Game)
{
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { front }                                 = await import('../../src/front');
    const { view }                                  = game.stage;
    const { furniture }                             = game.restaurant;
    const { stage1Only: before, stage2Only: after } = game.world;
    const pieces                                    = [
        ...game.counters.C1.meshes, ...game.counters.SLED.meshes, ...game.hall.hallPieces, ...furniture, ...game.farm.farmPieces,
        before.fence, before.road, before.trees, after.road, after.trees,
    ];

    return {
        after: (seconds: number) =>
        {
            vi.advanceTimersByTime(seconds * 1000);

            return {
                tiles:  game.unlocks.tiles.map(tile => [tile.paid, tile.cost, tile.done, tile.open, game.unlocks.viewOf(tile).d.mesh.visible]),
                till:   [front.till, front.boughtOut],
                show:   [game.stage.staging(), view.zoom, view.k, view.snap],
                screen: SHOWN.map(shown),
                pieces: pieces.map(({ visible, scale }) => visible && scale.toArray()),
            };
        },
    };
}

function shown(id: string)
{
    const element = document.getElementById(id);

    return element && [element.className, element.textContent];
}
