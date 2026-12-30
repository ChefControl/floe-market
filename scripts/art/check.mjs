// node scripts/art/check.mjs <folder>: fails, and names them, if the folder lacks any model or picture the game loads.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pictureFile, shapeFile } from '../../src/models/lists/list.ts';

const LISTS    = join(import.meta.dirname, '../../src/models/lists');
const [folder] = process.argv.slice(2);

const wanted  = await listedFiles();
const missing = wanted.filter(file => !existsSync(join(folder, file)));

if (missing.length)
{
    console.error(`${folder} lacks ${missing.length} of the ${wanted.length} files that src/models/lists names:\n${missing.join('\n')}`);
    process.exitCode = 1;
}
else
{
    console.log(`All ${wanted.length} models and pictures are in ${folder}.`);
}

async function listedFiles()
{
    const files = [];

    for (const script of readdirSync(LISTS))
    {
        const lists = Object.values(await import(join(LISTS, script)));

        for (const list of lists.filter(({ models }) => models))
        {
            files.push(...filesOf(list));
        }
    }

    return files;
}

function filesOf(list)
{
    return [
        ...[...list.models, ...list.joined ?? []].map(name => shapeFile(list, name)),
        ...[...list.paints, ...list.repeating].map(name => pictureFile(list, name)),
    ];
}
