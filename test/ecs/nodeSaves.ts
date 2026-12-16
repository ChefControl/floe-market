// Run by plain Node (save.test.ts builds it): loads every save it's given, and saves it again.
import { readFileSync } from 'node:fs';
import { createGame } from '../../src/ecs/game';
import { restore, saveGame } from '../../src/ecs/save';
import { migrate } from '../../src/ecs/saveData';

const STDIN = 0;

const saves = JSON.parse(readFileSync(STDIN, 'utf8')) as unknown[];

const saved = saves.map(save =>
{
    const game = createGame(() => 0.5);
    restore(game, migrate(save));
    const again = saveGame(game, { savedAt: 0, look: null });
    game.stop();

    return again;
});

process.stdout.write(JSON.stringify({ browser: 'document' in globalThis, saved }));
