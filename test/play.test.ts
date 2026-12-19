// Nobody adds a panel without saying whether the play check (scripts/play) goes through it.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const PANEL = /<section [^>]*>|<[a-z]+ [^>]*(?:role="(?:alert)?dialog"|class="(?:[^"]* )?(?:casino|k-panel|k-sheet)[ "])[^>]*>/g;
const MADE  = /\.id = '(\w+)'/g;
const LIST  = '../scripts/play/features/index.mjs';
const PLAIN = ['settings', 'coach'];

function panelsInTheGame()
{
    const found = new Set(PLAIN);

    for (const [tag] of readFileSync('index.html', 'utf8').matchAll(PANEL))
    {
        const id = /\bid="(\w+)"/.exec(tag)?.[1];

        if (id)
        {
            found.add(id);
        }
    }

    for (const file of readdirSync('src'))
    {
        if (file.endsWith('.ts'))
        {
            for (const [, id] of readFileSync(`src/${file}`, 'utf8').matchAll(MADE))
            {
                found.add(id);
            }
        }
    }

    return found;
}

async function panelsListed()
{
    const { FEATURES, NOT_PLAYED } = await import(LIST);
    const played: string[]         = FEATURES.flatMap(({ shows }: { shows: string[] }) => shows);

    return { played, notPlayed: Object.keys(NOT_PLAYED) };
}

it('every panel is played, or listed as not played yet', async () =>
{
    const { played, notPlayed } = await panelsListed();
    expect([...played, ...notPlayed].sort()).toEqual([...panelsInTheGame()].sort());
});
