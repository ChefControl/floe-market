// What the balance reports share: a game to play, with the same luck every time, and somewhere to write.
import { writeFileSync } from 'node:fs';
import { createGame } from '../../src/ecs/game';
import { seededLuck } from '../../src/ecs/luck';
import { restore } from '../../src/ecs/save';
import { migrate } from '../../src/ecs/saveData';
import { saveText, type SaveFixture } from '../saves';

const SEED             = 1;
const SAMPLES_A_MINUTE = 6;

export function gameFrom(save?: SaveFixture)
{
    const game = createGame(seededLuck(SEED));

    if (save)
    {
        restore(game, migrate(JSON.parse(saveText(save))));
    }

    return game;
}

// Long enough past the last minute for the bot to note how it ended.
export const A_MOMENT = 0.1;

// The bot notes how things stand every ten seconds from the start: these are the ones at the end of each minute.
export const everyMinute = <Sample>(samples: Sample[]) => samples.filter((_, index) => index > 0 && index % SAMPLES_A_MINUTE === 0);

// On the screen, or in the file SIM_OUT names.
export function report(lines: string[])
{
    const text = `${lines.join('\n')}\n`;

    if (process.env.SIM_OUT)
    {
        writeFileSync(process.env.SIM_OUT, text);
    }
    else
    {
        process.stdout.write(text);
    }
}
