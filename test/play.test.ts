// Every feature the play check (scripts/play) plays has the template's shape, and no panel is forgotten.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PANEL = /<section [^>]*>|<[a-z]+ [^>]*(?:role="(?:alert)?dialog"|class="(?:[^"]* )?(?:casino|k-panel|k-sheet)[ "])[^>]*>/g;
const MADE  = /\.id = '(\w+)'/g;
const LIST  = '../scripts/play/features/index.mjs';
const REST  = '../scripts/play/notPlayed.mjs';
const COPY  = '../scripts/play/template.mjs';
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

interface Feature { file: string; name: string; about: string; from: string; shows: string[]; broken: string; play: () => Promise<void> }

const LONGEST_FILE = 60;
const LONGEST_LINE = 140;

async function features(): Promise<Feature[]>
{
    return (await import(LIST)).FEATURES;
}

async function panelsListed()
{
    const { NOT_PLAYED }   = await import(REST);
    const played: string[] = (await features()).flatMap(({ shows }: { shows: string[] }) => shows);

    return { played, notPlayed: Object.keys(NOT_PLAYED) };
}

it('every panel is played, or listed as not played yet', async () =>
{
    const { played, notPlayed } = await panelsListed();
    expect([...played, ...notPlayed].sort()).toEqual([...panelsInTheGame()].sort());
});

it('no two features have the same name', async () =>
{
    const names = (await features()).map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
});

describe.each(await features())('$file', ({ file, play, ...facts }) =>
{
    const code = readFileSync(`scripts/play/features/${file}`, 'utf8');

    it("fills in the template's lines, in its order", async () =>
    {
        const { feature } = await import(COPY);
        expect([...Object.keys(facts), 'play']).toEqual(Object.keys(feature));
        expect([facts.name, facts.about, facts.from, facts.broken].every(Boolean)).toBe(true);
        expect(facts.about.length).toBeLessThanOrEqual(LONGEST_LINE);
    });

    it('checks something, takes a picture, and stays short', () =>
    {
        expect(play).toBeTypeOf('function');
        expect(code).toMatch(/\bcheck\(/);
        expect(code).toMatch(/player\.shot\(/);
        expect(code.split('\n').length).toBeLessThanOrEqual(LONGEST_FILE);
    });

    it('waits for things to be so, never for a time, and only looks at the game', () =>
    {
        expect(code).not.toMatch(/setTimeout|holdFor|player\.look\(/);
        expect(code).not.toMatch(/from '(?!\.\/)/);
    });
});
