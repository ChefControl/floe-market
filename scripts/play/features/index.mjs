// Finds every feature beside this file, so nobody edits a shared list to add one.
import { readdirSync } from 'node:fs';

const HERE = import.meta.dirname;

export const FEATURES = await loadFeatures();

async function loadFeatures()
{
    const found = [];

    for (const file of readdirSync(HERE).sort())
    {
        if (file.endsWith('.mjs') && file !== 'index.mjs')
        {
            const { feature } = await import(`${HERE}/${file}`);
            found.push({ file, ...feature });
        }
    }

    return found;
}
